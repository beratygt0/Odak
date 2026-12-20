# Veritabanı ve güvenlik

## Bağlantı ve fiziksel şema

Üretimde odak-yks Pages projesinde D1 veritabanı adı odak-yks-db, binding adı DB'dir. Üretim tablo şeması daha önce oluşturulmuş ve test dosyasındaki SQLite uyarlaması ile eşleşir.

```sql
CREATE TABLE study (
  id TEXT PRIMARY KEY,
  revision INTEGER NOT NULL,
  content TEXT NOT NULL,
  changed INTEGER NOT NULL
) WITHOUT ROWID;
```

Her satır bir hesabın şifreli durumudur. id, SHA-256("firebase:" + uid) (hex) değeridir. revision ilk kayıt için 1 ve sonraki başarılı yazmada +1. content Base64 şifreli veri. changed unixepoch saniye olarak kayıt değişim zamanıdır. D1 düz metin ders kayıtlarını, isim veya e-posta tablosunu barındırmaz.

## Şifreleme ve hesap

- Firebase kimliği ve kullanıcıya özgü şifreleme anahtarı aşağıdaki Firebase Authentication bölümünde açıklanmıştır. Eski giriş kodu ve X-Odak-Key kaldırılmıştır.
- Her seal işleminde yeni 12 bayt IV kullanılır. AES-GCM çıktısı IV ardından şifreli metin ve bütünlük etiketi olarak Base64'e kodlanır. Veri şifre çözme işlemi tarayıcıda yapılır. Sunucu, doğrulanmış kullanıcı için anahtarı sunucu sırrından türetir; bu uçtan uca, sunucunun bilmediği anahtarla şifreleme değildir.
- Kullanıcıya yönelik JSON dışa/içe aktarma yoktur; D1 yedekleri ve anahtar türetme sırrı ayrı, güvenli biçimde yönetilir. Safari ile ana ekrandaki PWA farklı depolama alanları kullanabilir.

## API sözleşmesi

| İşlem | İstek | Sonuç |
| --- | --- | --- |
| Sağlık | GET /api/health | `ready: true`, `version: "8.2"`, `sync: "auto-v2"`, `offline: "trusted-v1"`, `transfer: false`, `firebaseAuth` (bool) |
| Anahtar türetme | POST /api/cloud, `action: "key"` (yalnız Firebase Bearer) | `HMAC-SHA-256(ODAK_DATA_SECRET, "data:" + uid)` tabanlı 64 hex karakterli istemci şifreleme anahtarı |
| Okuma | POST /api/cloud, action read | revision ve content; yoksa 404 |
| Oluşturma | action save, revision 0, content | INSERT OR IGNORE; başarırsa revision 1 |
| Güncelleme | action save, güncel revision, content | UPDATE WHERE id/revision; revizyon +1 |
| Silme | action remove, pozitif güncel revision | Yalnız eşleşen satır |
| Eski taşıma | action transfer | Desteklenmez; 410 |

POST isteğinde content-type application/json ve doğrulanmış Firebase Bearer ID token gerekir. Origin mevcutsa aynı origin olmalı, sec-fetch-site varsa same-origin olmalı. Bu kontroller tarayıcı kökeni ve istek biçimini denetler; gerçek hesap koruması doğrulanmış Firebase kimliğine dayanır. 950.000 bayt üstü body 413, şifreli içerik sınırı 940.000 karakter (Base64 biçimi), geçersiz veri 400, yetkisiz biçim 403, yanlış yöntem 405, çakışma 409, kaldırılan transfer 410, Worker iç hatası 503. Cache-Control no-store, nosniff, no-referrer. Prepared sorgular .bind() kullanır.

Oturum güncellemesi karşılaştır-ve-yaz şeklindedir. İlk revizyonun başka cihazda kullanılmış olması veya mevcut revizyonun değişmesi durumunda ikinci yazma başarısız olur. Açık dialog/dirty/yazma durumunda pull yapılmaz. Görünür sayfada beş dakikalık yoklama korunur; çevrimiçi olma, odaklanma ve görünürlük tetikleyicileri de eşitlemeyi dener.

### Bekleyen yerel kayıt ve otomatik 409 çözümü (V2)

- Oturum açıldıktan sonra her save() çağrısında, son bulut revizyonu, temel görüntü ve güncel yerel görüntü AES-GCM ile hesap anahtarı kullanılarak şifrelenir; localStorage'da `odak.pending.v1.<hesap özeti>.<rastgele kimlik>` altında saklanır. Anahtar, token ve şifresiz çalışma verisi bu kuyruğa yazılmaz. Bir sonraki taslak yerel yazma başarılı olmadan önce eski taslak silinmez.
- Sunucu yazma isteği yerel yazma girişimini bekler. Ağ kesilse de yeni değişiklikler bağımsız sıraya alınır; yalnız onaylanan revizyonun taslağı temizlenir. Yanıt kaybolmuş ancak bulut kaydı aynıysa tekrar gönderilmez. Hesap değişiminde eski isteğin sonucu yeni oturuma uygulanmaz.
- Aynı hesapla çevrimiçi yeniden açıldığında bekleyen kayıt bulunur. Birden fazla taslak varsa en yeniden başlayarak ortak temel görüntüler üzerinden ayrı değişiklikler otomatik birleştirilir. Taslaklar ancak sonuç bulutta onaylanınca kaldırılır. Bozuk/şifresi açılamayan taslak veya bulutta silinmiş hesap otomatik yeni hesapla üzerine yazılmaz. Bu senaryolarda destek gereklidir.
- 409 sonrası istemci güncel bulut verisini okuyup otomatik üçlü birleştirme (temel/yerel/bulut) yapar. Görev, tekrar, kaynak, çalışma oturumu ve denemeler kimliklerine göre birleştirilir; farklı kayıt ekleme ve farklı alan değişiklikleri korunur. Aynı alanda iki belirsiz değişiklik varsa önceden kabul edilmiş bulut değeri kazanır; silinmiş mevcut kayıt eski düzenlemeyle geri gelmez. İlişkili alanlar tutarlı bir grup olarak birleşir. Kaynak testleri ve tekrar işaretleri bağımsız olarak birleştirilir. Aynı kronometre koşusundan gelen yeni çalışma kayıtları gün bazında tekilleştirilir. Açık form varsa yeniden birleştirme form kapanana dek ertelenir; 409 tekrarlarında sınırlı yeniden deneme ve daha sonra otomatik retry kullanılır. Kullanıcıdan yerel/bulut seçimi istenmez.
- Şifreli durumdaki isteğe bağlı `_syncReceipts` alanı son 64 yazma kimliğini tutar. Onayı kaybolan aynı taslağın daha yeni bulut değişikliklerini geri almasını engeller; eski istemcilerin/taslakların bu bilgiyi içermediği veya 64 yazmadan eski durumlar için garanti değildir. Aynı alanın eşzamanlı ve uyumsuz düzenlemesinde iki değerin birden saklanması mümkün değildir; kullanıcı saati sıralama için kullanılmaz.
- Yerel depolama dolu/kapalıysa veya şifreleme tamamlanmadıysa kapanış uyarısı verilir; çevrimiçi bulut yazması yine denenir. Tarayıcı verilerinin silinmesi, tarayıcının/işletim sisteminin depolamayı tahliye etmesi veya şifreleme bitmeden zorla kapanma halinde taslak korunamayabilir. Yeni giriş ve ilk cihaz hazırlığı ağ gerektirir; daha önce hazırlanan güvenilen cihaz çevrimdışı açılabilir. Bu mekanizma D1 yedeği değildir.

### Güvenilen cihazda tam çevrimdışı çalışma

- Kullanıcı girişte “Bu cihazda oturumu açık tut” seçerse veya önceki Odak sürümünün kalıcı Firebase oturumu ilk başarılı çevrimiçi açılışında tanınırsa, sunucudan doğrulanmış son çalışma alanının şifreli görüntüsü, revizyonu ve dışa aktarılamayan AES-GCM CryptoKey `odak-offline-v1` IndexedDB veritabanına kaydedilir. LocalStorage'daki `odak.offline.access.v1` işareti yalnız UID ve rastgele cihaz kayıt kimliği taşır. Bu modül parola veya Firebase token saklamaz. Eski kalıcı oturumların geçişinde sabit Firebase SDK sürümünün localStorage veya Firebase IndexedDB’deki depolama anahtarının yalnız varlığı kontrol edilir; geçici oturum veya belirsiz depolama kalıcıya dönüştürülmez. Aynı tarayıcı profilini kullanabilen kişiler zaten açık oturuma erişebilir; şifreleme cihaz kilidinin yerini tutmaz.
- İnternet kapalıyken (veya doğrulanmış ağ hatasında) uygulama yeni bir Firebase oturumu oluşturmaz. Son onaylı kopya ve aynı hesabın şifreli bekleyen taslaklarıyla açılır. Tek taslak tekrar açılışlarda yeniden kopyalanmaz, birden çok taslak başarılı bir yerel birleştirme ardından tek taslak olarak tutulabilir. Bozuk/eksik cihaz kaydı veya farklı hesap için çevrimdışı oturum açılmaz.
- İnternet döndüğünde gerçek Firebase kullanıcı kimliği ve sunucu okuması doğrulanmadan yazma yapılmaz; bulutta silinmiş/erişimi reddedilmiş hesap yerel taslağıyla yeniden yaratılmaz. Çakışmalar önceki otomatik 409 protokolüyle çözülür. Çıkışta cihaz erişim işareti derhal kaldırılır ve kayıtlı anahtar/kopya IndexedDB'den silinmek üzere işleme alınır. Çevrimdışı çıkış Firebase çıkışını sonraki çevrimiçi açılışa bırakır ve o zamana kadar eski yerel erişimi engeller. Bekleyen şifreli taslaklar silinmez; yalnız aynı hesap çevrimiçi tekrar giriş yaparsa kurtarılır.
- Aynı tarayıcıda çalışma verileri başka bir hesapla paylaşılmaz. Çevrimdışı cihaz sunucudaki iptal/silme durumunu internet gelene kadar bilemez; yeniden bağlantıda mutlaka sunucu doğrulaması yapılır. Depolama izni/kotası, tarayıcı tahliyesi veya zorla kapatma durumunda yerel kayıt dayanıklılığı garanti değildir. Kullanıcı verisi ve API yanıtı Service Worker Cache Storage'a yazılmaz; IndexedDB kopyası bulut yedeği değildir.

PWA service worker yalnızca sabit uygulama kabuğunu bütünlük denetimli sürümlü cache'e alır. Çevrimiçi ana sayfa ağ önceliklidir, çevrimdışı durumda doğrulanmış kabuk kullanılır. Yeni sürüm güvenli oturum durumunda otomatik etkinleşir. API istekleri ve diğer origin'ler cache dışıdır. Gerçek iOS/Android depolama ve çoklu cihaz senaryoları ayrıca denenmelidir.

## Şifresi çözülmüş mantıksal durum (v3)

| Alan | Anlam |
| --- | --- |
| v, theme, name | Şema, tema, kullanıcı görünen adı |
| track, lang, program, university, rank, goal, examDay, goalLog | Profil ve hedefler, eski uyumluluk alanları, hedef geçmişi |
| timer | s ders kimliği, start epoch ms, parts tamamlanmış zaman aralıkları |
| sessions | id, s, d, ms, isteğe bağlı spans, timerRun, src/bookId/worked, çoklu sources |
| tasks | id, s, d, name, min, done, review, isteğe bağlı kaynak/konu bağlantısı |
| topics | id, s, d, name, checks (tarihlere karşılık gelen işaretler), isteğe bağlı sıralı reviewDates, isteğe bağlı link ve kaynak bağlantısı |
| books | id, s, name, unit, total, n, outline ve varsa legacyOrder |
| tests | id, d, name, type, rows ([doğru, yanlış]), eski weak/lang alanları |
| _syncReceipts | Son 64 onaylı yazmanın rastgele kimlikleri; eski durumlarda bulunmayabilir. |
| archive | Eski şemadan dönüştürülmüş starter kayıtları/hedefler. Bulut kaydıyla uyumluluk için korunur; kullanıcı arayüzünde geri yüklenmez. |

Eski konu kayıtlarında reviewDates yoktur; checks dizisi başlangıç d + 1, 7, 14 ve 28 güne karşılık gelir. Yeni veya düzenlenen kayıtlar benzersiz ve artan YYYY-MM-DD reviewDates dizisi taşır; checks aynı uzunlukta ve aynı tarihlere karşılık gelir. Üçlü birleştirme tarih anahtarıyla yapılır; bağımsız ekleme/işaretleme birleşir, tarih silinmesi eski değişiklikle geri gelmez. İki cihaz kalan bütün tarihleri birbirinden farklı silerse boş ve geçersiz plan oluşturmamak için kabul edilmiş bulut planı korunur. Eski istemciler yeni serbest tarih planlarını doğru gösteremez; yeni sürüm ağdan güncellenmelidir. D1 fiziksel şeması ve API değişmez.

outline satırları id, name, chapter, total, n, flat/single/alone tür işaretleri ve isteğe bağlı marks dizisi taşır. Toplam ve tamamlanan miktarı yeniden hesaplanır; numaralar benzersiz olmalıdır. Oturum sources içinde s, bookId, src, worked ve ms bulunur; süre toplamı satır ms ile eşit kalır. Gerçek saat bilinmeyen oturumlarda spans olmayabilir. Kaydedilen kullanıcı durumunun tamamı tek JSON'dur, bağımsız ilişkisel tablolar değildir.

upgrade() buluttan okunan veriyi normalize eder; seed() ve normalizeBook() değişiklikleri beraber düşünülür. v1 kayıtlarının değiştirilmemiş örneklerini legacy uyumluluğu için arşivleyen migrasyon vardır; v2/v3 ve eski geometri id 27 → 2 uyumluluğu korunur. Kullanıcıya arşivden geri yükleme arayüzü sunulmaz; bu alanlar mevcut bulut kayıtlarında korunur. Not: `app.js` içindeki `valid()` yardımcısı mevcut bulut okuma akışında çağrılmamaktadır.

## Firebase Authentication (Tek kimlik doğrulama sistemi)

- **Sunucu doğrulama:** `_worker.js`, yalnızca `Authorization: Bearer <idToken>` başlığını kabul eder; Google'ın `securetoken@system.gserviceaccount.com` JWKS anahtarlarıyla RS256 imza doğrulamasından geçirir (bağımlılıksız Web Crypto + `Cache-Control` tabanlı JWKS önbelleği). `iss`, `aud`, `sub`, `exp`, `iat`, `auth_time` ve `email_verified === true` kontrolleri zorunludur.
- **Veri izolasyonu:** Firebase hesapları aynı `study` tablosunda `id = SHA-256("firebase:" + uid)` satır kimliğiyle saklanır. Eski 32 karakterli giriş kodu ve `X-Odak-Key` doğrulaması tamamen kaldırılmıştır.
- **Şifreleme:** İstemci verileri `AES-GCM` ile şifrelenerek saklanır. Anahtar, sunucu tarafındaki `ODAK_DATA_SECRET` giziyle `HMAC-SHA-256` üzerinden kullanıcıya özel türetilip `action: "key"` ile istemciye iletilir; D1 tablosunda düz metin tutulmaz. `ODAK_DATA_SECRET` yalnızca Cloudflare Pages Secrets içinde saklanır, Git deposuna yazılmaz.
- **Firestore kullanılmaz;** Apple ile giriş şimdilik kapsam dışıdır.

## Güvenlik sınırları

Eski ChatGPT Sites hesabı aktarımı kaldırılmıştır. Eski istekler 410 döner; hiçbir dış sunucuya hesap anahtarı iletilmez. Mevcut şifreli bulut kayıtları ile uyumluluk korunur.

Kalan güvenlik konusu olarak tarayıcı XSS koruması, rate limiting/abuse, hassas kodların cihazda saklanması, 940 KB hesap yükü sınırı ve eşzamanlı cihaz davranışı gözden geçirilmelidir. Şu an bağımsız üçüncü taraf güvenlik incelemesi veya ayrı yapılandırılmış saldırı önleme kuralı doğrulanmamıştır. D1 yedekleri ve kaynaklar ayrı tutulmalı. Şifreli veri kopyaları bile özel kabul edilmelidir.
