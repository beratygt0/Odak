# Yedekleme, kurtarma ve bağımsız devir

## Üç ayrı yedek gerekir

| Yedek | İçerik | Nerede saklanmalı? |
| --- | --- | --- |
| Kaynak kod | Git deposu, commit geçmişi, dokümanlar | Özel GitHub ve ayrı güvenli cihaz/depolama |
| Kişisel veri | Kullanıcının ayarlardan aldığı JSON ve ayrı sakladığı giriş kodu | Kullanıcıya özel, güvenli depolama |
| Altyapı | D1 şifreli kayıtları, Pages ayarları, binding ve yapılandırma bilgileri | Proje sahibinin güvenli depolaması, Git dışında |

Kaynak kod ZIP dosyası veritabanı yedeği değildir. Kişisel JSON da bütün D1 veritabanını kurtarmaz. GitHub deposunun private olması sırları veya kullanıcı yedeklerini oraya koymayı güvenli yapmaz.

## Kullanıcı yedeği

1. Kronometre çalışıyorsa normal kullanıcı akışıyla bitir veya iptal et. İstenen oturumu kaydet.
2. Ağ bağlantısı varken son eşitlemenin tamamlandığından emin ol.
3. Ayarlar içindeki yedek indirme işleviyle JSON'u indir. Tarihini not et.
4. Dosya açık JSON'dur; çalışma geçmişi ve kişisel bilgiler içerebilir. Ortak cihazda bırakma, herkese açık linkle ya da yapay zekâya göndermeden sakla. Şifreli kişisel depolama tercih et.
5. Giriş kodunu ayrı güvenli yerde sakla. Bu kod hesap için parola niteliğindedir. Kaybolduğunda e-posta ile sıfırlama mekanizması yoktur.

JSON geri yükleme Ayarlar üzerinden yapılır. Mevcut kayıtların üzerine yazabileceği için önce mevcut verinin yeni yedeğini al, doğru dosyayı ve hesabı kontrol et, onayı dikkatle ver. valid/upgrade denetimleri geçerli veriyi kabul eder. Önce ayrı test hesabında sahte veriyle deneme yapmak tercih edilir. Eski hesap kodunu bilmiyorsan geçerli JSON yedeğini yeni hesaba aktarabilirsin; yeni hesabın kodunu ayrıca sakla.

Aynı D1 hesabını iki cihazda kullanmak yedek değildir. Çakışmada yerel veri korunarak dosyaya aktarılmalı, sonra en güncel bulut durumu açılmalı ve farklılıklar bilinçli şekilde ele alınmalıdır. Mevcut kod otomatik birleştirme sunmaz.

## Kaynak yedeği

Yetkili cihazda tam Git klonu veya bare mirror al. ZIP indirmenin sadece seçili dalın dosyalarını kapsadığını ve tam Git geçmişini içermediğini hatırla. Örneğin:

```bash
git clone --mirror https://github.com/beratygt0/odak-yks.git odak-yks-mirror.git
git -C odak-yks-mirror.git fsck --full
```

GitHub erişimini kaybetme olasılığına karşı güvenli ayrı kopya tut. GitHub Actions secret değerleri klonla gelmez; bunlar yeni hedef ortamda güvenli şekilde yeniden tanımlanmalıdır. Bir kaynak yedeğinin restore testi, üretim dalına push yapmadan ayrı bir dizine klonlama ve npm test ile gerçekleştirilmelidir.

## D1 ve altyapı yedeği

D1 canlı üretim tablosunda kullanıcı ciphertext'i bulunur. Şifreli içeriği de özel kabul et. DB export veya Time Travel gibi sağlayıcı özellikleri ve saklama süresi plan/hesap koşullarına göre kontrol edilmelidir. Kaynakta otomatik D1 export veya planlanmış yedek görevi doğrulanmamıştır. Bu belge yedeklerin zaten mevcut olduğunu iddia etmez.

Proje sahibi şu bilgilerin güvenli kaydını tutabilir: Pages proje adı ve adresi, DB adı ve binding, doğru hesap, yetkili GitHub depo ve dal, Actions workflow ayarları, üretim dağıtım kimliği ve çalışan commit. Gerçek token değerini dokümantasyona ekleme.

D1 export için güncel Cloudflare yönergeleri:
- https://developers.cloudflare.com/d1/best-practices/import-export-data/
- https://developers.cloudflare.com/d1/reference/time-travel/

Önerilen politika: önemli yayın/veri değişikliğinden önce yedek, kullanım arttığında düzenli yedek, ayrı güvenli kopya ve aralıklı geri yükleme testi. Süreç, saklama süresi ve erişim yetkisi proje sahibince belirlenir. Yedeklerin silinmiş kullanıcı kayıtlarını içerebileceği unutulmamalıdır; gereksiz süre saklanmamalıdır. Üretim export işlemi için yetki ve doğru veritabanı açıkça doğrulanmalıdır.

## Felaket kurtarma

1. Önce hatayı ve etkilenen bileşeni belirle. Uygulama kodu sorunuysa DB restore gerekmez. Yeni yazmaları durdurma gereği varsa bunun kullanıcıya etkisini değerlendir.
2. Mevcut durumun erişilebilen en son güvenli yedeğini al. Sağlam yedeği hatalı verilerle ezme.
3. Kaynak kodu son çalışan commit'ten kurtar. Testleri yerel çalıştır.
4. Veritabanı kurtarması gerekiyorsa en güncel sağlam export veya sağlayıcı kurtarma noktasını belirle. Önce ayrı geçici D1 ortamında geri yükle ve şema/satır sayısı, sahte hesabın okunması, revizyon ve yeni yazma davranışını kontrol et. Üretim DB'ye import ile otomatik üzerine yazma yapma.
5. Mevcut Pages projesinin DB binding'ini değiştirmek yalnız dikkatle onaylanmış geçişte yapılır. Kullanıcıların mevcut giriş kodları aynı şifreleme ve erişim protokolü korunursa kullanılabilir. Hesap satırlarındaki id, revision, content, changed korunmalıdır.
6. Sağlık kontrolünün yanı sıra kullanıcı akışlarını test et. Canlı adres ve kayıtların erişimi doğrulandığında kesintiyi sonlandır. Sorun sürerse eski binding/sürüm ve kurtarma noktasına dönüş imkânını koru.

## Başka sağlayıcıya veya yapay zekâya devir

- Yeni geliştiriciye önce README ve AGENTS, ardından gerekli belge ve kod dosyalarını ver. Özel GitHub üzerinden izin ver veya güvenli kod ZIP'i paylaş. Üretim sırları ve kullanıcı verisi gerekmez.
- Altyapı taşınacaksa _worker.js içindeki Cloudflare API ve D1 arayüzünü hedef platforma uyarlamak gerekir. İstemci API/şifreleme ve kayıt protokolü korunmalıdır. Bu sağlayıcıya özel adaptasyon geliştirme işidir, hazır otomatik taşıma yoktur.
- Yeni altyapıda ayrı deneme ortamı, şema ve testler kullan. Üretim verilerini aktarırken güvenli iletişim ve depolama kullan, durumu doğrulamadan eski ortamı silme. Sağlayıcıya ait pages.dev adresi başka hosting sağlayıcısında taşınabilir bir özel alan adı değildir; aynı URL için mevcut Pages projesi korunmalıdır.
- ChatGPT konuşma geçmişi veya Plus hesabı çalıştırma bağımlılığı değildir. Eski ChatGPT Sites hesabından transfer ihtiyacı yoksa mevcut uygulama bağımsız çalışır. Kod, belgeler, GitHub/Cloudflare hesapları ve yedekler ile farklı bir geliştirici projeyi sürdürebilir.
- Ücretsiz plan şartları değişebilir; yeni ücret veya hizmet gereksinimi ortaya çıkarsa sahibinin açık kararı alınır.
