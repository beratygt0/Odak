# Odak — veri, hesap ve eşitleme

Mevcut mimari ve protokol. Veri kapasitesi artırma, rate limiting ve temizlik işlemleri [ROADMAP.md](ROADMAP.md) kapsamında bekler; bu belge bunların uygulandığını iddia etmez.

## Veri nerede?

| Sistem | İçerik |
| --- | --- |
| Firebase Authentication | Google/e-posta kimliği, UID, doğrulama ve oturum |
| Cloudflare D1 (`odak-yks-db`, binding `DB`) | Hesaba ait şifreli çalışma durumu ve revizyonu |
| Tarayıcı/PWA IndexedDB | Güvenilen cihazda şifreli son onaylı kayıt, revizyon, çıkarılamayan CryptoKey |
| localStorage | Cihaz erişim işareti, şifreli bekleyen taslaklar, yerel tercihler |
| Cache Storage | Yalnız sürümlü statik uygulama kabuğu |

Firestore kullanılmaz. D1'de ayrı e-posta, parola veya düz metin ders tablosu yoktur. Hesaba ait ad, hedef ve çalışma kayıtları şifreli JSON durumunun içindedir. Kaynak kodu ve görseller D1'e depolanmaz.

## Fiziksel şema

```sql
CREATE TABLE study (
  id TEXT PRIMARY KEY,
  revision INTEGER NOT NULL,
  content TEXT NOT NULL,
  changed INTEGER NOT NULL
) WITHOUT ROWID;
```

`id = SHA-256("firebase:" + uid)` hex, `revision` ilk kayıtta 1 ve her başarılı yazmada +1, `content` Base64 olarak şifreli durum, `changed` Unix epoch saniye. UID'ye bağlı özet bir hesap satırı oluşturur; ayrı ilişkisel çalışma tabloları yoktur. Şifreli satırlar da özel veri kabul edilir.

## Kimlik doğrulama ve şifreleme

- Firebase ID token, `Authorization: Bearer …` ile gönderilir. Worker Google Secure Token JWKS RSA anahtarları ve Web Crypto ile RS256 imza, kid, iss, aud, sub, exp, iat, auth_time kontrol eder; 30 saniye saat toleransı. JWKS önbelleği sunucu yanıtına göre 5 dakika–6 saatle sınırlıdır. `email_verified === true` şarttır.
- Sunucu `ODAK_DATA_SECRET` kullanarak HMAC-SHA-256("data:" + uid) ile kullanıcı anahtarını türetir ve doğrulanmış hesaba `action: "key"` ile 64 hex karakter olarak verir. Sır değişirse eski kayıtlar açılmayabilir; yedek/taşıma için temel gereksinimdir.
- Tarayıcı AES-GCM ile her şifrelemede yeni 12 bayt IV kullanır. IV + ciphertext + bütünlük etiketi Base64 olur. D1 düz metni tutmaz. Bu, sunucunun anahtarı bilmediği uçtan uca şifreleme değildir; sunucu anahtarı türetebilir.
- Eski 32 karakterli giriş kodu, X-Odak-Key, ChatGPT Sites aktarımı yoktur.
- Geçerli imzanın kontrolü tek başına her istekte Firebase yönetim API'siyle anlık hesap iptali denetimi anlamına gelmez. Yerel çevrimdışı cihaz da ağ yokken uzak hesap değişikliklerini bilemez.

## API sözleşmesi

| İstek | Sonuç |
| --- | --- |
| GET /api/health | ready, version 8.2, sync auto-v2, offline trusted-v1, transfer false, firebaseAuth bool |
| POST /api/cloud · key | Hesaba özgü türetilmiş anahtar |
| POST /api/cloud · read | revision, content; satır yoksa 404 |
| POST /api/cloud · save, revision 0 | INSERT OR IGNORE; başarılıysa revision 1 |
| POST /api/cloud · save, güncel revision | UPDATE id + revision şartıyla; yeni revision |
| POST /api/cloud · remove, pozitif revision | Yalnız eşleşen hesap satırını sil |
| POST /api/cloud · transfer | Kaldırılmış işlem, 410 |

POST application/json, doğrulanmış Bearer ve mevcutsa aynı origin/sec-fetch-site şartlarını kullanır. Veritabanı sorguları parametreli `.bind()`. JSON yanıtı no-store, nosniff, no-referrer. Geçersiz girdi/şifreli biçim 400; hatalı token 401, eksik yetki veya doğrulanmamış e-posta 403, yanlış yöntem 405, revizyon çakışması 409, kaldırılan işlem 410, fazla body 413, geçici sunucu hatası 503. İstemci gerektiğinde token yenileyip 401'i tekrar dener.

### Güncel kapasite ve kota

- Worker toplam istek body üst sınırı **950.000 bayt**. Şifreli Base64 `content` sınırı **940.000 karakter** (ve uygun Base64 biçimi); istemcide de aynı karakter sınırı kontrol edilir. Bu 940 KB ham çalışma JSON'u veya kullanıcı başına ayrılmış fiziksel DB kotası değildir. Base64 kodlaması ve şifreleme ek yükü nedeniyle ham JSON için kapasite daha azdır (teorik yaklaşık 705 KB'den biraz düşük).
- Bir hesap tek satırdır; gerçek kullanılan depolama kayıt boyutuna göre büyür. D1'in toplam kapasitesi, ücretsiz sağlayıcı kotaları ve istek limitleri güncel hesap/plan koşullarına bağlıdır; bu belge bir sağlayıcı kapasite garantisi vermez.
- **2 MB hesabı hedefi henüz uygulanmadı.** Değişiklikte hem istemci hem Worker sınırları, Base64/şifreleme ve sağlayıcı sınırları, performans ve testler birlikte ele alınmalı.
- Görünür sayfada 5 dakikalık yoklama, ayrıca focus/online/görünürlük olayları. Açık dialog/dirty/yazma sırasında normal pull yapılmaz. Kronometre için her saniye API çağrısı gerekmez. Normal koda ayrı bir sunucu rate limiter eklenmiş değil.

## Otomatik eşitleme

1. `save()` değişikliği dirty olarak işaretler; ortak temel görüntü, revizyon, güncel yerel görüntü, yazma kimliği ve zaman şifreli taslakta tutulur. Benzersiz anahtar: `odak.pending.v1.<hesap özeti>.<rastgele kimlik>`.
2. Yeni taslak başarılı saklanmadan önce eski taslak silinmez. Yazma yerel saklama girişimini bekler, sonraki değişiklikler ağ isteğinden bağımsız sıraya girer. Yalnız onaylanmış revizyona ait taslaklar temizlenir.
3. Revizyon eşleşmezse 409. İstemci son bulut durumunu okuyarak temel/yerel/bulut üçlü birleştirme yapar. Normal çakışmada kullanıcıya cihaz veya bulut seçtirilmez.
4. Bağımsız eklemeler/alan değişiklikleri korunur; aynı alandaki uyumsuz değişiklikte kabul edilmiş bulut değeri öncelikli. Mevcut kaydın silinmesi eski düzenlemeyle geri gelmez. İlişkili alanlar tutarlı grup, test ve tarih işaretleri bağımsız, aynı kronometre koşusu gün bazında tekilleştirilir.
5. Açık düzenleyici varsa sorunlu birleştirme kapanana kadar ertelenebilir. 409 sınırlı tekrar ve sonraki otomatik retry; hata durumunda yerel şifreli kopya korunur.
6. Yeniden açılışta aynı hesabın birden çok taslağı ortak temel üzerinden birleştirilir. `_syncReceipts` son 64 yazma kimliğini saklar; kayıp yanıtın eski veriyi tekrar yazma olasılığını azaltır, daha eski veya kimliksiz eski istemciler için kesin garanti değildir.
7. Hesap değişiminde eski istek sonucu yeni hesaba uygulanmaz. Bozuk taslak ya da silinmiş bulut hesabı mevcut bekleyen verinin üzerine otomatik yeni hesap açılmasına neden olmamalıdır.

## Güvenilen cihaz ve yerel-öncelikli açılış

- Kişisel cihazda oturumu açık tutma seçimi ile, ya da eski kalıcı Firebase oturumunun ilk başarılı çevrimiçi açılışında, son onaylı şifreli görüntü `odak-offline-v1` IndexedDB'de saklanır. `odak.offline.access.v1` UID ve rastgele cihaz kayıt kimliği taşır. Bu modül parola veya Firebase token saklamaz. Firebase kendi oturum kalıcılığını yönetir; geçişte sabit SDK depolama anahtarının yalnız varlığı incelenir.
- Ağ var görünüyor olsa bile 22 Aralık 2026 sürümünden itibaren geçerli yerel kayıt önce açılır; Firebase/bulut arkada çalışır. Eksik/bozuk kayıt veya bilinen farklı/doğrulanmamış kullanıcıyla yerel açılış yapılmaz. Cihaz okuması 2,5 s, token yenilemesi 10 s, API fetch 15 s ile sınırlandırılmıştır.
- Geçerli kullanıcı ve doğrulanmış server read olmadan çevrimdışı bekleyen yazma gönderilmez. Yeni bağlantıda bulutta silinmiş veya erişimi reddedilen hesabın yerel verisi otomatik yeniden oluşturulmaz. Aynı tarayıcı profilinin fiziksel erişimi cihaz kilidi ile korunmalıdır.
- Çıkış cihaz erişimini derhal iptal eder ve CryptoKey/kopyanın silinmesini başlatır. İnternetsiz çıkış işareti sonraki Firebase çıkışına kadar eski yerel erişimi engeller. Bekleyen şifreli taslaklar aynı hesapla yeniden girişe kadar korunur.
- Normal hesap silme akışı önce mevcut revizyonlu D1 kaydını, ardından Firebase hesabını silmeyi dener; iki ayrı hizmet olduğundan tek atomik işlem değildir. İşlem kesilirse eksik adım yönetilmelidir. Erken erişim toplu temizliği rutin dağıtım değildir.
- Yerel depolama dolu/kapalı veya şifreleme tamamlanmamışsa kapanış uyarısı verilir, çevrimiçi bulut yazması yine denenebilir. Tarayıcı verisinin silinmesi veya tahliye edilmesi, ani kapanma ve cihaz kaybı yerel taslağı kaybettirebilir. D1 yedeği değildir. API ve hesap verileri Service Worker cache'ine yazılmaz.

## Mantıksal durum v3

| Alan | İçerik |
| --- | --- |
| v, theme, name | Şema, tema, görünen ad |
| track, lang, program, university, rank, goal, examDay, goalLog | Profil, hedef, uyumluluk ve hedef geçmişi |
| timer | s ders kodu, start epoch ms, parts zaman aralıkları |
| sessions | id, s, d, ms; varsa spans, timerRun, src/bookId/worked, sources |
| tasks | id, s, d, name, min, done, review; isteğe bağlı kaynak/konu bağlantısı |
| topics | id, s, d, name, checks, isteğe bağlı reviewDates, link ve kaynak bağlantısı |
| books | id, s, name, unit, total, n, outline, varsa legacyOrder |
| tests | id, d, name, type, rows (doğru/yanlış), eski weak/lang |
| _syncReceipts | Son 64 yazma kimliği; eski kayıtta olmayabilir |
| archive | Eski şema/başlangıç verisi; kullanıcı ekranından geri yüklenmez |

- Tarih ve saat birimleri [ARCHITECTURE.md](ARCHITECTURE.md) içinde. Ders indekslerini değiştirme; v1/v2/v3 ve eski geometri kimliği 27 → 2 dönüşümü korunur.
- `outline` satırları id/name/chapter/total/n, flat/single/alone ve isteğe bağlı marks; numaralar benzersiz, toplam alt satırlardan hesaplanır. `sources`: s, bookId, src, worked, ms; toplam oturumun ms değerine eşit.
- Legacy tekrar: başlangıç d + 1/7/14/28 gün, checks ile eşlenir. Yeni/düzenlenen tekrarlar sıralı benzersiz reviewDates ve aynı uzunlukta checks taşır. Tarih bazında birleşir, silinen tarih eski değişiklikle geri gelmez. Eşzamanlı silmeler boş geçersiz plan oluşturacaksa kabul edilmiş bulut planı korunur.
- `upgrade()` mevcut durumu normalize eder. Şema değişikliğinde seed/upgrade/normalizeBook/merge/testleri beraber gözden geçir; eski `valid()` mevcut bulut okuma akışında çağrılmıyor. Kullanıcıya JSON içe/dışa aktarma yok.

## Açık teknik riskler

Ürün şeması istemcide çözülür; Worker ciphertext biçimini ve revizyonu denetler, iç JSON'u ayrıntılı doğrulamaz. XSS/erişim güvenliği, API kötüye kullanım, hesap limiti, çoklu cihaz, gerçek iOS/Android depolama, D1 felaket kurtarma ve yedek sahipliği ayrı inceleme gerektirir. Bağımsız kapsamlı üçüncü taraf güvenlik incelemesi doğrulanmış değildir. Plan [ROADMAP.md](ROADMAP.md), kurtarma [BACKUP.md](BACKUP.md).
