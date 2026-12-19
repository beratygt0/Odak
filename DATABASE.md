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

Her satır bir hesabın şifreli durumudur. id, türetilmiş erişim anahtarının SHA-256 hash'idir (hex). revision ilk kayıt için 1 ve sonraki başarılı yazmada +1. content Base64 şifreli veri. changed unixepoch saniye olarak kayıt değişim zamanıdır. D1 düz metin ders kayıtlarını, isim veya e-posta tablosunu barındırmaz.

## Şifreleme ve hesap

- Yeni kayıt için 16 rastgele bayt (128 bit) crypto.getRandomValues ile üretilir, 32 hex karakterli giriş kodu olur. Arayüz kodu dörderli gruplar halinde gösterir.
- sync.js derive(), kodun önüne ayrı data: ve access: etiketleri koyup SHA-256 ile veri ve erişim anahtarı türetir. Veri anahtarı AES-GCM için import edilir; erişim anahtarı X-Odak-Key başlığında gönderilir. Sunucu erişim anahtarını bir kez daha SHA-256 ile özetler.
- Her seal işleminde yeni 12 bayt IV. AES-GCM çıktısı IV ardından şifreli metin ve bütünlük etiketi olarak Base64'e kodlanır. Şifre çözme tarayıcıda yapılır.
- Normal kullanımda Worker kullanıcı giriş kodunu ya da şifre çözme anahtarını almaz. Erişim başlığı doğrulanmış güçlü rastgele koddan türemelidir.
- Erişim anahtarı da gizlidir. DB id özetini bilmek tek başına giriş değildir. Erişim anahtarını elde eden kişi şifreli satıra okuma/yazma/silme erişimi kazanabilir. Giriş kodunu bilen kişi şifreyi de çözebilir. Bunların hiçbiri loglanmamalı.
- Cihazda hatırlama seçildiyse kod origin'e bağlı localStorage anahtarı odak-device altında saklanır. Ortak cihazda hatırlatma seçilmemeli. Çıkış yerel kodu kaldırır. Hesap silme mevcut revizyon ile sunucu kaydını siler.
- Safari ve ana ekrana yüklenmiş PWA, tarayıcıya göre ayrı yerel depolama alanları kullanabilir. `odak-device` giriş kodu ve tarayıcı tercihleri uygulamaya otomatik aktarılmaz; öğrenci aynı giriş koduyla yeniden giriş yapabilir. Sunucudaki şifreli hesap ve revizyon değişmez.
- Kod kaybını telafi eden e-posta veya parola sıfırlama yoktur. Kullanıcıya yönelik JSON yedekleme/dışa/içe aktarma yoktur; sistem düzeyindeki D1 yedekleri kullanıcı giriş kodunu sağlamaz. Bu yapı güvenlik denetiminden geçmiş bir ürün iddiası değildir.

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

POST isteğinde content-type application/json ve 64 küçük hex karakterli X-Odak-Key gerekir. Origin mevcutsa aynı origin olmalı, sec-fetch-site varsa same-origin olmalı. Bu kontroller tarayıcı kökeni ve istek biçimini denetler; gerçek hesap koruması erişim anahtarına dayanır. 950.000 bayt üstü body 413, şifreli içerik sınırı 940.000 karakter (Base64 biçimi), geçersiz veri 400, yetkisiz biçim 403, yanlış yöntem 405, çakışma 409, kaldırılan transfer 410, Worker iç hatası 503. Cache-Control no-store, nosniff, no-referrer. Prepared sorgular .bind() kullanır.

Oturum güncellemesi karşılaştır-ve-yaz şeklindedir. İlk revizyonun başka cihazda kullanılmış olması veya mevcut revizyonun değişmesi durumunda ikinci yazma başarısız olur. İstemci dirty ve revision bilgisiyle yazmaları sıraya koyar. Açık dialog/dirty/yazma durumunda pull yapılmaz. Görünür sayfada beş dakikada bir yoklama ve tekrar çevrimiçi olma veya sekmenin görünür hale gelmesi okuma/yazma fırsatı verir. Kullanıcı değişiklikleri yine anında yazılmaya çalışır. Çakışmada otomatik üzerine yazma yapılmaz; yerel değişiklikler bellekte korunur ve eşitleme durur. Kullanıcıya yönelik JSON dışa/içe aktarma kaldırıldığı için uygulama içi birleştirme veya yerel kopya indirme seçeneği yoktur. Sayfa yenilemek bekleyen yerel değişiklikleri kaybettirebilir.

PWA service worker yalnızca sabit uygulama kabuğu varlıklarını sürümlü cache'e alır. `/api/` istekleri, kullanıcı verileri ve diğer origin'ler cache dışıdır. Ana sayfa çevrimdışıyken önbellekteki kabuğa dönebilir; bu çevrimdışı hesap erişimi veya kalıcı çevrimdışı yazma kuyruğu sağlamaz. Mevcut istemcide buluta ulaşamayan değişiklikler sayfa belleğinde bekleyebilir ve sekme kapanır/yenilenirse kaybolabilir. Kalıcı şifreli çevrimdışı kuyruk, kota ve cihaz revizyon çakışmaları ayrı bir geliştirme işidir; `ROADMAP.md` içinde izlenir.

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

## Firebase Authentication (`v2-firebase-auth` dalı)

- **Sunucu doğrulama:** `_worker.js`, `Authorization: Bearer <idToken>` başlığını Google'ın `securetoken@system.gserviceaccount.com` JWKS anahtarlarıyla RS256 imza doğrulamasından geçirir (bağımlılıksız Web Crypto + `Cache-Control` tabanlı JWKS önbelleği). `iss`, `aud`, `sub`, `exp`, `iat`, `auth_time` ve `email_verified === true` kontrolleri zorunludur.
- **Veri izolasyonu:** Firebase hesapları aynı `study` tablosunda `id = SHA-256("firebase:" + uid)` satır kimliğiyle saklanır. Mevcut 32 karakterli giriş kodu hesapları (`id = SHA-256(accessKey)`) etkilenmez ve çakışmaz.
- **Şifreleme farkı:** Eski giriş kodu hesapları uçtan uca sıfır-bilgi (`zero-knowledge`) modeliyle çalışmaya devam eder. Firebase hesapları çoklu cihazda tek Google/e-posta hesabıyla çalışabildiği için şifreleme anahtarı sunucu tarafındaki `ODAK_DATA_SECRET` giziyle `HMAC-SHA-256` üzerinden türetilip istemciye iletilir; D1 tablosunda yine düz metin tutulmaz. `ODAK_DATA_SECRET` yalnızca Cloudflare Pages Secrets içinde saklanır, Git deposuna yazılmaz.
- **Firestore kullanılmaz;** Apple ile giriş şimdilik kapsam dışıdır.

## Güvenlik sınırları

Eski ChatGPT Sites hesabı aktarımı kaldırılmıştır. Eski istekler 410 döner; hiçbir dış sunucuya hesap anahtarı iletilmez. Mevcut şifreli bulut kayıtları ile uyumluluk korunur.

Kalan güvenlik konusu olarak tarayıcı XSS koruması, rate limiting/abuse, hassas kodların cihazda saklanması, 940 KB hesap yükü sınırı ve eşzamanlı cihaz davranışı gözden geçirilmelidir. Şu an bağımsız üçüncü taraf güvenlik incelemesi veya ayrı yapılandırılmış saldırı önleme kuralı doğrulanmamıştır. D1 yedekleri ve kaynaklar ayrı tutulmalı. Şifreli veri kopyaları bile özel kabul edilmelidir.
