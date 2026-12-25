# Odak — geliştirme yol haritası

**Durum: 25 Aralık 2026 · V2 geliştirmesi, erken erişim öncesi.** Üretimde çalışan uygulama mevcut; resmî erken erişim duyurusu yapılmış sayılmaz. V2 geliştirme adı ile kodun paket sürümü (9.1.0) farklı kavramlardır.

Bu dosya yapılacak işler ve ilerleme durumunun tek referansıdır. Mevcut işlevler [PRODUCT.md](PRODUCT.md), teknik sınırlar diğer ilgili belgelerde tutulur.

## Şu an neredeyiz?

- Altyapı, Firebase hesap akışı, otomatik bulut eşitlemesi, cihazda çevrimdışı açılış ve beş ana menü canlıda.
- Kaynaklar, konu listesi ve tekrarlar için ilk geliştirme uygulandı; **bu sistemler henüz bitmiş değil**.
- **Aktif durum: Görev/rutin düzenlemeleri tamamlandı; ürün sahibinin günlük kullanım geri bildirimi bekleniyor.** Kaynak ve tekrar akışlarının olgunlaştırılması, diğer açık işler ve yeni öncelikler ürün sahibiyle belirlenir. Kronometre ve Planlayıcı zaten çalışır durumdadır; eski geliştirme sırası mevcut işlevleri geri alma talimatı değildir.
- 9.1.0 ile 9.0.1 incelemesindeki hatalar düzeltildi, Planlayıcı, formlar, kaynaklar ve istatistik sadeleşti; unutulan kronometre süresi kısaltılabilir veya silinebilir.
- 9.0.0 ile çalışma grupları açıldı ve çalışma günü 06.00’da başlar oldu.
- 8.9.0 ile Denemeler yenilendi, bölünmüş konular ortak listede birleştirildi ve iPhone Google girişi düzeltildi.
- 8.8.9 ile tekrarlar Çalışma’dan Planlayıcı’ya taşındı; günlük hedef düzenlemesi görev süresindeki saat-dakika seçicisini kullanır.
- 8.8.8 ile mobil kaydırma çubuğu gizlenir; günlük hedef daireden saat ve dakika olarak düzenlenir.
- 8.8.7 ile Planlayıcı kalemi görev içeriğini açar.
- 8.8.6 ile Planlayıcıda görev sürüklenince altta silme hedefi çıkar; sağdaki kalem eklendi. Güne sürükleyerek taşıma korunur.
- 8.8.5 ile Bugün ve Planlayıcı listeleri ders bazlı sıralanır; görev, rutin ve tekrarlar Bugün ekranında aynı ders altında art arda görünür.
- 8.8.4 ile ortak görev görünümü ve takvim sayısından bağımsız rutinler eklendi. Ayrıntıyı kapatma ile tamamlama ayrıldı.
- 8.8.3 ile görev ayrıntıları ve planlayıcı kartları iyileştirildi, taşıma ekranı dar ekranlara uyarlandı.
- 8.8.2 ile test seçimi görev açıklamasını koruyor. Oturum sonunda üç ders öne çıkıyor. İstatistiklerde ders dağılımı oturumların üstünde.
- 8.8.1 ile görevlerde bitirilen testler kaynağa işleniyor. Bağlantı durumu Hesabım içinde ve uzun kesinti sonrası yeniden bağlanma otomatik.
- 8.8.0 ile Bugün ekranı sadeleşti. Oturum sonunda yalnız ders seçiliyor. Testli görevlerde her test tek tek işaretleniyor.
- 8.7.2 ile görev formu ve planlayıcı yenilendi. 8.7.0 — kronometre bitince ek soru sorulmaz, ders kronometre kutusundan seçilir, görev formu sadeleşir. 8.6.5 — iOS PWA altındaki WebKit boşluğunu önlemek için şeffaf olmayan durum çubuğu kullanılıyor; eski kurulumda simge yeniden eklenmesi gerekebilir, fiziksel iPhone testi bekliyor. 8.6.4 — Mobil uygulama kabuğunda alt menü içerik uzunluğundan bağımsız hale getirildi. 8.6.3 — D1 hız sayacı kaldırıldı; hesap silme Firebase onayı sonrası Worker tarafından tamamlanır. 8.6.2 için Google OAuth dönüş adresi eklendi ve hesap seçim ekranı doğrulandı; gerçek iPhone testi kullanıcıya ait. Olay tabanlı eşitleme, şifreleme ve tek D1 çalışma kaydı korunuyor. Fiziksel çoklu cihaz testi ürün sahibinin bir haftalık kullanımına bırakıldı.

## 16 sistemin durumu

Durumlar ürünün yeniden geliştirilme sürecini ifade eder. “Sırada” olan birçok sistemin eski çalışan sürümü vardır; “canlı” demek gerçek cihazda her senaryonun doğrulanmış olması değildir.

| No | Sistem | Aşama | Durum |
| --- | --- | --- | --- |
| 1 | Hesap oluşturma ve giriş | Altyapı | Temel geliştirme tamamlandı; kullanım hataları düzeltilir |
| 2 | Bulut senkronizasyonu | Altyapı | Otomatik birleştirme ve çevrimdışı çekirdek canlı; fiziksel çoklu cihaz doğrulaması bekliyor |
| 3 | Kaynak sistemi | Akademik takip | Geliştiriliyor; ilk paket canlı |
| 4 | Konu listelemesi | Akademik takip | İlk katalog güncellemesi canlı; kaynak ve ders uyumu gözden geçirilecek |
| 5 | Tekrar sistemi | Akademik takip | Geliştiriliyor; tek konu alanı ve serbest tarih seçimi canlı |
| 6 | Deneme takip sistemi | Akademik takip | Yeni sistem 8.9.0 ile yayında |
| 7 | Kronometre | Günlük çalışma | Bitir ekranında ders seçimi, süre kısaltma ve kaydetmeden silme uygulandı |
| 8 | Günlük çalışma hedefi | Günlük çalışma | Saat-dakika seçici canlı; entegre geliştirme sırada |
| 9 | Çalışma serisi | Günlük çalışma | Mevcut sistem var; entegre geliştirme sırada |
| 10 | Görev sistemi | Uygulandı | Ortak görev baloncuğu, ders sırası, kaydırmalı süre, test ilerlemesi ve ayrı rutin sistemi canlı; gerçek kullanım geri bildirimi bekliyor |
| 11 | YKS'ye kalan süre | Planlama | Mevcut; sınav tarihi ve planlayıcı uyumu sırada |
| 12 | İstatistik | Analiz | Dönem karşılaştırması ve TYT/AYT dağılımı 9.1.0 ile eklendi; kapsamlı geliştirme sırada |
| 13 | Profil özelleştirme | Deneyim | Mevcut profil/ayarlar var; geliştirme sırada |
| 14 | Gezegen temaları | Deneyim | Üç tema mevcut; geliştirme sırada |
| 15 | Geri bildirim sistemi | Deneyim | Henüz yok |
| 16 | Çalışma grupları | Gruplar | Yeniden yazıldı, 9.0.0 ile yayında |

Numaralar yeni çalışma sırasını göstermek için düzenlenmiştir; 16 sistemin kapsamı korunmuştur.

## Toplu geliştirme sırası

### 1 — Altyapı, hesap ve navigasyon (çekirdek canlı)

- Google/e-posta, otomatik oturum geri yükleme, sade giriş ve mobil kurulum.
- Çevrimdışı çalışma ek izin gerektirmez; kalıcı oturumda otomatik hazırlanır. Tek bulut kaydı, otomatik eşitleme ve sessiz güvenli güncelleme.
- Bugün, Çalışma, İstatistik, Planlayıcı, Gruplar ayrı menüler. Gruplar 9.0.0 ile yayındadır.
- Kalan kabul testleri: uzun süre kapalı iOS PWA, Android kurulum, ağ kesilip geri gelmesi, Safari–standalone ve iki ayrı cihazda hesap/çalışma eşitlemesi; giriş ekranı veya güncelleme uyarısının gereksiz görünmemesi.
- Hata çıkarsa mevcut aşamayı gereksiz durdurmadan hedefli düzelt.

### 2 — Akademik takip (aktif)

Önce kaynaklar ve tekrarları bitir; denemeler bunun ardından aynı Çalışma çatısı altında geliştirilir.

- [x] TYT ve ilgili AYT konu başlıklarının ilk soru bankası odaklı ayrıntılandırması.
- [x] Kaynak formunda isteğe bağlı içindekiler, toplu konu seçme, bölüm/konu/test yapısı.
- [x] Tekrar eklemede tek aranabilir konu alanı; ayrı yöntem menülerinin kaldırılması.
- [x] Takvimden kullanıcının istediği sayıda ve tarihte tekrar seçebilmesi; eski kayıt uyumluluğu.
- [x] Biten konuları toplama, bütün konuları seçme ve hepsine tek test sayısı verme (9.1.0).
- [ ] Gerçek kitap ve çalışma akışlarıyla kaynak/tekrar ekleme, düzenleme, işaretleme, geri alma ve büyük kaynak listelerini iyileştirme.
- [ ] Kaynak, konu ve tekrar ilişkilerini sadeleştirme; tekrarlı veri girişi olmadan farklı çalışma biçimlerini destekleme.
- [x] Denemeler: net grafiği, hedef net, branş denemesi, kendi deneme türü, konu işaretleme ve tekrar planlama 8.9.0 ile yayında. Önceki kayıtlar korunur.

Önerilen kabul testleri (henüz doğrulanmış sayılmaz): bölümlü ve bölümsüz kaynak oluşturma, test işaretleme ve geri alma, kaynak düzenlemesinde ilerlemeyi koruma, serbest konu ve çoklu tekrar tarihi, iki cihazda bağımsız işaretlerin birleşmesi, çevrimdışı değişikliğin yeniden bağlanınca korunması.

Kabul şartı: öğrenci dakikalarca menü dolaşmadan kaynağı ekleyip ilerlemesini işaretleyebilmeli, istediği konuyu tekrar takvimine koyabilmeli. Sonraki kesin ayrıntılar kullanım testleriyle belirlenecek.

### 3 — Günlük çalışma

Kronometre, oturum sonlandırma, manuel süre, günlük hedef, seri ve Bugün ekranını birlikte geliştir. Akademik takipte olgunlaşan kaynak/konu/tekrar seçicilerini kullan. Gerçek çalışma süresi kaybolmamalı, çoklu kaynak sürelerinin toplamı korunmalı. Gereksiz zorunlu adımları kaldır; arka plan, kesinti ve gece yarısı senaryolarını test et.

### 4 — Planlama

Görevler, takvim, to-do deneyimi ve YKS geri sayımını bütünleştir. Tekrarların ve günlük çalışmanın planla ilişkisini değerlendir; kullanıcıya aynı işi yeniden girdirme. Sınav tarihini güncel resmî takvimle karşılaştır.

### 5 — İstatistik

Günlük, haftalık ve aylık gerçek çalışma süreleri, ders/kaynak dağılımı, deneme performansı ve tarihsel gelişim. Önceki aşamalardaki veri yapılarına uyumlu, anlaşılır ve hatasız analiz; sahte saat veya çift sayım yok.

### 6 — Deneyim, profil ve geri bildirim

Profil, tema, ayarlar, navigasyon ayrıntıları, boş durumlar, erişilebilirlik. Geri bildirim formu 9.2.0 ile Hesabım içinde; gelen geri bildirimleri okuyan ekran sırada. Ürünün kimliğini koru. İsim konusu kesinleşmediği için şimdilik Odak adıyla devam et; isim veya alan adı değişikliği ayrı ürün kararıdır.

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
- Ücretli plan, veritabanı kapasitesi artırımı ve özel domain beklemede. Ücretsiz kullanım sürüyor; kotalar ve maliyet değişimleri izlenir.
- Yerleşik AI, native mağaza uygulaması, reklam, ücretli abonelik ve yönetici paneli erken erişim için öncelik değildir.

## Çalışma ve tamamlanma kuralı

Her aşamada ilgili sistemleri birlikte geliştir; sonraki aşama önceki modüllerle gerektiği kadar uyumlanır. Kapsam dışı değişiklik yapma. Otomatik test + gerektiğinde yayın doğrulaması geliştiricide; gerçek kullanım testi Berat'ta. Main site rutin test ve yayın adresidir, ayrı önizleme şimdilik beklemede. Bir aşamayı tamamlanmış saymadan önce kabul koşulları ve kalan gerçek kullanım hataları belirlenir. Geçmiş yayınlar [CHANGELOG.md](CHANGELOG.md) içinde.
