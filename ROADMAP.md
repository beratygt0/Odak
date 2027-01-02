# Hubble — geliştirme yol haritası

**Durum: 2 Ocak 2027 · sürüm 9.8.1 · V2 geliştirmesi, erken erişim öncesi.** Üretimde çalışan uygulama mevcut; resmî erken erişim duyurusu yapılmış sayılmaz.

Bu dosya yapılacak işler ve ilerleme durumunun tek referansıdır. Mevcut işlevler [PRODUCT.md](PRODUCT.md), teknik sınırlar diğer ilgili belgelerde tutulur.

## Şu an neredeyiz?

- `/gizlilik` sayfası yayında. Giriş ekranında oturumu açık tut kutusu artık metnin sağında.
- Açık iş olarak veri sorumlusunun kimliği, başvuru kanalı, işleme şartları ve yurt dışı aktarım düzeni işletmeci tarafından doğrulanmalı.

- Altyapı, hesaplar, otomatik eşitleme, çevrimdışı açılış ve beş ana menü canlıda.
- 25–30 Aralık’ta yayımlananlar: yeni Denemeler (8.9.0), çalışma grupları (9.0.0), uygulama incelemesinin düzeltmeleri (9.1.0), geri bildirim formu (9.2.0), Hubble adı ve hubblestudy.com.tr (9.3.0), aramada görünürlük (9.3.4), tanıtım ve herkese açık dört sayfa (9.4.0), Dünya yoldaşı (9.5.0), ana sayfa arama metni (9.5.1), Satürn, Mars, Neptün ve Güneş yoldaşları (9.6.0), denemelerde puan ve sıralama tahmini, saatli deneme, kaybetme nedenleri ve sonuç sayfası (9.7.0). Ayrıntılar [CHANGELOG.md](CHANGELOG.md) içinde.
- 9.8.1 ile deneme sonuçları birimi Deneme olan kaynaklara bağlanabilir. 9.8.0 ile arama ve filtreleme, kişisel istatistik özetleri, rutin günleri ve tekrar kısayolları eklendi.
- Sırada fiziksel cihazlarda PWA, uzun listeler, klavye ve çoklu cihaz doğrulaması var. Pages Internal gözlemi ile kullanıcı etkisi ayrı izlenecek. Özel tarih aralığı ve kaldığın yere dönme değerlendirme adayıdır.

### Karar veya zaman bekleyenler

- Geri bildirimleri ve grup bildirimlerini okuma ekranı. İkisi de sunucuda birikir; şimdilik doğrudan D1’den okunur.
- Google’ın giriş ekranında Hubble adının görünmesi (Google’ın marka incelemesi gerekir).
- Günlük aktif öğrenci 700–800’e yaklaşınca Cloudflare’in aylık 5 dolarlık planı ([kapasite hesabı](GROUPS_PLAN.md#kapasite)).
- Google Search Console sonuçlarına ocak ortasında bakmak.
- Açık tema: Berat sonraya bıraktı.
- 2027 YKS yerleştirmesi açıklanıp YÖK Atlas güncellenince sıralama tahmininin sayılarını yenilemek ([yöntem](PRODUCT.md#tahmini-puan-ve-sıralama)).

## 16 sistemin durumu

Durumlar ürünün yeniden geliştirilme sürecini ifade eder. “Sırada” olan birçok sistemin eski çalışan sürümü vardır; “canlı” demek gerçek cihazda her senaryonun doğrulanmış olması değildir.

| No | Sistem | Aşama | Durum |
| --- | --- | --- | --- |
| 1 | Hesap oluşturma ve giriş | Altyapı | Temel geliştirme tamamlandı; kullanım hataları düzeltilir |
| 2 | Bulut senkronizasyonu | Altyapı | Otomatik birleştirme ve çevrimdışı çekirdek canlı; fiziksel çoklu cihaz doğrulaması bekliyor |
| 3 | Kaynak sistemi | Akademik takip | Geliştiriliyor; ilk paket canlı |
| 4 | Konu listelemesi | Akademik takip | Tek ortak liste canlı; bölünmüş konular 8.9.0 ile birleştirildi |
| 5 | Tekrar sistemi | Akademik takip | Geliştiriliyor; Planlayıcı’da, tek konu alanı ve serbest tarih seçimi canlı |
| 6 | Deneme takip sistemi | Akademik takip | 8.9.0 ile yayında; 9.7.0 ile OBP’li puan ve sıralama tahmini, saatli deneme, kaybetme nedenleri ve sonuç sayfası eklendi |
| 7 | Kronometre | Günlük çalışma | Bitir ekranında ders seçimi, süre kısaltma ve kaydetmeden silme uygulandı |
| 8 | Günlük çalışma hedefi | Günlük çalışma | Saat-dakika seçici canlı; entegre geliştirme sırada |
| 9 | Çalışma serisi | Günlük çalışma | Mevcut sistem var; entegre geliştirme sırada |
| 10 | Görev sistemi | Planlama | Ortak görev baloncuğu, ders sırası, kaydırmalı süre, test ilerlemesi ve ayrı rutin sistemi canlı; gerçek kullanım geri bildirimi bekliyor |
| 11 | YKS'ye kalan süre | Planlama | Canlı; 2027 tarihleri ÖSYM takvimiyle doğrulandı, planlayıcı uyumu sırada |
| 12 | İstatistik | Analiz | Dönem karşılaştırması ve TYT/AYT dağılımı 9.1.0 ile eklendi; 9.8.0 ile kaynak ve deneme özetleri eklendi |
| 13 | Profil özelleştirme | Deneyim | Mevcut profil/ayarlar var; geliştirme sırada |
| 14 | Gezegen temaları | Deneyim | Üç tema canlı, Gruplar da temaya uyar; açık tema ertelendi |
| 15 | Geri bildirim sistemi | Deneyim | Form 9.2.0 ile yayında; okuma ekranı yok |
| 16 | Çalışma grupları | Gruplar | 9.0.0 ile yayında; yoldaş seçimi 9.5.0 ile eklendi, 9.6.0 ile altı yoldaş oldu |

Numaralar yeni çalışma sırasını göstermek için düzenlenmiştir; 16 sistemin kapsamı korunmuştur.

## Toplu geliştirme sırası

### 1 — Altyapı, hesap ve navigasyon (çekirdek canlı)

- Google/e-posta, otomatik oturum geri yükleme, sade giriş ve mobil kurulum.
- Çevrimdışı çalışma ek izin gerektirmez; kalıcı oturumda otomatik hazırlanır. Tek bulut kaydı, otomatik eşitleme ve sessiz güvenli güncelleme.
- Bugün, Çalışma, İstatistik, Planlayıcı, Gruplar ayrı menüler. Gruplar 9.0.0 ile yayındadır.
- Kalan kabul testleri: uzun süre kapalı iOS PWA, Android kurulum, ağ kesilip geri gelmesi, Safari–standalone ve iki ayrı cihazda hesap/çalışma eşitlemesi; giriş ekranı veya güncelleme uyarısının gereksiz görünmemesi.
- Hata çıkarsa mevcut aşamayı gereksiz durdurmadan hedefli düzelt.

### 2 — Akademik takip (sürüyor)

Denemeler tamamlandı; kaynaklar ve tekrarlar olgunlaştırılacak.

- [x] TYT ve ilgili AYT konu başlıklarının ilk soru bankası odaklı ayrıntılandırması.
- [x] Kaynak formunda isteğe bağlı içindekiler, toplu konu seçme, bölüm/konu/test yapısı.
- [x] Tekrar eklemede tek aranabilir konu alanı; ayrı yöntem menülerinin kaldırılması.
- [x] Takvimden kullanıcının istediği sayıda ve tarihte tekrar seçebilmesi; eski kayıt uyumluluğu.
- [x] Biten konuları toplama, bütün konuları seçme ve hepsine tek test sayısı verme (9.1.0).
- [ ] Gerçek kitap ve çalışma akışlarıyla kaynak/tekrar ekleme, düzenleme, işaretleme, geri alma ve büyük kaynak listelerini iyileştirme.
- [ ] Kaynak, konu ve tekrar ilişkilerini sadeleştirme; tekrarlı veri girişi olmadan farklı çalışma biçimlerini destekleme.
- [x] Denemeler: net grafiği, hedef net, branş denemesi, kendi deneme türü, konu işaretleme ve tekrar planlama 8.9.0 ile yayında. Önceki kayıtlar korunur.
- [x] Denemelerin ikinci paketi (9.7.0): puan ve sıralama tahmini, OBP, saatli deneme, kaybetme nedenleri, sonuç sayfası.

Önerilen kabul testleri (henüz doğrulanmış sayılmaz): bölümlü ve bölümsüz kaynak oluşturma, test işaretleme ve geri alma, kaynak düzenlemesinde ilerlemeyi koruma, serbest konu ve çoklu tekrar tarihi, iki cihazda bağımsız işaretlerin birleşmesi, çevrimdışı değişikliğin yeniden bağlanınca korunması.

Kabul şartı: öğrenci dakikalarca menü dolaşmadan kaynağı ekleyip ilerlemesini işaretleyebilmeli, istediği konuyu tekrar takvimine koyabilmeli. Sonraki kesin ayrıntılar kullanım testleriyle belirlenecek.

### 3 — Günlük çalışma

Kronometre, oturum sonlandırma, manuel süre, günlük hedef, seri ve Bugün ekranını birlikte geliştir. Akademik takipte olgunlaşan kaynak/konu/tekrar seçicilerini kullan. Gerçek çalışma süresi kaybolmamalı, çoklu kaynak sürelerinin toplamı korunmalı. Gereksiz zorunlu adımları kaldır; arka plan, kesinti ve gün değişimi (06.00) senaryolarını test et.

### 4 — Planlama

Görevler, takvim, to-do deneyimi ve YKS geri sayımını bütünleştir. Tekrarların ve günlük çalışmanın planla ilişkisini değerlendir; kullanıcıya aynı işi yeniden girdirme. Sınav tarihleri her yıl resmî takvimle yenilenir ([PRODUCT.md](PRODUCT.md)).

### 5 — İstatistik

Günlük, haftalık ve aylık gerçek çalışma süreleri, ders/kaynak dağılımı, deneme performansı ve tarihsel gelişim. Önceki aşamalardaki veri yapılarına uyumlu, anlaşılır ve hatasız analiz; sahte saat veya çift sayım yok.

### 6 — Deneyim, profil ve geri bildirim

Profil, tema, ayarlar, navigasyon ayrıntıları, boş durumlar, erişilebilirlik. Geri bildirim formu 9.2.0 ile Hesabım içinde; gelenleri okuyan ekran henüz yok. Ürünün kimliğini koru.

### 7 — Gruplar

9.0.0 ile yayındadır. Kararlar, ölçümler, kapasite ve kalan işler [GROUPS_PLAN.md](GROUPS_PLAN.md) içindedir.

### 8 — Erken erişime hazırlık

- Gerçek iOS/Android/masaüstü ve çoklu cihaz testleri, yavaş ağ, veri bütünlüğü, erişilebilirlik ve performans.
- 8.5 şifreleme uygulandı; 8.5.1 hesap kurtarma noktasını, 8.6.3 hesap hız sayacını kaldırdı; gerçek D1/Worker CPU, büyüme ve kötüye kullanım ölçümleri ile tam sağlayıcı kurtarma denemesi bekliyor.
- [x] Eski test hesaplarının onaylı temizliği (tarihsel tamamlanmış işlem; tekrar çalıştırma): kapsam Firebase kimlikleri ile bunlara bağlı çalışma kayıtlarının tek hesap yaşam döngüsü olarak ele alınmasıdır. D1, üretim projesi ve şema korunacak. Kesin silme kapsamı/zamanı ve geri dönüş planı belirlenmeden işlem yapılmaz; eski çevrimdışı istemcinin silinmiş veriyi yeniden oluşturmaması doğrulanır. 23 Aralık 2026 onayıyla D1 packed-v2 üretimde tek seferlik eski kayıt temizliğini uyguladı. 23 Aralık doğrulamasında main ve preview çalışma kaydı sayısı 0. Firebase Authentication'daki iki eski kullanıcı da kalıcı olarak silindi; kullanıcı listesi 0. Eski hesap ve ilişkili çalışma kaydı temizliği tamamlandı.
- Erken erişim duyurusu, hazır olduğumuza dair ayrı ürün kararıyla yapılır.

## Bekleyen altyapı kararları

- 8.4: Ağ aktarımında ikili paket; Base64 yükü yeni istemcide kaldırıldı. 8.4.1 ile gereksiz eski 8.3 ağ uyumu kaldırıldı; mevcut yerel kayıtlar korunur.
- 8.3: Hesap başına 1,8 MB ikili GZIP/ham depolama üst sınırı kodda uygulanıyor. 8.3 tarihinde eski şifreleme kaldırılmıştı; 8.5 ile Worker tarafında AES-GCM şifreleme yeniden eklendi ve güncel durumda aktiftir. D1 Base64 ek yükü yoktur. Gerçek CPU ve depolama büyümesi erken erişim öncesi ölçülecek.
- 8.5: anahtar sürümü yönetimi eklendi. 8.5.1 ek sunucu veri kopyasını, 8.6.3 API hız sayacını kaldırdı. DDoS/anonim istek sınırı, kapsamlı şema doğrulaması, gerçek performans ve sağlayıcı felaket kurtarma denemesi ayrıca değerlendirilecek.
- Ücretli plan ve veritabanı kapasitesi artırımı beklemede. Ücretsiz kullanım sürüyor; kotalar ve maliyet değişimleri izlenir.
- Yerleşik AI, native mağaza uygulaması, reklam, ücretli abonelik ve yönetici paneli erken erişim için öncelik değildir.

## Çalışma ve tamamlanma kuralı

Her aşamada ilgili sistemleri birlikte geliştir; sonraki aşama önceki modüllerle gerektiği kadar uyumlanır. Kapsam dışı değişiklik yapma. Otomatik test + gerektiğinde yayın doğrulaması geliştiricide; gerçek kullanım testi Berat'ta. İş kendi dalında ve o dalın önizlemesinde denenir; canlıya Berat’ın onayıyla çıkar. Bir aşamayı tamamlanmış saymadan önce kabul koşulları ve kalan gerçek kullanım hataları belirlenir. Geçmiş yayınlar [CHANGELOG.md](CHANGELOG.md) içinde.
