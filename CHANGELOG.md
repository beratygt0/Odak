# Değişiklik geçmişi

Bu belge tarihsel kayıt defteridir; geçmiş tarihteki dal, sürüm, özellik ve plan bilgileri o tarihteki durumu anlatır, güncel davranış için PRODUCT ve teknik belgeler, gelecek işler için ROADMAP kullanılır. Doğrulanamayan eski tarihler ve sürüm numaraları uydurulmaz. Tarihsel yayın kayıtları korunur.

## 2 Ocak 2027 — 9.8.1 Deneme kaynağı

- Deneme sonuçlarını birimi Deneme olan kaynaklarla ilişkilendir. Kaynak adı elle düzenlenebilir. Uygun kaynak yoksa ek alan gösterilmez.

## 2 Ocak 2027 — 9.8.0 Kaynak araması, istatistikler ve rutinler

- Kaynak, ders, bölüm veya konuyu ara. Filtre ile ders ve ilerleme seç. Sonuç ilgili kartı açar.
- Kişisel istatistiklerde kaynaklara ayrılan zamanı ve deneme gelişimini açarak incele. Boş günlerden süre ekle.
- Rutinler için hafta günleri ve son gün seçilebilir. Tekrarlarda 1, 7 ve 14 gün sonrası isteğe bağlı eklenebilir.
- OBP aralıkları, özel deneme toplamları, çalışma günü sınırı ve yoldaş durumları açıklığa kavuştu. Çevrimiçi yerel açılışta son cihaz kaydı belirtilir.

## 2 Ocak 2027 — Kaynaklar

- İçindekiler açıldığında diğer sütundaki kaynaklar yerinde kalır. Mobilde kart sırası korunur.

## 30 Aralık 2026 — 9.7.0 Sıralama tahmini ve saatli deneme

- Her TYT, AYT ve YDT denemesinde OBP’li puan ve sıralama tahmini görünür. Karta dokununca hedefe kalan net, her dersteki 1 netin değeri ve netleri artırıp deneme çubukları açılır. OBP Denemeler’den veya Ayarlar’dan girilir.
- Tahmin 2026 YKS’ye göredir: sıralar ÖSYM’nin puan dağılımından, netlerin puan değeri YÖK Atlas’taki yerleşen son kişilerin net ve puanlarından bulundu. Gerçek yerleşmelerle sınandı; hesap cihazda yapılır.
- “Deneme çöz” süreyi derslere göre tutar. Aynı kronometreyi kullandığı için sayfa yenilense de sürer, öteki cihazda görünür ve çalışma süresine sayılır. Sonuç sonra da girilebilir.
- Kaybedilen soruya neden verilebilir (Bilmiyordum, Hata yaptım, Yetişmedi). Konular nedenine göre süzülür, artık kaybedilmeyenler ayrı görünür.
- Denemenin sonuç sayfası geldi: net, sıralama, dersler, hata yapılmasaydı olacak net ve birkaç konuyu birden tekrara ekleme.
- Yeni alanlar isteğe bağlıdır; önceki kayıtlar ve eski sürümler etkilenmez. Sunucu, veritabanı ve oda Worker’ları değişmedi.

## 30 Aralık 2026 — 9.6.0 Dört yeni yoldaş

- Yoldaş sekmesine Satürn, Mars, Neptün ve Güneş eklendi. Hepsi Ay ve Dünya gibi her çalışma saatinde gelişir, 8 saatte tamamlanır; çalışmayanda ikiye ayrılır.
- Altı yoldaş telefonda tek ekrana sığar. Kartlarda yalnız ad kaldı, seçili olan işaretle gösterilir.
- Veritabanı ve oda Worker’ı değişmedi; sunucu yalnız dört yeni türü kabul eder.

## 30 Aralık 2026 — Giriş ekranı (9.5.2)

- Oturumu açık tut kutusu metnin sol hizası korunarak sağa taşındı.
- Grup geçiş testindeki sabit tarih kaldırıldı. Test verisi SQLite’ın son yedi günlük aralığında kalıyor.

## 28 Aralık 2026 — 9.5.2 Gizlilik ve kullanım koşulları

- Giriş, kayıt ve Hesabım ekranlarına aynı kısa bilgilendirme sayfası eklendi. Yeni çerez, veri toplama veya onay adımı yok.

## 28 Aralık 2026 — 9.5.1 Ana sayfa arama metni

- Ana sayfanın ilk HTML’i artık JavaScript çalışmadan da Hubble’ın ne olduğunu söyler ve giriş gerektirmeyen dört sayfaya bağlantı verir. Arama motorları sayfayı ilk okumada anlar; yüklü uygulamanın açılış ekranında bu satırlar görünmez.

## 26 Aralık 2026 — 9.5.0 Dünya yoldaşı

- Yoldaş sekmesine Dünya eklendi. Ay gibi her çalışma saatinde gelişir, 8 saatte tamamlanır; çalışmayanda ikiye ayrılır.
- Yoldaş hesapla saklanır ve gruptaki herkes onu görür. Seçmeyenin yoldaşı aydır. Sunucuda `group_companions` tablosu oluşur; oda Worker’ı siteden önce dağıtılır.

## 26 Aralık 2026 — 9.4.0 Tanıtım ve herkese açık sayfalar

- Giriş ekranı aynı zamanda ana sayfadır: giriş kutusunun yanında Hubble’ın ne yaptığı ve tamamen ücretsiz olduğu anlatılır. E-posta formunda ve yüklü uygulamada tanıtım yoktur.
- Giriş gerektirmeyen dört sayfa: `/net-hesaplama`, `/yks-sayac`, `/yks-konulari`, `/yks-kronometre`. Sunucuya istek göndermez, işaretler ve süre cihazda kalır.
- Büyük gece manzarası tek küçük resimdir (`gece.webp`); telefonda binlerce parçalı çizimi büyütmek gerekmez. Stil dosyası gecikirse boş ekran yerine açılış ekranı görünür.
- Telefonda kurulum rehberi artık sayfa açılınca değil, giriş yöntemi seçilince bir kez gösterilir. Önceden Google dahil ilk gelen herkes yalnız bu rehberi görüyordu.

## 26 Aralık 2026 — 9.3.4 Aramada görünürlük

- Asıl adres hubblestudy.com.tr olarak bildirildi; eski adres açık kalır ama arama motorları yenisini esas alır. `robots.txt`, `sitemap.xml`, yapılandırılmış site bilgisi ve paylaşım görseli (`paylas.jpg`) eklendi, arama başlığı ve açıklaması yenilendi. Uygulama ekranları değişmedi.

## 26 Aralık 2026 — 9.3.3 Neptün mavisi

- Neptün temasında Gruplar gökyüzü açık mavi oldu; açık zeminde adlar ve süreler okunur kaldı.

## 26 Aralık 2026 — 9.3.2 Satürn moru

- Satürn temasında Gruplar gökyüzü mor tonlarına çevrildi. Mars ve Neptün renkleri değişmedi.

## 26 Aralık 2026 — 9.3.1 Gruplar temaya uyar

- Gruplar sekmesinin gökyüzü, seçilen gezegen temasının renkleriyle gelir: Satürn, Mars veya Neptün. Düzen, şekiller ve dört saatlik aşamalar değişmedi.

## 26 Aralık 2026 — 9.3.0 Hubble

- Uygulamanın adı Hubble oldu; simge aynı kaldı. Kullanıcı kayıtları, şifreleme ve cihazdaki veriler değişmedi.
- hubblestudy.com.tr adresi tanındı: iPhone’da Google girişi, canlı bağlantı ve iki adresteki cihazlar arasında anlık eşitleme. Eski adres çalışmaya devam eder.

## 25 Aralık 2026 — 9.2.0 Geri bildirim

- Hesabım içinde “Geri bildir” eklendi: düz metin, en fazla 1.000 karakter, günde beş gönderim. Metin yalnız sunucuya gider; hesap silinince o da silinir. Sunucuda `feedback` tablosu oluşur.

## 25 Aralık 2026 — 9.1.1 Kaynak içeriği

- Kaynağın içindekiler listesi bütün bölüm ve konular kapalı açılır; ilk konu artık kendiliğinden açılmaz.

## 25 Aralık 2026 — 9.1.0 Sadeleşme ve düzeltmeler

- Düzeltilen hatalar: Bugün’deki kuzey ışığı masaüstünde dik kenarla kesiliyordu. “Son 7 gün” Gruplarım’da ve Keşfet’te farklı çıkıyordu; ikisi de artık biten oturumları gösterir. Kapaktaki yoldaşlar yalnız süren oturuma göre gelişiyordu, artık bütün günü gösterir. Haftalık grafiğin yazıları telefonda okunmuyor, bir çizgi gün adlarının üstünden geçiyordu. Betik, stil ve görseller sıkıştırılmadan gönderiliyordu.
- Kronometreyi durdurmayı unutan öğrenci, ders seçerken süreyi kısaltabilir veya kaydetmeden silebilir.
- Planlayıcı telefonda seçili haftayla açılır, ay adına dokununca bütün ay görünür. Seçilen günün görevleri böylece takvimin hemen altındadır. İçeriği olmayan Rutinler ve Tekrarlar kutuları gösterilmez.
- Tarih ve süre her formda aynı seçiciyle girilir. Günlük hedef ilk kurulumdan sonra yalnız Bugün’den değişir.
- Kaynaklarda bitirilen konular tek satırda toplanır. Konular toplu seçilebilir ve hepsine tek test sayısı verilebilir.
- İstatistikte dönemin toplamı, önceki dönemin aynı günleriyle farkı ve TYT/AYT dağılımı görünür. Eski oturumlar “Önceki oturumlar” altında durur.
- Görev satırı telefonda dersi üstte, ayrıntıyı altta gösterir. “Tekrar planla” düğmesi telefonda yazısıyla görünür. Görev ayrıntısındaki Tamam düğmesinin adı Kapat oldu. Çalışma son bakılan sekmeyle açılır.
- API’ye yeni istek eklenmedi. Grup listesi, kapaktaki en çok altı kişinin bugünkü toplamını tek sorguyla okur. Kayıt biçimi, şifreleme ve hesap altyapısı değişmedi.

## 25 Aralık 2026 — 9.0.1 Keşfet

- Keşfet’te grupların sıra numarası kaldırıldı. Sıralama değişmedi.

## 25 Aralık 2026 — 9.0.0 Çalışma grupları

- Düzeltilen hatalar: Kronometre sayfa yenilenince sıfırlanıyor, ekran açık kaldıkça sunucuya sürekli istek gidiyor, aynı süre birden çok kez veya uydurma olarak eklenebiliyordu. Çalışan üyenin saati ilerlemiyor, çıkarılan üye bir daha katılamıyor, engel kaldırılamıyor, davet kodu bir kez görünüp kayboluyor, davet bağlantısı yeni hesap açanda işe yaramıyordu.
- Gruplar sekmesi saate göre renklenen bir manzaranın önünde baştan tasarlandı, üst çubuk bu sekmede gizlendi. Üyeler yan yana, o günkü süreleriyle ve yoldaşlarıyla görünür. Şimdilik tek yoldaş aydır; güne küçük başlar, her çalışma saatinde gelişir ve 8 saatte tamamlanır; o an çalışmayanınki ikiye ayrılmış görünür. Aşamaları yeni Yoldaş sekmesindedir.
- Grup ekranında yalnız o gün görünür. Üyeye dokununca kişisel İstatistik ekranının aynısı onun kayıtlarıyla açılır: hafta, ay, ders dağılımı ve çalışma saatleri.
- Grupta birinin açıp başlattığı ortak tur, çalışan üyeye dakikada bir gönderilebilen “Kolay gelsin” ve “Biraz mola ver” sözleri eklendi.
- Çalışma günü bütün uygulamada 06.00’da başlar ve 05.59’da biter. Eski kayıtların günü değişmez.
- Bugün’de oturum başlayınca veya devam edince son bakılan grup kendiliğinden açılır; oda aynı isteğin yanıtıyla gelir. Kronometre grup ekranından da kullanılır.
- Keşfet son 7 günün toplamına göre sıralanır, kapaklarda haftalık süre görünür. Herkese açık ve onaylı grupların içi üye olmadan da görülür. Haftalık hedef ve başarımlar kaldırıldı.
- Başvuru izlenir ve geri çekilir, takma ad sonradan değişir, davet kodu yeniden açılır. Geçmişten silinen oturum sıralamadan da düşer. Geri tuşu gruptan listeye döner.
- Kurucusu hesabını silen grup kapanmaz, başka bir üyeye geçer. Çıkarılan veya reddedilen kişi yalnız onayla döner. 12 saatten uzun oturum sıralamaya girmez.
- Sunucu, istek başına okuma üye sayısıyla artmayacak biçimde yeniden yazıldı; ölçümler [GROUPS_PLAN.md](GROUPS_PLAN.md) içinde. Grup testleri gerçek sunucu ve oda koduyla baştan yazıldı.
- Kişisel kayıt biçimi, şifreleme ve hesaplar değişmedi.

## 25 Aralık 2026 — 8.9.0 Yeni Denemeler

- Net geçmişi derslere ayrılan sıradağ grafiğiyle gösterilir. Hedef net, ders ayrıntısı, denemeler arasında çalışılan süre ve önceki denemeye göre fark eklendi. Ortalama, en iyi net ve doğru/yanlış/boş ayrıntıları korunur.
- Branş denemeleri TYT ve AYT ortalamasını etkilemeden ayrı tutulur. Türkçe, Matematik, Sosyal ve Fen hazırdır; öğrenci ad, ders, soru sayısı ve isterse konu başına soru sayısı seçerek kendi deneme türünü oluşturur.
- Gereksiz bölünmüş konular birleştirildi (İntegral, Türev, Limit ve Süreklilik, Permütasyon ve Kombinasyon, Temel Kavramlar, Organik Bileşikler, Modern Fizik, Fotosentez ve Kemosentez). Kayıtlı kaynak, görev ve tekrarlar değişmez. Deneme formu ders adlarını da ortak listeden alır.
- Kaybedilen soruların konuları işaretlenir; en çok kaybedilen konudan doğrudan tekrar planlanır.
- Deneme formu yenilendi: kutular arasında kendiliğinden ilerler, tarih uygulamanın kendi takviminden seçilir.
- Eski denemeler aynen okunur. `tests` kayıtlarına isteğe bağlı `part`, `own` ve `miss`, hesaba `examGoals` ve `examKits` eklendi; API, şifreleme ve sunucu şeması değişmedi. Yeni sunucu isteği yoktur.
- Çalışma sekmelerinin sağında kalan boş sütun kaldırıldı.
- iPhone ve iPad’de Google girişi Safari sekmesinde de Odak’ın kendi adresi üzerinden yapılır. Firebase alan adındaki geçici kaydın kaybolmasıyla çıkan “missing initial state” hatasını giderir; Berat’ın iPhone’unda önizlemede doğrulandı.

## 25 Aralık 2026 — Grupların ilk prototipleri (yayımlanmadı)

- Grup şeması, `/api/groups` ve ayrı oda Worker’ı aşama aşama denendi (G1–G15). Kategori, kapasite, bağımsız profil, paylaşım izinleri ve simge seçimi bu dönemde kaldırıldı.
- Önizlemede ilk kaydın açılması için Firebase hesap sorgusu `redirect: "manual"` kullanır ve preview ortamına üretimden ayrı `ODAK_DATA_KEY_1` eklendi.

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
