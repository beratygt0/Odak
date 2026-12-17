# Teknik mimari

## Üretim

```mermaid
flowchart TD
  B[Tarayıcı ve Web Crypto] -->|HTTPS ve statik dosyalar| P[Cloudflare Pages]
  B -->|Şifreli hesap JSON'u| W[Pages _worker.js]
  W -->|DB binding| D[(Cloudflare D1 study)]
  W -.->|Yalnız isteğe bağlı eski hesap aktarımı| O[Önceki Odak]
  G[Özel GitHub main] --> A[GitHub Actions test ve yayın]
  A --> P
```

Uygulama sade HTML, CSS ve JavaScript ile yazılmıştır. Framework, harici UI kütüphanesi, çalışma zamanında npm paketi veya harici yapay zekâ servisi gerektirmez. GitHub Actions Node 24'te test yapar ve Wrangler ile Pages projesine statik dosyalar ve Worker gönderir. Arka uç D1'i kullanır. Hesap JSON'u tarayıcıda açılır, uygulama belleğinde düzenlenir, şifrelenerek yazılır. Normal veri kaydı önceki siteye veya ChatGPT hesabına bağlanmaz.

## Dosya haritası (GitHub kökü)

| Dosya | Sorumluluğu |
| --- | --- |
| index.html | Tek HTML kabuğu, giriş ve içerik alanları, başlık, nav, dialog, betik sırası |
| app.js | seed, ortak yardımcılar, yerel tarihler, timer capture/split, sayfa çizimi, görev/tekrar işaretleri, doğrulama ve JSON yedek |
| profile.js | Puan türü ve programlar, hedef formu, rank/goal doğrulaması, geçmiş şema yükseltme ve arşiv |
| lessons.js | Sabit ders kimlikleri, renk/ikon/katalog, alan filtreleri, geometri eşleştirme, kaynak seçicisi, manuel süre ve konu arama |
| resources.js | Kaynak oluşturma/düzenleme, bölüm/konu yapısı, normalizeBook/recalc, işaretleme, sayfalama |
| sessions.js | Görev düzenleme, finishTimer, kaynak seçimi, süre paylaştırma, sessionProgress, planReview |
| analytics.js | dailyData, seri, günlük hedef, motivasyon, hafta/ay grafik ve zaman çizelgesi |
| exams.js | Sınav şemaları, soru sayıları, eski TYT uyumluluğu, deneme düzenleme ve trendler |
| theme.js | themes/planets, tema önizleme, meta/icon, saat bazlı gökyüzü SVG üretimi |
| sync.js | Giriş ve hesap kodu, AES-GCM, REST istemcisi, save/push/pull, çakışma, hesap aktarımı |
| app.css | Temel koyu tasarım, sayfa düzeni, bileşenler, mobil navigasyon |
| study.css | Çalışma akışları, kaynak hiyerarşisi, grafik, temalar, animasyon ve ek mobil kurallar |
| icon.svg, mars.svg, neptune.svg, favicon.svg, night.svg | Gezegen simgeleri ve sahne |
| _headers | Güvenlik ve cache başlıkları |
| _worker.js | Pages Advanced Mode Worker, /api/health ve /api/cloud, sınırlı aktarım |
| odak.test.mjs | node:test, bellek içi SQLite, gerçek istemci kodu ile senaryolar |
| package.json | Node 24 ve npm test |
| .github/workflows/deploy.yml | CI ve mevcut Pages projesine yayın |
| .gitignore | Yerel veri, bağımlılık, ortam değişkenleri ve zip dosyalarını dışlama |

Kaynaklar üretim deposunda düz köktedir. Eski arşivlerde public/ ve tools/ gibi dizinler olabilir; güncel GitHub düzeni önceliklidir. Workflow dist/ içine `*.js *.css *.svg index.html _headers` kopyalar. Markdown, .mjs test, Git verileri ve gizli dosyalar dağıtıma dahil edilmez.

## İstemci akışı

Betikler klasik script olarak yüklenir ve global yardımcıları paylaşır. index.html içindeki sıra app → profile → lessons → resources → sessions → analytics → exams → theme → sync. Fonksiyon bildirimleri ve bazı ortak değişkenler diğer betiklere bağlıdır. Yeni kütüphane veya ES module düzenine geçmeden önce bu bağımlılıkları incele. Oturum açma ve ilk çizim sync.js sonundadır.

Uygulama `db` adlı bellekteki tek kullanıcı durumunu tutar. URL hash ile Bugün, Kaynaklar, Tekrarlar, Denemeler ve İstatistikler arasında geçiş yapar. render() görevi sayfayı baştan çizmek, tick() zamanla değişen öğeleri güncellemektir. data-act öznitelikleri act() üzerinden olay delegasyonu sağlar. modal() ortak form/girdi/silme akışını yönetir. Kullanıcı metni esc() ile kaçışlanır. Yazılan değişiklik save() ile dirty olarak işaretlenir ve arka planda push() yürütülür. Çakışmada otomatik üzerine yazma olmaz.

Yerel tarihler YYYY-MM-DD, epoch süreleri milisaniye, hedef/görev süreleri dakika, gün içindeki spans değerleri milisaniye kullanır. Yedek kimlikleri UUID'dir. İstatistikler kaynak sürelerini ve dersleri birlikte değerlendirir. Süreyi iki kez sayma. Kaynak adı değişse bile eski oturumun anlamı korunmalı. Ders kimlikleri array indeksleri olduğundan mevcut sıralamayı bozma. Yeni konu katalogları eklenebilir fakat eski indeksler değişmemelidir.

## Arka uç

API yalnız iki yol sunar. /api/health GET veritabanı tablosunu erişim açısından kontrol eder. /api/cloud POST hesap kaydını okur, revizyonlu kaydeder, siler ve izinliyse eski kaydı okur. Diğer API yolları 404 döner. Statik sayfalar env.ASSETS tarafından sağlanır. Pages ayarlarındaki DB bağlantısı olmadan sağlık ve kayıt çalışmaz.

Worker güvenlik ve veri protokolü [DATABASE.md](DATABASE.md) içinde. Ağ hatası, fazla istek, yetersiz yetki, bozuk veri, çakışma ve D1 hataları farklı durumlar olarak ele alınmalı. Mevcut sağlık endpoint'i tabloya erişim göstergesidir, bütün kullanıcı verilerini doğrulayan bir test değildir.

## Genişletme önerisi

Yeni özellik için önce hangi durum alanı, hangi modül ve hangi render/save akışının değiştiğini belirle. Şema değişikliği gerekiyorsa seed, valid, upgrade ve testleri beraber gözden geçir. Yeni API yolu eklerken erişim kontrolüne, cache ve veri minimizasyonuna dikkat et. Yeni harici runtime bağımlılığı eklemek için gerçek ihtiyaç ve ücretsiz kullanım etkisini değerlendir.
