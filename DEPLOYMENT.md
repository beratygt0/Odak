# Hubble — geliştirme, test ve yayın

## Güncel ortam

| Bileşen | Değer |
| --- | --- |
| GitHub | [beratygt0/Odak](https://github.com/beratygt0/Odak), main |
| Canlı adres | https://hubblestudy.com.tr ve eski adres https://odak-yks.pages.dev |
| Cloudflare Pages | odak-yks, Direct Upload |
| D1 | odak-yks-db, binding DB |
| Realtime | odak-realtime, private Durable Object SyncRoom, Pages üretim binding REALTIME |
| Grup odaları | odak-groups, private Durable Object GroupRoom, Pages üretim binding GROUPS |
| Kimlik | Mevcut Firebase Authentication projesi, Google ve e-posta |
| CI | .github/workflows/deploy.yml (Odak Pages), Node 24, Wrangler 4.92.0 |

Üretim ortamı zaten çalışır. Yeni Firebase/Pages/D1 projesi yaratmak, mevcut bağlantıyı yeniden kurmak veya Git entegrasyonuna dönüştürmek rutin geliştirmelerin parçası değildir.

## Yerel geliştirme ve testler

```bash
git clone https://github.com/beratygt0/Odak.git
cd Odak
node --version
npm ci --ignore-scripts
npm test
```

Node 24 gerekir. `npm ci --ignore-scripts` sabitlenmiş derleme aracını kurar. Testler geliştirme kabuğunu, uygulamayı ve yayın dosyalarını denetler. Geçici SQLite, sentetik Firebase JWT, Web Crypto ve istemci maketleri kullanılır. Üretime bağlanmaz, fiziksel cihaz testi yerine geçmez.

Statik uygulama varlığı değiştirildiğinde:

```bash
node prepare-pwa.mjs
npm test
```

Yeni kabuk varlığı varsa service-worker.js SHELL listesine ekle. Üretilen index.html ve service-worker.js aynı commit'e alınır. Elle cache sürümü değiştirme. Yerel arayüz kontrolü için Pages dist paketi üretilebilir:

```bash
npm run build
```

`build.mjs` her çalıştığında `dist/` klasörünü yeniden üretir. Yalnız bu klasörü Wrangler ile yayımla. Kaynak dizinini doğrudan yükleme. Tarayıcıya giden kod herkesçe okunabilir. Sunucu anahtarları yalnız Cloudflare bağlantıları ve gizli ortam değişkenlerinde kalır. Geliştirme kaynaklarının erişimi GitHub depo görünürlüğüne bağlıdır.

`dist/` Git'e girmez. HTML dosyasına çift tıklamak Firebase/API entegrasyonunu test etmez. Gerekirse Wrangler Pages dev ile yalnız yerel D1 emülasyonu, [DATABASE.md](DATABASE.md) şeması ve üretimden bağımsız test ayarları kullan. Gerçek üretim D1 kimliği, remote bağlantı veya gerçek kullanıcı verisi kullanılmaz. Codex bulut ortamı oluşturulmuş olsa bile, bu proje onsuz da Git ve Node 24 üzerinden sürdürülebilir. Tüm gerçek giriş/çevrimdışı davranışlarının yerel emülasyonla doğrulandığını varsayma.

## Rutin akış

1. Güncel main'i esas al, yalnız ilgili kod ve belgeleri düzenle.
2. Node 24 testleri, sözdizimi ve diff; statik değişiklikte PWA parmak izlerini üret. Sır veya kullanıcı verisi eklenmediğini kontrol et.
3. Kod değişikliğini dalda ve önizlemede teslim et. main’e alınan kod üretimde kendiliğinden yayımlanır; bunu yalnız Berat açıkça onaylayınca yap. Önceki çalışan commit’i not et; kullanıcıya gereksiz dosya/terminal işi bırakma.
4. Actions test ve dağıtım sonucunu takip et. Başarılı dağıtımın sağlık kontrolünü doğrula.
5. Berat gerçek kullanım testini önizlemede ve canlı sitede yapar; geliştirici otomatik ve gerekli hedefli teknik testleri yürütür. Kullanıcıdan bir sürümü elle yüklemesi istenmez, güvenli otomatik PWA güncellemesi korunur.

**Yalnız belge değişiklikleri:** Kodun değişmediğini ve Markdown bağlantılarını/diff'i kontrol et. Main commit mesajına `[skip ci]` ekle, workflow değiştirme veya manuel yayın başlatma. Markdown site paketinde bulunmadığından yeniden yayın gerekmez.

## GitHub Actions

Workflow push ve pull_request için tüm dallarda, ayrıca manuel dispatch ile çalışır. Node 24 üzerinde test job'u beş dakika sınırla çalışır. Deploy için main dalı + `ODAK_AUTO_DEPLOY == 'true'` + başarılı test şarttır. Push main dışındaysa ayrı preview job'u çalışabilir. Aynı ref bazında sıra vardır, çalışan işi iptal etmez.

GitHub Settings → Secrets and variables → Actions:

| İsim | Tür | Amaç |
| --- | --- | --- |
| CLOUDFLARE_API_TOKEN | Secret | Pages dağıtım yetkisi |
| CLOUDFLARE_ACCOUNT_ID | Variable | Doğru Cloudflare hesabı |
| ODAK_AUTO_DEPLOY | Variable | true ise main otomatik dağıtılır |

Token değerini paylaşma; asgari Pages yetkisi kullanılır. Rutin kod yayımlamak için D1 yönetim yetkisine ihtiyaç yoktur. _routes.json her iki dist paketine alınır; yalnız /api/* ve /__/auth/* Worker çağırır. Deploy dist'i hazırlar ve aşağıdaki komutu kullanır (elle çalıştırmak normalde gerekmez):

```bash
npx --yes wrangler@4.92.0 pages deploy dist --project-name=odak-yks --branch=main
```

Son adım `GET https://odak-yks.pages.dev/api/health` yanıtında ready, yayınlanan paket sürümü, şifreleme, kurtarma (false), hız sınırlayıcı (false), hesap silme (server-v1) ve Firebase yapılandırması kontrolüdür. Worker'ın mevcut sözleşmesi version (package.json ile aynı; şu an 9.8.0), transport binary-v1, storage packed-v2, encryption aes-gcm-v1, recovery false, rateLimit false (8.6.3'ten beri hesap bazlı sayaç yok), resetAt, sync event-v1, realtime websocket-v1, offline trusted-v2, transfer false. Sağlık kontrolü tablo erişimini kanıtlar, gerçek kullanıcı deneyimini değil. Belgeler, .mjs testleri ve yedekler dist'e girmez.

## Pages metriklerini okuma

2 Ocak 2027 tarihli panel gözlemi, Production son 24 saatte 86 Success ve 38 Internal gösterdi. Saat 03.00 etiketli aralıkta 20 Internal vardı. Bunlar site geneli hata oranı, kayıp kayıt veya belirli bir dağıtım için kanıt değildir. Zaman dilimi ile aralık genişliğini kontrol et. Dağıtım öncesi ve sonrası eşit pencereleri, HTTP 5xx sayılarını, Cloudflare durum geçmişini ve Durable Object metriklerini ayrı karşılaştır. Gerekirse yalnız sentetik hesapta kaydın sunucu onayını ve diğer cihaza ulaşmasını ayrı denetle. İstek gövdelerini, belirteçleri ve kullanıcı bilgilerini kaydetme. Özel Worker URL’lerini açma. Log ve izleme ayarları değiştirilmedi.

## Özel canlı bağlantı Workerı

`realtime/worker.mjs` ve `realtime/wrangler.jsonc` ayrı `odak-realtime` Worker'ını tanımlar. Ücretsiz SQLite Durable Object migration'ı ile kurulur; uygulama kalıcı DO storage kullanmaz. Worker'ın public workers.dev/preview URL'leri kapalıdır; varsayılan dış HTTP yanıtı 404. DB/anahtar/Firebase sırrı binding'i yoktur. Pages doğrulanmış hesap + origin bazında kapalı namespace'e erişir.

Kurulum/güncelleme için `Odak Realtime` manuel workflow (`.github/workflows/realtime.yml`) kullanılır. Worker yayınlamak için Pages tokenından ayrı Workers Scripts düzenleme yetkili kısa süreli `ODAK_REALTIME_API_TOKEN` Secret gerekebilir. Rutin Pages yayınları bu tokenı kullanmaz. Cloudflare Pages Settings → Bindings → Production altında `REALTIME` Durable Object namespace'i olarak `odak-realtime` / `SyncRoom` eklenir. Mevcut DB binding ve Secret'lar değiştirilmez. Preview'a üretim bağlantısı eklenmez. Main Pages yayını ancak bu Worker hazır ve binding eklenmişse yapılır; sağlık kontrolü gerçek DO'dan yanıt bekler. Sonrasında geçici Worker dağıtım tokenı kaldırılır.

## Grup odası Worker’ı

- Üretim: `odak-groups` / `GroupRoom`, dışarıya kapalı; Pages Production’a `GROUPS` adıyla bağlıdır. Önizleme: Pages preview `DB`=`odak-yks-preview-db`, `GROUPS`=`odak-groups-preview` / `GroupRoom` ve üretimden ayrı bir `ODAK_DATA_KEY_1` kullanır. Firebase Authentication üretimle ortaktır.
- Oda Worker’ı Pages ile birlikte yayımlanmaz. `groups/worker.mjs` değişince ayrıca dağıtılır: önizleme için `npx --yes wrangler@4.92.0 deploy --config groups/wrangler.jsonc`, üretim için aynı komutun sonuna `--env production`. Üretimde önce oda, sonra site yayımlanır.
- Grup tabloları ilk grup isteğinde mevcut D1’e eklenir. Bildirimleri inceleyecek hesaplar `ODAK_GROUP_REVIEWERS` değişkeniyle tanımlanır.
- Pages uyumluluk tarihi `2026-12-17` olduğu için Firebase hesap sorgusu `redirect: "error"` kullanmaz; `manual` ile yönlendirmeyi izlemez.

## Firebase ve Cloudflare ayarları (kurulu; devir referansı)

Mevcut Firebase projesinin Authentication sağlayıcıları Google ve E-posta/Şifre. Web istemcisinin `apiKey`, authDomain, projectId, appId bilgileri firebase-config.js'dedir; bunlar hesap şifresi veya sunucu sırrı değildir. Authorized domains listesinde iki canlı adres de bulunur. Test alanları yalnız ihtiyaç halinde ve doğru projede yönetilir. Firestore etkinleştirmek gerekmez.

Cloudflare Pages ortamında:

- `FIREBASE_PROJECT_ID`: mevcut Firebase proje kimliği.
- `ODAK_DATA_KEY_1`: üretim için yeni oluşturulmuş Secret; gizli değer 64 hex karakter (256 bit). `ODAK_DATA_KEY_VERSION` varsayılan 1. Anahtar değiştirme/kurtarma [BACKUP.md](BACKUP.md).
- `ODAK_DATA_SECRET`: artık kullanılmayan eski değişken; eski yedekler ayrı karar.
- `ODAK_DATA_KEY_1_RECOVERY`: GitHub Actions Secrets içinde sahibinin onayladığı şifreli anahtar yedeği; normal yayın işi kullanmaz.
- `DB`: mevcut D1 binding. `REALTIME` ve `GROUPS`: yukarıdaki oda Worker’ları.

Bunların değerleri hiçbir belgeye veya günlük kaydına konmaz. Yeni proje/kurulum yalnız bilinçli taşıma gereğinde, [BACKUP.md](BACKUP.md) planıyla yapılır. Yapılandırmayı rutin görev için değiştirme.

## Ad ve iki adres

- Görünen ad Hubble’dır. `odak` geçen iç adlar (depo, Pages projesi, D1, Worker’lar, `odak.*` cihaz anahtarları, `X-Odak-*` başlıkları, `odak-vault-v1` ve `odak-invite-v2` şifreleme etiketleri) bilerek korunur; değiştirilirse kayıtlar açılamaz veya cihazdaki veri kaybolur.
- hubblestudy.com.tr Turhost’tan alındı; ad sunucuları Cloudflare’dedir ve alan adı 26 Aralık 2026’da `odak-yks` Pages projesine bağlandı. `www` ve `http` asıl adrese yönlenir. Firebase izinli alanları ile Google OAuth istemcisinde yeni adres tanımlıdır. Search Console doğrulaması DNS’teki `google-site-verification` TXT kaydıyla yapılır; bu kayıt silinmez.
- Tarayıcıdaki oturum, çevrimdışı kopya ve gönderilmemiş kayıtlar adrese bağlıdır, yeni adrese taşınmaz. Eski adres bu yüzden kapatılmaz ve sunucudan yönlendirilmez: eski adresteki cihaz bekleyen kaydını yine kendi gönderir. Yeni adreste giriş yapan öğrenci bulut kaydını görür.
- Arama motorları için asıl adres hubblestudy.com.tr’dir: `index.html` iki adreste de aynı `canonical` etiketini taşır. Eski adrese `noindex` veya robots.txt yasağı konmaz; konursa bu işaret okunamaz. Herkese açık sayfalar `pages.mjs` içindeki listeden üretilir; `sitemap.xml` aynı listeden çıkar. `examDate` yenilenince aynı dosyadaki başvuru ve sonuç tarihleri de yenilenir, yıl uyuşmazsa derleme durur.
- İki adres `_worker.js` içindeki `roomName` ile aynı canlı odayı kullanır.

## Önizleme ve erken erişim

- `main` dışındaki her dala yapılan push, testten sonra kendi önizleme adresinde yayımlanır (dal adındaki `/` yerine `-` yazılır: `https://<dal>.odak-yks.pages.dev`). İş burada denenir, Berat onaylayınca `main`e alınır.
- Üretim ve önizleme D1’i ayrıdır, **Firebase Authentication ortaktır**; bir Firebase hesabının silinmesi iki ortamı da etkiler. Test hesabı kullan, öğrenci verilerine dokunma.
- Belge işlerinde commit mesajındaki `[skip ci]` gereksiz önizleme yayınını önler. Eski `test` dalı ve adresi korunur, günlük işte kullanılmaz.
- Site herkese açıktır ve aramada görünür; erken erişim duyurusu ayrı bir ürün kararıdır.

## Sıkıştırma ve başlıklar

`_headers` içindeki `no-transform` yalnız `/` ve `/odak-shell.bin` için geçerlidir. Pages buna rağmen `/` yanıtına analiz betiği ekler; çevrimdışı kabuk bu yüzden değişmeyen `/odak-shell.bin` kopyasından okunur ve bütünlüğü onunla denetlenir. Betik, stil ve SVG dosyalarında bu başlık bulunmaz, çünkü Cloudflare onları ancak o zaman sıkıştırır. Bütün dosyalara yeniden eklenirse ilk açılış yaklaşık 150 KB yerine 490 KB indirir.

## Yayın kanıtı ve sorun çözme

Her satırda otomatik testler, üretim dağıtımı ve sağlık kontrolü başarılıdır. Bu kayıtlar gerçek telefon denemesinin kanıtı değildir. Yeni yayının satırı bir sonraki değişiklikle eklenir.

| Sürüm | Tarih (aksi belirtilmedikçe 2026) | Commit | Actions | Test | Not |
| --- | --- | --- | --- | --- | --- |
| 9.8.0 | 2 Ocak 2027 | [7486b4c](https://github.com/beratygt0/Odak/commit/7486b4c) | [53224804416](https://github.com/beratygt0/Odak/actions/runs/53224804416) | 200 | Kaynak araması, istatistik özetleri ve rutinler. [Önizleme](https://github.com/beratygt0/Odak/actions/runs/53224686394) başarılı. |
| 9.7.0 | 2 Ocak 2027 | [501c280](https://github.com/beratygt0/Odak/commit/501c280) | [53219245323](https://github.com/beratygt0/Odak/actions/runs/53219245323) | 192 | Bağımsız kaynak sütunları |
| 9.7.0 | 30 Aralık | [2f9d642](https://github.com/beratygt0/Odak/commit/2f9d642) | [52664468212](https://github.com/beratygt0/Odak/actions/runs/52664468212) | 192 | Puan ve sıralama tahmini, saatli deneme; oda Worker’ları değişmedi |
| 9.6.0 | 30 Aralık | [421fb83](https://github.com/beratygt0/Odak/commit/421fb83) | [52658991478](https://github.com/beratygt0/Odak/actions/runs/52658991478) | 185 | Dört yeni yoldaş; oda Worker’ları değişmedi |
| 9.5.2 | 30 Aralık | [a8d5024](https://github.com/beratygt0/Odak/commit/a8d5024) | [52655058336](https://github.com/beratygt0/Odak/actions/runs/52655058336) | 184 | Oturumu açık tut kutusunun hizası |
| 9.5.2 | 28 Aralık | [62b3eae](https://github.com/beratygt0/Odak/commit/62b3eae) | [52213850464](https://github.com/beratygt0/Odak/actions/runs/52213850464) | 184 | Gizlilik ve kullanım koşulları |
| 9.5.1 | 28 Aralık | [09f6ce8](https://github.com/beratygt0/Odak/commit/09f6ce8) | [52212815676](https://github.com/beratygt0/Odak/actions/runs/52212815676) | 183 |  |
| 9.5.0 | 26 Aralık | [4e70222](https://github.com/beratygt0/Odak/commit/4e70222) | [51960376194](https://github.com/beratygt0/Odak/actions/runs/51960376194) | 183 | Oda Worker’ları siteden önce elle dağıtıldı |
| 9.4.0 | 26 Aralık | [bd4729c](https://github.com/beratygt0/Odak/commit/bd4729c) | [51960048650](https://github.com/beratygt0/Odak/actions/runs/51960048650) | 182 | İki adreste kontrol edildi |
| 9.3.4 | 26 Aralık | [65b394f](https://github.com/beratygt0/Odak/commit/65b394f) | [51955111800](https://github.com/beratygt0/Odak/actions/runs/51955111800) | 178 |  |
| 9.3.3 | 26 Aralık | [d6d45b9](https://github.com/beratygt0/Odak/commit/d6d45b9) | [51954656648](https://github.com/beratygt0/Odak/actions/runs/51954656648) | 177 |  |
| 9.3.2 | 26 Aralık | [2802990](https://github.com/beratygt0/Odak/commit/2802990) | [51953760785](https://github.com/beratygt0/Odak/actions/runs/51953760785) | 177 |  |
| 9.3.1 | 26 Aralık | [8e2a4bf](https://github.com/beratygt0/Odak/commit/8e2a4bf) | [51952210750](https://github.com/beratygt0/Odak/actions/runs/51952210750) | 177 |  |
| 9.3.0 | 26 Aralık | [62c692d](https://github.com/beratygt0/Odak/commit/62c692d) | [51848875084](https://github.com/beratygt0/Odak/actions/runs/51848875084) | 176 | Yeni adres aynı gece bağlandı |
| 9.2.0 | 26 Aralık | [adde24e](https://github.com/beratygt0/Odak/commit/adde24e) | [51848081607](https://github.com/beratygt0/Odak/actions/runs/51848081607) | 176 |  |
| 9.1.1 | 25 Aralık | [2fd2a8a](https://github.com/beratygt0/Odak/commit/2fd2a8a) | [51834135421](https://github.com/beratygt0/Odak/actions/runs/51834135421) | 175 |  |
| 9.1.0 | 25 Aralık | [48d557d](https://github.com/beratygt0/Odak/commit/48d557d) | [51830904405](https://github.com/beratygt0/Odak/actions/runs/51830904405) | 174 |  |
| 9.0.1 | 25 Aralık | [af07c1c](https://github.com/beratygt0/Odak/commit/af07c1c) | [51823514747](https://github.com/beratygt0/Odak/actions/runs/51823514747) | 169 |  |
| 9.0.0 | 25 Aralık | [900c578](https://github.com/beratygt0/Odak/commit/900c578) | [51815746616](https://github.com/beratygt0/Odak/actions/runs/51815746616) | 169 | `odak-groups` odası ve `GROUPS` bağlantısı önceden kuruldu |
| 8.9.0 | 25 Aralık | [a1db4ee](https://github.com/beratygt0/Odak/commit/a1db4ee) | [51791597429](https://github.com/beratygt0/Odak/actions/runs/51791597429) | 128 | iPhone’da Google girişini Berat önizlemede denedi |
| 8.8.9 | 24 Aralık | [2009932](https://github.com/beratygt0/Odak/commit/2009932) | [51660880262](https://github.com/beratygt0/Odak/actions/runs/51660880262) | 119 |  |
| 8.8.8 | 24 Aralık | [4f41620](https://github.com/beratygt0/Odak/commit/4f41620) | [51657306263](https://github.com/beratygt0/Odak/actions/runs/51657306263) | 119 |  |
| 8.8.7 | 24 Aralık | [086d0df](https://github.com/beratygt0/Odak/commit/086d0df) | [51653115775](https://github.com/beratygt0/Odak/actions/runs/51653115775) | 118 |  |
| 8.8.5 | 24 Aralık | [18d04a6](https://github.com/beratygt0/Odak/commit/18d04a6) | [51649702135](https://github.com/beratygt0/Odak/actions/runs/51649702135) | – | İlk denemede eski sabit sürüm testi başarısız oldu, düzeltildi |
| 8.8.4 | 24 Aralık | [70f9bf2](https://github.com/beratygt0/Odak/commit/70f9bf2) | [51648174807](https://github.com/beratygt0/Odak/actions/runs/51648174807) | 117 |  |
| 8.6.5 | 23 Aralık | [df7fdc2](https://github.com/beratygt0/Odak/commit/df7fdc2) | [51307635538](https://github.com/beratygt0/Odak/actions/runs/51307635538) | – |  |
| 8.3 | 23 Aralık | [8a8f708](https://github.com/beratygt0/Odak/commit/8a8f708) | [51177863145](https://github.com/beratygt0/Odak/actions/runs/51177863145) | 81 | İki ortamın eski kayıtları ve iki eski Firebase hesabı silindi |
| – | 22 Aralık | [40590eb](https://github.com/beratygt0/Odak/commit/40590eb) | [51030508993](https://github.com/beratygt0/Odak/actions/runs/51030508993) | 77 |  |

Yayın başarısızsa önce Actions'taki hata adımı ve code diff; aynı sürümü körlemesine tekrar yükleme. PWA'da eski sürüm sorunu için hash'ler/worker release ve gerçek cache geçişini incele; kullanıcıya tarayıcı verisi sildirme veya hesabı kapattırma ilk çözüm değildir.

Gerekirse son çalışan Cloudflare dağıtımına dön veya main'e revert commit'i oluştur. 8.5 şifreli BLOB ve düz yazmayı engelleyen trigger nedeniyle 8.4.1 veya öncesine doğrudan geri dönme; 8.5.0 da kaldırılan yedek tablosuna bağlıdır; anahtarları ve vault biçimini koruyan ileri yönlü düzeltme yap. Önce eski kodun yeni veri şemasını okuyabilmesini doğrula; kod rollback D1 rollback değildir. Veri kurtarma ayrı sürece tabidir.

## Ücretsiz kullanım hedefi

Tek ücretli kalem hubblestudy.com.tr alan adıdır. Ayrı VPS, yapay zekâ API'si veya abonelik gerekmez. Sağlayıcı koşulları değişebilir. Takip edilecekler: Actions süresi, Pages dağıtımı, API istekleri, D1 okuma/yazma ve depolama, Firebase kotaları. Önce gereksiz yayın, sorgu ve ağ trafiğini azalt. Sınırlar ve taşınabilecek öğrenci sayısı [GROUPS_PLAN.md](GROUPS_PLAN.md) içindedir. Yeni ücretli plan yalnız proje sahibinin kararıyla.

Güncel sağlayıcı yönergeleri:
- https://developers.cloudflare.com/pages/functions/local-development/
- https://developers.cloudflare.com/pages/platform/limits/
- https://developers.cloudflare.com/d1/platform/pricing/
- https://developers.cloudflare.com/workers/platform/pricing/
- https://docs.github.com/en/billing/concepts/product-billing/github-actions

## iPhone ve iPad’de Google girişi

Google Cloud odak-1bfed projesindeki Firebase Web OAuth istemcisinde `https://hubblestudy.com.tr/__/auth/handler` ve `https://odak-yks.pages.dev/__/auth/handler` dönüş adresleri tanımlıdır; ikisi de korunur. iPhone ve iPad’de Safari sekmesi ve kurulu uygulama aynı yolu kullanır; diğer cihazlarda açılır pencere sürer. Önizlemede denemek için dalın `https://<dal>.odak-yks.pages.dev/__/auth/handler` adresi de aynı listeye eklenmelidir, yoksa Google `redirect_uri_mismatch` gösterir. Kurulu iPhone uygulamasında Google hesabı seçimi, uygulamaya dönüş, iptal ve tekrar açılışı kontrol et. Worker yalnızca Firebase giriş yardımcılarını sabit proje adresinden getirir. Bu yol D1 kullanmaz.
