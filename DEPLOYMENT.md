# Kurulum, test ve yayın

## Mevcut üretim ortamı

| Bileşen | Değer |
| --- | --- |
| Kaynak | Halka açık GitHub deposu beratygt0/Odak, main dalı |
| Adres | https://odak-yks.pages.dev |
| Pages projesi | odak-yks (Direct Upload) |
| D1 | Mevcut odak-yks-db, Worker binding adı DB |
| Yayın aracı | .github/workflows/deploy.yml, Wrangler 4.92.0 |
| Test | Node.js 24, npm test |

Mevcut Pages projesini silme, yeniden oluşturma, yeni Pages projesine geçirme veya Git entegrasyonuna dönüştürmeye çalışma. Direct Upload modeli GitHub Actions üzerinden korunur. D1 bağlantısı mevcut proje ayarlarında kalır. Yayın için ayrı veritabanı yaratmak, sıfırlamak veya veritabanını çalıştıran bir komut eklemek gerekmez.

## Yerel geliştirme

1. Yetkili GitHub hesabıyla depoyu klonla veya özel ZIP kopyasını aç.
2. Node.js 24 kurulu olduğunu node --version ile doğrula.
3. npm test çalıştır. Harici npm paketi kurmaya gerek yoktur.
4. Uygulama varlıkları için üretimdekiyle aynı adımlar kullanılabilir.

```bash
mkdir -p dist
cp *.js *.css *.svg *.png *.webmanifest index.html _headers dist/
npm test
```

dist/ Git'e eklenmez. index.html dosyasını çift tıklamak tam uygulama testi değildir; API ve D1 olmadan hesap işlevleri çalışmayacaktır. Tam yerel tarayıcı testi için Wrangler Pages dev ve yerel D1 emülasyonu kullanılabilir. Wrangler yapılandırmasını deneme ortamına özel oluştur, DB bağla ve DATABASE.md içindeki şemayı yalnız bu geçici veritabanına uygula. Üretim D1 kimliğini kullanma; hiçbir remote bağlantıyı etkinleştirme. Bu tam yerel emülasyon kurulumu henüz uçtan uca doğrulanmamıştır. Güncel komut seçenekleri için https://developers.cloudflare.com/pages/functions/local-development/ adresini kullan.

## Otomatik yayın

Workflow adı Odak Pages. main dalına push veya manuel workflow_dispatch ile çalışır. İlk job Ubuntu üzerinde checkout, Node 24 kurulumu ve npm test yapar. Test geçmedikçe deploy job başlamaz. Deploy sadece main ve ODAK_AUTO_DEPLOY değişkeni true iken gerçekleşir. İki job için ayrı beş dakikalık timeout ve üretim için sıraya alma (concurrency) vardır.

GitHub depo Settings → Secrets and variables → Actions:

| İsim | Tür | İşlev |
| --- | --- | --- |
| CLOUDFLARE_API_TOKEN | Repository secret | Yalnız ilgili Cloudflare hesabında Pages Edit yetkisiyle yayın |
| CLOUDFLARE_ACCOUNT_ID | Repository variable | Doğru hesabı hedefler |
| ODAK_AUTO_DEPLOY | Repository variable | true otomatik yayını etkinleştirir |

Token gerçek değeri depoya, sohbetlere, belgelere veya loglara yazılmaz. Eski token iptal edilecekse önce güvenli bir şekilde yenisi oluşturulup secret değiştirilmelidir. Token yönetimi proje sahibine aittir. Gereksiz ek yetki (D1 yönetim yetkisi dahil) gerekmemektedir.

Workflow dist klasörüne yalnız uygulama varlıklarını kopyalar; PWA manifesti, PNG simgeler ve service worker da dağıtılır. Markdown, test dosyaları, sırlar ve yedekler yayına dahil değildir. Ardından mevcut Pages projesine şu komut üzerinden yükler:

```bash
npx --yes wrangler@4.92.0 pages deploy dist --project-name=odak-yks --branch=main
```

Bu bir üretim komutudur; yalnız yetkili yayın aşamasında çalıştır. Workflow sağlık uç noktasını tekrar deneyerek ready alanının true olduğunu doğrular. GitHub Actions yeşil işaretinin yanı sıra gerçek uygulama davranışını da kontrol etmek gerekir.

PWA kurulumu yalnız HTTPS'te çalışır. `_headers`, service worker ve manifest dosyalarına yeniden doğrulama başlıkları verir; JS/CSS URL'leri ve ortak HTML/worker sürüm kimliği prepare-pwa.mjs ile içerik hash'li üretilir; diğer kabuk dosyaları service worker sürümüyle yönetilir. Service worker API isteklerini cache etmez. Yeni statik dosya eklenirse `service-worker.js` içindeki `SHELL` allowlist'ine ekle ve `node prepare-pwa.mjs` çalıştır; hatalı precache yeni cache'i silip önceki sürümü korumalıdır. Gerçek iOS Safari ve Android tarayıcılarında kurulum akışını ayrıca dene.

## Erken erişim hazırlığı ve rutin dağıtım

Ürün sahibinin 20 Aralık 2026 tarihli kararıyla geliştirmeler main dalına gönderilir; otomatik testler geçince https://odak-yks.pages.dev adresine yayımlanır. Normal site, henüz duyurulmamış erken erişim hazırlığında kullanım testleri için de kullanılır. Resmî erken erişim duyurusu ve hesap temizliği ayrı kararlardır; rutin dağıtım hesap veya çalışma verilerini silmez.

Önceden kurulan test dalı, https://test.odak-yks.pages.dev adresi ve odak-yks-preview-db veritabanı yedek test imkânı olarak korunur; normal geliştirme döngüsünde kullanılmaz. Cloudflare panelinde üretim ve önizleme D1 bağlantılarının ayrı olduğu doğrulandı; Firebase Authentication ortak olduğundan hesap silme iki ortamı da etkileyebilir. Test için ayrı bir hesap kullan, gerçek kullanıcı çalışma kayıtlarını değiştirme.

İş bölümü: geliştirici kod, otomatik test, main dağıtımı ve hata düzeltmelerinden sorumludur. Berat normal sitede gerçek kullanım akışlarını dener ve geri bildirim verir. Gereksiz yinelenen tarayıcı testleri ve önizleme yayınları yapılmaz. Yayın sonunda otomatik test, dağıtım ve sağlık kontrolü doğrulanır; kapsamlı uçtan uca kontrol resmî erken erişim öncesinde ayrıca yapılır.

## Güvenli değişiklik akışı

- Önce değişiklikleri yerel bir dalda yap. Küçük, amaçlı değişiklikler tercih et.
- Testleri çalıştır, diff incele; sırların ve kayıtların stage edilmediğini denetle.
- Yetkilendirilmiş rutin geliştirmeleri main dalına gönder; önceki çalışan commit'i kaydet. Test başarılı olmadıkça GitHub Actions dağıtım yapmaz.
- Sadece Markdown belgesi güncellenecekse main commit mesajına [skip ci] ekle. Mevcut workflow dosyasını yalnız belge için değiştirme. GitHub'ın push tetikleyicisi bu yönergeyle atlanır. Manuel çalışma başlatma.
- D1 şema değişikliği gerekiyorsa ayrı plan, yedek, geriye uyumluluk ve geri dönüş onayı gerekir.
- Yayın sonrası herkese açık GET /api/health ile ready ve beklenen version kontrol edilir. Bu kontrol kullanıcı oturumu açmaz ve kayıt yazmaz.
- Yetkili test hesabıyla giriş, kaydetme, ikinci cihazda eşitleme, kronometre, kaynak, tema ve küçük ekran davranışı kontrol edilir. Gerçek kullanıcı kayıtları test için kullanılmaz. Kullanıcıya JSON yedek dışa/içe aktarma sunulmaz; altyapı yedeği/kurtarması ayrı, üretim dışı ortamda doğrulanır.
- Başarısızlıkta önce Actions log'larının hata adımını incele. Sırları kopyalama. Aynı sürümü körlemesine tekrar tekrar yükleme.
- Gerekiyorsa Cloudflare Pages'te önceki çalışan üretim dağıtımına geri dön veya eski kaynak commit'ini geri almak için ayrı bir revert commit'i oluştur. Önceki kod sürümünün mevcut veri şemasıyla uyumluluğunu kontrol et. Kod rollback işlemi D1 verilerinin rollback işlemi değildir.

## Odak V2 Firebase Auth Kurulum Gereksinimleri (`v2-firebase-auth` dalı)

Canlıya almadan önce proje sahibinin tamamlaması gereken adımlar:

1. **Firebase Spark projesi oluştur / seç** (`firebase.json` şablonu eklidir; Firestore etkinleştirilmez).
2. Firebase Console → Authentication → Sign-in method altında **Google** ve **E-posta/Şifre** sağlayıcılarını etkinleştir.
3. Authentication → Settings → **Authorized domains** listesine `odak-yks.pages.dev` (ve gerekiyorsa yerel geliştirme için `localhost`) ekle.
4. Web uygulaması oluşturup herkese açık kimlik bilgilerini (`apiKey`, `authDomain`, `projectId`, `appId`) [`firebase-config.js`](firebase-config.js) içine yaz.
5. Cloudflare Pages → Settings → Environment variables bölümünde şunları tanımla:
   - `FIREBASE_PROJECT_ID` (plain variable)
   - `ODAK_DATA_SECRET` (encrypted **secret**, en az 32 rastgele baytlık değer — Git'e yazılmaz)

Bu ayarlar tamamlanmadan kimlik doğrulama ve bulut kaydı çalışmaz. Eski 32 karakterli giriş kodu sistemi kaldırılmıştır.

## Mevcut doğrulama

17 Aralık 2026 tarihli başarılı Actions çalışması:
https://github.com/beratygt0/odak-yks/actions/runs/50062116229

Canlı /api/health kontrolünde ready true, version 8.1 ve transfer true döndü. Bu, API'nin sağlık kontrolünü geçmesini kanıtlar; tek başına bütün arayüz akışlarını veya güvenlik özelliklerini kanıtlamaz. (Not: Mevcut kaynak kodunda `package.json` `8.2.0` ve `_worker.js` `version: '8.2'`, `transfer: false` döndürecek şekilde güncellenmiştir; yukarıdaki satır 17 Aralık 2026 tarihli tarihsel gözlemdir.)

## Ücretsiz kullanım hedefi

GitHub deposu, Actions ve Cloudflare Pages/D1 ücretsiz planları temel alınır. Ayrı bir VPS, ücretli domain, yapay zekâ API'si, uygulama içi satın alma veya ChatGPT Plus, Odak'ın normal kullanımı için gerekli değildir. Ancak hizmetlerin kota ve koşullarının gelecekte aynı kalacağı garanti edilemez. Actions dakika kullanımı, Pages dağıtımları, Worker istekleri, D1 okunan/yazılan satırlar ve depolama düzenli izlenmelidir. Kullanım sınırına yaklaşılırsa önce gereksiz yayın, sorgu ve trafik azaltılır; yeni ücretli plan ancak sahibinin açık kararıyla değerlendirilir. Kart veya abonelik ekleme kararı geliştiriciye ait değildir. Özel alan adı bu mimari için zorunlu değildir.

Güncel şartlar:
- https://docs.github.com/en/billing/concepts/product-billing/github-actions
- https://developers.cloudflare.com/pages/platform/limits/
- https://developers.cloudflare.com/d1/platform/pricing/
- https://developers.cloudflare.com/workers/platform/pricing/

## Sahiplik ve devralma

GitHub ve Cloudflare hesabı, depo erişimi, Pages projesi ve D1 binding proje sahibinde kalmalıdır. Yeni geliştiriciye asgari gerekli yetki verilir. Yeni bir yapay zekâ aracı için normal Git yetkisi yeterlidir; üretim tokenı vermek zorunlu değildir. Hesap parolası, doğrulama kodu veya giriş kodu paylaşılmaz. GitHub ve Cloudflare sağlayıcılarından biri değiştirilmek istenirse BACKUP.md içindeki ayrı taşıma prosedürünü izle.

### PWA varlıklarını güncelleme

Statik uygulama varlıkları değiştiğinde `node prepare-pwa.mjs` çalıştır ve üretilen index.html ile service-worker.js dosyalarını aynı commit’e ekle. Betik JS/CSS URL sürümlerini, HTML ile worker'ın ortak sürüm kimliğini ve bütünlük değerlerini otomatik üretir. Elle sürüm numarası vermek gerekmez. `npm test` kapsama ve bütünlük kontrolü yapar. Canlıya yayımlanan sayfanın kimliği yeni worker ile aynı ise yalnız önbellek sessizce etkinleşir; sayfa yeniden yüklenmez.
