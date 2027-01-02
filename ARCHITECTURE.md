# Hubble — teknik mimari

## Sistem

```mermaid
flowchart TD
  G[GitHub main] --> CI[GitHub Actions / Node 24]
  CI --> P[Cloudflare Pages]
  P --> B[Tarayıcı veya PWA]
  B --> F[Firebase Authentication]
  B --> L[Sıkıştırılmış cihaz kaydı ve taslaklar]
  B -->|Bearer + sıkıştırılmış durum| W[Pages Worker]
  W -->|Firebase ID token doğrulama| J[Google JWKS]
  W --> D[(Cloudflare D1 / study ve grup tabloları)]
  B <-->|Revizyon bildirimleri| W
  W <-->|REALTIME binding| R[odak-realtime / Durable Object]
  W <-->|GROUPS binding| O[odak-groups / Durable Object]
```

Sade HTML/CSS/JavaScript, runtime framework veya yapay zekâ servisi yok. Firebase Web SDK sabit sürümlü CDN modüllerinden yüklenir. Cloudflare Pages Direct Upload mevcut üretim projesini sağlar; Worker API ve statik varlıkları sunar; ayrı özel `odak-realtime` Worker, Durable Object Hibernation WebSocket ile yalnız bildirimleri taşır. Her hesabın çalışma alanı tarayıcıda çözülür ve bellek içinde düzenlenir; D1'e GZIP/ham UTF-8 ikili kayıt 8.5 ile Worker tarafında AES-GCM şifrelenerek yazılır ve 8.4 istemcisi paketi ağda doğrudan ikili biçimde taşır; 8.4.1 eski JSON/Base64 aktarım desteğini kaldırır. _routes.json yalnız /api/* ve /__/auth/* isteklerini Worker yoluna alır, statik dosyalar doğrudan Pages üzerinden sunulur. Protokol, kapasite ve kurtarma sınırları [DATABASE.md](DATABASE.md).

## Dosya haritası

Depo kökünde düz dosya düzeni bulunur. Eski ZIP dizinleri esas alınmaz.

| Dosya | Görev |
| --- | --- |
| `index.html` | HTML kabuğu, giriş/içerik, üst-alt menü, dialog, PWA meta ve betik sırası |
| `startup.js` | Uzayan ilk açılışta Türkçe yeniden dene; oturum veya kayıt temizlemez |
| `app.js` | Bellekteki db, seed, ortak yardımcılar, zaman, rota/render/tick, Bugün, planlayıcı, ders bazlı görev/rutin/tekrar sıralaması ve işareti, legacy valid |
| `profile.js` | Profil, puan türü, program, hedef formu ve upgrade/migrasyon |
| `lessons.js` | Sabit ders kimlikleri, katalog, ders renkleri, kaynak seçici, manuel süre, konu araması |
| `resources.js` | Kaynak oluşturma/düzenleme, hiyerarşi, normalizeBook/recalc, işaretler, sayfalama, yerel arama ve filtreler |
| `sessions.js` | Görev ve rutin düzenleme, rutinlerin tarih bazlı görünümü ve eski yinelemelerin geçişi, kronometre bitirme, çoklu kaynak süreleri, ortak konu alanı/tekrar takvimi |
| `analytics.js` | Günlük özet, seri, hedef, motivasyon ve hafta/ay/gün istatistikleri, kişisel kaynak ve deneme özetleri |
| `exams.js` | Sınav türleri, soru şemaları, eski TYT ve branş denemesi uyumu, net grafiği, deneme formu, sonuç sayfası, konu ve neden işaretleme, hedef netler |
| `ranking.js` | Puan ve sıralama tahmini: yıllık katsayılar ve ÖSYM dağılımı, TYT ile alan denemesini eşleştirme, tahmin penceresi, OBP alanı |
| `examclock.js` | Saatli deneme: kronometre üstünde ders blokları, tam ekran saat, bitirme ve sonucu bekleyen denemeler |
| `theme.js` | Gezegen renkleri, ikon, tema meta ve dinamik kronometre sahnesi |
| `firebase-config.js`, `firebase.json` | Herkese açık istemci yapılandırması ve proje şablonu; sır içermez |
| `auth.js` | Google/e-posta, Firebase SDK, kalıcılık, doğrulama, token, çıkış |
| `offline.js` | Cihaz erişim işareti, IndexedDB sıkıştırılmış kopya, iptal ve okuma süresi sınırı |
| `sync.js` | Oturum ekranları, yerel-öncelikli açılış, API, GZIP/ham paket, revizyon, taslak, 409 birleştirme |
| `app.css`, `study.css` | Tema, form, responsive düzen, kaynak/çalışma ekranları, navigasyon ve safe-area |
| `groups.css` | Gruplar sekmesinin bütün görünümü |
| `pwa.js` | Kurulum, standalone algılama, worker kaydı ve güvenli otomatik sürüm geçişi |
| `service-worker.js` | Statik kabuk allowlist, bütünlük ve cache; API bypass |
| `build.mjs`, `build.test.mjs` | Tarayıcı paketi, izin verilen yayın dosyaları ve üretim önbelleği kontrolleri |
| `prepare-pwa.mjs` | İçerik hash'li JS/CSS URL, ortak sürüm kimliği, precache bütünlüğü |
| `manifest.webmanifest`, `odak-*.png`, `odak-pwa.svg` | Kurulabilir PWA bilgileri ve simgeler |
| `icon.svg`, `mars.svg`, `neptune.svg`, `favicon.svg`, `night.svg` | Yerel marka ve sahne varlıkları |
| `_worker.js`, `_headers`, `_routes.json` | Sağlık, bulut ve WebSocket API'leri, Firebase giriş yardımcıları, HTTP başlıkları ve Worker yönlendirme kapsamı |
| `realtime/worker.mjs`, `realtime/wrangler.jsonc` | Özel revizyon bildirimi Worker'ı, SyncRoom Durable Object ve bağımsız Wrangler yapılandırması |
| `galaxy.js` | Gruplar’ın manzarası ve üyeleri temsil eden yoldaşlar (düz SVG) |
| `intro.js`, `intro.css` | Giriş yapmamış ziyaretçiye giriş kutusunun çevresinde gösterilen tanıtım |
| `gece.webp` | Tanıtım ve araç sayfalarının geniş manzarası; `night.svg` dosyasından 2700×720 üretildi. O çizim değişirse bu da yenilenir |
| `pages.mjs`, `pages.css`, `pages.js` | Herkese açık araç sayfaları ve `sitemap.xml`; derlemede üretilir, stil sayfanın içindedir. Dersler `lessons.js`, soru sayıları `exams.js`, ay `galaxy.js` dosyasından gelir |
| `robots.txt`, `paylas.jpg` | Arama motoru kuralları ve bağlantı paylaşım görseli; çevrimdışı önbelleğe girmez |
| `groups.js` | Gruplar ekranları, kronometre olaylarının gruplara iletilmesi, canlı oda bağlantısı |
| `groups/worker.mjs`, `groups/wrangler.jsonc` | Grup odası (`GroupRoom` Durable Object): canlı durum, hazır sıralama ve açık ekranlara bildirim. Üretim Worker’ı `odak-groups`, önizleme Worker’ı `odak-groups-preview` |
| `odak.test.mjs`, `package.json` | Node 24 testleri, geçici SQLite, sentetik JWT, istemci/pwa maketleri |
| `.github/workflows/deploy.yml` | Test ve mevcut Pages projesine dağıtım |
| `.github/workflows/realtime.yml` | Özel realtime Worker'ın ayrı, manuel dağıtımı |
| `.gitignore`, `.gitattributes` | Yerel veri/sır dışlama ve Git metin kuralları |

## İstemci akışı

Geliştirmede klasik betikler ortak yardımcıları kullanır. Yayın öncesi esbuild bunları aynı sırayla tek bir kapalı fonksiyonda birleştirir. CSS tek dosyaya iner. Kaynak haritaları üretilmez. `prepare-pwa.mjs --dist` yayın dosyalarının parmak izlerini hesaplar. index.html yükleme sırası: startup → app → pwa → profile → lessons → resources → sessions → analytics → exams → ranking → examclock → theme → firebase-config → offline → auth → sync → galaxy → groups → intro. Betik sırası değişikliğinde bu bağımlılıkları denetle.

### İlk açılış

1. Statik HTML kabuğu hazır; başlangıç ekranı oturum sonuçlanana kadar görünür.
2. Kurulum rehberinin ilk gösterim koşulu kontrol edilir. Geçerli güvenilen cihaz kaydı bulunursa `openOfflineWorkspace` ağ durumundan bağımsız olarak son doğrulanmış sıkıştırılmış görüntüyü ve taslakları açar.
3. Yerel kayıt okumasına 2,5 saniyelik sınır uygulanır; eksik/bozuk kayıt çevrimiçi akışa döner. Geçerli kayıt varsa kullanıcı arayüzü Firebase/CDN yanıtını beklemez.
4. `startAuthObserver` arka planda Firebase'i başlatır; doğrulanmış aynı kullanıcı ile `resumeOnlineWorkspace` sunucu okuması yapıp eşitlemeyi sürdürür. Yeni/başka oturum çevrimiçi normal akıştan açılır; kesin çıkış veya doğrulanmamış hesap yerel erişimi devam ettirmez.
5. Kayıtlı cihaz yoksa Firebase sonucuna göre giriş, doğrulama veya çalışma ekranı çizilir. 12 saniyeyi aşan gerçek başlangıç ekranında yeniden dene görünür. Token için 10 saniye, API fetch için 15 saniye zaman aşımı kullanılır; geçici ağ hatası kesin çıkış sayılmaz.

Önbellek tahliyesi, geçersiz kayıt ve ilk giriş ağ bağımlılığını kaldırmaz. Firebase SDK'nin indirilmesi veya gerçek cihaz oturum davranışı için kesin süre garantisi yoktur.

### Durum, rotalar ve kayıt

Uygulamanın açılmış hesabı `db` içinde tek durumdur. URL hash'leri: #bugun, #calisma (kaynaklar/denemeler), #istatistik, #planlayici, #gruplar (davet bağlantısı #gruplar/KOD). Eski #kaynaklar ve #denemeler ilgili Çalışma alt sayfasına, eski #tekrarlar ve #calisma/tekrarlar Planlayıcı’ya taşınır. `render()` sayfayı çizer, `tick()` zaman değişimi öğelerini günceller; data-act → `act()` delegasyonu ve `modal()` ortak form akışı. Kullanıcı metni `esc()` ile kaçışlanır.

`save()` → dirty → `scheduleDraft()` sıkıştırılmış yerel taslak → `push()` revizyonlu yazma. Sunucu onayı ilgili taslağı temizler; 409 durumunda `mergeSnapshots()` güncel bulut ve ortak temel üzerinden birleşir. `/api/live` üzerinden yalnız revizyon bildirimleri gelir; `pull()` yalnız daha yeni revizyon bildirildiğinde veya silme/geri dönüş doğrulaması gerektiğinde çalışır. Soket kapanırsa görünür, çevrimiçi ve doğrulanmış oturumda 2, 5, 15, 30, 60 saniye, ardından en az 120 saniye arayla yeniden bağlanılır. Gizlenen sekme bağlantıyı ve zamanlayıcıyı kapatır. Sunucu bağlantı kaydından sonra D1 güncel revizyonunu bildirir. Açık düzenleyici/geçerli yazma bitene dek bildirim birleştirilip bekletilir. Periyodik API yoklaması yoktur. Çevrimdışı veya doğrulanmamış durumdayken yazma yok; hesap değişiminde eski ağ sonucunu uygulama.

### Uyumluluk

- seed/upgrade/normalizeBook ve eski veri şemaları birlikte düşünülür. Kullanıcıya dışa/içe aktarma kaldırılmıştır; legacy archive korunur, `valid()` mevcut bulut açılışında çağrılmaz.
- Yerel tarih YYYY-MM-DD; zaman damgası ve spans milisaniye, hedef/görev süreleri dakika. UUID kayıt kimlikleri, sabit sayısal ders indeksleri.
- Yeni serbest tekrarlar `reviewDates` ve aynı uzunlukta `checks` dizisi; eski dört plan tarih bazında eşlenir. Birleştirme tarih anahtarıyla yapılır.
- Çoklu kaynak süreleri oturum süresinin tamamını paylaşır; geçmiş kaydı değişen kaynak adından bağımsız anlamlı tut.

## PWA sürüm protokolü

Yayın paketi, herkese açık giriş sayfasının birebir kopyasını `odak-shell.bin` olarak içerir. Bu dosya hesap verisi taşımaz. Cloudflare canlı HTML sayfasına analiz betiği ekleyebildiğinden çevrimdışı kurulum bu kopyayı HTML dosyasının özgün SHA-256 değeriyle doğrular. İnternet yokken istemci kopyayı HTML olarak açar.

Service worker yalnız listeli statik varlıkları SHA-256 bütünlük ile sürümlü Cache Storage'a yükler. Ana sayfa ağ öncelikli (destekleniyorsa 3,5 saniye fetch zaman aşımı); ağ hatasında doğrulanmış kabuk. API, kullanıcı verisi ve üçüncü taraf origin'ler cache dışı. HTML/CSS/JS parmak izleri eski worker'ın yeni JS/CSS'i eski cache ile karıştırmasını önler.

HTML `odak-release` ile worker `GET_RELEASE` kimliği karşılaştırılır. Aynı sürümde sessiz etkinleşme; farklı sürümde açık form, bitmemiş kronometre, bekleyen kayıt ve hesap işlemi korunur. Yalnız gerçekten kronometrenin geciktirdiği güncelleme görünür uyarı verir. Eski protokolden ilk geçişte önceki davranış bir kez görülebilir.

Statik dosya değişikliklerinde `node prepare-pwa.mjs` çalıştır; index ve service worker'ı aynı commit'e dahil et. Yeni kabuk varlığı için allowlist'i gözden geçir.

## Sunucu ve sınırlar

- `GET /api/health` D1 tablo erişimini kontrol eder; tüm hesapların sağlıklı olduğunu kanıtlamaz.
- `POST /api/cloud` read/save/remove. Remove, Firebase kimliğinin silinmesini doğrulayıp D1 satırını temizler. Eski key/transfer/recovery işlemleri 410 döndürür.
- `GET /api/live` doğrulanmış WebSocket bağlantısı ile yalnız revizyon bildirir; özel Durable Object'a `REALTIME` binding'i üzerinden ulaşılır. `/__/auth/*` kapsamındaki izinli Firebase giriş yardımcıları D1 kullanmaz. Statik dosyalar Pages üzerinden sunulur; Worker statik geri dönüşü `env.ASSETS`, D1 binding'i `DB` kullanır. Tanımsız API yolları 404 döndürür.
- `POST /api/groups` grup işlemlerini, `GET /api/groups/live` canlı oda bağlantısını taşır. Kronometre olayında istemci tek istek gönderir; Worker bunu hesabın gruplarındaki `GROUPS` odalarına dağıtır. D1 esas kaynaktır, odadaki her şey yeniden kurulabilir. Sözleşme ve ölçümler [GROUPS_PLAN.md](GROUPS_PLAN.md) içindedir.
- `POST /api/feedback` geri bildirim formunu kaydeder: doğrulanmış hesap, düz metin, günde beş gönderim.
- D1 ve Firebase iki ayrı altyapı bileşenidir. İkili paket ve revizyon sözleşmesi [DATABASE.md](DATABASE.md).
- Güncel workflow dist'e yalnız uygulama varlıklarını alır; Markdown, test, sır ve yedek dağıtılmaz. Yayın ayrıntısı [DEPLOYMENT.md](DEPLOYMENT.md).

Yeni özellikte önce ilgili durum alanını, modülü, iş kuralını ve eşitleme etkisini belirle. API yolu, şema veya bağımlılık eklemenin gerçekten gerekli olup olmadığını değerlendir.
