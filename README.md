# Odak · YKS

Odak, Türkiye'de YKS'ye hazırlanan öğrencilerin çalışmalarını tek bir yerde planlayıp ölçümleyebildiği, kendi verilerine erişebildiği ve kaynak ilerlemesini takip edebildiği Türkçe bir web uygulamasıdır. Temel ürün felsefesi **yüzeyde sade, derinlikte güçlü** olmaktır.

- Durum: Erken erişim öncesi geliştirme aşamasında (mevcut çalışan sistem korunuyor; **Odak V2** yeniden tasarımı planlanıyor, ayrıntı için [ROADMAP.md](ROADMAP.md)).
- Canlı uygulama — https://odak-yks.pages.dev
- Kaynak kodu — [beratygt0/Odak](https://github.com/beratygt0/Odak) (halka açık depo, üretim dalı `main`)
- Mevcut sürüm 8.2. İstemci veri şeması v3.
- Barındırma Cloudflare Pages, veritabanı Cloudflare D1, otomatik yayın GitHub Actions.

## Özellikler

- Google veya e-posta/şifre ile Firebase hesabı, cihazlar arası erişim.
- Beş ana menü: Bugün, Çalışma (Kaynaklar, Tekrarlar, Denemeler), İstatistik, Planlayıcı (takvim ve görevler), Gruplar (şimdilik boş).
- Görevler, kronometre, manuel oturum, günlük hedef ve YKS geri sayımı.
- SAY, EA, SÖZ, DİL ve TYT odaklı ders grupları, dil seçimi ve sıralama/bölüm hedefi.
- Kaynaklar, isteğe bağlı bölümler ve konular, ders kataloğundan toplu konu ekleme, test bazlı işaretleme ve ilerleme.
- Kaynak seçimi, çoklu kaynaklarla oturum sürelerinin paylaşımı, isteğe bağlı tekrar planlama.
- Takvimden serbest tekrar tarihleri seçme, tek aranabilir konu alanı ve tamamlanma kayıtları. Eski dört tarihli planlar korunur.
- TYT, ilgili AYT puan türleri ve YDT denemeleri, net hesaplama.
- Haftalık/aylık ders bazlı grafikler, günlük çalışma zaman çizelgesi, seri.
- Satürn, Mars ve Neptün temaları, çalışma ile değişen gezegen görünümü.
- Şifreli bulut kaydı ve cihazlar arası senkronizasyon.
- iOS/Android ana ekrana yüklenebilen PWA, kurulum rehberi ve güvenli otomatik uygulama güncellemeleri.

Oturumu açık tutmayı seçen kullanıcılar, cihaz ilk kez çevrimiçi olarak hazırlandıktan sonra uygulamayı kapatıp internetsiz yeniden açabilir; kronometre, görev, kaynak, tekrar, deneme ve istatistikler yerel çalışır. Yeni giriş, e-posta doğrulama, şifre sıfırlama ve hesap silme ağ gerektirir. Eski kalıcı tarayıcı oturumları ilk başarılı çevrimiçi açılışta otomatik hazırlanır; ekstra etkinleştirme veya ayar gerekmez. Geçici oturumlar çevrimdışı erişim kazanmaz. Son onaylı çalışma alanı, IndexedDB'de çıkarılamayan AES-GCM CryptoKey ile şifreli saklanır; bekleyen düzenlemeler önceki şifreli taslak mekanizmasında tutulur ve bağlantı dönünce gerçek Firebase hesabı doğrulanarak otomatik eşitlenir. Ortak cihazlarda oturumu açık tutma. Tarayıcı verileri silinirse veya cihaz depolamayı tahliye ederse çevrimdışı kopya kaybolabilir.

Mobil kurulum rehberi ilk uygun açılışta yalnız bir kez gösterilir, sonraki açılışlarda giriş/kayıt ekranından veya Ayarlar bölümünden erişilebilir. Tarayıcı depolaması silinirse rehber tekrar gösterilebilir.

Bilgisayar ve PWA çevrimiçi açılışlarında en güncel HTML ağdan istenir; bağlantı yoksa bütünlüğü doğrulanmış statik kabuk açılır. Yeni sürüm güvenli olduğunda otomatik etkinleşir; açık form, kronometre ve bekleyen kayıt sürerken sayfa yenilenmez. Önceki sürümden geçişte eski güncelleme düğmesi bir kez görünebilir. Çakışmalar normal kullanımda otomatik birleştirilir; kullanıcıdan cihaz veya bulut sürümü seçmesi istenmez. Aynı alan çakışmasında kabul edilmiş bulut değeri önceliklidir. Ayrıntı için [DATABASE.md](DATABASE.md) ve [ROADMAP.md](ROADMAP.md) dosyalarına bak.
Kullanıcıya yönelik JSON dışa/içe aktarma ve arşiv kurtarma sunulmaz. Şifreli bulut kaydı korunur; sistem düzeyindeki altyapı yedekleme süreci [BACKUP.md](BACKUP.md) içinde açıklanır.

## Devralma ve geliştirme

İlk olarak [AGENTS.md](AGENTS.md) ve [PRODUCT.md](PRODUCT.md) dosyalarını oku. Gereken modülleri belirlemek için [ARCHITECTURE.md](ARCHITECTURE.md) kullanılabilir. Kaynak kodu güncel davranışın birincil referansıdır. Bu belgeler 17 Aralık 2026 itibarıyla mevcut kaynaklardan ve doğrulanmış yayın geçmişinden derlenmiştir.

```bash
git clone https://github.com/beratygt0/Odak.git
cd Odak
node --version
npm test
```

Node.js 24 gerekir. Depo halka açık olduğundan doğrudan klonlanabilir. Yerel testler geçici SQLite veritabanıyla çalışır ve üretim kayıtlarını kullanmaz. Tarayıcıdan bütün işlevleri denemek için [DEPLOYMENT.md](DEPLOYMENT.md) içindeki yerel ortam bölümüne bak.

## Belge dizini

| Belge | Neyi anlatır? |
| --- | --- |
| [AGENTS.md](AGENTS.md) | Yapay zekâ veya insan geliştirici için çalışma ilkeleri |
| [PRODUCT.md](PRODUCT.md) | Vizyon, iş kuralları ve mevcut özellikler |
| [ARCHITECTURE.md](ARCHITECTURE.md) | Dosyalar, istemci ve API akışı |
| [DATABASE.md](DATABASE.md) | Şema, şifreleme, eşzamanlama, güvenlik sınırları |
| [DEPLOYMENT.md](DEPLOYMENT.md) | Kurulum, yerel test, otomatik yayın ve maliyet |
| [DESIGN.md](DESIGN.md) | Görsel dil, etkileşimler, mobil uyum |
| [CHANGELOG.md](CHANGELOG.md) | Bilinen sürüm ve yayın geçmişi |
| [ROADMAP.md](ROADMAP.md) | Öncelikler ve doğrulanacak geliştirme fikirleri |
| [BACKUP.md](BACKUP.md) | Yedek, kurtarma, sağlayıcı değiştirme |

## Bağımsızlık

Normal kullanımda ChatGPT, OpenAI API, başka bir yapay zekâ API'si veya yapay zekâ aboneliği gerekmez. Eski ChatGPT Sites aktarımı kaldırıldı; uygulama dış bir platforma bağlı değildir. GitHub ve Cloudflare hesaplarının yönetimi proje sahibindedir. Ücretsiz planların güncel kotalarına uyulduğunda mevcut altyapı için zorunlu abonelik ücreti yoktur. Sağlayıcı koşulları veya trafik değişebilir.

Proje sahibinin izni olmadan ücretli hizmet, harici analiz aracı, gereksiz hesap, yeni abonelik veya veri paylaşımı eklenmemelidir. Bu depoda henüz bir açık kaynak lisansı yayımlanmamış olması kaynakları izinsiz dağıtma izni anlamına gelmez.
