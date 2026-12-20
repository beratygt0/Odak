# Odak geliştirici rehberi

Bu dosya, geçmiş sohbetlere erişimi olmayan her geliştirici ve yapay zekâ için başlangıç noktasıdır. Odak'ın sahibi ve ürün kararlarını veren kişi Berat'tır. Bu talimatların amacı ürünü anlaşılır ve sürdürülebilir tutmaktır. Kullanıcının güncel istekleri ve gerçek teknik gereklilikler önceliklidir.

## Görevimiz

Türkçe, hızlı, şık ve ücretsiz başlanabilen bir YKS çalışma uygulaması geliştirmek. Temel ürün felsefesi **yüzeyde sade, derinlikte güçlü** olmaktır. Kullanıcı kendi verilerine ve kaynak koduna hâkim olmalı. Odak bir öğrenciye ait sabit bir kaynak listesi veya hedef ile sınırlı kalmamalı. Türkiye'deki farklı puan türleri ve çalışma tarzlarına hitap etmeli. Çalışmayı yönetmeye yardımcı olmalı, öğrencinin yerine sınava hazırlık sonuçları hakkında kesin vaatler vermemeli.

## Kalıcı çalışma kuralları

1. Geliştirmeye başlamadan önce yalnızca ilgili dokümantasyonu oku; her görevde bütün projeyi gereksiz yere tekrar inceleme.
2. Yalnızca görevle ilgili dosyalar üzerinde çalış; görev kapsamının dışına çıkma.
3. Kota ve token kullanımını verimli yönet; gereksiz tarayıcı turu, paket kurulumu ve yinelemeli yayınlardan kaçın.
4. Önemli mimari ve ürün kararlarında kurucunun (Berat) onayını al; kapsamı belirlenmiş geliştirmelerde küçük teknik kararları bağımsız ver. Aşamaları bütünlüklü geliştir, sonraki aşamalarda önceki sistemleri gerektiği kadar uyumlu hale getir.
5. Her kod değişikliğinde ilgili dokümantasyonu da güncelle.
6. Çalıştırılmamış testleri veya doğrulanmamış işlemleri başarılı olarak raporlama.
7. Erken erişim hazırlığı dahil rutin geliştirmeler main dalında toplanır; otomatik testler başarılı olunca odak-yks.pages.dev adresine yayımlanır. Ayrı test önizlemesi şimdilik kullanılmaz; test dalı ve ortamı gerektiğinde tekrar kullanılmak üzere korunur. Ücretli hizmet veya veritabanı ayarlarını onaysız değiştirme.
8. Yapılan değişiklikleri ve doğrulama sonuçlarını açıkça raporla.
9. Ürün deneyiminde sadelik ve erişim kolaylığı önceliklidir. Gereksiz izin, onay, manuel etkinleştirme ve seçim ekranları ekleme. Otomatik yapılabilen işlemleri güvenli varsayılanlarla arka planda gerçekleştir; hesap güvenliği, gizlilik ve geri döndürülemez işlemler için gerçekten gerekli kontrolleri koru.

## Önce bağlamı oku

1. Bu dosyayı ve README.md'yi oku, ilgili ürün kuralları için PRODUCT.md'ye bak.
2. Gerekirse ARCHITECTURE.md, DESIGN.md, DATABASE.md, DEPLOYMENT.md veya ROADMAP.md içinden yalnız ilgili bölümü oku.
3. Güncel main dalını ve değişecek modülleri incele. Sohbet hafızasını zorunlu varsayma. Çelişki varsa kodu kontrol et ve belgeyi düzelt.
4. Küçük, okunabilir bir değişiklik yap. Kullanıcının mevcut çalışmasını koru. Mümkünse mevcut yardımcıları yeniden kullan.

## Değişmemesi gereken ürün özellikleri

- Yeni öğrenciler kişiye özel örnek görev, test veya kaynaklarla doldurulmuş hesap almamalı.
- Firebase Authentication ile Google/e-posta hesabı, çoklu cihaz kullanımı ve şifreli bulut eşitlemesi korunmalı. Eski giriş kodu sistemi geri getirilmemeli. Kullanıcıya yönelik JSON yedekleme, dışa/içe aktarma ve arşivden geri yükleme arayüzü desteklenmez; altyapı düzeyindeki yedekleme/kurtarma süreçleri ayrı tutulur.
- Tek geometri kategorisi TYT/AYT Geometri olmalı. Dersler ve deneme türleri alan seçimiyle doğru filtrelenmeli. Alan değişikliği eski kayıtları otomatik silmemeli.
- Yeni tekrarlar kullanıcı tarafından takvimden seçilen tarihlere göre oluşturulmalı; sabit aralık veya sayı dayatılmamalı. Eski 1, 7, 14 ve 28 günlük kayıtların tarihleri ve işaretleri korunmalı.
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

Node 24 ve `npm test` ile yerel testleri çalıştır. İlgili JS sözdizimini kontrol et. Berat normal site adresinde ayrı test hesabıyla gerçek kullanıcı olarak arayüzü, mobil/masaüstü deneyimini ve kullanım akışlarını dener; geliştirici otomatik testleri yürütür, gerekiyorsa bir hatayı yeniden üretir ve düzeltir. Gerçek kullanıcı verileriyle deney yapma. Hassas özelliklerde yeni hata senaryoları ekle. Gerçek hesabın kayıtlarıyla deney yapma. Mevcut testler arayüzün bütününü kapsamaz.

Rutin uygulama değişikliklerini main dalına gönder; GitHub Actions testleri geçince normal siteye yayımlar. Kullanıcının gerçek kullanım testinden gelen geri bildirimlerle sonraki sürümleri geliştir. Erken erişimin kamuya duyurulması ayrı ürün kararıdır. Belgeler tek başına değişiyorsa kod/dosya farkını kontrol et, GitHub Actions'ın desteklediği `[skip ci]` commit notuyla gereksiz yayın yapma. Kullanıcı istediğinde veya gerektiğinde gerçek yayın ve sağlık kontrolünü doğrula. Ayrıntı DEPLOYMENT.md'de.

Teslimden önce değişen dosyaları, test durumunu, varsa commit/PR ve yayın sonucunu dürüstçe bildir. Birinci elden doğrulanmayan bir işlemi başarılı olarak raporlama. Ürün davranışı, mimari veya devralma prosedürü değişirse ilgili belgeyi ve CHANGELOG.md'yi güncelle. README'de olmayan geniş kapsamlı bir planı uygulanmış özellik gibi gösterme.

## Devralan geliştirici için kısa başlangıç isteği

“Odak halka açık GitHub deposunu aç. Önce AGENTS.md ve README.md'yi oku. Amacımı PRODUCT.md'den, ilgili dosyaları ARCHITECTURE.md'den, V2 planını ROADMAP.md'den öğren. Mevcut siteyi, kullanıcı verilerini ve ücretsiz çalışma hedefini koru. İsteğimi mümkün olan en küçük değişiklikle uygula. Test et ve yetkilendirilmiş değişiklikleri yayımla. Sırları talep etme veya ifşa etme. Güncel kodu ve gerçekte yaptığın işlemleri esas al.”
