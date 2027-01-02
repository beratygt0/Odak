# Hubble · YKS

Hubble, Türkiye'de YKS'ye hazırlanan öğrencilerin çalışma süresini, kaynaklarını, tekrarlarını, denemelerini ve planını tek yerde takip edebildiği Türkçe web uygulamasıdır.

**Yüzeyde sade, derinlikte güçlü.** Öğrencinin çalışma biçimini kendisinin belirlemesini sağlayan, hızlı ve mümkün olduğunca ücretsiz bir çalışma merkezi.

- **Durum:** V2 geliştirmesi · erken erişim öncesi.
- **Canlı:** https://hubblestudy.com.tr (eski adres https://odak-yks.pages.dev da çalışır)
- **GitHub:** [beratygt0/Odak](https://github.com/beratygt0/Odak) · halka açık depo · üretim dalı `main`.
- **Teknik sürüm:** paket 9.8.0, API 9.8.0, istemci veri şeması v3. V2 yol haritası ayrı ürün geliştirme adıdır.
- **Sıradaki iş:** Berat seçer; adaylar ve açık işler [ROADMAP.md](ROADMAP.md) içinde.

## Mevcut uygulama

| Menü | İşlev |
| --- | --- |
| Bugün | Kronometre, manuel süre, günlük plan, hedef, seri, YKS geri sayımı |
| Çalışma | Kaynak arama ve filtreleme, konu ve test ilerlemesi; TYT/AYT/YDT ve branş denemeleri, saatli deneme, OBP’li puan ve sıralama tahmini |
| İstatistik | Haftalık/aylık süre, önceki dönemle fark, ders ve kaynak dağılımı, deneme gelişimi ve gün ayrıntıları |
| Planlayıcı | Takvim, ders sıralı görevler, gün ve bitiş seçilebilen rutinler, çok tarihli tekrarlar |
| Gruplar | Birlikte çalışma odaları, canlı sıralama, yoldaşlar, ortak tur, üye istatistikleri, son 7 güne göre keşif |

- Google veya e-posta ile giriş, şifre sıfırlama ve cihazlar arası olay tabanlı otomatik bulut eşitlemesi.
- Kalıcı oturumda cihazdaki sıkıştırılmış son kayıtla hızlı açılış, internet olmadan çalışma ve bağlantı gelince otomatik eşitleme. İlk giriş veya cihaz hazırlığı internet gerektirir.
- iOS/Android PWA kurulumu, güvenli otomatik uygulama güncellemeleri; standart tarayıcı ve masaüstü de desteklenir.
- SAY, EA, SÖZ, DİL ve TYT profilleri; Satürn, Mars, Neptün temaları.
- Üyelik istemeyen dört sayfa: `/net-hesaplama`, `/yks-sayac`, `/yks-konulari`, `/yks-kronometre`.
- Hesabım içinde geri bildirim formu.

Bu özelliklerin canlı olması bütün gerçek cihaz ve kullanım senaryolarının kusursuz doğrulandığı anlamına gelmez. Ürün ayrıntıları [PRODUCT.md](PRODUCT.md), teknik sınırlar [DATABASE.md](DATABASE.md).

## Geliştirmeye başla

```bash
git clone https://github.com/beratygt0/Odak.git
cd Odak
node --version
npm ci --ignore-scripts
npm test
```

Node.js 24 gerekir. esbuild yalnızca test ve yayın paketini oluşturmak için kullanılır. Testler sentetik hesaplar, geçici SQLite ve Web Crypto kullanır; üretim veritabanına bağlanmaz. Statik varlıklar değiştiğinde `node prepare-pwa.mjs` çalıştır. Yerel sunucu ve dağıtım ayrıntısı [DEPLOYMENT.md](DEPLOYMENT.md).

Yeni geliştirici önce [AGENTS.md](AGENTS.md), ardından [DEVIR.md](DEVIR.md) ve [ROADMAP.md](ROADMAP.md) dosyalarını okusun. İlk devirde aşağıdaki tüm belgeleri gözden geçirsin; sonraki görevlerde yalnız ilgili bölümleri okusun. Geliştirme ayrı dalda ve o dalın önizlemesinde yapılır; `main`e alınan kod kendiliğinden yayımlanır ve Berat’ın onayını ister. ChatGPT sohbet geçmişi zorunlu değildir.

## Belge haritası

| Belge | Sorumluluğu |
| --- | --- |
| [DEVIR.md](DEVIR.md) | Yeni geliştirici için başlangıç, açık işler ve görev-dosya eşlemesi |
| [AGENTS.md](AGENTS.md) | Geliştiricilerin ortak çalışma kuralları |
| [ROADMAP.md](ROADMAP.md) | 16 sistemin durumu, aktif ve sonraki aşamalar |
| [PRODUCT.md](PRODUCT.md) | Ürün vizyonu, mevcut işlevler ve iş kuralları |
| [GROUPS_PLAN.md](GROUPS_PLAN.md) | Grup kararları, süre kuralları, teknik sözleşme ve kapasite |
| [ARCHITECTURE.md](ARCHITECTURE.md) | Dosya haritası, istemci ve sunucu akışı |
| [DATABASE.md](DATABASE.md) | Veri şemaları, hesap güvenliği, eşitleme ve sınırlar |
| [DESIGN.md](DESIGN.md) | Görsel dil ve sade etkileşim |
| [DEPLOYMENT.md](DEPLOYMENT.md) | Yerel test, ortamlar, CI ve yayın |
| [BACKUP.md](BACKUP.md) | Yedek, kurtarma, altyapı ve devralma |
| [CHANGELOG.md](CHANGELOG.md) | Tarihsel geliştirmeler ve doğrulanmış yayınlar |

## Bağımsız çalışma

HTML, CSS ve JavaScript; Cloudflare Pages + D1; Firebase Authentication; GitHub Actions. Uygulama normal kullanımda herhangi bir yapay zekâya, model aboneliğine veya ChatGPT hesabına ihtiyaç duymaz. Üretim hesapları ve altyapı yönetimi proje sahibindedir. Ücretsiz sağlayıcı planlarının kota ve şartlarının değişebileceği unutulmamalıdır.

Halka açık kaynak deposu üretim sırlarını veya kullanıcı kayıtlarını içermez. Açık kaynak lisansı yayımlanmamıştır; halka açık erişim tek başına yeniden dağıtım lisansı değildir.
