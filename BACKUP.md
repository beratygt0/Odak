# Yedekleme, kurtarma ve bağımsız devir

## Ayrı tutulması gereken varlıklar

| Yedek | İçerik | Nerede saklanmalı? |
| --- | --- | --- |
| Kaynak kod | Git deposu, commit geçmişi, dokümanlar | Halka açık GitHub ve ayrı güvenli cihaz/depolama |
| Sistem verisi | D1'deki şifreli kullanıcı kayıtları ve sağlayıcı kurtarma noktaları | Proje sahibinin yetkili Cloudflare hesabı |
| Altyapı | Pages ayarları, binding ve yapılandırma bilgileri | Proje sahibinin güvenli depolaması, Git dışında |

Kaynak kod ZIP dosyası veritabanı yedeği değildir. Uygulama artık kullanıcıya JSON indirme/yükleme, dışa/içe aktarma veya arşivden geri yükleme sunmaz. Normal erişim şifreli bulut kaydı ve giriş koduyla sağlanır. Cloudflare D1 yedeği kullanıcı giriş kodunu saklamaz veya kurtarmaz. Depo halka açık olduğundan sırlar veya D1 verisi kesinlikle Git'e eklenmemelidir.

## Kullanıcı verisi ve çakışma davranışı

Giriş kodu hesap erişimi için gereklidir; kod kaybolduğunda e-posta ile sıfırlama yoktur. Kod kullanıcı tarafından güvenli, ayrı bir yerde saklanmalıdır. Safari ve yüklenmiş PWA cihazda farklı depolama kullanabilir; aynı kodla tekrar giriş yapılır.

Çakışan revizyon otomatik olarak üzerine yazılmaz. Çakışma durumunda yerel düzenlemeler bellekte korunur ve eşitleme durur. Kullanıcıya yönelik dışa aktarma olmadığı için yerel kopya uygulama içinden indirilemez; sayfa yenilemek bekleyen değişiklikleri kaybettirebilir. Buluttaki mevcut kayıt değişmeden kalır.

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

- Yeni geliştiriciye önce README ve AGENTS, ardından gerekli belge ve kod dosyalarını ver. Halka açık GitHub üzerinden erişim veya güvenli kod ZIP'i paylaş. Üretim sırları ve kullanıcı verisi gerekmez.
- Altyapı taşınacaksa _worker.js içindeki Cloudflare API ve D1 arayüzünü hedef platforma uyarlamak gerekir. İstemci API/şifreleme ve kayıt protokolü korunmalıdır. Bu sağlayıcıya özel adaptasyon geliştirme işidir, hazır otomatik taşıma yoktur.
- Yeni altyapıda ayrı deneme ortamı, şema ve testler kullan. Üretim verilerini aktarırken güvenli iletişim ve depolama kullan, durumu doğrulamadan eski ortamı silme. Sağlayıcıya ait pages.dev adresi başka hosting sağlayıcısında taşınabilir bir özel alan adı değildir; aynı URL için mevcut Pages projesi korunmalıdır.
- ChatGPT konuşma geçmişi veya Plus hesabı çalıştırma bağımlılığı değildir. Eski ChatGPT Sites aktarımı kaldırıldı; mevcut uygulama tamamen bağımsız çalışır. Kod, belgeler, GitHub/Cloudflare hesapları ve yedekler ile farklı bir geliştirici projeyi sürdürebilir.
- Ücretsiz plan şartları değişebilir; yeni ücret veya hizmet gereksinimi ortaya çıkarsa sahibinin açık kararı alınır.
