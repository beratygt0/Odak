# Odak — yedekleme, kurtarma ve bağımsız devir

Amaç kaynak kodunu ve hesap verisini koruyarak herhangi bir geliştirici veya araçla projeyi sürdürebilmek. Bu belge kurtarma planıdır. 8.5 hesap bazlı otomatik checkpoint içerir; sağlayıcı çapında ayrı yedek ve felaket kurtarma denemesi bununla aynı değildir.

## Ayrı varlıklar

| Varlık | İçerik | Saklama |
| --- | --- | --- |
| Kaynak kod | Git geçmişi, dokümanlar, uygulama varlıkları | GitHub ve ayrı güvenli klon |
| D1 verisi | study tablosu, id/revision/content/changed | Yetkili Cloudflare hesabı, güvenli sistem yedeği |
| Firebase kimlikleri | Kullanıcı UID ve kimlik sistemi | Mevcut Firebase projesi, yetkili yönetim ve kurtarma planı |
| Altyapı yapılandırması | Pages projesi, binding, Firebase proje kimliği, deploy ayarları | Özel güvenli kayıt |
| Sırlar | Dağıtım ve hesap yönetimi erişimi | Proje sahibinin yetkili secret yönetimi, Git dışında |

GitHub ZIP'i hesap verisi yedeği değildir. D1 dışa aktarımı Firebase kimlik yedeği değildir. 8.5 ikili kayıtlar uygulama katmanında hesap anahtarıyla şifrelenir. Erişim, UID eşlemesi ve anahtarlar korunmalıdır. Tarihsel şifreli yedekler eski sırra bağlıdır ve onaylı sıfırlamadan sonra üretime geri yüklenmemelidir. Sırları asla bu public depoya, sohbetlere veya iş çıktısına yazma.

## Kullanıcı verisi ve kurtarılabilirlik

Normal kullanıcı aynı Firebase Google/e-posta hesabıyla giriş yapar; şifre sıfırlama desteklenir. Eski giriş kodu sistemi yok. Birden fazla cihaz otomatik eşitlenir: sıkıştırılmış taslaklar ağ kesintisinde yerelde korunur, yeniden açılışta aynı hesapla birleşir. Yerel/ bulut sürümü seçtirme yok. Yerel kopya zarar görürse mevcut bulut kaydı esas alınabilir; henüz buluta ulaşmamış taslağın kaybolma olasılığı vardır.

Safari ve PWA ayrı cihaz depolama alanları kullanabilir. Tarayıcı verisini silmek yerel bekleyen taslak ve çevrimdışı kopyayı silebilir; hata durumunda ilk çözüm olarak veri temizleme önerilmez. IndexedDB/pending kayıtları ayrı sistem yedeği değildir. Kullanıcıya yönelik JSON indirme, içe aktarma ve eski arşiv geri yükleme kapsam dışıdır. Hesabım → Veri kurtarma, yalnız kendi şifreli checkpoint kaydını (tarihiyle) onaylı olarak geri getirir. Bozuk bulut kaydı açılırken kurtarma ekranı sunulur. Ayrıntılı eşitleme sözleşmesi [DATABASE.md](DATABASE.md).

## Anahtar kurtarma ve rotasyonu

- Üretim Cloudflare Pages Secret `ODAK_DATA_KEY_1` yeni rastgele 256 bit anahtardır. Sahibinin açık onayıyla aynı değer `ODAK_DATA_KEY_1_RECOVERY` isimli GitHub Actions Secret olarak ayrıca saklanmıştır. GitHub koduna, rutin workflow girdisine, istemciye veya loglara girmez.
- Anahtar kaybolduğunda aynı sürüme yeni rastgele anahtar atama: D1 doğrulama özeti bunu reddeder. Yetkili yönetici tarafından kontrollü tek seferlik main Actions işiyle onaylı yedek Secret, değeri yazdırmadan, stdin üzerinden Wrangler Pages Secret olarak geri konabilir; yalnız üretim ortamı ve doğru proje. İş sonrası geçici workflow kaldırılır. Bu felaket prosedürü gerçek anahtar üzerinde henüz çalıştırılmamıştır.
- Rotasyonda yeni `ODAK_DATA_KEY_2` Secret ve güvenli eş yedeği oluştur, `ODAK_DATA_KEY_VERSION=2` ile yeni yazmaları seç; eski anahtarı tut. Sürüm 1 okumaları ve sürüm 2 yeni yazmaları birlikte desteklenir. Eski anahtar ancak aktif kayıtlar, kurtarma kopyaları ve gerekli sağlayıcı yedeklerinin hepsinin durumu doğrulandıktan sonra emekliye ayrılır. Toplu yeniden şifreleme planı ve gerçek rotasyon denemesi ayrı kontrollü görevdir.
- Her iki sır deposuna erişebilen iş akışı yöneticilerine güven gerekir; D1 tek başına sızdığında Secret'a erişim verilmez. Github yazma yetkilerini sınırlı tut. Eski `ODAK_DATA_SECRET` 8.5 anahtarı değildir; eski şifreli yedeklere ilişkin saklama kararı ayrı değerlendirilir.

## Kaynak kodu yedeği

Yetkili cihazda tam Git klonu veya mirror:

```bash
git clone --mirror https://github.com/beratygt0/Odak.git Odak-mirror.git
git -C Odak-mirror.git fsck --full
```

Mirror tüm Git geçmişi ve ref'leri korumaya yarar; ZIP yalnız seçili dosya/sürümü içerir. Ayrı güvenli kopyadan test amaçlı normal klon oluştur, Node 24 ile npm test çalıştır ve üretim dalına gönderme. GitHub Actions secret değerleri klona gelmez.

## Sistem yedekleri

D1 export/Time Travel kullanılabilirliği ve saklama süresi mevcut sağlayıcı planına göre doğrulanmalıdır. Hesap bazlı şifreli 6 saatlik checkpoint kaynakta ve sentetik testlerde uygulanmıştır. Ayrı sağlayıcı D1 export veya tam veritabanı geri yükleme denemesi yapılmadı. Firebase UID'lerinin korunması ve güvenli kimlik sağlayıcı kurtarma planı ayrı değerlendirilir; D1 geri yüklemek tek başına silinen Firebase hesabını geri getirmez.

Öneri: önemli veri değişikliği öncesinde yetkili güvenli yedek; kullanım arttığında düzenli, sınırlı saklama ve deneme geri yüklemesi. Gerçek sıklık/saklama süresi ve erişim yetkileri henüz kararlaştırılmadı. Sıkıştırılmış veri özel kabul edilir. Silinmiş hesapların yedeklerde kalabileceğini unutma ve gereksiz süre saklama.

Cloudflare resmi referansları:
- https://developers.cloudflare.com/d1/best-practices/import-export-data/
- https://developers.cloudflare.com/d1/reference/time-travel/

## Felaket kurtarma kontrol listesi

1. Etkilenen bileşeni teşhis et: kod/PWA önbelleği, Firebase kimlik, D1 erişimi, kayıp sır veya veri sorunu. Kod hatasında otomatik DB restore yapma.
2. Mevcut hatalı durumu, erişilebilir son sağlam yedeği ve çalışan commit'i ayrı tut; sağlam yedeğin üzerine yazma. Gerekiyorsa yeni yazmaları durdurmanın etkisini değerlendir.
3. Kod için önceki çalışan commit ve veri uyumluluğuyla test et; [DEPLOYMENT.md](DEPLOYMENT.md) rollback sürecini kullan.
4. Veri kurtarma gerekliyse ayrı geçici D1 ortamında şema/revizyon/satır sayısı, doğru UID ilişkisi ve sentetik hesap okuma/yazma senaryolarını dene. Gerçek kullanıcı kaydını loglama veya geliştiriciye açma. Yedek bütünlüğü doğrulanmadan üretime import yapma.
5. Mevcut Pages/D1 binding veya Firebase proje değişikliği yalnız kontrollü, onaylı geçişte. UID eşleme ve paket uyumluluğu kanıtlanmalı. id/revision/content/changed korunmalı. Ortak Firebase kullanılıyorsa preview ve main hesaplarına etkisi hesaplanmalı.
6. Canlı sağlık kontrolü, ayrı test hesabı, revizyon ve çoklu cihaz davranışını doğrula; sorun sürerse eski sürüm/binding'e güvenli dönüşü koru.

Erken erişim öncesinde D1 geri yükleme denemesi bekliyor; 8.3 depolama sıfırlaması ve Firebase kimlik temizliği ayrı doğrulanır. Kullanıcı hesaplarını silme ile tüm D1/Pages projesini sıfırlama aynı işlem değildir.

## Devir ve sağlayıcı bağımsızlığı

Yeni geliştiriciye GitHub erişimi, [AGENTS.md](AGENTS.md), [README.md](README.md), [ROADMAP.md](ROADMAP.md) ve ilgili kod yeterlidir. Firebase/Cloudflare üretim sırlarını, parola ve doğrulama kodlarını paylaşmak gerekmez. Normal kod yetkisi ile GitHub Actions mevcut dağıtımı yapabilir.

Başka barındırma sağlayıcısına geçişte _worker.js ve D1 protokolünü uyarlamak, sıkıştırılmış ve revizyonlu kayıtları korumak, Firebase UID uyumunu sağlamak gerekir. Ayrı deneme ortamı ve geri dönüş yolu olmadan üretimi taşıma. pages.dev adresi Cloudflare'a aittir, başka sağlayıcıya taşınabilir özel domain değildir.

ChatGPT/Plus, Copilot, Antigravity veya belirli bir model runtime gereksinimi değildir. Kod, dokümantasyon ve proje sahibinin altyapı hesapları sürdürülebilirliği sağlar. Yeni hizmet/ücret ihtiyacı ayrı karar alınmadan mevcut ücretsiz mimariyi değiştirme.
