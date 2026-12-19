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
- Kod kaybını telafi eden e-posta veya parola sıfırlama yoktur. JSON yedeği ayrı yeni hesapta kullanılabilir. Bu yapı güvenlik denetiminden geçmiş bir ürün iddiası değildir.

## API sözleşmesi

| İşlem | İstek | Sonuç |
| --- | --- | --- |
| Sağlık | GET /api/health | ready, version, transfer alanları |
| Okuma | POST /api/cloud, action read | revision ve content; yoksa 404 |
| Oluşturma | action save, revision 0, content | INSERT OR IGNORE; başarırsa revision 1 |
| Güncelleme | action save, güncel revision, content | UPDATE WHERE id/revision; revizyon +1 |
| Silme | action remove, pozitif güncel revision | Yalnız eşleşen satır |
| Taşıma | action transfer, yeni hesap | Sabit eski origin'den şifreli kayıt; yeni hesap mevcutsa 409 |

POST isteğinde content-type application/json ve 64 küçük hex karakterli X-Odak-Key gerekir. Origin mevcutsa aynı origin olmalı, sec-fetch-site varsa same-origin olmalı. Bu kontroller tarayıcı kökeni ve istek biçimini denetler; gerçek hesap koruması erişim anahtarına dayanır. 950.000 bayt üstü body 413, şifreli içerik sınırı 940.000 karakter (Base64 biçimi), geçersiz veri 400, yetkisiz biçim 403, yanlış yöntem 405, çakışma 409, kapalı transfer 410, eski servis problemi 502, Worker iç hatası 503. Cache-Control no-store, nosniff, no-referrer. Prepared sorgular .bind() kullanır.

Oturum güncellemesi karşılaştır-ve-yaz şeklindedir. İlk revizyonun başka cihazda kullanılmış olması veya mevcut revizyonun değişmesi durumunda ikinci yazma başarısız olur. İstemci dirty ve revision bilgisiyle yazmaları sıraya koyar. Açık dialog/dirty/yazma durumunda pull yapılmaz. Görünür sayfada beş dakikada bir yoklama ve tekrar çevrimiçi olma veya sekmenin görünür hale gelmesi okuma/yazma fırsatı verir. Kullanıcı değişiklikleri yine anında yazılmaya çalışır. Çakışmada kullanıcı yerel kopyayı yedekleyip sunucudan güncel hesabı açabilir. Birleştirme otomatik değildir.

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
| archive | Eski starter kayıtları veya eski hedeflerin geri getirme arşivi (isteğe bağlı) |

outline satırları id, name, chapter, total, n, flat/single/alone tür işaretleri ve isteğe bağlı marks dizisi taşır. Toplam ve tamamlanan miktarı yeniden hesaplanır; numaralar benzersiz olmalıdır. Oturum sources içinde s, bookId, src, worked ve ms bulunur; süre toplamı satır ms ile eşit kalır. Gerçek saat bilinmeyen oturumlarda spans olmayabilir. Kaydedilen kullanıcı durumunun tamamı tek JSON'dur, bağımsız ilişkisel tablolar değildir.

valid() yedek ve aktarım doğrulama fonksiyonudur; seed(), upgrade() ve normalizeBook() değişiklikleri beraber düşünülür. v1 kayıtlarının değiştirilmemiş örneklerini parmak izi ile arşivleyen migrasyon vardır; v2/v3 ve eski geometri id 27 → 2 uyumluluğu korunur. Kullanıcı tarafından işlenmiş kayıtları örnek veri varsayarak silme.

## Eski hesap aktarımı ve güvenlik sınırları

`ALLOW_TRANSFER` aktarımı yönetir. Mevcut Worker değeri atanmamışsa true kabul eder. Yalnız transfer action sabit önceki ChatGPT Sites uç noktasına okuma gönderir. İstemci decrypt, valid, upgrade ve reseal yapar. revision 0 ile ilk yazımdan sonra içeriği geri okuyup doğrular. Açık eski kronometre, bozuk kayıt, mevcut yeni hesap veya başarısız eski servis durumunda taşıma yapılmaz. Eski kayıt silinmez. İki site arasında sürekli eşitleme yoktur. İstenirse transfer kapatılabilir ve JSON yedek yöntemi kullanılabilir.

Kalan güvenlik konusu olarak tarayıcı XSS koruması, rate limiting/abuse, hassas kodların cihazda saklanması, 940 KB hesap yükü sınırı ve eşzamanlı cihaz davranışı gözden geçirilmelidir. Şu an bağımsız üçüncü taraf güvenlik incelemesi veya ayrı yapılandırılmış saldırı önleme kuralı doğrulanmamıştır. D1 yedekleri ve kaynaklar ayrı tutulmalı. Şifreli veri kopyaları bile özel kabul edilmelidir.
