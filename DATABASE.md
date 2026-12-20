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
| Sağlık | GET /api/health | `ready: true`, `version: "8.2"`, `transfer: false`, `firebaseAuth` (bool) |
| Anahtar türetme | POST /api/cloud, `action: "key"` (yalnız Firebase Bearer) | `HMAC-SHA-256(ODAK_DATA_SECRET, "data:" + uid)` tabanlı 64 hex karakterli istemci şifreleme anahtarı |
| Okuma | POST /api/cloud, action read | revision ve content; yoksa 404 |
| Oluşturma | action save, revision 0, content | INSERT OR IGNORE; başarırsa revision 1 |
| Güncelleme | action save, güncel revision, content | UPDATE WHERE id/revision; revizyon +1 |
| Silme | action remove, pozitif güncel revision | Yalnız eşleşen satır |
| Eski taşıma | action transfer | Desteklenmez; 410 |

POST isteğinde content-type application/json ve doğrulanmış Firebase Bearer ID token gerekir. Origin mevcutsa aynı origin olmalı, sec-fetch-site varsa same-origin olmalı. Bu kontroller tarayıcı kökeni ve istek biçimini denetler; gerçek hesap koruması doğrulanmış Firebase kimliğine dayanır. 950.000 bayt üstü body 413, şifreli içerik sınırı 940.000 karakter (Base64 biçimi), geçersiz veri 400, yetkisiz biçim 403, yanlış yöntem 405, çakışma 409, kaldırılan transfer 410, Worker iç hatası 503. Cache-Control no-store, nosniff, no-referrer. Prepared sorgular .bind() kullanır.

Oturum güncellemesi karşılaştır-ve-yaz şeklindedir. İlk revizyonun başka cihazda kullanılmış olması veya mevcut revizyonun değişmesi durumunda ikinci yazma başarısız olur. Açık dialog/dirty/yazma durumunda pull yapılmaz. Görünür sayfada beş dakikalık yoklama korunur; çevrimiçi olma ve görünürlük tetikleyicileri de eşitlemeyi dener.

### Bekleyen yerel kayıt ve 409 çözümü (V2, paket 1)

- Oturum açıldıktan sonra her save() çağrısında, son bulut revizyonu, temel görüntü ve güncel yerel görüntü AES-GCM ile hesap anahtarı kullanılarak şifrelenir; localStorage'da `odak.pending.v1.<hesap özeti>.<rastgele kimlik>` altında saklanır. Anahtar, token ve şifresiz çalışma verisi bu kuyruğa yazılmaz. Bir sonraki taslak yerel yazma başarılı olmadan önce eski taslak silinmez.
- Sunucu yazma isteği yerel yazma girişimini bekler. Ağ kesilse de yeni değişiklikler bağımsız sıraya alınır; yalnız onaylanan revizyonun taslağı temizlenir. Yanıt kaybolmuş ancak bulut kaydı aynıysa tekrar gönderilmez. Hesap değişiminde eski isteğin sonucu yeni oturuma uygulanmaz.
- Aynı hesapla çevrimiçi yeniden açıldığında bekleyen kayıt bulunur. Birden fazla taslak varsa seçim yapılır; diğer taslaklar korunur. Bozuk/şifresi açılamayan taslak veya bulutta silinmiş hesap otomatik yeni hesapla üzerine yazılmaz. Bu senaryolarda destek gereklidir.
- 409 sonrası kullanıcı Bulut düğmesini seçer; temel/yerel/bulut üçlü karşılaştırması yapılır. Farklı gruplar ve çakışmayan deneme kayıtları güvenli biçimde birleştirilir. Bağımsız, ortak kronometre veya kaynak değişimi olmayan, çakışmayan ek oturumlar da birleştirilebilir. Birbirine bağlı çalışma kayıtları, kaynaklar, görevler, tekrarlar ve kronometre birlikte ele alınır. Aynı grupta belirsiz değişiklik varsa açık sürüm seçimi ve kayıp uyarısı gerekir; seçilmeyen grubun değişiklikleri kaybolabilir. Son yazma yine sunucu revizyon kontrolünden geçer.
- Yerel depolama dolu/kapalıysa veya şifreleme tamamlanmadıysa kapanış uyarısı verilir; çevrimiçi bulut yazması yine denenir. Tarayıcı verilerinin silinmesi, tarayıcının/işletim sisteminin depolamayı tahliye etmesi veya şifreleme bitmeden zorla kapanma halinde taslak korunamayabilir. Yeni giriş ve şifre çözme anahtarının alınması ağ gerektirir. Bu mekanizma D1 yedeği değildir.

PWA service worker yalnızca sabit uygulama kabuğunu sürümlü cache'e alır. API istekleri, kullanıcı verileri ve diğer origin'ler cache dışıdır. Gerçek iOS/Android depolama ve çoklu cihaz senaryoları yayın öncesi ayrıca denenmelidir.

## Şifresi çözülmüş mantıksal durum (v3)

| Alan | Anlam |
| --- | --- |
| v, theme, name | Şema, tema, kullanıcı görünen adı |
| track, lang, program, university, rank, goal, examDay, goalLog | Profil ve hedefler, eski uyumluluk alanları, hedef geçmişi |
| timer | s ders kimliği, start epoch ms, parts tamamlanmış zaman aralıkları |
| sessions | id, s, d, ms, isteğe bağlı spans, src/bookId/worked, çoklu sources |
| tasks | id, s, d, name, min, done, review, isteğe bağlı kaynak/konu bağlantısı |
| topics | id, s, d, name, checks (dört işaret), isteğe bağlı link ve kaynak bağlantısı |
| books | id, s, name, unit, total, n, outline ve varsa legacyOrder |
| tests | id, d, name, type, rows ([doğru, yanlış]), eski weak/lang alanları |
| archive | Eski şemadan dönüştürülmüş starter kayıtları/hedefler. Bulut kaydıyla uyumluluk için korunur; kullanıcı arayüzünde geri yüklenmez. |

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
