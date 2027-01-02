# Hubble — veri, hesap ve eşitleme

## Veri nerede?

| Sistem | İçerik |
| --- | --- |
| Firebase Authentication | Google/e-posta kimliği, UID, doğrulama ve oturum |
| Cloudflare D1 (`odak-yks-db`, binding `DB`) | Hesabın sıkıştırılmış ve AES-GCM ile şifrelenmiş çalışma durumu, revizyonu |
| Aynı D1, grup ve geri bildirim tabloları | `groups`, `group_members`, `group_join_requests`, `group_invites`, `group_invite_attempts`, `group_blocks`, `group_founder_transfers`, `group_announcements`, `group_companions` (hesabın seçtiği yoldaş; satır yoksa ay, hesap silinince silinir), `feedback` (geri bildirim formu; hesap silinince silinir), `group_reports`, `group_report_attempts`, `social_daily` (hesap ve gün başına süre), `social_spans` (son 35 günün sayılmış aralıkları), `groups_schema_meta`. Şema `_worker.js` içindeki `groupMigrations` listesindedir, eklemelidir ve ilk grup isteğinde bir kez uygulanır. Sıralama için gereken takma ad, gün ve ders toplamları şifresizdir; davet kodunun yalnız özeti durur. `study` satırına dokunulmaz |
| Tarayıcı/PWA IndexedDB | Güvenilen cihazda son onaylı sıkıştırılmış kayıt ve revizyon |
| localStorage | Cihaz erişim işareti, sıkıştırılmış bekleyen taslaklar, yerel tercihler |
| Cache Storage | Yalnız sürümlü statik uygulama kabuğu |

Firestore kullanılmaz. D1'e parola, ayrı e-posta tablosu, kod veya görsel yazılmaz. Görünen ad, hedef ve çalışma verileri özel kullanıcı verisi olmaya devam eder; sıkıştırma şifreleme değildir.

## Fiziksel şema ve biçim (8.5)

Mevcut `study(id,revision,content,changed)` tablosu korunur: id TEXT PRIMARY KEY, revision INTEGER, content TEXT (eski SQLite kolon bildirimi), changed INTEGER, WITHOUT ROWID. SQLite dinamik tip kullanır: yeni kayıtlarda content gerçek **BLOB** olarak bağlanır. Fiziksel tip `typeof(content) = 'blob'` olmalıdır.

- `id = SHA-256("firebase:" + uid)`; revision ilk kayıtta 1, her başarılı yazmada +1; changed Unix saniye.
- Bir bayt paket başlığı: 0 = ham UTF-8 JSON, 1 = GZIP sıkıştırılmış UTF-8 JSON. GZIP yalnız daha küçük olduğunda seçilir. İstemci native CompressionStream/DecompressionStream kullanır; ek bağımlılık yoktur. GZIP okuyamayan eski tarayıcıların güncellenmesi gerekebilir.
- Güncel istemci çalışma verisini ağda doğrudan ikili baytlarla aktarır; Base64 yalnız yerel string depolamada ve standart kimlik tokenlarında kalır. Eski 8.3 ağ protokolü 8.4.1 ile kaldırıldı. D1'de Base64 değil ikili içerik bulunur. 8.5, sıkıştırma sonrası AES-256-GCM şifrelemesini Worker tarafında uygular. İkili aktarım aynıdır; HTTPS ve Firebase doğrulaması korunur. Yalnız D1 erişimi olan kişi veriyi açamaz; Worker/anahtar yetkisi olan kişi açabilir. Bu uçtan uca şifreleme değildir.
- Hesap verisi ve taslaklar için üst açılmış boyut sınırları sırasıyla 12 MiB ve 32 MiB; açarken akış boyutu denetlenir. Sunucu paket başlığını/uzunluğunu denetler, iç JSON'u ayrıntılı doğrulamaz.

## 23 Aralık 2026 — Tek seferlik onaylı sıfırlama

İlk 8.3 sağlık kontrolü veya geçerli API erişiminde `odak_storage_meta` tablosundaki packed-v2 işareti yoksa D1 batch işlemi eski TEXT çalışma kayıtlarını kaldırır, eski TEXT yazmalarını reddeden iki trigger oluşturur ve sıfırlama zamanını kaydeder. BLOB kayıtları korunur; tekrar dağıtım/başlatma yeni kayıtları silmez. Sıfırlama zamanından eski Firebase auth_time reddedilir. Eski istemci protokolü reddedilir; yeni istemci eski IndexedDB/yerel taslakları içe aktarmaz. Tamamen çevrimdışı eski cihaz, yeni sürümü almadan uzaktan temizlenemez.

Firebase kimlik silme ayrı yetkili yönetim işlemidir; D1 sıfırlaması kimliklerin silindiğini kanıtlamaz. Önizleme D1'i ayrıdır; temizliğin uygulanıp uygulanmadığı her ortam için doğrulanır. Sağlayıcı Time Travel kopyaları kendi saklama sürelerine tabidir. Yeni sürümden sonra eski uygulama sürümüne geri dönmek yeni BLOB'ları okuyamaz: ileri uyumlu düzeltme yap, eski protokolü yeniden açma.

## Şifreleme ve tek kayıt (8.5.1)

- BLOB: 1 bayt işaret (2), 1 bayt anahtar sürümü, 12 bayt rastgele nonce, AES-GCM şifreli sıkıştırılmış içerik ve 16 bayt doğrulama etiketi. Ek yük **30 bayt**. HKDF-SHA256 ile hesap kimliğine özel anahtar, AAD ile hesap kimliği/revizyon/sürüm bağlanır.
- Aktif anahtar sürümü varsayılan 1; `ODAK_DATA_KEY_1` güvenli 32 baytlık hex Secret, `ODAK_DATA_KEY_VERSION` ileride yeni sürüm seçer. D1 yalnız geri döndürülemez anahtar doğrulama özeti tutar; yanlış/eksik anahtarda yazma durur. Önceki anahtarlar bulunmadan eski şifreli kayıt açılamaz. Rotasyon/kurtarma [BACKUP.md](BACKUP.md).
- Mevcut 8.3/8.4 plaintext BLOB'ları silinmez; ilk başarılı okumada aynı revizyonla şifrelenir veya yeni kayıtta şifreli biçime taşınır. Sağlık kontrolü ile yeni tablolar/trigger'lar hazırlanır; eski düz BLOB yazmaları reddedilir. Soğuk hesaplar ilk okuma/yazmaya kadar eski biçimde kalabilir; toplu sıfırlama yoktur.
- 8.5.1 ilk sağlık kontrolü/yetkili API erişiminde eski `study_backup` tablosunu ve iki yedek triggerını tek seferlik atomik işlemle kaldırır. `vault-no-backup-v1` işareti tekrar temizliği önler. Aktif `study` satırlarına, anahtarlara ve revizyonlara dokunulmaz. Normal güncelleme tek çalışma satırına yazılır. Fiziksel D1 alanı sağlayıcı tarafından yeniden kullanılabilir; anlık fiziksel küçülme garanti edilmez.

## Kimlik doğrulama ve API

- Firebase Bearer ID token Google Secure Token JWKS RSA anahtarları ve Web Crypto ile RS256 imza, kid, iss, aud, sub, exp, iat, auth_time (30 saniye saat toleransı) kontrolünden geçer. JWKS 5 dakika–6 saat önbelleklenir. email_verified true şarttır. Kimlik yalnız doğrulanmış uid üzerinden belirlenir.
- Eski 32 karakterli giriş kodu, X-Odak-Key, ChatGPT Sites aktarımı yoktur. Geçerli imza tek başına her istekte Firebase yönetim API'siyle anlık iptal kontrolü değildir.

| İstek | Sonuç |
| --- | --- |
| GET /api/health | ready, version 9.8.1, transport binary-v1, storage packed-v2, encryption aes-gcm-v1, recovery false, rateLimit false, accountDelete server-v1, resetAt, sync event-v1, realtime websocket-v1 (binding yoksa false), offline trusted-v2, firebaseAuth |
| GET /api/live | Doğrulanmış aynı kökenli WebSocket, ready/change revizyon bildirimi; kullanıcı verisi taşımaz |
| POST /api/groups | Bütün grup işlemleri, gövdedeki `action` ile. Firebase Bearer, üyelik ve rol her istekte denetlenir ([GROUPS_PLAN.md](GROUPS_PLAN.md)) |
| GET /api/groups/live | Üyeye açık, yalnız dinlenen WebSocket; canlı durum ve “ekranı yenile” bildirimi. Binding yoksa 503 |
| POST /api/feedback | Geri bildirim metni: Firebase Bearer, 3–1.000 karakter, 24 saatte beş; sınır aşılırsa 429. Metin şifresiz saklanır, hesap silinince silinir |
| POST /api/cloud · read | Accept: application/octet-stream ile ikili içerik ve X-Odak-Revision; satır yoksa 404 |
| POST /api/cloud · save, revision 0 | INSERT OR IGNORE; başarılıysa revision 1 |
| POST /api/cloud · save, güncel revision | UPDATE id + revision şartı, yeni revision |
| POST /api/cloud · remove | Firebase kimliğini doğrulayarak sil, ardından bu UID’nin çalışma kaydını ve grup verisini sil; kurduğu grup başka üyeye geçer, üye yoksa kapanır. İki adım doğrulanırsa deleted: true |
| POST /api/cloud · key, transfer veya recovery | Kaldırıldı, 410 |

Okuma/silme JSON ve `format: "packed-v2"` kullanır. Yeni yazma application/octet-stream gövdesi, X-Odak-Format: packed-v2 ve X-Odak-Revision üstbilgileriyle yapılır. Eski 8.3 JSON yazmaları ve ikili yanıt istemeyen okumalar reddedilir; doğrulanmış Bearer, mevcutsa aynı origin/sec-fetch-site şartları, parametreli SQL, no-store/nosniff/no-referrer korunur. 400 geçersiz girdi; 401 token veya eski oturum; 403 yetki/doğrulama; 405 yöntem; 409 revizyon çakışması; 410 eski işlem; 413 boyut; 422 bozuk şifreli kayıt; 426 eski protokol; 429 sağlayıcı kotası/geçici sınır + varsa Retry-After; 503 geçici hata veya eksik/yanlış anahtar.

### Kapasite

- Hesap başına azami **1.800.000 bayt (1,8 MB) sıkıştırılmış ikili veri**; yeni ikili yazma gövdesi azami 1.800.000 bayt, okuma/silme JSON gövdesi azami 4.096 bayt. D1 aktif BLOB üst sınırı şifreleme dahil 1.800.030 bayttır. Ayrı sunucu yedek satırı yoktur. D1 satır üst sınırının altında pay bırakılır. Sabit alan ayrılmaz; verinin gerçek boyutu kullanılır. Sıkıştırma kazancı içeriğe göre değişir.
- Görünür sayfada tek canlı bağlantı; veri değişmiyorsa periyodik API isteği veya D1 yoklaması yok. Bağlantı açılışında Firebase doğrulaması, tek revizyon sorgusu. Başarılı D1 yazımı sonrası ayrı DO Worker yalnız revizyon bildirir; bağlı diğer cihazlar gerekirse güncel veriyi okur. Kendi yazdığı revizyon tekrar okunmaz. Açık düzenleyici ve bekleyen yazmalar sırasında eşitleme ertelenir. Arka planda soket kapanır, tekrar açılışta güncel revizyon kontrol edilir. Kronometre için saniyelik çağrı yok; başlatma/durdurma ve oturum bilgisi değişikliklerinde mevcut kayıt işlemleri korunur. 8.6.3 ile uygulama hız sınırı kaldırıldı; eski odak_rate tablosu ve rate-cleanup işareti ilk sağlık kontrolünde silinir. Normal okuma ve bağlantı D1 yazmaz; kayıt tek çalışma satırı yazar. Cloudflare sağlayıcı kotaları sürer. Kötüye kullanımda ortak günlük kota tükenebilir. Kullanıcı çalışma satırı dışında yalnız eski biçim geçiş işaretleri ve anahtar doğrulama özeti korunur; bunlar kullanıcı kullanım sayacı değildir.
- Gerçek ücretsiz plan kapasitesi, trafik ve büyük veride CPU süresi ayrıca ölçülmeli. BLOB ve doğrudan ikili aktarım Base64 depolama/ağ ek yükünü kaldırır (Base64 gövdesine göre yaklaşık %25 daha az ağ verisi); tüm hesap durumu revizyon başına hâlâ tek satırdır.

## Otomatik eşitleme

1. `save()` değişikliği dirty olarak işaretler; ortak temel görüntü, revizyon, güncel yerel görüntü, yazma kimliği ve zaman sıkıştırılmış taslakta tutulur. Benzersiz anahtar: `odak.pending.v2.<hesap özeti>.<rastgele kimlik>`.
2. Yeni taslak başarılı saklanmadan önce eski taslak silinmez. Yazma yerel saklama girişimini bekler, sonraki değişiklikler ağ isteğinden bağımsız sıraya girer. Yalnız onaylanmış revizyona ait taslaklar temizlenir.
3. Revizyon eşleşmezse 409. İstemci son bulut durumunu okuyarak temel/yerel/bulut üçlü birleştirme yapar. Normal çakışmada kullanıcıya cihaz veya bulut seçtirilmez.
4. Bağımsız eklemeler/alan değişiklikleri korunur; aynı alandaki uyumsuz değişiklikte kabul edilmiş bulut değeri öncelikli. Mevcut kaydın silinmesi eski düzenlemeyle geri gelmez. İlişkili alanlar tutarlı grup, test ve tarih işaretleri bağımsız, aynı kronometre koşusu gün bazında tekilleştirilir.
5. Açık düzenleyici varsa sorunlu birleştirme kapanana kadar ertelenebilir. 409 sınırlı tekrar ve sonraki otomatik retry; hata durumunda yerel sıkıştırılmış kopya korunur.
6. Yeniden açılışta aynı hesabın birden çok taslağı ortak temel üzerinden birleştirilir. `_syncReceipts` son 64 yazma kimliğini saklar; kayıp yanıtın eski veriyi tekrar yazma olasılığını azaltır, daha eski veya kimliksiz eski istemciler için kesin garanti değildir.
7. Hesap değişiminde eski istek sonucu yeni hesaba uygulanmaz. Bozuk taslak ya da silinmiş bulut hesabı mevcut bekleyen verinin üzerine otomatik yeni hesap açılmasına neden olmamalıdır.

## Güvenilen cihaz ve yerel-öncelikli açılış

- Kişisel cihazda oturumu açık tutma seçimi ile, ya da eski kalıcı Firebase oturumunun ilk başarılı çevrimiçi açılışında, son onaylı sıkıştırılmış görüntü `odak-offline-v2` IndexedDB'de saklanır. `odak.offline.access.v2` UID ve rastgele cihaz kayıt kimliği taşır. Bu modül parola veya Firebase token saklamaz. Firebase kendi oturum kalıcılığını yönetir; geçişte sabit SDK depolama anahtarının yalnız varlığı incelenir.
- Ağ var görünüyor olsa bile 22 Aralık 2026 sürümünden itibaren geçerli yerel kayıt önce açılır; Firebase/bulut arkada çalışır. Eksik/bozuk kayıt veya bilinen farklı/doğrulanmamış kullanıcıyla yerel açılış yapılmaz. Cihaz okuması 2,5 s, token yenilemesi 10 s, API fetch 15 s ile sınırlandırılmıştır.
- Geçerli kullanıcı ve doğrulanmış server read olmadan çevrimdışı bekleyen yazma gönderilmez. Yeni bağlantıda bulutta silinmiş veya erişimi reddedilen hesabın yerel verisi otomatik yeniden oluşturulmaz. Aynı tarayıcı profilinin fiziksel erişimi cihaz kilidi ile korunmalıdır.
- Çıkış cihaz erişimini derhal iptal eder ve yerel kopyanın silinmesini başlatır. İnternetsiz çıkış işareti sonraki Firebase çıkışına kadar eski yerel erişimi engeller. Bekleyen sıkıştırılmış taslaklar aynı hesapla yeniden girişe kadar korunur.
- Hesap silmede Worker yakın zamanda giriş yapılmış doğrulanmış Firebase tokenıyla resmi accounts:delete uç noktasına gider. Firebase başarı veya açık USER_NOT_FOUND dönmeden çalışma kayıtları silinmez. Sonra ilgili UID'nin tüm revizyonu silinir; D1 geçici hata verirse üç kez denenir ve istemci geçici yanıtta aynı tokenla bir kez daha dener. İşlem iki sağlayıcıda atomik değildir; kalıcı D1 kesintisinde kimlik silinmiş ancak veri temizliği bekliyor olabilir, başarı gösterilmez. Token geçerliyken tekrar deneyebilir; tüm denemeler başarısızsa yetkili yönetim temizliği gerekir. Yeni hesap satırı oluşturmadan önce Firebase accounts:lookup ile UID varlığı doğrulanır; silinmiş kimlik eski tokenla yeni satır oluşturamaz. Mevcut normal okuma/güncelleme için ek Firebase isteği yoktur.
- Yerel depolama dolu/kapalı veya yerel kayıt tamamlanmamışsa kapanış uyarısı verilir, çevrimiçi bulut yazması yine denenebilir. Tarayıcı verisinin silinmesi veya tahliye edilmesi, ani kapanma ve cihaz kaybı yerel taslağı kaybettirebilir. D1 yedeği değildir. API ve hesap verileri Service Worker cache'ine yazılmaz.

## Mantıksal durum v3

| Alan | İçerik |
| --- | --- |
| v, theme, name | Şema, tema, görünen ad |
| track, lang, program, university, rank, goal, examDay, goalLog | Profil, hedef, uyumluluk ve hedef geçmişi |
| obp, placed | İsteğe bağlı; OBP (250–500, en çok iki ondalık) ve geçen yıl bir bölüme yerleşme |
| timer | s ders kodu, start epoch ms, parts zaman aralıkları; saatli denemede exam |
| sessions | id, s, d, ms; varsa spans, timerRun, src/bookId/worked, sources, subjects; saatli denemede exam (görünen ad) |
| tasks | id, s, d, name, min, done, review, src ve isteğe bağlı description, bookId, lineId, lineLabel, picks, repeat, monthDay, routine, routineId, prevId, nextId, spawnSig |
| topics | id, s, d, name, checks, isteğe bağlı reviewDates, link ve kaynak bağlantısı |
| books | id, s, name, unit, total, n, outline, varsa legacyOrder |
| tests | id, d, name, type, rows (doğru/yanlış), isteğe bağlı part, own, miss ve spent, eski weak/lang |
| examsSolved | İsteğe bağlı; süresi kaydedilmiş, sonucu bekleyen denemeler: `{id, d, type, lang?, part?, own?, spent}` |
| examGoals | İsteğe bağlı; sınav türüne göre hedef net, örneğin `{TYT:95}` |
| examKits | İsteğe bağlı; öğrencinin deneme türleri, kimliğe göre `{name, parts, topics?, counts?}` |
| _syncReceipts | Son 64 yazma kimliği; eski kayıtta olmayabilir |
| archive | Eski şema/başlangıç verisi; kullanıcı ekranından geri yüklenmez |

Görevlerin `picks[].checked` listesi yalnız o görevde tamamlanmış birim numaralarını tutar. Eski tamamlanmış görevde eksik liste tüm seçimlerin işaretli olduğu anlamına gelir. Birleşim her test için ayrı yapılır. Kaynak satırında isteğe bağlı `taskMarks`, yalnız görevden eklenen `marks` alt kümesidir. Elle değişen işaretler bu kümeden çıkar. `sourceApplied` ile 8.8.0 sürümündeki açık test işaretleri bir kez uygulanır. Yalnızca toplu bitirilmiş eski görevlerden işaret üretilmez.

Hazır branş denemesi tam sınavın `type` ve `rows` yapısını korur, çözülen satırların numaralarını `part` içinde tutar; diğer satırlar sıfırdır. Böylece bu alanı bilmeyen eski istemci sürümü kaydı geçerli sayar. Öğrencinin oluşturduğu türdeki deneme `own` içinde kendi sonucunu taşır: `{id, name, parts:[[ders, soru]], rows, topics?, counts?}`; `topics` yalnız konu eklenen dersleri `{ders: [konu adları]}`, `counts` aynı sırayla konuların soru sayılarını tutar ve toplamı dersin soru sayısına eşittir; `rows` alanı aynı nedenle sıfırdır. `miss` kaybedilen soruların konularıdır: `{s, name, n, why?}`; `why` nedenlerin sayısıdır (`b` bilmiyordum, `h` hata yaptım, `y` yetişmedi) ve toplamı `n` değerini aşmaz. `spent` saatli denemede blokların milisaniyesidir, anahtar bloğun ilk dersidir. `type`, `lang`, `rows`, `part`, `own` ve `miss` cihazlar arasında tek grup olarak, `examGoals` ve `examKits` anahtar bazında birleşir. Sunucu şeması ve API değişmez.

Saatli deneme `timer.exam` içinde `{type, min, lang?, part?, own?}` olarak durur; `parts` ve `s` çözülen bloğun ilk dersini gösterir. Bozuk `exam` yok sayılır, süre sıradan oturum olarak kalır. Bitince oturum yazılır, deneme `examsSolved` listesine girer ve sonuç kaydedilince aynı kimlikle `tests` içine taşınır. Bu alanları bilmeyen eski istemci onları silmeden taşır; süren denemeyi bitirirse sıradan oturum kaydeder.

Görev açıklaması `description` alanında saklanır ve test seçiminden bağımsız birleştirilir. Boş metin açıklamanın kaldırıldığını gösterir. Alan yoksa eski `name` değeri kaynak adından farklı olduğunda açıklama olarak okunur.

Deneme sonuçlarında isteğe bağlı `bookId` ve `src` bir arada birleştirilir. Kaynak kaldırılırsa kayıtlı ad saklanır. Eski sonuçlara ilişki atanmaz.

9.8.0 rutin şablonunda isteğe bağlı `days` haftanın seçili günlerini (Pazartesi 0, Pazar 6, artan ve benzersiz) tutar. `repeat=week` ile kullanılır. `until` dahil son çalışma günüdür. Eksik veya null değer eski davranışı korur. Yeni gün kaydına bu alanlar kopyalanmaz. Aynı rutin iki cihazda düzenlenirse d, repeat, monthDay, days ve until birlikte birleştirilir. İki taraf takvimi değiştirdiğinde buluttaki takvim önceliklidir. Eski istemciler yeni sınırları uygulayamayabilir. Cihazların güncel sürüme geçmesi önemlidir.

Görevlerde `min=0` hedef süre girilmediğini belirtir. `picks` içindeki bölüm kimliği ve numaralara ek olarak yeni seçimlerde bölüm adı, birim ve tek öğe bilgisi saklanır. Aynı kitaptaki testler cihazlar arasında bölüm ve test numarasına göre birleştirilir. Kitap değişirse bağlantılar birlikte ele alınır. `monthDay` aylık yinelemenin gününü korur. Rutin tanımı `routine:true` ve sıklık bilgisini taşır. Günlük görünüm başlangıç tarihi ve sıklığa göre hesaplanır; yalnız etkileşimde `routineId` taşıyan günlük kayıt yaratılır. Rutin ve tarih çiftinden sabit kimlik üretilir. Aynı gün iki cihazda oluşan kayıtlar ortak boş başlangıç üzerinden birleştirilir. Eski yineleme zincirleri geçişte korunur, geçmiş kayıtlar günlük rutine bağlanır. Takvim normal görevleri sayar; rutin tanımları ve günlük kayıtları bu sayının dışındadır. Eski kayıtlarda bu alanlar gerekmez.

- Tarih ve saat birimleri [ARCHITECTURE.md](ARCHITECTURE.md) içinde. Ders indekslerini değiştirme; v1/v2/v3 ve eski geometri kimliği 27 → 2 dönüşümü korunur.
- `outline` satırları id/name/chapter/total/n, flat/single/alone ve isteğe bağlı marks; numaralar benzersiz, toplam alt satırlardan hesaplanır. `sources`: s, bookId, src, worked, ms; toplam oturumun ms değerine eşit.
- Legacy tekrar: başlangıç d + 1/7/14/28 gün, checks ile eşlenir. Yeni/düzenlenen tekrarlar sıralı benzersiz reviewDates ve aynı uzunlukta checks taşır. Tarih bazında birleşir, silinen tarih eski değişiklikle geri gelmez. Eşzamanlı silmeler boş geçersiz plan oluşturacaksa kabul edilmiş bulut planı korunur.
- `upgrade()` mevcut durumu normalize eder. Şema değişikliğinde seed/upgrade/normalizeBook/merge/testleri beraber gözden geçir; eski `valid()` mevcut bulut okuma akışında çağrılmıyor. Kullanıcıya JSON içe/dışa aktarma yok.

## Açık teknik riskler

Ürün şeması istemcide çözülür; Worker paket başlığını ve boyutunu ve revizyonu denetler, iç JSON'u ayrıntılı doğrulamaz. XSS/erişim güvenliği, dağıtık API kötüye kullanımı, gerçek CPU ve kota ölçümleri, çoklu cihaz, gerçek iOS/Android depolama ve felaket kurtarma denemesi ayrı inceleme gerektirir. Bağımsız kapsamlı üçüncü taraf güvenlik incelemesi doğrulanmış değildir. Plan [ROADMAP.md](ROADMAP.md), kurtarma [BACKUP.md](BACKUP.md).
