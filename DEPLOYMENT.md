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
5. Berat normal sitede gerçek kullanım testini yapar; geliştirici otomatik ve gerekli hedefli teknik testleri yürütür. Kullanıcıdan bir sürümü elle yüklemesi istenmez, güvenli otomatik PWA güncellemesi korunur.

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

Son adım `GET https://odak-yks.pages.dev/api/health` yanıtında ready, yayınlanan paket sürümü, şifreleme, kurtarma (false), hız sınırlayıcı (false), hesap silme (server-v1) ve Firebase yapılandırması kontrolüdür. Worker'ın mevcut sözleşmesi version (package.json ile aynı; şu an 9.3.3), transport binary-v1, storage packed-v2, encryption aes-gcm-v1, recovery false, rateLimit false (8.6.3'ten beri hesap bazlı sayaç yok), resetAt, sync event-v1, realtime websocket-v1, offline trusted-v2, transfer false. Sağlık kontrolü tablo erişimini kanıtlar, gerçek kullanıcı deneyimini değil. Belgeler, .mjs testleri ve yedekler dist'e girmez.

## Özel canlı bağlantı Workerı

`realtime/worker.mjs` ve `realtime/wrangler.jsonc` ayrı `odak-realtime` Worker'ını tanımlar. Ücretsiz SQLite Durable Object migration'ı ile kurulur; uygulama kalıcı DO storage kullanmaz. Worker'ın public workers.dev/preview URL'leri kapalıdır; varsayılan dış HTTP yanıtı 404. DB/anahtar/Firebase sırrı binding'i yoktur. Pages doğrulanmış hesap + origin bazında kapalı namespace'e erişir.

Kurulum/güncelleme için `Odak Realtime` manuel workflow (`.github/workflows/realtime.yml`) kullanılır. Worker yayınlamak için Pages tokenından ayrı Workers Scripts düzenleme yetkili kısa süreli `ODAK_REALTIME_API_TOKEN` Secret gerekebilir. Rutin Pages yayınları bu tokenı kullanmaz. Cloudflare Pages Settings → Bindings → Production altında `REALTIME` Durable Object namespace'i olarak `odak-realtime` / `SyncRoom` eklenir. Mevcut DB binding ve Secret'lar değiştirilmez. Preview'a üretim bağlantısı eklenmez. Main Pages yayını ancak bu Worker hazır ve binding eklenmişse yapılır; sağlık kontrolü gerçek DO'dan yanıt bekler. Sonrasında geçici Worker dağıtım tokenı kaldırılır.

## Grup odası Worker’ı

- Üretim: `odak-groups` / `GroupRoom`, dışarıya kapalı; Pages Production’a `GROUPS` adıyla bağlıdır. Önizleme: Pages preview `DB`=`odak-yks-preview-db`, `GROUPS`=`odak-groups-preview` / `GroupRoom` ve üretimden ayrı bir `ODAK_DATA_KEY_1` kullanır. Firebase Authentication üretimle ortaktır.
- Oda Worker’ı Pages ile birlikte yayımlanmaz. `groups/worker.mjs` değişince ayrıca dağıtılır: önizleme için `npx --yes wrangler@4.92.0 deploy --config groups/wrangler.jsonc`, üretim için aynı komutun sonuna `--env production`. Üretimde önce oda, sonra site yayımlanır.
- Grup tabloları ilk grup isteğinde mevcut D1’e eklenir. Bildirimleri inceleyecek hesaplar `ODAK_GROUP_REVIEWERS` değişkeniyle tanımlanır.
- Pages uyumluluk tarihi `2026-12-17` olduğu için Firebase hesap sorgusu `redirect: "error"` kullanmaz; `manual` ile yönlendirmeyi izlemez.

## Firebase ve Cloudflare ayarları (kurulu; devir referansı)

Mevcut Firebase projesinin Authentication sağlayıcıları Google ve E-posta/Şifre. Web istemcisinin `apiKey`, authDomain, projectId, appId bilgileri firebase-config.js'dedir; bunlar hesap şifresi veya sunucu sırrı değildir. Authorized domains listesinde canlı adres bulunmalıdır. Test alanları yalnız ihtiyaç halinde ve doğru projede yönetilir. Firestore etkinleştirmek gerekmez.

Cloudflare Pages ortamında:

- `FIREBASE_PROJECT_ID`: mevcut Firebase proje kimliği.
- `ODAK_DATA_KEY_1`: üretim için yeni oluşturulmuş Secret; gizli değer 64 hex karakter (256 bit). `ODAK_DATA_KEY_VERSION` varsayılan 1. Anahtar değiştirme/kurtarma [BACKUP.md](BACKUP.md).
- `ODAK_DATA_SECRET`: artık kullanılmayan eski değişken; eski yedekler ayrı karar.
- `ODAK_DATA_KEY_1_RECOVERY`: GitHub Actions Secrets içinde sahibinin onayladığı şifreli anahtar yedeği; normal yayın işi kullanmaz.
- `DB`: mevcut D1 binding.

Bunların değerleri hiçbir belgeye veya günlük kaydına konmaz. Yeni proje/kurulum yalnız bilinçli taşıma gereğinde, [BACKUP.md](BACKUP.md) planıyla yapılır. Yapılandırmayı rutin görev için değiştirme.

## Ad ve iki adres

- Görünen ad Hubble’dır. `odak` geçen iç adlar (depo, Pages projesi, D1, Worker’lar, `odak.*` cihaz anahtarları, `X-Odak-*` başlıkları, `odak-vault-v1` ve `odak-invite-v2` şifreleme etiketleri) bilerek korunur; değiştirilirse kayıtlar açılamaz veya cihazdaki veri kaybolur.
- hubblestudy.com.tr Turhost’tan alındı; ad sunucuları Cloudflare’dedir ve alan adı `odak-yks` Pages projesine bağlanır. Firebase izinli alanlarına `hubblestudy.com.tr`, Google OAuth istemcisine `https://hubblestudy.com.tr/__/auth/handler` eklenir.
- Tarayıcıdaki oturum, çevrimdışı kopya ve gönderilmemiş kayıtlar adrese bağlıdır, yeni adrese taşınmaz. Eski adres bu yüzden kapatılmaz ve sunucudan yönlendirilmez: eski adresteki cihaz bekleyen kaydını yine kendi gönderir. Yeni adreste giriş yapan öğrenci bulut kaydını görür.
- Arama motorları için asıl adres hubblestudy.com.tr’dir: `index.html` iki adreste de aynı `canonical` etiketini taşır. Eski adrese `noindex` veya robots.txt yasağı konmaz; konursa bu işaret okunamaz. Herkese açık sayfalar `pages.mjs` içindeki listeden üretilir; `sitemap.xml` aynı listeden çıkar. `examDate` yenilenince aynı dosyadaki başvuru ve sonuç tarihleri de yenilenir, yıl uyuşmazsa derleme durur.
- İki adres `_worker.js` içindeki `roomName` ile aynı canlı odayı kullanır.

## Önizleme ve erken erişim

20 Aralık 2026 kararına göre ayrı test sitesi günlük geliştirmede beklemede. Daha önce kurulan test dalı, https://test.odak-yks.pages.dev ve odak-yks-preview-db korunur. Kaydedilmiş önceki doğrulamaya göre üretim ve önizleme D1 ayrıdır, **Firebase Authentication ortaktır**; bir Firebase hesabının silinmesi iki ortamı da etkileyebilir. Yeni preview push'ları otomatik yayın tetikleyebildiğinden rutin belge/işler için gereksiz dal yüklemesi yapma.

Normal site kamuya duyurulmamış geliştirme/kullanım testi için kullanılmaktadır. Test hesabı kullan; mevcut öğrenci verilerine dokunma. Erken erişim duyurusu ve eski hesapların kontrollü temizliği ayrı ürün kararlarıdır. 8.3 sürümünde sahibinin onayladığı tek seferlik D1 TEXT kayıt temizliği sağlık kontrolünde gerçekleşir; Firebase kimlik silme işlemi CI içine eklenmez.

## Sıkıştırma ve başlıklar

`_headers` içindeki `no-transform` yalnız `/` ve `/odak-shell.bin` için geçerlidir. Pages buna rağmen `/` yanıtına analiz betiği ekler; çevrimdışı kabuk bu yüzden değişmeyen `/odak-shell.bin` kopyasından okunur ve bütünlüğü onunla denetlenir. Betik, stil ve SVG dosyalarında bu başlık bulunmaz, çünkü Cloudflare onları ancak o zaman sıkıştırır. Bütün dosyalara yeniden eklenirse ilk açılış yaklaşık 150 KB yerine 490 KB indirir.

## Yayın kanıtı ve sorun çözme

8.8.4 (24 Aralık 2026): [70f9bf2](https://github.com/beratygt0/Odak/commit/70f9bf2a01e610ef88c30e39936be0de2d6e3c7d), [Actions 51648174807](https://github.com/beratygt0/Odak/actions/runs/51648174807). 117/117 test, üretim yayını ve canlı varlık doğrulaması başarılı; gerçek iPhone testi bekliyor. 8.8.5 için ürün sahibinin talebiyle yerel test çalıştırılmadı.

Son doğrulanmış yayın, 25 Aralık 2026: [48d557d](https://github.com/beratygt0/Odak/commit/48d557d), [Actions 51830904405](https://github.com/beratygt0/Odak/actions/runs/51830904405). Otomatik testler, üretim Pages dağıtımı ve API 9.1.0 sağlık doğrulaması başarılı; gerçek telefonda denenmedi.

Önceki doğrulanmış yayın, 25 Aralık 2026: [900c578](https://github.com/beratygt0/Odak/commit/900c5782478bf33a2732c0c4a35b4ea32346e35e), [Actions 51815746616](https://github.com/beratygt0/Odak/actions/runs/51815746616). 169/169 otomatik test, üretim Pages dağıtımı ve API 9.0.0 sağlık doğrulaması başarılı; `odak-groups` odası ve `GROUPS` bağlantısı bu yayından önce kuruldu. Canlıda gerçek hesapla grup denenmedi.

Önceki doğrulanmış yayın, 25 Aralık 2026: [a1db4ee](https://github.com/beratygt0/Odak/commit/a1db4ee534a759ec7303361deba3d2208c91125e), [Actions 51791597429](https://github.com/beratygt0/Odak/actions/runs/51791597429). 128/128 otomatik test, üretim Pages dağıtımı ve API 8.9.0 sağlık doğrulaması başarılı. iPhone’da Google girişini ve yeni Denemeler’i önizlemede Berat denedi.

Önceki doğrulanmış yayın, 24 Aralık 2026: [2009932](https://github.com/beratygt0/Odak/commit/2009932abb286e8d5d6d4588d467ba710a73f7f4), [Actions 51660880262](https://github.com/beratygt0/Odak/actions/runs/51660880262). 119/119 otomatik test, üretim Pages dağıtımı ve API 8.8.9 sağlık doğrulaması başarılı. Planlayıcı tekrarları ve günlük hedef seçici yerel dar tarayıcıda sentetik veriyle doğrulandı. Canlı sitede oturum açılamadığı için gerçek hesapla denenmedi.

Önceki doğrulanmış yayın, 24 Aralık 2026: [4f41620](https://github.com/beratygt0/Odak/commit/4f416209af4b314b95402ce7d52abf6e0d47ae14), [Actions 51657306263](https://github.com/beratygt0/Odak/actions/runs/51657306263). 119/119 otomatik test, üretim Pages dağıtımı ve API 8.8.8 sağlık doğrulaması başarılı. Mobil kaydırma çubuğu ve günlük hedef dairesi yerel tarayıcıda sentetik veriyle doğrulandı. Canlı sitede oturum açılamadığı için gerçek hesapla denenmedi.

Önceki doğrulanmış yayın, 24 Aralık 2026: [086d0df](https://github.com/beratygt0/Odak/commit/086d0dfe33803f34d6e5214364eda477d6b4a5c1), [Actions 51653115775](https://github.com/beratygt0/Odak/actions/runs/51653115775). 118/118 otomatik test, üretim Pages dağıtımı ve API 8.8.7 sağlık doğrulaması başarılı. Planlayıcı sürükle-sil, kalemle görev içeriği ve güne taşıma yerel tarayıcıda sentetik veriyle doğrulandı. Canlı sitede oturum açılamadığı için gerçek hesapla Planlayıcı denenmedi.

Önceki doğrulanmış yayın, 24 Aralık 2026: [18d04a6](https://github.com/beratygt0/Odak/commit/18d04a68f843d0493945461d1b0d844ff3461b5e), [Actions 51649702135](https://github.com/beratygt0/Odak/actions/runs/51649702135). Otomatik test, üretim Pages dağıtımı ve API 8.8.5 sağlık doğrulaması başarılı. İlk yayın girişimindeki eski sabit sürüm testi paket sürümüne bağlandı.

Önceki doğrulanmış uygulama yayını (23 Aralık 2026): [df7fdc2](https://github.com/beratygt0/Odak/commit/df7fdc23e0062aa55b0659dcac8646ca99d050ec), [Actions 51307635538](https://github.com/beratygt0/Odak/actions/runs/51307635538). Node 24 üzerinde npm test, üretim Pages dağıtımı ve 8.6.5 API sağlık doğrulaması başarılı; preview işi atlandı. Gerçek iPhone doğrulaması bekliyor.

23 Aralık 2026: [8a8f708](https://github.com/beratygt0/Odak/commit/8a8f708c7d5e1b7bf6de35d05939c2cd5f2b6a7b), [Actions 51177863145](https://github.com/beratygt0/Odak/actions/runs/51177863145), 81/81 test ve üretim yayını başarılı; canlı API 8.3 / packed-v2. Her iki ortamın study tablosu 0 kayıt; eski preview insert'leri reddedilir. Firebase Authentication'daki iki eski hesap silindi ve proje kullanıcı listesinin boş olduğu doğrulandı. Gerçek cihaz ve büyük hesap CPU testleri bekliyor.

Önceki uygulama yayını (22 Aralık 2026): [40590ebe](https://github.com/beratygt0/Odak/commit/40590ebe728a3c3c0eaa2af5c584f9e6a63a7ae9), [Actions 51030508993](https://github.com/beratygt0/Odak/actions/runs/51030508993), Node 24 ile 77/77 otomatik test, deploy/sağlık adımı başarılı. Bu bir tarihsel yayın kaydıdır, her yeni commit'in veya gerçek iPhone testinin otomatik kanıtı değildir.

Yayın başarısızsa önce Actions'taki hata adımı ve code diff; aynı sürümü körlemesine tekrar yükleme. PWA'da eski sürüm sorunu için hash'ler/worker release ve gerçek cache geçişini incele; kullanıcıya tarayıcı verisi sildirme veya hesabı kapattırma ilk çözüm değildir.

Gerekirse son çalışan Cloudflare dağıtımına dön veya main'e revert commit'i oluştur. 8.5 şifreli BLOB ve düz yazmayı engelleyen trigger nedeniyle 8.4.1 veya öncesine doğrudan geri dönme; 8.5.0 da kaldırılan yedek tablosuna bağlıdır; anahtarları ve vault biçimini koruyan ileri yönlü düzeltme yap. Önce eski kodun yeni veri şemasını okuyabilmesini doğrula; kod rollback D1 rollback değildir. Veri kurtarma ayrı sürece tabidir.

## Ücretsiz kullanım hedefi

Ayrı VPS, ücretli domain, yapay zekâ API'si veya ChatGPT Plus gerekli değil. Sağlayıcı koşulları değişebilir. Takip edilecekler: Actions süresi, Pages dağıtımı, API istekleri, D1 okuma/yazma ve depolama, Firebase kotaları. Önce gereksiz yayın, sorgu ve ağ trafiğini azalt. Yeni ücretli plan veya domain yalnız proje sahibinin kararıyla.

Güncel sağlayıcı yönergeleri:
- https://developers.cloudflare.com/pages/functions/local-development/
- https://developers.cloudflare.com/pages/platform/limits/
- https://developers.cloudflare.com/d1/platform/pricing/
- https://developers.cloudflare.com/workers/platform/pricing/
- https://docs.github.com/en/billing/concepts/product-billing/github-actions

## iPhone ve iPad’de Google girişi

Google Cloud odak-1bfed projesindeki Firebase Web OAuth istemcisinde mevcut dönüş adreslerini koruyarak `https://odak-yks.pages.dev/__/auth/handler` adresini yetkilendir. iPhone ve iPad’de Safari sekmesi ve kurulu uygulama aynı yolu kullanır; diğer cihazlarda açılır pencere sürer. Önizlemede denemek için dalın `https://<dal>.odak-yks.pages.dev/__/auth/handler` adresi de aynı listeye eklenmelidir, yoksa Google `redirect_uri_mismatch` gösterir. Firebase izinli alanlarında odak-yks.pages.dev olmalı. Kurulu iPhone uygulamasında Google hesabı seçimi, uygulamaya dönüş, iptal ve tekrar açılışı kontrol et. Worker yalnızca Firebase giriş yardımcılarını sabit proje adresinden getirir. Bu yol D1 kullanmaz.
