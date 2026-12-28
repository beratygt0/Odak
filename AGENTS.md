# Hubble — geliştirici çalışma rehberi

Bu belge insan ve yapay zekâ geliştiricilerinin ortak başlangıç noktasıdır. Hubble'ın kurucusu ve ürün kararlarının sahibi Berat'tır. Projenin devamı tek bir yapay zekâya, modele, sohbete veya aboneliğe bağlı değildir.

## 1. Değişmez yaklaşım

- **Yüzeyde sade, derinlikte güçlü.** Öğrencinin amacını en az adımda gerçekleştirmesini sağla; gelişmiş seçenekleri gerektiği yerde sun.
- Kullanıcıya otomatik yapılabilecek iş için ek izin, etkinleştirme, seçim veya gereksiz onay sorma. Yeni cihaz girişi, hesap güvenliği ve geri alınamayan işlemler için gereken kontrolleri koru.
- Türkçe, hızlı, tutarlı, mobil öncelikli ve çevrimdışı kullanılabilen bir çalışma uygulaması geliştir. Öğrenciye zorunlu çalışma süresi, tekrar aralığı veya hazır kaynak dayatma.
- Ücretsiz ve bağımsız işletim hedefini koru. Gereksiz servis, framework, bağımlılık, ücretli API ve yapay zekâ entegrasyonu ekleme.
- Erken erişim öncesinde yayımlanmamış eski sürümler için gereksiz protokol/arayüz uyumluluğu ekleme. Mevcut kayıtların korunması ve güncel çevrimdışı erişim ayrı konulardır; önemli bir belirsizlik varsa ürün sahibine sor.
- Yeni aşamayı tamamlanmış önceki sistemlerle uyumlu hale getir; ilgisiz sistemleri baştan yazma.

## 2. Göreve başlarken

1. Güncel `main` dalını esas al. Önce bu belgeyi ve [ROADMAP.md](ROADMAP.md) içindeki aktif aşamayı oku.
2. Genel ürün davranışı için [PRODUCT.md](PRODUCT.md), dosyaları bulmak için [ARCHITECTURE.md](ARCHITECTURE.md). Göreve göre diğer belgelerin ilgili bölümlerine başvur; her seferinde bütün depoyu veya sohbeti okumak gerekmez.
3. Belge ile kod çelişirse güncel kodun davranışını doğrula. Ürün sahibinin güncel açık talimatıyla birleştir; eski kararları sessizce geri getirme.
4. Küçük teknik kararları kendin ver. Belirsiz olmayan rutin değişiklikleri gereksiz onay için durdurma. Önemli ürün yönü, maliyet, yetki genişlemesi veya geri alınamaz veri işlemi kullanıcıya aittir.
5. Sadece gerekli dosyaları değiştir; mevcut kullanıcının çalışmasını, kayıtlarını ve önceki düzeltmeleri koru.

## 3. Kod ve veri kuralları

- Kimlik: Firebase Google/e-posta; veri: mevcut Cloudflare D1. Eski giriş kodu veya kullanıcıya JSON dışa/içe aktarma geri getirilmez.
- Tüm cihazlarda tek hesap verisi, olay tabanlı otomatik revizyon eşitlemesi; periyodik API yoklaması ekleme. 8.6.3 ile ürün sahibinin kararıyla D1 hesap hız sayacı kaldırıldı; açık ürün kararı olmadan yeniden ekleme. WebSocket yalnız revizyon bildirir, süre cihazda hesaplanır; normal kullanımda yerel/bulut kopyası seçimi yok. Kayıtlı cihaz otomatik yerel açılır, bulut arka planda doğrulanır.
- Mevcut ders kimlikleri, mantıksal veri şeması ve binary-v1 ağ protokolü ve packed-v2 depolama uyumluluğu korunur. 8.5 D1 vault biçimi korunur. 8.5.1 ile hesap bazlı sunucu yedekleri kaldırıldı; D1 kapasitesini veya kotasını artıran ek veri kopyası ve yazma işlemi ürün sahibinin açık onayı olmadan eklenmez; anahtarları değiştirme/silme ve eski sürüme dönüş kontrollü işlem gerektirir. 8.3 öncesi şifreli kayıtların geri getirilmesi yasaktır (onaylı sıfırlama). Şema/merge değişikliğinde geriye uyumluluk ve sentetik veri testleri ekle. İş kurallarının ayrıntısı [PRODUCT.md](PRODUCT.md) ve [DATABASE.md](DATABASE.md).
- Kullanıcı metinlerini güvenli DOM veya `esc()` ile işle; SQL parametreleri `.bind()` kullanır. Hesap kimliğini doğrulamadan bulut okuma/yazma yapma.
- Sırları, tokenları, Firebase parolalarını, gerçek çalışma kayıtlarını veya veritabanı yedeklerini Git'e, çıktılara veya sohbetlere koyma. Testler gerçek hesap verisi yerine sentetik veriler kullanır.
- Üretim Pages projesini, D1'i veya Firebase yapılandırmasını sıradan görev sırasında silme, sıfırlama, yeniden oluşturma ya da taşıma. 23 Aralık 2026 onaylı tek seferlik packed-v2 D1 temizliği dışında dağıtımda veri sıfırlama yapılmaz. Firebase kimlikleri ayrıca yetkili yönetimden silinir; gerçek durum doğrulanmadan temizlendi denmez.
- Gruplar için kararlar ve teknik sözleşme [GROUPS_PLAN.md](GROUPS_PLAN.md) içindedir. Grup süresi mevcut kronometreden gelir; süre akarken API isteği veya D1 yazması eklenmez. Gruplar canlıdadır; oda Worker’ı değişirse siteden önce ayrıca dağıtılır ([DEPLOYMENT.md](DEPLOYMENT.md)).
- Görev/rutin sıralaması görüntüleme katmanında ders kataloğuna göre yapılır. Ders kimlikleri veya veri kayıtlarının sırası değiştirilmez. Rutin tanımı ve günlük oluşumu mevcut görev şemasındadır; rutinler takvim sayısına girmez. Görev ayrıntısındaki Kapat yalnız kapatır, Görev Tamamlandı tamamlar.
- Adlandırılmış işlevler ve mevcut yardımcıları kullan; sırf modernleştirmek için çalışan mimariyi değiştirme. Öğrenciye yönelik özgün, sade tasarımı ve erişilebilirliği koru.

## 4. Test ve yayın

- Node.js 24. Statik uygulama varlıkları değiştiğinde `node prepare-pwa.mjs` ile HTML/worker parmak izlerini yenile; `npm test` ve ilgili sözdizimi kontrollerini çalıştır.
- Yeni hata senaryosunu mümkün olduğunda otomatik testle yeniden üret. İşlevleri değiştirmeden yalnız doküman güncelleniyorsa bağlantı, doğruluk ve diff kontrolü yeterlidir.
- `main` dalına giren kod GitHub Actions ile https://hubblestudy.com.tr ve https://odak-yks.pages.dev adreslerinde kendiliğinden yayımlanır. Berat açıkça onaylamadan kodu `main`e alma; işi kendi dalında ve o dalın önizlemesinde teslim et. Onay yalnız konuşulan işi kapsar ve bir kez sorulur; onaylanan iş bekletilmeden yayımlanır.
- Yalnız Markdown değişikliklerinde commit mesajına `[skip ci]` eklenir. Uygulama koduna dokunulmadığında yeni site yayını gerekmez.
- Geliştirici kod, otomatik test, gerektiğinde hedefli teknik kontrol, dağıtım ve hata düzeltmesini üstlenir. Berat gerçek kullanım testini önizlemede ve canlı sitede yapar. Kota tüketen tekrarlı tarayıcı incelemeleri ve gereksiz yayınlardan kaçın. Ürün sahibi yerel testleri açıkça istemezse ek yerel test çalıştırma; otomatik yayın kapısını değiştirme ve atlanan kontrolleri belirt.
- Başarılı olmayan veya hiç çalıştırılmayan testi başarılı gösterme. Canlı yayın, otomatik test, gerçek cihaz testi ve erken erişim duyurusu ayrı durumlardır.
- İş sonunda ilgili belgeleri güncelle; durum değiştiyse ROADMAP, ürün davranışı değiştiyse PRODUCT, altyapı değiştiyse ilgili teknik belge ve CHANGELOG. Aynı ayrıntıyı farklı belgelere kopyalama.

## 5. Tamamlanma kontrolü

Her görev sonunda diff üzerinden değişen davranışları ilgili belgelerle karşılaştır. Güncel olmayan sürüm, API, dosya haritası ve yol haritası ifadelerini düzelt. Belgeleri aynı commit'e dahil et; değişiklik gerekmiyorsa nedenini sonuçta belirt. Test ve yayın kanıtını gerçek sonuçtan ayır; erişim veya test eksikse açıkça bildir.

## 6. Hızlı devralma

Yeni geliştiriciye verilecek başlangıç isteği:

> Hubble'ın güncel main dalını aç. AGENTS, DEVIR ve ROADMAP'i oku; görevin ilgili PRODUCT ve teknik bölümlerine bak. Mevcut hesapları, veri uyumluluğunu, sadeliği ve ücretsiz mimariyi koruyarak ürün sahibinin güncel talebini gerçekleştir. Otomatik test ve yetkili dağıtımı üstlen; sonucu ve kalan gerçek kullanım testini doğru bildir.
