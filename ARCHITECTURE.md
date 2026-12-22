# Teknik mimari

## Üretim

```mermaid
flowchart TD
  B[Tarayıcı ve Web Crypto] -->|HTTPS ve statik dosyalar| P[Cloudflare Pages]
  B -->|Şifreli hesap JSON'u| W[Pages _worker.js]
  W -->|DB binding| D[(Cloudflare D1 study)]
  G[Halka açık GitHub main] --> A[GitHub Actions test ve yayın]
  A --> P
```

Uygulama sade HTML, CSS ve JavaScript ile yazılmıştır. Framework, harici UI kütüphanesi, çalışma zamanında npm paketi veya harici yapay zekâ servisi gerektirmez. GitHub Actions Node 24'te test yapar ve Wrangler ile Pages projesine statik dosyalar ve Worker gönderir. Arka uç D1'i kullanır. Hesap JSON'u tarayıcıda açılır, uygulama belleğinde düzenlenir, şifrelenerek yazılır. Normal veri kaydı önceki siteye veya ChatGPT hesabına bağlanmaz.

## Dosya haritası (GitHub kökü)

| Dosya | Sorumluluğu |
| --- | --- |
| index.html | Tek HTML kabuğu, PWA manifest/meta, giriş ve içerik alanları, başlık, nav, dialog, betik sırası |
| pwa.js | Kurulum rehberi, Android yükleme olayı, standalone algılama, service worker kaydı, gerçek sayfa/worker sürüm kontrolü ve güvenli yenileme |
| startup.js | Kararlı açılış ekranı; uzayan açılışta yeniden deneme, gereksiz erken hata veya veri temizleme yok |
| prepare-pwa.mjs | İçerik imzalı JS/CSS URL’leri, ortak HTML/worker sürüm kimliği ve precache bütünlük manifesti |
| service-worker.js | Statik kabuğun sürümlü önbelleği, API bypass ve güvenli otomatik sürüm etkinleştirme |
| manifest.webmanifest, odak-pwa.svg, odak-*.png | PWA görünümü ve yerel uygulama simgeleri |
| app.js | seed, ortak yardımcılar, yerel tarihler, timer capture/split, beş ana rota ve üç Çalışma alt rotası, takvimli planlayıcı, sayfa çizimi, görev/tekrar işaretleri ve bulut/legacy veri doğrulaması |
| profile.js | Puan türü ve programlar, hedef formu, rank/goal doğrulaması, geçmiş şema yükseltme ve arşiv |
| lessons.js | Sabit ders kimlikleri, renk/ikon/katalog, alan filtreleri, geometri eşleştirme, kaynak seçicisi, manuel süre ve konu arama |
| resources.js | Kaynak oluşturma/düzenleme, bölüm/konu yapısı, normalizeBook/recalc, işaretleme, sayfalama |
| sessions.js | Görev düzenleme, finishTimer, kaynak seçimi, süre paylaştırma, sessionProgress, ortak konu öneri alanı + çoklu tarih seçilen planReview |
| analytics.js | dailyData, seri, günlük hedef, motivasyon, hafta/ay grafik ve zaman çizelgesi |
| exams.js | Sınav şemaları, soru sayıları, eski TYT uyumluluğu, deneme düzenleme ve trendler |
| theme.js | themes/planets, tema önizleme, meta/icon, saat bazlı gökyüzü SVG üretimi |
| firebase-config.js | Herkese açık Firebase Web istemci yapılandırma şablonu (`isFirebaseConfigured()`) |
| auth.js | Firebase Auth Web SDK sarmalayıcısı (Google, e-posta/şifre, e-posta doğrulama, şifre sıfırlama, oturum kalıcılığı, çıkış, hesap silme, Türkçe hata eşleme) |
| offline.js | Güvenilen cihaz izni, şifreli son onaylı çalışma alanı, IndexedDB CryptoKey, cihaz erişiminin iptali |
| sync.js | Firebase Auth giriş/kayıt/doğrulama/şifre sıfırlama ekranları, AES-GCM, REST istemcisi, save/push/pull, şifreli bekleyen kayıt ve çakışma birleştirme |
| app.css | Temel koyu tasarım, sayfa düzeni, bileşenler, mobil navigasyon |
| study.css | Çalışma akışları, kaynak hiyerarşisi, grafik, temalar, animasyon ve ek mobil kurallar |
| icon.svg, mars.svg, neptune.svg, favicon.svg, night.svg | Gezegen simgeleri ve sahne |
| _headers | Güvenlik başlıkları; service worker ve manifest yeniden doğrulama |
| _worker.js | Pages Advanced Mode Worker, /api/health ve /api/cloud |
| odak.test.mjs | node:test, bellek içi SQLite, gerçek istemci kodu ve RS256 JWT doğrulaması ile 29 senaryo |
| package.json | Node 24 ve npm test |
| .github/workflows/deploy.yml | CI ve mevcut Pages projesine yayın |
| .gitignore | Yerel veri, bağımlılık, ortam değişkenleri ve zip dosyalarını dışlama |

Kaynaklar üretim deposunda düz köktedir. Eski arşivlerde public/ ve tools/ gibi dizinler olabilir; güncel GitHub düzeni önceliklidir. Workflow dist/ içine `*.js *.css *.svg *.png *.webmanifest index.html _headers` kopyalar. Markdown, .mjs test, Git verileri ve gizli dosyalar dağıtıma dahil edilmez.

## İstemci akışı

Betikler klasik script olarak yüklenir ve global yardımcıları paylaşır. index.html içindeki sıra app → pwa → profile → lessons → resources → sessions → analytics → exams → theme → firebase-config → offline → auth → sync şeklindedir (startup betiği önce yüklenir). Fonksiyon bildirimleri ve bazı ortak değişkenler diğer betiklere bağlıdır. Yeni kütüphane veya ES module düzenine geçmeden önce bu bağımlılıkları incele. Oturum açma ve ilk çizim sync.js sonundadır. İlk açılışta güvenilen cihazın şifreli kaydı varsa ağ durumundan bağımsız olarak önce yerel çalışma alanı açılır, Firebase gözlemcisi ve doğrulanmış bulut eşitlemesi arka planda devam eder. Yerel kayıt yoksa veya okunamazsa aynı açılış ekranında Firebase sonucu beklenir; oturum yoksa giriş formu, kayıtlı oturum varsa çalışma alanı, doğrulanmamış hesap varsa doğrulama ekranı açılır. Doğrulanmış çıkış yerel erişimi kapatır; geçici ağ hataları yerel çalışmayı engellemez. Cihaz kaydı okuması ve token yenilemesi zaman aşımıyla sınırlıdır. Açılışın uzaması tek başına hata değildir.

Uygulama `db` adlı bellekteki tek kullanıcı durumunu tutar. URL hash ile Bugün, Kaynaklar, Tekrarlar, Denemeler ve İstatistikler arasında geçiş yapar. render() görevi sayfayı baştan çizmek, tick() zamanla değişen öğeleri güncellemektir. data-act öznitelikleri act() üzerinden olay delegasyonu sağlar. modal() ortak form/girdi/silme akışını yönetir. Kullanıcı metni esc() ile kaçışlanır. Yazılan değişiklik save() ile dirty olarak işaretlenir; scheduleDraft() AES-GCM ile şifreli anlık görüntüyü localStorage içinde hesap bazlı benzersiz anahtarda tutar. push() yerel yazma girişimini bekler, yalnız sunucu revizyon onayından sonra ilgili taslağı temizler. Yeni düzenlemeler ağ isteğinden bağımsız olarak sıraya girer. 409 durumunda push() otomatik olarak güncel bulut kaydını okuyup kimlik ve alan düzeyinde birleştirerek revizyonlu yazmayı tekrar dener. Uyumsuz aynı alanlarda bulut, mevcut kaydın silinmesi karşısında silme kazanır; açık form kapandığında sürdürülür. Ayrıntı DATABASE.md. 

Kullanıcıya yönelik JSON yedek dışa/içe aktarma kontrolleri kaldırılmıştır. Eski şemalarda bulunan `archive` alanları doğrulanıp bulut verisinde korunur, ancak arayüzden geri yüklenmez. `upgrade()` bulut verisini mevcut şemaya uyumlu hale getirir; `valid()` eski yedek formatının doğrulanmasına dair yardımcı olarak `app.js` içinde durur ancak mevcut akışta çağrılmaz.

Tekrar programı her yeni kayıtta açık tarih dizisi reviewDates ve eş uzunluktaki checks ile temsil edilir. Legacy dört işaretli kayıtlar reviewDates()/reviewMap() ile okunur; mergeTopic() işaretleri indeks yerine tarihe göre birleştirir. Yerel tarihler YYYY-MM-DD, epoch süreleri milisaniye, hedef/görev süreleri dakika, gün içindeki spans değerleri milisaniye kullanır. Yedek kimlikleri UUID'dir. İstatistikler kaynak sürelerini ve dersleri birlikte değerlendirir. Süreyi iki kez sayma. Kaynak adı değişse bile eski oturumun anlamı korunmalı. Ders kimlikleri array indeksleri olduğundan mevcut sıralamayı bozma. Yeni konu katalogları eklenebilir fakat eski indeksler değişmemelidir.

PWA kaydı pwa.js içinde yapılır. Service worker yalnızca allowlist'teki statik kabuğu SHA-256 bütünlük denetimiyle sürümlü cache'e alır; API ve hesap içeriği cache edilmez. Ana sayfa ağ öncelikli, ağ başarısızlığında doğrulanmış kabuk kullanılır. JS/CSS URL sürümleri dosya içeriğinden üretilir; değişen dosyalar önceki worker'ın cache anahtarıyla eşleşmez. HTML odak-release meta kimliği ile worker GET_RELEASE mesajının döndürdüğü kimlik karşılaştırılır. Aynı sürümde worker sessiz etkinleşir, sayfa yeniden yüklenmez. Gerçek farklı sürümde açık form, çalışan veya bitmemiş kronometre, bekleyen kayıt ve hesap işlemi korunur; yalnız gerçek çalışma zamanlayıcısı nedeniyle ertelenen güncelleme kullanıcıya bildirilir. Sürüm protokolü bulunmayan eski worker ilk geçişte bir defalık önceki davranışı gösterebilir.

`offline.js` yalnızca oturumu açık tutmayı seçen cihaz için UID/cihaz erişim işareti ve IndexedDB'de son onaylı görüntü/revizyon ile çıkarılamayan CryptoKey saklar. Sync.js çevrimdışı açılışta bu görüntüyü ve şifreli taslakları yükler; kullanıcı oturumunu taklit etmez ve gerçek Firebase token olmadan sunucu isteği göndermez. Ağ dönünce doğrulanmış read → push/pull üzerinden mevcut 409 birleştirmesi kullanılır. Yerel cihaz erişimi iptali ve sonraki çevrimiçi Firebase çıkış işareti auth.js ile birlikte ele alınır. Kullanıcı verilerinin Cache Storage içindeki uygulama kabuğuyla karışmaması gerekir.

## Arka uç

API yalnız iki yol sunar. /api/health GET veritabanı tablosunu erişim açısından kontrol eder. /api/cloud POST hesap kaydını okur, revizyonlu kaydeder, siler; eski aktarım isteğini 410 ile reddeder. Diğer API yolları 404 döner. Statik sayfalar env.ASSETS tarafından sağlanır. Pages ayarlarındaki DB bağlantısı olmadan sağlık ve kayıt çalışmaz.

Worker güvenlik ve veri protokolü [DATABASE.md](DATABASE.md) içinde. Ağ hatası, fazla istek, yetersiz yetki, bozuk veri, çakışma ve D1 hataları farklı durumlar olarak ele alınmalı. Mevcut sağlık endpoint'i tabloya erişim göstergesidir, bütün kullanıcı verilerini doğrulayan bir test değildir.

## Genişletme önerisi

Yeni özellik için önce hangi durum alanı, hangi modül ve hangi render/save akışının değiştiğini belirle. Şema değişikliği gerekiyorsa seed, valid, upgrade ve testleri beraber gözden geçir. Yeni API yolu eklerken erişim kontrolüne, cache ve veri minimizasyonuna dikkat et. Yeni harici runtime bağımlılığı eklemek için gerçek ihtiyaç ve ücretsiz kullanım etkisini değerlendir.
