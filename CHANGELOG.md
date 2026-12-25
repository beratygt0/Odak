# Değişiklik geçmişi

Bu belge tarihsel kayıt defteridir; geçmiş tarihteki dal, sürüm, özellik ve plan bilgileri o tarihteki durumu anlatır, güncel davranış için PRODUCT ve teknik belgeler, gelecek işler için ROADMAP kullanılır. Doğrulanamayan eski tarihler ve sürüm numaraları uydurulmaz. Tarihsel yayın kayıtları korunur.

## 25 Aralık 2026 — Gruplar yeni plan (yayın yok)

- Gruplar yeni plana göre yenilendi: görsel simge galerisi, 3 üyelik sınırı, Keşfet araması, Bugün/Haftalık/Aylık süre, grup içi profil ve ayarlar simgesi.
- Kategori, kapasite, bağımsız profil ve paylaşım izinleri yok. Sayaç cihazda akar. Üretim yayını yok.
- Kitap simgesi açık kitap çizimine alındı. Üye profilindeki 7 gün grafiği gün numarasıyla okunur.
- Gruplarım yinelenen Keşfet/Davet düğmelerini bırakır. Ayarlar kısa bölümlere ayrılır. Boş profil grafiği sakin boş durum gösterir. Mobil listeler alt menünün üstünde kalır.
- Yeni kronometre, önceki açık grup oturumunu kapatıp canlı durumu yeniden başlatır. Gizlilik seçenekleri formun üstündedir.
- Grup oluşturma, profil ve ayar formlarının son düğmeleri alt menünün üstüne kaydırılabilir.
- Grup simgesi seçimi kalktı; her yerde aynı çalışma grubu amblemi kullanılır. Gizlilikte yalnız seçilen seçenek işaretli kalır. Oluştur düğmesi istek bitene kadar kilitlenir.
- Çevrimdışı kronometre süresi eşitlemeden sonra grup istatistiğine yazılır. Elle eklenen süre yazılmaz. Saat oynatmak süreyi şişirmez.
- Giriş yapılmış hesapta Gruplar yenilemesi giriş hatası göstermez.

## 25 Aralık 2026 — Gruplar arayüz düzeltmesi (yayın yok)

- Gruplar ekranı sadeleştirildi: Profil sekmesi, keşfet filtreleri, kapasite ve 3 grup sınırı kalktı.
- Keşfet tüm grupları üye sayısına göre listeler. Özel grup davet ister. Takma ad grup bazlıdır.
- Çalışan üye çerçevesi değişir; süre cihazda akar. Ayarlar ayrı düğmededir. Üretim yayını yok.
- Açıklama ve duyuru alanları sitenin koyu alan stiline alındı. Grup ekranı tek kartta ad, açıklama ve üye listesini gösterir.

## 25 Aralık 2026 — Önizleme çalışma alanı kaydı (yayın yok)

- İlk kayıt Firebase hesap sorgusu `redirect: "error"` kullandığı için Pages uyumluluk tarihinde istek atılmadan düşüyordu.
- Sorgu `redirect: "manual"` ile yapılır; yönlendirme kayıt oluşturmaz. Üretim yayını yok.

## 25 Aralık 2026 — Önizleme giriş düzeltmesi (yayın yok)

- Önizleme girişindeki `storage_unavailable` hatası, preview ortamında eksik `ODAK_DATA_KEY_1` yüzündendi.
- Preview’a üretimden ayrı Secret eklendi. Üretim D1, `main` ve odak-yks.pages.dev değişmedi.

## 25 Aralık 2026 — G15 önizleme ve kabul testi (yayın yok)

- İzole önizleme dalda yayınlandı. Üretim D1/DO ve odak-yks.pages.dev değişmedi.
- Kabul testi 3 grup, yarış, açık/özel, başvuru, rol/devir, izin, engel, rapor, hedef ve ölçümü kapsar. G16 başlanmadı.

## 25 Aralık 2026 — G14 bildirme, engelleme ve inceleme (yayın yok)

- Kişi, grup ve duyuru bildirilebilir. Engel profil ve durum erişimini keser.
- Bildirim hızı sınırlıdır. İnceleme kuyruğu yalnız yetkili hesaba açıktır. Raporlar 90 gün saklanır. Üretim yayını yok. G15 başlanmadı.

## 25 Aralık 2026 — G13 gizlilik ve erişim denetimi (yayın yok)

- Paylaşım izinleri ayrı ve varsayılan kapalıdır. Kapatınca canlı durum hemen gizlenir.
- Sıralama, profil ve oda üyelik ile engeli denetler. Profil düzenleme korunur. Üretim yayını yok. G14 başlanmadı.

## 25 Aralık 2026 — G12 grup duyuruları (yayın yok)

- Kurucu ve yönetici kısa duyuru oluşturur, düzenler ve siler. Üyeler duyuruları okur.
- Duyuru metni güvenli çizilir ve raporlanabilir kimlik taşır. Sohbet, yanıt ve DM yok. Üretim yayını yok. G13 başlanmadı.

## 25 Aralık 2026 — G11 keşfet arayüzü (yayın yok)

- Keşfet açık grupları arar; kategori, kapasite, katılım tercihi ve boş yer ile süzülür.
- Özel gruplar ve bireysel üye verileri keşif listesinde yoktur. Üretim yayını yok. G12 başlanmadı.

## 25 Aralık 2026 — G10 yönetim, roller ve hesap silme (yayın yok)

- Kurucu, yönetici ve üye yetkileri ayrıldı. Davet, başvuru, kapasite ve katılım yöntemi yönetilir.
- Kuruculuk yalnız üyenin kabulüyle devredilir. Hesap silme sahipsiz grup bırakmaz; diğer kişisel kayıtlar korunur.
- Üretim yayını yok. G11 başlanmadı.

## 25 Aralık 2026 — G9 grup başarıları (yayın yok)

- İlk Adım, Birlikte Başardık, Düzenli Takım ve Takım Ruhu kalıcıdır; tekrar hesap aynı kaydı çoğaltmaz.
- Başarılar süre rekoru, ceza veya satın alma çağrısı taşımaz. Üretim yayını yok. G10 başlanmadı.

## 25 Aralık 2026 — G8 haftalık ortak hedef (yayın yok)

- Kurucu veya yönetici haftalık grup hedefi koyabilir. Katkı isteğe bağlıdır ve `share_goal` iznine bağlıdır.
- İlerleme yalnız doğrulanmış süreyi kullanır. Arşiv geçmişi değişmez. Tamamlanınca sade kutlama gösterilir.
- Üretim yayını yok. G9 başlanmadı.

## 25 Aralık 2026 — G7 sıralama ve profil istatistikleri (yayın yok)

- Günlük, haftalık ve aylık sıralama yalnız doğrulanmış tamamlanmış kronometre süresini kullanır.
- İzinli profil son 7 gün ve ders dağılımını gösterir. Elle eklenen süre sıralamaya girmez.
- Aynı oturum iki kez sayılmaz; kişisel gün özeti gruplar arasında kopyalanmaz. Üretim yayını yok. G8 başlanmadı.

## 25 Aralık 2026 — G6 canlı çalışma odası (yayın yok)

- Tek kronometre olayları izinli grup odalarına gider. İstemci süreyi zaman damgasından hesaplar.
- Durum, mola ve ders paylaşımı opt-in’dir. Kopuk bağlantı mola sayılmaz; süre aşımında veri güncel değil gösterilir.
- Saniyelik D1 yoklaması yok. Üretim yayını yok. G7 başlanmadı.

## 25 Aralık 2026 — G5 sosyal profil ve avatar (yayın yok)

- Takma ad kişisel hesap adından ayrıdır. Varsayılan avatar özgün baş-omuz simgesidir; bilinmeyen anahtar buna döner.
- Ortak grup üyeleri profili yalnız opt-in izinle görür. Engel veya üyelik yoksa erişim kapalıdır.
- E-posta, ham Firebase kimliği ve özel çalışma kayıtları paylaşılmaz. Üretim yayını yok. G6 başlanmadı.

## 25 Aralık 2026 — G4 Gruplarım ve detay iskeleti (yayın yok)

- Gruplar sekmesi üyelik kartları, 3 hak göstergesi, oluşturma, davet ve keşfet sunar.
- Grup detayında çalışma odası ve sıralama sekmeleri vardır. Çevrimdışıyken kişisel çalışma sürer.
- Üretim yayını yok. G5 başlanmadı.

## 25 Aralık 2026 — G3 açık/özel grup, davet ve arama (yayın yok)

- Açık grup doğrudan veya yönetici onayıyla katılır. Özel grup keşif ve aramada görünmez; geçerli davet kodu gerekir.
- Davet yenilenince eski kod kapanır. Kod düz metin saklanmaz. Deneme limiti vardır.
- Keşif yalnız grup metadata döner; üye adı ve avatarı dışarı çıkmaz. Üretim yayını yok. G4 başlanmadı.

## 25 Aralık 2026 — G2 grup oluşturma ve sınırlar (yayın yok)

- Grup oluşturma kurucuyu üye yapar. Kullanıcı en fazla 3 grupta olabilir; kapasite 8/16/24/32/48/64.
- Katılma ve onay sunucuda doluluk ile 3 grup sınırını yeniden denetler. Eşzamanlı yazmalar trigger ile korunur.
- Üretim yayını yok. G3 başlanmadı.

## 25 Aralık 2026 — G1 grup prototipi (yayın yok)

- Gruplar için eklemeli D1 şeması, Firebase kimlikli `/api/groups` ve ayrı SQLite Durable Object oda prototipi eklendi.
- Üretim sürümü 8.8.9, `main` ve odak-yks.pages.dev değişmedi. Gruplar menüsü boş.
- Yerel test 121/121. Preview D1 göç tekrarı, kota sayaçları ve `odak-groups-preview` SQLite DO health doğrulandı. Üretim yayını yok.

## 24 Aralık 2026 — 8.8.9 Planlayıcı tekrarları ve günlük hedef

- Tekrarlar Çalışma sekmesinden Planlayıcı’ya taşındı. Eski tekrar adresleri Planlayıcı’yı açar.
- Planlayıcıda ekleme sırası Rutin ekle, Tekrar ekle, Görev ekle. Seçilen günün tekrarları rutin ve görev kutularının altında ayrı kutuda görünür.
- Günlük hedef düzenlemesi görev süresindeki saat ve dakika seçicisini kullanır.

## 24 Aralık 2026 — 8.8.8 Günlük hedef ve mobil kaydırma

- Mobil tarayıcı ve PWA’da yukarı-aşağı kaydırırken sağdaki çubuk gizlenir; kaydırma durmaz.
- Bugün’deki günlük hedef düzenlemesi alan ve sıralama formunu açmaz. Daire mevcut hedefi saat ve dakika olarak gösterir; dokununca iPhone alarmına benzer kaydırmalı seçici açılır. Alan, bölüm ve sıralama Ayarlar’da durur.

## 24 Aralık 2026 — 8.8.7 Planlayıcı görev içeriği

- Planlayıcıdaki kalem simgesi görev ayrıntılarını açar.

## 24 Aralık 2026 — 8.8.6 Planlayıcı silme ve düzenleme

- Planlayıcıda bekleyen görev sürüklenince altta kırmızı çöp ve Sil yazısı görünür. Görevi oraya bırakmak kaydı siler.
- Görev satırının sağındaki tutamaç kalem ikonuyla değişti.
- Tamamlanmamış normal görevleri başka güne sürükleyerek taşıma korunur. Telefonda satıra basılı tutmak sürüklemeyi başlatır.

## 24 Aralık 2026 — 8.8.5 Ders sıralaması

- Bugün ekranında görev, rutin ve tekrarlar ders sırasına göre yan yana sıralanır. Planlayıcı ve rutin düzenleme listeleri de aynı ders sırasını kullanır. Verilerin saklama sırası değişmez.
- Ürün sahibinin kota talebiyle yerel test çalıştırılmadı; mevcut CI yayın kontrolü korundu.
- Devir belgeleri güncellendi.

## 24 Aralık 2026 — 8.8.4 Görevler ve rutinler

- Bugün ve Planlayıcı tek tip, yuvarlak tamamlanma düğmeli görev satırı kullanır.
- Ders seçimi görev oluşturmak için yeterlidir. Yineleme ayrı Rutin ekle akışına taşındı. Rutinler takvim görev sayısını değiştirmez ve tamamlanmadan sonraki tarihlerde de görünür.
- Eski yinelenen görevlerin geçmişi korunur. Rutinlerin günlük ilerlemesi ayrı eşitlenir.
- Ayrıntıda üstteki Tamam kapatır; alttaki Görev Tamamlandı görevi bitirir.

## 24 Aralık 2026 — 8.8.3 Görev kartları

- Bugünün planı masaüstünde hedef kartının alt hizasına uzanır.
- Planlayıcı görevleri kaynak ve test numaralarını gösterir. Fare ve klavye etkileşimi belirginleşti.
- Görev ayrıntısının sağ üstünde Tamamla düğmesi kalan testleri kaynağa işleyerek görevi bitirir.
- Görevi taşıma ekranında tarih alanı ve düğme dar ekranlarda sığar.

## 24 Aralık 2026 — 8.8.2 Görev açıklamaları ve ders seçimi

- Görev açıklaması test seçildikten sonra da düzenlenebilir ve kaydedilir. Bugün, Planlayıcı ve görev ayrıntısında ayrı satırda görünür.
- Oturum sonunda bugünün planı ve son çalışmalar dikkate alınarak üç ders gösterilir. Diğer dersler tek dokunuşla açılır.
- Günlük, haftalık ve aylık istatistiklerde ders dağılımı çalışma kayıtlarının üstüne taşındı.

## 24 Aralık 2026 — 8.8.1 Görev ve kaynak ilerlemesi

- Görevde tamamlanan testler kaynağa da işlenir. 8.8.0 sürümünde tek tek işaretlenen testler aktarılır. Geri alırken elle veya başka bir görevde işaretlenmiş testler korunur.
- Görev satırında tek sayaç ve çalışma başladığında ince ilerleme çizgisi bulunur. Ayrıntıda toplam ve kalan sayılar gösterilir.
- Geçici bağlantı durumu Hesabım içine taşındı. Uzun kesintilerde açık sekme artan aralıklarla yeniden bağlanır. Gerçek kayıt hataları görünür kalır.

## 24 Aralık 2026 — 8.8.0 Bugünün planı

- Günlük görevler ve tekrarlar tek listede. Seri kuralları bilgi düğmesinde.
- Kronometre bitiminde yalnız ders seçilir. Seçim kapatılırsa oturum duraklatılmış halde kalır.
- Hedef süre saat ve dakika kaydırılarak seçilir. Görevlerin başlığı ders adı oldu. Testler görev içinde tek tek işaretlenebilir ve cihazlar arasında eşitlenir.
- Çevrimdışı açılış için canlı HTML dönüşümünden etkilenmeyen doğrulanmış bir kopya kullanılır.

## 23 Aralık 2026 — 8.7.3 Yayın paketi

- Kullanılmayan gizli saklama uyarısı kaldırıldı. Gerçek kayıt hatası bildirimleri korundu.
- Sayfa başlığı ve açıklaması güncellendi. İstemci kodu ve stiller küçültülüyor. Yayın paketi dosyaları ve çevrimdışı önbellek bütünlüğü otomatik test ediliyor.

## 23 Aralık 2026 — 8.7.2 Görevler

- Yeni görev formunda bölüm ve test seçimi ayrı ekranda açılır. Seçilen testler formda özetlenir. Liste, ayrıntılar ve hedef süre gösterimi güncellendi.
- Planlayıcıdaki görevler dokunmatik tutamaçla veya tarih seçerek taşınabilir. İki cihazda eşzamanlı test seçimi ve yinelenen görevin tamamlanması için birleştirme güncellendi.

## 23 Aralık 2026 — 8.7.1 kronometre görünümü ve görevler

- Kronometre kutusu eski görünümüne döndü. Ders seçimi kaldırıldı. Bitince ek soru sorulmaz.
- Görev süresi saat ve dakika olarak yazılır. Göreve dokununca ayrıntı açılır. Tamamlanmamış görev başka güne taşınabilir; planlayıcıda sürükleyerek de taşınır.

## 23 Aralık 2026 — 8.7.0 kronometre ve görev

- Kronometre bitince kaynak, süre paylaşımı ve tekrar soruları kalkar. Ders, kronometre kutusundaki seçimden gelir; çalışma sırasında ders değişirse süre derslere ayrılır.
- Kronometrenin altındaki hedef ve motivasyon kutusu kaldırıldı. Günlük süre hedefi ve Ayarlar’daki hedef formu duruyor.
- Görev formunda açıklama ve hedef süre isteğe bağlı, kaynak seçilince bölüm ve test seçilebilir, yineleme eklendi. Kaynaklı görev listede ders adıyla görünür.
- Eski oturum ve görev kayıtları okunmaya devam eder.

## 23 Aralık 2026 — 8.6.5 iOS tam alt kenar

- WebKit 313800 ile uyumlu olarak iOS kurulum durum çubuğu `black-translucent` yerine `black` seçildi. Mobil uygulama kabuğu ve alt güvenli alan korunur. Eski iOS kurulumlarında yeni meta ayarı için bulut kaydı doğrulandıktan sonra ana ekran simgesini yeniden eklemek gerekebilir. Fiziksel iPhone doğrulaması bekliyor; D1 ve eşitleme davranışı değişmedi.
- [df7fdc2](https://github.com/beratygt0/Odak/commit/df7fdc23e0062aa55b0659dcac8646ca99d050ec), [Actions 51307635538](https://github.com/beratygt0/Odak/actions/runs/51307635538): otomatik test, üretim dağıtımı ve 8.6.5 sağlık doğrulaması başarılı.

## 23 Aralık 2026 — 8.6.4 mobil navigasyon

- iOS PWA'da kısa ve uzun sayfalarda alt menünün konum farkını önlemek için mobil uygulama görünüm boyuna sabitlendi. Üst ve alt çubuklar ayrı, içerik kaydırılabilir; güvenli ekran alanları korunur. Firebase, API ve veri kaydı davranışı değişmedi.

## 23 Aralık 2026 — 8.6.3 kota ve hesap silme

- Ürün sahibinin kararıyla hesap hız sınırı kaldırıldı; yalnız eski odak_rate tablosu ve temizleme işareti kaldırılır. Normal D1 okuma/yazma sırasında sayaç yoktur. Anahtar ve şema güvenlik kayıtları korunur.
- Hesap silme Firebase onayıyla başlar ve D1 temizliği doğrulanır. Geçici temizleme hatası tekrar denenir; iki sağlayıcının kesintisinde kısmi silme olasılığı açıkça belirtilir. Yeni satırın silinmiş kimlikle oluşturulması engellenir.
- Mevcut WebSocket ve veri aktarım sistemi değiştirilmedi.

## 23 Aralık 2026 — 8.6.2 iOS PWA Google girişi

- Kurulu iOS uygulamasında aynı alan adından Firebase yönlendirmesi, geçici depolama kontrolü ve giriş dönüşü eklendi. Google Cloud dönüş izni ve fiziksel cihaz doğrulaması bekliyor.
- Firebase yardımcıları D1 kullanmaz. Diğer platformlarda açılır pencere korunur.

## 23 Aralık 2026 — 8.6.1 oturum kararlılığı

- Yeni sekme açıldığında kalıcı Firebase oturumunun farklı cihaz depolama alanına taşınıp ilk sekmeyi kapatmasına yol açan tercih uyumsuzluğu giderildi. Giriş ve SDK başlatma aynı saklama önceliğini kullanır; IndexedDB içindeki mevcut oturumlar için geçiş desteği ve geçici oturum tercihi korunur. Ek sunucu isteği, D1 yazması veya yeni servis yoktur.

## 23 Aralık 2026 — 8.6.0 olay tabanlı bulut eşitlemesi

- 5 dakikalık periyodik API yoklaması kaldırıldı. Kimliği doğrulanmış aynı kökenli WebSocket ile özel Durable Object Hibernation Worker yalnız hesap revizyonu bildirir. Başarılı kayıt sonrası diğer görünür cihazlar değişikliği okur; kendi revizyonu ve boşta bekleme ek veri sorgusu üretmez.
- Bağlantı kayıt sonrası ilk revizyonu denetler; kopma sonrası sınırlı yeniden bağlanma, çevrimdışı taslaklar, revizyon çakışması ve açık editör koruması devam eder. Bağlantı kaybında yeni kayıtların D1 yazılması engellenmez; tekrar bağlantıda güncel revizyon alınır.
- Ayrı veri kopyası, DO kalıcı storage yazımı veya yeni D1 tablosu yok; mevcut D1 hız sınırı sayacı değişmedi. Gerçek cihaz testi ve gerçek DO kota ölçümü ayrıdır.

## 23 Aralık 2026 — 8.5.1 depolama tasarrufu

- Hesap bazlı sunucu yedeği ve geri yükleme arayüzü kaldırıldı. İlk sağlık kontrolünde sadece eski yedek tablosu ve triggerları temizlenir; aktif veriler, şifreleme, çevrimdışı çalışma ve eşitleme korunur. Her çalışma yazması artık tek aktif satıra gider (ayrı hız sınırı sayacı devam eder).

## 23 Aralık 2026 — 8.5 altyapı dayanıklılığı

- Yalnız /api/* Worker üzerinden; statik varlıkları Pages kotasından ayrı tutan _routes.json her iki dağıtım paketine eklendi.
- Sıkıştırılmış pakete Worker tarafında AES-256-GCM, HKDF hesap anahtarı, revizyon bağlama, 30 bayt ek yük; yeni anahtar Secret, sahibi onaylı şifreli GitHub kurtarma yedeği. Eski BLOB'lar ilk okuma/yazma ile kayıpsız geçiş; yeni veri sıfırlaması yok.
- Hesap başına 60/dakika, 1.000/gün D1 atomik hız sınırı ve istemcide Retry-After.
- Tek şifreli hesap kurtarma noktası; 6 saatlik aralık, revizyon kontrollü kullanıcı kurtarması, hesap silinince kopya da silinir. Aktif 1,8 MB sınırı ve ikili aktarım korunur.

## 23 Aralık 2026 — 8.4.1 erken erişim protokol sadeleştirmesi

- Eski 8.3 JSON/Base64 okuma ve yazma desteği kaldırıldı; güncel ikili aktarım tek yol. Küçük kontrol isteklerinin sınırı 4 KB.
- Mevcut hesaplar, D1 BLOB biçimi, yerel kayıtlar ve çevrimdışı eşitleme korunur; yeni veri temizliği yok.

## 23 Aralık 2026 — 8.4 ikili ağ aktarımı

- Hesap paketi ağda Base64 yerine doğrudan ikili gövdeyle okunur/yazılır; yaklaşık %25 daha az gövde trafiği.
- 1,8 MB üst sınır, Firebase doğrulaması, revizyonlu birleştirme, D1 BLOB ve çevrimdışı taslak formatı korunur; ek sıfırlama veya migration yok.
- Önbellekteki 8.3 istemcileri için JSON/Base64 API uyumu korunur.

## 23 Aralık 2026 — Depolama 8.3 ve onaylı sıfırlama

- AES-GCM uygulama şifrelemesi, sunucu anahtar türetme ve yerel CryptoKey kaldırıldı. Firebase kimlik doğrulama, hesap izolasyonu, HTTPS ve otomatik üçlü eşitleme korunur.
- Kayıpsız GZIP/ham ikili paket: D1 gerçek BLOB tutar, Base64 taşıma biçimidir. 1,8 MB ikili üst sınır (önce yaklaşık 705 KB ham JSON), açılmış boyut sınırı ve bozuk paket kontrolleri.
- Tek seferlik D1 sıfırlama işareti eski TEXT kayıtları temizler; eski istemciler ve önceki oturumlar çalışma kaydını tekrar yazamaz. Eski cihaz verisi yeni sürümle kaldırılır. Firebase kimliklerinin silinmesi ayrı yönetim işlemidir ve canlıda ayrıca doğrulanmalıdır.
- 81/81 otomatik test başarılı. [8a8f708](https://github.com/beratygt0/Odak/commit/8a8f708c7d5e1b7bf6de35d05939c2cd5f2b6a7b), [Actions 51177863145](https://github.com/beratygt0/Odak/actions/runs/51177863145) ile main yayını ve sağlık kontrolü başarılı. Canlı API 8.3, packed-v2. Yönetim konsolunda üretim ve preview çalışma kayıt sayıları 0 doğrulandı; preview eski TEXT insert koruması etkinleştirildi. Firebase Authentication yönetim konsolunda sıfırlamadan önce oluşturulan iki kullanıcı hesabı silindi; listede 0 kullanıcı olduğu doğrulandı.
- Uygulama tasarımında veya ürün modüllerinde değişiklik yoktur.

## 22 Aralık 2026 — Dokümantasyonun yeniden düzenlenmesi

- On ana belge güncel main dalındaki kod, ürün kararları ve doğrulanmış yayınla uyumlu olarak yeniden düzenlendi.
- AGENTS çalışma ilkeleri, ROADMAP'te 16 sistem ve aktif kaynak/tekrar aşaması, PRODUCT iş kuralları; teknik belgelerde güncel veri ve PWA açılış akışı, Firebase, yayın ve kurtarma sınırları ayrıştırıldı.
- Eski giriş kodu/manuel çakışma ve canlıya geçmemiş Firebase anlatımları güncel belgelerden kaldırıldı. Tarihsel kayıtlar bu dosyada korunur.
- Yalnız Markdown; kod, paket sürümü, veritabanı, hesaplar, sağlayıcı ayarları ve uygulama yayını değiştirilmedi.

## 22 Aralık 2026 — Uzun aradan sonra hızlı PWA açılışı

- Hatırlanan cihaz önce son doğrulanmış şifreli çalışma alanını açar; Firebase ve bulut eşitlemesi arka planda başlar. İnternet var görünse bile geciken SDK/sunucu yüzünden açılış tutulmaz.
- Eksik/bozuk cihaz kaydında giriş ekranı yanıp sönmeden normal çevrimiçi açılışa dönülür. Cihaz okuma ve token yenileme zaman aşımı geçici bağlantı hatası olarak ele alınır; hesap doğrulama, çıkış ve eşitleme kuralları korunur.
- Veritabanı ve kullanıcı kayıtlarının şeması değişmedi.
- 77/77 otomatik test başarılı; [40590ebe](https://github.com/beratygt0/Odak/commit/40590ebe728a3c3c0eaa2af5c584f9e6a63a7ae9) [Actions 51030508993](https://github.com/beratygt0/Odak/actions/runs/51030508993) ile üretime dağıtıldı, sağlık adımı başarılı. Uzun süre kapalı gerçek iPhone PWA testi bekliyor.

## 20 Aralık 2026 — iOS PWA üst menü düzeltmesi

- Tam ekran PWA görünümünde üst menü durum çubuğunun güvenli alanının altına yerleştirildi. Odak logosu, bulut durumu, profil ve ayarlar artık ekranın üst sınırında gizlenmemelidir. Alt menü ve masaüstü düzeni korunur.

## 20 Aralık 2026 — Kaynaklar açılış düzeltmesi

- Kaynak içeren hesaplar doğrudan Çalışma sayfasında açıldığında ve sayfalar arasında geçişte oluşan opened.has tür hatası giderildi. Açık kaynak bölümleri aynı sayfa yeniden çizildiğinde korunuyor; hesap ve veritabanı verileri değişmedi.

## 20 Aralık 2026 — Sade giriş ekranı

- Google ve e-posta ayrı giriş düğmeleri oldu; e-posta formu seçimden sonra açılıyor. Giriş, kayıt, sıfırlama ve oturum tercihi korunuyor. Uzun açıklamalar kaldırıldı; mobil Odak kurulum düğmesi daha görünür.

## 20 Aralık 2026 — Sade mobil kurulum rehberi

- İlk kurulum rehberinde ve sonradan açılan rehberde Android/iOS seçimi, yalnız o cihaza ait kısa yönergeler ve desteklenen Android tarayıcılarında doğrudan yükleme. Android yönergesi tek cümle; doğrudan düğme yoksa Chrome menüsüne yönlendirir.
- Mobil giriş, kayıt ve şifre sıfırlama ekranlarına kalıcı “Odak’ı yükle” seçeneği. Rehberin kapanması giriş formunu sıfırlamaz; standalone görünümde bağlantı gösterilmez. İlk otomatik gösterim bir kez kalır; hesap ve güncelleme sistemi değişmedi.

## 20 Aralık 2026 — Açılış ve otomatik güncelleme

- Kayıtlı Firebase oturumu doğrulanana kadar giriş formu yerine ilk açılış ekranı sabit kalır. Oturum yoksa giriş, kayıtlı hesap varsa çalışma alanı, SDK bağlantı hatasında mevcut doğrulanmış çevrimdışı kopya açılır. Uzayan açılışta yeniden deneme vardır; DOM hazır olur olmaz hata yazılmaz.
- İçerik hash'li JS/CSS URL'leri ve ortak HTML/service worker sürüm kimliği otomatik üretilir. Aynı sürümde worker sessiz etkinleşir; gereksiz sayfa yenilemesi ve kronometre uyarısı yoktur. Gerçek farklı sürümde açılış, düzenleme ve kayıt işlemleri sessizce korunur; yalnız gerçek açık/bitmemiş kronometre güncellemeyi bekletiyorsa uyarı gösterilir.
- Çevrimdışı destek, veri/hesap izolasyonu, D1 şeması ve eşitleme kotaları değişmedi. Eski protokoldeki worker'dan ilk geçişte önceki uyarı bir kez görülebilir; gerçek mobil ve masaüstü tarayıcı testleri kullanım testinde doğrulanmalıdır.

## 20 Aralık 2026 — Geliştirme ve yayın akışı

- Ürün sahibi ayrı test ortamını şimdilik beklemeye aldı. Rutin geliştirmeler main dalında toplanır; otomatik testlerden sonra normal siteye yayımlanır. Berat gerçek kullanım testlerini normal adres üzerinden yapar. Test dalı ve ayrı önizleme veritabanı silinmez.
- Bu karar resmî erken erişim duyurusu veya hesap temizliği değildir; mevcut hesap ve veriler korunur.

## 20 Aralık 2026 — Akademik takip geliştirmesi (9c1)

- TYT matematik, Türkçe, geometri ve bazı AYT fen/matematik konu adları yaygın soru bankası başlıkları ve YKS hazırlık rehberleri karşılaştırılarak ayrıntılandırıldı. Mevcut ders kimlikleri ve kullanıcı konu kayıtları değişmedi.
- Yeni kaynak formunda isteğe bağlı içindekiler bölümü ve katalogdan toplu konu seçimi; tek tek özel bölüm ve konu ekleme ve mevcut test işaretleri korunuyor.
- Tek tekrar konu alanı, kaynak/katalog önerileri, serbest çoklu tarih takvimi; sabit aralık zorunluluğu kaldırıldı. Eski tekrarlar aynen korunur. Görev tamamlandıktan sonra isteğe bağlı tekrar planlanır.
- Eşitlemede tekrar işaretleri tarih bazında birleştirilir; yeni tarihler ve eski kontroller hizalanır. D1 şeması ve API değişmedi.
- Paket test önizlemesinde yayımlanmış ve otomatik testleri geçmiştir. Normal site geliştirme akışına alınır; denemeler düzenlemesi ayrıca planlanacak. Kullanıcının gerçek kullanım testi bekleniyor.

## 20 Aralık 2026 — Beş ana menü ve planlayıcı (9b4)

- Masaüstü ve mobilde Bugün, Çalışma, İstatistik, Planlayıcı, Gruplar ana menüleri. Kaynaklar, Tekrarlar ve Denemeler Çalışma alt sekmelerinde; eski bağlantılar desteklenir. Gruplar yalnız başlık gösterir.
- Mevcut görevler üzerinden aylık takvim, gün seçimi, seçilen güne görev ekleme ve geciken görevler. Bugün günün görevlerini ve çalışma özetlerini korur. Kronometre, kaynak, tekrar, deneme, istatistik iş kuralları ve D1 şeması değişmedi.
- Önceki kalıcı Firebase oturumunda çevrimdışı erişim ilk çevrimiçi açılışta otomatik hazırlanır; geçici oturum veya çıkışta kapalıdır. Eski SDK localStorage/IndexedDB depolama anahtarının yalnız varlığı incelenir, token değeri okunmaz.
- Mobil PWA kurulum rehberi ilk uygun açılışta bir kez gösterilir. Sonrasında Ayarlar’dan açılır.
- Node 24.24.0: 48/48 otomatik test başarılı. Gerçek cihazda hesaplı arayüz ve eski Firebase oturumunun geçiş testi ayrıca doğrulanmalı. Hesap sıfırlama bu kod değişikliğinde yapılmadı; yol haritasında ayrı yönetim işlemi.

## 20 Aralık 2026 — Çevrimdışı çalışma ve güvenli otomatik güncelleme (trusted-v1)

- Oturumu açık tutulan cihazda son onaylı şifreli çalışma alanı, revizyon ve dışa aktarılamayan CryptoKey IndexedDB'de saklanır; cihaz internetsiz kapatılıp tekrar açılabilir. Mevcut oturumlar için Hesabım'dan tek seferlik erişim açma seçeneği.
- Çevrimdışı yeni kayıt/giriş veya hesap silme yapılmaz. Yeniden bağlantıda doğrulanmış Firebase hesabı ve sunucu okumasından sonra mevcut otomatik birleştirme ile eşitlenir; farklı/silinmiş hesap engellenir. Çevrimdışı çıkış erişimi kaldırır, şifreli bekleyen taslağı korur. Tek taslağın tekrarlı açılışta kopyalanması engellendi.
- Masaüstü ve PWA ana sayfalarında ağ önceliği; statik kabuğun bütünlük denetimli çevrimdışı geri dönüşü; güncellemenin güvenli olduğunda otomatik uygulanması, çalışma oturumu/açık form/bekleyen kayıt sırasında yenilemenin ertelenmesi.
- **Node 24.24.0, npm test: 45/45 başarılı.** Otomatik testler IndexedDB işlem maketi, gerçek WebCrypto ve geçici SQLite kullanır. Fiziksel cihazlarda ve gerçek tarayıcı kapatıp açma testi ayrıca gereklidir. Sağlık yanıtına `offline: "trusted-v1"` eklendi. D1 şeması, API limitleri, ücretsiz plan ve uygulama bağımlılıkları değişmedi.

## 20 Aralık 2026 — Otomatik çoklu cihaz eşitlemesi (auto-v2)

- Yerel/bulut seçim pencereleri yerine revizyon çakışmalarının otomatik kayıt/alan bazlı çözümü; eşzamanlı ayrı görev, kaynak, deneme, tekrar ve oturum değişiklikleri korunur.
- Aynı alanın uyumsuz düzenlemesinde kabul edilmiş bulut değeri, mevcut kaydın silinmesinde silme önceliklidir. Kaynak ilerleme işaretleri bağımsız birleşir, aynı kronometre koşusu tekilleştirilir.
- Çoklu şifreli taslak kurtarma, sınırlı 409 tekrarları, açık düzenleyiciyi koruma, bağlantı/odaklanma tetikleyicileri ve son 64 yazma kimliği ile kayıp yanıt tekrarının azaltılması.
- **Node 24.24.0, npm test: 35/35 başarılı.** PWA bütünlük sürümü yenilendi; sağlık yanıtında `sync: "auto-v2"` işareti eklendi. D1 şeması, ücretsiz altyapı, kullanıcı başı boyut sınırı ve 5 dakikalık periyodik yoklama değişmedi. Fiziksel cihaz testi otomatik testlerden ayrı değerlendirilmelidir.

## 20 Aralık 2026 — Odak V2 senkronizasyon güvenilirliği (Paket 1)

- AES-GCM şifreli, hesap bazlı bekleyen yerel kayıt; çevrimiçi yeniden açılışta kurtarma ve sunucu revizyon onayına bağlı temizleme.
- 409 durumunda Bulut düğmesinden üçlü karşılaştırma; güvenli ayrı değişiklikler birleştirilir, çakışan bağlı alanlar açık seçim ister.
- Kaydetme sürerken ikinci düzenleme, ağ yanıtı kaybı, yerel kota hatası, bozuk taslak, silinmiş bulut hesabı ve hesap değişimi senaryolarına otomatik testler.
- **Node 24.24.0, npm test: 29/29 başarılı.** PWA cache bütünlük bilgisi yenilendi. D1 şeması ve API sözleşmesi değişmedi; yeni paket/servis eklenmedi. Canlı yayın ya da gerçek fiziksel cihaz testi yapılmadı.

## Odak V2 (`v2-firebase-auth` dalı) — Eski giriş kodu sisteminin kaldırılması

- Eski 32 karakterli giriş kodu arayüzü, `landing()` / `connect()` / `derive()` yardımcıları, `odak-device` hatırlama mantığı ve sunucu tarafı `X-Odak-Key` doğrulaması tamamen kaldırıldı.
- Firebase Authentication tek kimlik doğrulama sistemi olarak bırakıldı; Google ve e-posta/şifre girişi, e-posta doğrulama, şifre sıfırlama, oturum kalıcılığı ve Firebase veri şifrelemesi (`action: "key"` + `AES-GCM`) korundu.
- Testler (`odak.test.mjs`) Firebase Bearer token doğrulaması ve eski `X-Odak-Key` reddi (`403`) ile güncellendi; PWA bütünlük önbelleği `prepare-pwa.mjs` ile yenilendi.

## Odak V2 (`v2-firebase-auth` dalı) — Firebase Authentication entegrasyonu

- Google ve e-posta/şifre ile kayıt ve giriş, e-posta doğrulama, şifre sıfırlama, oturum kalıcılığı, güvenli çıkış ve hesap silme eklendi (`auth.js`, `firebase-config.js`, `sync.js`).
- `_worker.js` içine bağımlılıksız Google JWKS RS256 Firebase ID Token doğrulaması, `email_verified` kontrolü, `SHA-256("firebase:" + uid)` satır izolasyonu ve `ODAK_DATA_SECRET` tabanlı `action: "key"` şifreleme anahtarı türetimi eklendi.
- Mevcut 32 karakterli giriş kodu hesapları geriye uyumlu olarak korundu; Firestore kullanılmadı ve Apple ile giriş kapsam dışı bırakıldı.
- `_headers` CSP kuralları Firebase Auth için güncellendi; `service-worker.js` bütünlük önbelleği `prepare-pwa.mjs` ile yenilendi.
- `odak.test.mjs` içine RS256 JWT doğrulama, kullanıcı izolasyonu, hata senaryoları ve Türkçe hata eşleme testleri eklendi (19/19 test başarılı, Node `v25.5.0` ile çalıştırıldı).
- Bu çalışma ayrı `v2-firebase-auth` dalındadır; `main` dalına gönderilmedi ve canlıya yayımlanmadı.

## 19 Aralık 2026 — Dokümantasyon güncellemesi (Odak V2 planı ve tutarlılık düzeltmeleri)

- GitHub deposunun halka açık (public) olduğu bilgisi tüm ilgili belgelere (`AGENTS.md`, `README.md`, `ARCHITECTURE.md`, `DEPLOYMENT.md`, `BACKUP.md`) işlendi.
- Ürün felsefesi (**yüzeyde sade, derinlikte güçlü**), erken erişim öncesi durum ve kalıcı geliştirme kuralları belgelendi.
- **Odak V2** kapsamında değerlendirilecek 16 sistem ve alternatif hesap giriş seçenekleri (Google, Apple, e-posta; aday olarak Firebase Authentication) [ROADMAP.md](ROADMAP.md) içinde mevcut 8.2 özelliklerinden ayrılarak tanımlandı.
- Doküman–kod tutarsızlıkları (8.1 → 8.2 `transfer: false` notu, `odak.test.mjs` güncel 14 test sayısı, `profile.js` düzenleme formundaki `university` alanı ve `app.js` içinde çağrılmayan `valid()` yardımcısı) açıklandı.
- Bu güncelleme yalnız Markdown belgelerini kapsar; kaynak kodu, veritabanı, CI/CD ve canlı yayın değiştirilmedi.

## 19 Aralık 2026 — PWA kurulumu ve hesap deneyimi

- Odak için Android/iOS ana ekran kurulumu, standalone görünüm, yerel marka simgeleri ve kurulum rehberi eklendi. Kurulumu erteleme tercihi yalnızca mevcut sekme oturumunda saklanır; kurulum uygulama görünümünde rehber gösterilmez.
- Sürümlü service worker yalnız statik uygulama kabuğunu önbelleğe alır; API ve kullanıcı verileri önbelleğe alınmaz. Yeni sürüm kullanıcı onayıyla etkinleşir ve aktif/bitmemiş kronometre varken sayfa yenilenmez.
- Hesap silme sırasında eşzamanlama ve yeni yazmalar engellenir; başarılı silme yerel oturumu temizler. Ağ ve API hataları daha anlaşılır Türkçe mesajlarla gösterilir.
- Çevrimdışı yerel değişiklikleri sekme kapanmasına karşı koruyan kalıcı yazma kuyruğu bu değişikliğin kapsamında değildir; `ROADMAP.md` içinde sonraki geliştirme olarak izlenir.
- Node 24 yerel testleri çalıştırıldı. Bu kayıt, canlıya yayın yapıldığı anlamına gelmez.

## 19 Aralık 2026 — Kullanıcı yedek menüleri ve eski aktarımın kaldırılması

- Eski ChatGPT Sites sunucusuna doğrudan hesap aktarımı kaldırıldı. Güncel şifreli hesaplar, D1 şeması ve sürüm kontrolü korunur.

- Ayarlar içindeki JSON yedek indirme/yükleme ve eski arşivden geri yükleme kaldırıldı. Eski arşiv alanları mevcut şifreli bulut kayıtlarında uyumluluk için korunur.
- Bulut kaydı, şifreleme ve cihazlar arası eşitleme devam eder. Revizyon çakışmasında yerel kayıt korunur ve eşitleme durur; otomatik üzerine yazma yapılmaz. D1 sistem düzeyi kurtarma süreci kullanıcı dışa/içe aktarmasından ayrıdır.
- Türkçe hata mesajları, PWA ve veri uyumluluğu testleri sürdürülür; canlıya yayın bu kayıtla yapılmış sayılmaz.

## 19 Aralık 2026 — Senkronizasyon yoklaması

- Bulut değişikliklerini kontrol eden periyodik istemci yoklaması 1 dakikadan 5 dakikaya çıkarıldı; sekme görünür olduğunda ve bağlantı geri geldiğinde anında kontrol korunur.
- Kullanıcı değişikliklerinin anında yazılma denemesi, şifreleme, revizyon denetimi ve çakışmada yerel değişikliği koruma davranışı değişmedi.
- Yerel testler 7/7 başarılıdır. Veritabanı şeması ve üretim yayını değiştirilmedi. (Not: Sonraki PWA ve hesap güncellemeleriyle `odak.test.mjs` içindeki test sayısı 14'e ulaşmıştır.)

## 17 Aralık 2026 — Proje dokümantasyonu

- Ürünün amacı, mevcut özellikleri, iş kuralları, teknik mimarisi, tasarımı, güvenlik sınırları, test sistemi, ücretsiz işletim hedefi ve devralma süreci Türkçe dokümante edildi.
- README, AGENTS, PRODUCT, ARCHITECTURE, DATABASE, DEPLOYMENT, DESIGN, CHANGELOG, ROADMAP, BACKUP belgeleri hazırlandı.
- Bu değişiklik kod değişikliği veya yeni uygulama sürümü değildir. Üretim veritabanı değişikliği planlanmamıştır.

## 8.1 — Bağımsız yayın ve taşınabilirlik (17 Aralık 2026 itibarıyla)

- Eski ChatGPT Sites sürümünden bağımsız olarak Cloudflare Pages ve D1 üzerinde çalışan uygulama.
- Mevcut odak-yks.pages.dev adresi ve DB binding korunarak özel GitHub deposu oluşturuldu.
- GitHub Actions'ta Node.js 24 yerel testleri, kontrollü Wrangler yayını, sağlık kontrolü tanımlandı.
- Eski hesap aktarımı kullanıcı tarafından başlatılmaktadır; normal uygulama çalışması eski platforma bağlı değildir.
- Sağlık yanıtı ready true, version 8.1, transfer true olarak gözlemlendi.
- Önceki başarılı Actions kaydı: https://github.com/beratygt0/odak-yks/actions/runs/50062116229

## Önceki ürün geliştirmeleri (kesin sürüm/tarih bilinmiyor)

Mevcut kaynaklarda karşılığı olan ürün kararları:

- Koyu gezegen temaları, ortak renk sistemi ve gezegenin gün içindeki çalışma süresine göre gelişimi.
- YKS puan türüne göre dersler ve sınavlar, TYT/AYT ortak Geometri dersi; denemelerde ayrıntılı ders kırılımları.
- YKS tarihinin merkezi olması, hedef üniversite girişinin kaldırılması, kişisel kaynağın herkese dayatılmaması.
- Günlük hedefe bağlı teşvik mesajları, 60 dakika seri eşiği ve haftada iki dinlenme hakkı.
- Kaynağın bölüm/konu/test hiyerarşisi, tamamlama işaretleri, görevle ve oturumla kaynak ilişkilendirmesi.
- Oturum sonlandırma akışı, çoklu kaynak, tekrar için katalog/elle giriş/kaynak seçenekleri.
- Pazartesi başlayan haftalık ve takvim ayına dayalı aylık grafikler, oturum zaman ayrıntıları.
- Tekrar takvimi 1, 7, 14, 28 gün; JSON yedekleme ve eski veri uyumluluğu.

## Gelecekte kayıt tutma

Her ürün değişikliğinde tarihle, kullanıcıya etkisiyle ve gerçek test sonucu ile bir madde ekle. Eksik işlere tamamlandı yazma. Veri veya şema değişikliklerini özellikle belirt. Yayınlanan sürüm numarasını kaynaklarla eşleştir. Git commit geçmişi teknik değişikliklerin asıl kaydıdır.
