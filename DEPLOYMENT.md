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

PWA kurulumu yalnız HTTPS'te çalışır. `_headers`, service worker ve manifest dosyalarına yeniden doğrulama başlıkları verir; içerik hash'li olmayan kabuk dosyaları service worker sürümüyle yönetilir. Service worker API isteklerini cache etmez. Yeni statik dosya eklenirse `service-worker.js` içindeki `SHELL` allowlist'ine ekle ve cache sürümünü yükselt; hatalı precache yeni cache'i silip önceki sürümü korumalıdır. Gerçek iOS Safari ve Android tarayıcılarında kurulum akışını ayrıca dene.

## Erken erişim öncesi sabit önizleme

Erken erişim onayına kadar üretim adresi https://odak-yks.pages.dev ve main dalı sabit kalır. Geliştirmeler test dalında toplanır. Bu dala yapılan push, mevcut workflow'un otomatik Node 24 testlerini ve preview job'ını başlatır; test geçmezse yeni önizleme dağıtılmaz. Önizleme aynı Cloudflare Pages projesinin test dalı adresinde (https://test.odak-yks.pages.dev) sunulur; her push sonrası adres değişmez. Main birleştirmesi veya üretim dağıtımı yapılmaz.

Bu adres uygulama sürümü açısından ayrıdır; Firebase ve D1 ortamları ayrıca ayrıştırılana kadar kullanıcı verilerinin de ayrı olduğu varsayılmaz. Kullanım testi için ayrı bir test hesabı kullan, gerçek çalışma kayıtlarını değiştirme. Google girişinde önizleme alan adı Firebase yetkili alanlarına eklenmemişse e-posta/şifre ile doğrulanmış test hesabı kullanılabilir; üretim ayarları onaysız değiştirilmez. Önizlemenin sağlık uç noktasını ve yeni sürümün statik dosyalarını dağıtım sonunda kontrol et. Sağlık kontrolü kullanıcı işlevlerini tek başına doğrulamaz.

İş bölümü: geliştirici kod, otomatik test, önizleme dağıtımı ve hata düzeltmelerinden sorumludur. Berat gerçek kullanıcı olarak arayüzü ve günlük kullanım akışlarını test eder; fark ettiği hataları kısa adımlar/ekran görüntüsüyle iletir. Bu sayede aşamalar boyunca gereksiz tekrarlı tarayıcı testleri ve üretim yayınları yapılmaz. Erken erişim öncesinde kapsamlı uçtan uca kontrol ve üretim yayın onayı ayrıca alınır.

## Güvenli değişiklik akışı

- Önce değişiklikleri yerel bir dalda yap. Küçük, amaçlı değişiklikler tercih et.
- Testleri çalıştır, diff incele; sırların ve kayıtların stage edilmediğini denetle.
- Kaynak değişikliklerini main dalına yalnız onaylı yayın olarak birleştir. Önceki çalışan commit'i kaydet.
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

Statik uygulama varlıkları değiştiğinde `node prepare-pwa.mjs` çalıştır ve üretilen service-worker.js dosyasını aynı commit’e ekle. `npm test` öncesinde bütünlük kontrolü çalışır. Her yeni paket kendi içerik imzalı önbelleğini oluşturur.
