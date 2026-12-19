# Odak geliştirici rehberi

Bu dosya, geçmiş sohbetlere erişimi olmayan her geliştirici ve yapay zekâ için başlangıç noktasıdır. Odak'ın sahibi ve ürün kararlarını veren kişi Berat'tır. Bu talimatların amacı ürünü anlaşılır ve sürdürülebilir tutmaktır. Kullanıcının güncel istekleri ve gerçek teknik gereklilikler önceliklidir.

## Görevimiz

Türkçe, hızlı, şık ve ücretsiz başlanabilen bir YKS çalışma uygulaması geliştirmek. Kullanıcı kendi verilerine ve kaynak koduna hâkim olmalı. Odak bir öğrenciye ait sabit bir kaynak listesi veya hedef ile sınırlı kalmamalı. Türkiye'deki farklı puan türleri ve çalışma tarzlarına hitap etmeli. Çalışmayı yönetmeye yardımcı olmalı, öğrencinin yerine sınava hazırlık sonuçları hakkında kesin vaatler vermemeli.

## Önce bağlamı oku

1. Bu dosyayı ve README.md'yi oku, ilgili ürün kuralları için PRODUCT.md'ye bak.
2. Gerekirse ARCHITECTURE.md, DESIGN.md, DATABASE.md veya DEPLOYMENT.md içinden yalnız ilgili bölümü oku.
3. Güncel main dalını ve değişecek modülleri incele. Sohbet hafızasını zorunlu varsayma. Çelişki varsa kodu kontrol et ve belgeyi düzelt.
4. İstenen işin kapsamını belirle. Birden fazla düzeltme aynı güncellemeye alınabilir. Gereksiz tüm-depo yeniden okuması, tarayıcı turu, paket kurulumu ve yinelemeli yayınlardan kaçın.
5. Küçük, okunabilir bir değişiklik yap. Kullanıcının mevcut çalışmasını koru. Mümkünse mevcut yardımcıları yeniden kullan.

## Değişmemesi gereken ürün özellikleri

- Yeni öğrenciler kişiye özel örnek görev, test veya kaynaklarla doldurulmuş hesap almamalı.
- Giriş koduyla hesap açma, çoklu cihaz kullanımı ve şifreli bulut eşitlemesi korunmalı. Kullanıcıya yönelik JSON yedekleme, dışa/içe aktarma ve arşivden geri yükleme arayüzü desteklenmez; altyapı düzeyindeki yedekleme/kurtarma süreçleri ayrı tutulur.
- Tek geometri kategorisi TYT/AYT Geometri olmalı. Dersler ve deneme türleri alan seçimiyle doğru filtrelenmeli. Alan değişikliği eski kayıtları otomatik silmemeli.
- Tekrarlar 1, 7, 14 ve 28 gün sonra oluşturulmalı. Tamamlama ve geri alma işaretleri bozulmamalı.
- Kronometre çalışılan gerçek süreyi korumalı. Çoklu kaynaklar için sürelerin toplamı oturumun tam süresine eşit olmalı.
- Seri yeterliliği 60 dakika. Pazartesi başlayan haftada aktif seri için iki otomatik dinlenme günü mantığı korunmalı. Dinlenme günü için öğrenciyi cezalandıran veya utandıran yeni mekanizmalar ekleme.
- Denemelerde net = doğru - yanlış/4. Eski dört alanlı TYT kayıtları geçerli kalmalı.
- Mevcut temalar, ders renkleri ve responsive görünüm korunmalı. Kullanıcının istediği ölçülü tasarım değişikliklerini yap.

## Kod ve veri güvenliği

- Runtime için yapay zekâ aboneliği, ChatGPT kimlik doğrulaması veya ücretli API gerekli kılma. İsteğe bağlı gelecek entegrasyonları ancak ürün sahibi istediğinde değerlendirilir.
- Üretim adresi odak-yks.pages.dev. Üretim Pages projesini veya D1 veritabanını silme, yeniden oluşturma ya da değiştirme gibi kapsam dışı işlemler yapma.
- Giriş kodu, API token, ham kullanıcı yedeği veya D1 dışa aktarımı Git'e, sohbetlere, ekran görüntülerine ya da loglara yazılmaz. GitHub Actions Secrets içinde yalnız ilgili görevin ihtiyacı olan gizli anahtar tutulur.
- Numeric ders kimliklerini değiştirme. Eski deneme şemalarını ve veri sürümlerini düşün. Gereken migrasyonları yerel örnek kopyalarda dene. Geri dönüş yolunu açıkla.
- Kullanıcı HTML metnini interpolate ederken esc() veya güvenli DOM metin API'leri kullan. Sunucu sorgularında prepared statement/bind kalmalı. Şifreleme veya eşzamanlama mantığında değişiklik yapıyorsan ek test yaz.
- Veri kaybına yol açan, ücret doğuran veya yetki kapsamı genişleten işlemler için ürün sahibinin açık yetkisini al. Rutin ve yetkili güncelleme/testi gereksiz yere kullanıcıya bırakma.
- Kullanıcı verisini yapay zekâya vermek gerekmez. Gerçek veri yerine kısa, yapay test verileriyle çalış.

## Test ve yayın

Node 24 ve `npm test` ile yerel testleri çalıştır. İlgili JS sözdizimini kontrol et. Arayüz işlerinde mobil ve masaüstü görünümü, gerekiyorsa klavye ile gezinmeyi dene. Hassas özelliklerde yeni hata senaryoları ekle. Gerçek hesabın kayıtlarıyla deney yapma. Mevcut testler arayüzün bütününü kapsamaz.

Main'e uygulama kodu gönderildiğinde GitHub Actions testleri çalıştırır ve koşullar uygunsa aynı Pages projesini yayımlar. Belgeler tek başına değişiyorsa kod/dosya farkını kontrol et, GitHub Actions'ın desteklediği `[skip ci]` commit notuyla gereksiz yayın yapma. Kullanıcı istediğinde veya gerektiğinde gerçek yayın ve sağlık kontrolünü doğrula. Ayrıntı DEPLOYMENT.md'de.

Teslimden önce değişen dosyaları, test durumunu, varsa commit/PR ve yayın sonucunu dürüstçe bildir. Birinci elden doğrulanmayan bir işlemi başarılı olarak raporlama. Ürün davranışı, mimari veya devralma prosedürü değişirse ilgili belgeyi ve CHANGELOG.md'yi güncelle. README'de olmayan geniş kapsamlı bir planı uygulanmış özellik gibi gösterme.

## Devralan geliştirici için kısa başlangıç isteği

“Odak özel GitHub deposunu aç. Önce AGENTS.md ve README.md'yi oku. Amacımı PRODUCT.md'den, ilgili dosyaları ARCHITECTURE.md'den öğren. Mevcut siteyi, kullanıcı verilerini ve ücretsiz çalışma hedefini koru. İsteğimi mümkün olan en küçük değişiklikle uygula. Test et ve yetkilendirilmiş değişiklikleri yayımla. Sırları talep etme veya ifşa etme. Güncel kodu ve gerçekte yaptığın işlemleri esas al.”
