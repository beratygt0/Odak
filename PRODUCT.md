# Hubble — ürün vizyonu ve iş kuralları

Bu belge uygulanmış ürün davranışlarını ve korunacak kararları açıklar. Planlanan geliştirmeler için [ROADMAP.md](ROADMAP.md) kullanılır.

## Vizyon

YKS öğrencisinin ne çalışacağını planlamasını, gerçekten ne kadar çalıştığını görmesini ve kaynak/tekrar/deneme ilerlemesini takip etmesini sağlayan tek çalışma alanı. **Yüzeyde sade, derinlikte güçlü:** gereksiz adımlar, dayatılan yöntemler ve tekrar eden veri girişi yok. Çalışma süreleri başarı garantisi veya kişinin değer ölçüsü değildir; dinlenme ve uykuya zarar veren tasarım yapılmaz.

Tüm YKS puan türleri desteklenir: SAY, EA, SÖZ, DİL, TYT. Yeni hesap kişisel hazır kaynak, görev ve testlerle doldurulmaz. Hedef, bölüm, günlük süre gibi tercihler öğrenciye aittir.

## Hesap, profil ve ilk kullanım

- Firebase Google veya e-posta/şifre ile giriş/kayıt, e-posta doğrulaması, şifre sıfırlama, çıkış ve hesap silme. Hesap silme yakın zamanda giriş gerektirir; Firebase ve çalışma kaydı silinmeden başarı bildirilmez. Eski giriş kodu yok. Apple ile giriş kapsam dışı.
- Tarayıcıda giriş ekranı ana sayfadır: kısa tanıtım, “Tamamen ücretsiz” vurgusu ve herkese açık araçların bağlantıları bulunur. Net hesaplama, YKS sayacı, konu listesi ve kronometre üyelik istemez, sunucuya veri göndermez.
- Giriş sayfasında Google ve e-posta ayrı, belirgin düğmeler; e-posta formu seçildiğinde açılır. Oturumu açık tutma tercihi kişisel cihaz için varsayılan seçilidir; geçici oturum desteklenir.
- Puan türü, dil (DİL), bölüm, hedef sıralama ve günlük dakika hedefi kaydedilebilir. Hedefler isteğe bağlıdır. Eski üniversite alanı ilk kurulumda gizlidir, profil/ hedef düzenlemede isteğe bağlı görünür. Sıralama 1–9.999.999 tam sayı; günlük hedef 1–1440 dakika veya boş.
- TYT ortak dersler, alana uygun AYT dersleri, ilgili yabancı dil ve genel çalışma kategorisi. Geometri TYT/AYT ortak tek derstir. Alan değişimi geçmiş çalışma verilerini silmez.
- Sınav tarihleri koddadır: TYT 19 Haziran 2027, AYT/YDT 20 Haziran 2027. 26 Aralık 2026’da ÖSYM takvimiyle doğrulandı; yeni yılda resmî takvime göre yenilenir.
- Hesabım içinde “Geri bildir”: düz metin, en fazla 1.000 karakter, günde beş gönderim. Hesap silinince metin de silinir.

## Gezinme

Sabit alt menüler: **Bugün · Çalışma · İstatistik · Planlayıcı · Gruplar**. Çalışma içinde Kaynaklar ve Denemeler alt sekmeleri. Profil sekmesi yoktur. Eski kaynak ve deneme adresleri ilgili Çalışma sekmesine, eski tekrar adresleri Planlayıcı’ya yönlenir. Çalışma son bakılan alt sekmeyle açılır. Planlayıcı takvim, seçili günün rutinleri, görevleri ve tekrarları, geciken görevler ve seçilen tarihe rutin, tekrar veya görev eklemeyi destekler. Takvim telefonda seçili haftayı gösterir, ay adına dokununca bütün aya açılır; geniş ekranda hep aydır. Rutini hiç olmayan öğrenciye Rutinler, o gün tekrarı olmayana Tekrarlar kutusu gösterilmez.

## Akademik takip

### Kaynaklar

- Kaynak türü için sabit yayınevi/kitap listesi şart değildir. Kitap veya video dahil serbest ad, ders, birim ve isteğe bağlı toplam. Birimler: test, gün, sayfa, soru, bölüm, ünite, video, deneme.
- İçindekiler isteğe bağlıdır: düz ilerleme, bölüm → konu → numaralı birimler veya doğrudan konu → test yapısı. Ders kataloğundan toplu konu eklenebilir ve hepsi tek dokunuşla seçilebilir; “Her konunun test sayısı” boş satırları doldurur, elle yazılan sayıya dokunmaz. Özel bölüm/konu ve birim sayısı düzenlenebilir.
- Tam test numarası işaretlenir, geri alınabilir; bölüm ve tüm kaynak toplamı alt satırlardan hesaplanır. Tamamlanma yüzde ve metinle gösterilir; büyük listeler 24'lü sayfalanır. Biten konular ve bölümler iki veya daha çoksa listenin sonunda “9 konu bitti” satırında toplanır; açık olan yerinde kalır. Kaynağın içindekiler listesi bütün bölüm ve konular kapalı açılır; öğrencinin açtıkları sayfada kaldıkça açık kalır.
- Kaynaktaki konu görev, oturum veya tekrarla ilişkilendirilebilir. Kimlikler ve gerektiğinde okunabilir ad saklanır; kaynak adı/ilerlemesi değişince geçmiş kayıtların anlamı kaybolmamalıdır.

### Konu kataloğu ve tekrarlar

- Öğrencinin aradığı soru bankası ve çalışma sitesi konu adlarına öncelik ver; ÖSYM/MEB sınav kapsamına uygunluğunu kontrol et. Yayınevine ait özgün test düzenini kopyalama. Her ekran ders ve konu adlarını `lessons.js` içindeki tek listeden alır. Bir konunun parçaları (belirli ve belirsiz integral gibi) ayrı konu yapılmaz; eski adlar aramada bulunur ve deneme özetinde yeni adla toplanır. Ders kimlikleri sabittir, Türkçe konu araması ve eş anlamlılar desteklenir.
- Tek konu alanına elle yazılabilir veya ders/kayıtlı kaynak önerisinden seçim yapılabilir. Yöntem seçmek için ek alt menü yoktur. Kaynak bağlantısı isteğe bağlıdır.
- Takvimden istenilen sayıda tarih seçilir, aylar arasında dolaşılabilir, tekrar dokunarak kaldırılır. En az bir tarih gerekir; yeni tarih bugün veya gelecektedir. Sabit tekrar sırası/aralığı dayatılmaz. Eski 1, 7, 14, 28 günlük planlar tarih ve işaretleriyle korunur.
- Planlayıcıda seçilen günün tekrarları ayrı kutuda görünür; bugün seçiliyken geciken bekleyen tekrarlar da bu kutudadır. Yaklaşan tekrarlar takvimden ilgili güne geçilerek görülür. Her tarih ayrı tamamlanır; tamamlanmış tarihi kaldırmak için önce işaret geri alınır. Aynı konu farklı kaynaklardan tekrar planlanabilir.
- Kronometre bitiminde ve yeni görevlerde tekrar sorulmaz. Eski görevlerin kayıtlı tekrar tercihleri korunur.

### Denemeler

TYT 120, AYT ilgili puan türü 80, YDT 80 soru. Doğru + yanlış ders soru sayısını aşamaz; net = doğru − yanlış/4, negatif net geçerlidir.

| Tür | Ders dağılımı |
| --- | --- |
| TYT | Türkçe 40; tarih, coğrafya, felsefe, din/ek felsefe 5'er; matematik 40; fizik 7, kimya 7, biyoloji 6 |
| AYT EA | Matematik 40; edebiyat 24, tarih-1 10, coğrafya-1 6 |
| AYT SAY | Matematik 40, fizik 14, kimya 13, biyoloji 13 |
| AYT SÖZ | Edebiyat 24, tarih-1 10, coğrafya-1 6; tarih-2 11, coğrafya-2 11, felsefe grubu 12, din/ek felsefe 6 |
| YDT | Seçili dil 80 |

Eski dört alanlı TYT kayıtları kendi şemasıyla okunur. AYT sekmesi görünürde AYT, tür kodu içeride ayrı; eski eksik konu alanı yeni formda gösterilmek zorunda değildir.

- Ekran TYT, AYT, YDT (alana göre) ve Branş sekmelerinden oluşur. Net geçmişi derslerin üst üste bindiği bir sıradağ olarak çizilir; hedef net gezegenin yüksekliğidir. Derse dokununca grafik, konular ve liste o derse iner; denemeye dokununca o günün neti, öncekine göre farkı ve arada çalışılan süre görünür.
- Hedef net isteğe bağlıdır ve her sınav türü için ayrıdır.
- **Branş denemesi** için Türkçe, Matematik, Sosyal ve Fen hazırdır. Bunların dışındakileri öğrenci kendisi oluşturur: ad verir (Sayılar, ilk 12 konu gibi), TYT ve AYT derslerini ve soru sayılarını seçer, isterse derse konu ekleyip her konunun soru sayısını girer; ders toplamı kendiliğinden hesaplanır. Kaybedilen soru işaretlenirken yalnız bu konular, en fazla kendi soru sayıları kadar çıkar; tek konulu derste işaretleme kendiliğinden yapılır. Oluşturulan tür sonraki denemelerde hazır gelir, düzenlenebilir ve silinebilir; kayıtlı denemeler bundan etkilenmez, yalnız yeni ad onlarda da görünür. Her türün kendi grafiği vardır; TYT ve AYT ortalamasına, en iyi nete ve grafiğe girmez.
- Ekleme formunda kutular dolunca imleç sıradaki kutuya geçer. Boş ad “TYT denemesi 9” gibi otomatik doldurulur. Net, kaydetmeden önce canlı hesaplanır.
- Kayıttan sonra yanlış ve boş soruların konuları isteğe bağlı işaretlenir. Bir derste kaybedilen sorudan fazla işaret konamaz; sonuç düzeltilince fazla işaretler azalır. Geometri matematik satırının içindedir.
- “Soru kaybettiğin konular” son üç işaretli denemeyi toplar. “Tekrar planla” tekrar formunu ders ve konu dolu açar; günü yine öğrenci seçer. Bekleyen tekrarı olan konuda tarih gösterilir.
- Seçili alanın dışındaki denemeler silinmez, sayfanın altında ayrı kutuda durur.

## Günlük çalışma

- Geçici canlı bağlantı beklemesi profil simgesindeki küçük noktayla gösterilir. Durum metni Hesabım içinde güncellenir. Kayıt hataları görünür kalır.
- Bugünün planında o günün görevleri, rutinleri ve tekrarları tek sayaçta toplanır. Tamamlananlar aynı listede kalır. Bugün görevler, rutinler ve tekrarlar ders kataloğu sırasına göre birlikte dizilir (örneğin TYT Türkçe, TYT Matematik). Planlayıcının her kutusunda aynı ders sırası uygulanır; aynı dersteki kayıtların kendi sırası korunur. Geciken ve seçilen günün tekrarları Planlayıcı’daki Tekrarlar kutusunda bulunur. Seri simgesine dokununca haftalık durum ve kurallar açılır.
- Kronometre başlarken ders sorulmaz. Bitir süreyi duraklatır. Ders seç ekranı bugünün açık görevlerine ve son oturumlara öncelik vererek üç ders gösterir. Kalan seçenekler Diğer dersler altında açılır. Öğrenci derse dokunduğunda süre seçtiği derse kaydolur. Seçim ekranı kapanırsa süre duraklatılmış halde korunur. Aynı ekranda “Süreyi kısalt” unutulan süreyi sondan keser, “Kaydetmeden sil” oturumu siler; bir dakikayı geçen sürede önce sorulur. Ders seçilene kadar sürenin tamamı saklanır. Gece yarısını aşan çalışmada her günün süresi ayrı hesaplanır. Manuel süre eklenebilir.
- Yeni görevde önce ders, ardından kaynak seçilir. Ders seçimi yeterlidir; kaynak ve açıklama isteğe bağlıdır. Bölüm ve testler ayrı ekranda seçilir. Seçimi uygulayınca formda özet görünür. Açıklama alanı test seçilince de açık kalır. Açıklama Bugün, Planlayıcı ve görev ayrıntısında görünür. Görevi planlamak kaynağı değiştirmez. Görevde işaretlenen test kaynağa da işlenir. Geri alma, önceden elle veya başka bir görevde işaretlenmiş testi korur. Kaynakta yapılan değişiklikler görevleri kendiliğinden tamamlamaz.
- Tarih ve isteğe bağlı hedef süre aynı formdadır. Tarih uygulamanın kendi takviminden, süre ve başlangıç saati kaydırılan saat ve dakika sütunlarından seçilir; görev, süre ekleme, deneme, taşıma ve kurulum formları aynı seçicileri kullanır. Sıfır süre hedefi kaldırır. Liste ve ayrıntılarda 125 dakika “2 saat 5 dk” olarak gösterilir. Bugün ve Planlayıcı aynı uzun, yuvarlak görev satırını kullanır. Sırasıyla ders, kaynak, bölüm ve testler, açıklama ve varsa süre görünür. Satır, içerik sığmadığında sabit satır yüksekliği kademelerinde büyür. Seçilen numaralar ayrıntıda işaretlenir. Son test işaretlenince görev tamamlanır. İşaret geri alınırsa görev yeniden açılır. Her rutin günü boş işaretlerle başlar.
- Göreve dokununca ayrıntılar ve düzenleme açılır. Sağ üstteki gri Kapat yalnızca ayrıntıyı kapatır. Soldaki yuvarlak veya alttaki Görev Tamamlandı düğmesi kalan testleri de işaretleyerek görevi bitirir. Planlayıcı kartları kaynak, bölüm, seçilen test numaraları ve varsa hedef süreyi gösterir. Masaüstünde Bugünün planı hedef kartıyla hizalanır. Bekleyen görev “Başka güne taşı” ile veya planlayıcıda güne sürüklenerek taşınır. Planlayıcıda bekleyen görevin sağındaki kalem görev içeriğini açar. Sürükleme başlayınca altta kırmızı çöp ve Sil yazısı görünür; görevi oraya bırakmak görevi siler. Telefonda satıra basılı tutup sürüklemek taşımayı ve silmeyi başlatır.
- Planlayıcıdaki ekleme sırası Rutin ekle, Tekrar ekle, Görev ekle’dir. Rutin ekle ayrı bir form açar: her gün, her hafta, her 2 hafta ve her ay. Rutinler tamamlanmasalar da başlangıç tarihine ve sıklığına göre görünür. Her günün tamamlanma durumu ayrıdır. Rutinler planlayıcıda görevlerin üstünde ayrı kutuda, Bugün ekranında plan içinde görünür; takvimde normal görev sayısına eklenmez. Tekrarlar görev kutusunun altında ayrı kutuda durur ve takvimdeki görev sayısına eklenmez. Kısa ayın sonuna denk gelen rutin, sonraki ayda mümkünse asıl gününe döner. Eski yinelenen görevler mevcut geçmişi korunarak rutinlere dönüştürülür. Eski “Bitirince tekrar planla” tercihleri korunur. İşaretlenmiş tekrar da kaldırılacaksa geri alma sırasında kullanıcı uyarılır.
- Hedef çemberi ders renkleriyle toplam süreyi ve oranları gösterir. Hedef aşılabilir, hedef yoksa toplam süre görülür. Günlük hedef ilk kurulumda ve Bugün’deki hedef kutusundan, saat ve dakika sütunlarıyla seçilir; Ayarlar’da yoktur. Alan, bölüm ve sıralama Ayarlar’da kalır. Kronometrenin altındaki hedef ve motivasyon kutusu yoktur.
- Seri için günlük en az 60 dakika yeterlidir. Pazartesi başlayan haftada devam eden seri en fazla iki geçmiş yetersiz gün için otomatik dinlenme günü tanır; üçüncü yetersiz gün seriyi sıfırlar. Bugün bitmeden seri yanmaz. Günlük hedefin yarısı gibi ek eşik yoktur.
- Gezegen sahnesi tamamlanan saat başına, sekiz saate kadar değişir. Bu görsel ilerleme bir zorunlu çalışma hedefi değildir.

## İstatistik, profil ve temalar

Hafta pazartesi–pazar, ay seçili takvim ayının başından sonuna kadar. Grafikler derslere göre renklenir. Ders dağılımı, haftalık ve aylık görünümde oturumların, gün seçilince çalışma saatlerinin üstünde gösterilir. Dönemin toplamı üstte yazar; yanında önceki haftanın veya ayın aynı günlerine göre fark bulunur, önceki dönem boşsa gösterilmez. Kişinin kendi sayfasında ders dağılımının üstünde TYT, Geometri, AYT ve YDT toplamları yer alır. Son günlerin oturumları açık, kalanı “Önceki oturumlar” altındadır. Gerçek zaman aralığı bilinmeyen manuel/eski oturumlara sahte saat atanmaz. İleri günler etkileşim dışıdır. Oturum ve kaynak sürelerini çift sayma.

Ayarlar profil/hedef, tema ve PWA kurulum rehberi içerir. Satürn, Mars, Neptün temaları korunur; detay [DESIGN.md](DESIGN.md). Yerleşik kullanıcı JSON dışa/içe aktarma veya eski arşiv kurtarma arayüzü yoktur. Hesaba özel sunucu yedeği veya geri yükleme menüsü yoktur. Bozuk bulut kaydı hata olarak bildirilir; yerel taslaklar ve normal eşitleme korunur.

## Gruplar

9.0.0 ile yayındadır. Kararlar, süre kuralları ve teknik sözleşme [GROUPS_PLAN.md](GROUPS_PLAN.md) içindedir.

- Gruplarım, üye olunan grupları ve yanıt bekleyen başvuruları; Keşfet, bütün grupları son 7 gündeki toplam çalışma süresine göre gösterir. Kapaklarda son 7 günde biten oturumların toplamı ve o an çalışanların yoldaşları vardır; yoldaş o kişinin bugünkü bütün süresini gösterir.
- Bugün’de oturum başlayınca veya devam edince son bakılan grup açılır. Herkes yan yana, yoldaşıyla ve o günkü süresiyle görünür; yoldaş (Ay, Dünya, Satürn, Mars, Neptün veya Güneş; Yoldaş sekmesinden seçilir) güne küçük ve soluk başlar, her çalışma saatinde gelişir ve 8 saatte tamamlanır; aşamaları Yoldaş sekmesindedir. O an çalışmayanın yoldaşı ikiye ayrılmış görünür. Üyeye dokununca kişisel İstatistik ekranının aynısı onun kayıtlarıyla açılır. Üyeler ortak tura katılır, çalışan üyeye dakikada bir “Kolay gelsin” veya “Biraz mola ver” gönderir. Kronometre buradan da başlatılır, duraklatılır ve bitirilir.
- Herkese açık ve onaylı grupların içini üye olmayan da görür; kronometrenin yerinde katılma düğmesi bulunur.
- Grup ekranında yalnız o gün görünür, üyeler o günün süresine göre dizilir ve süreler saat, dakika, saniyedir. Uygulamanın her yerinde gün 06.00’da başlar ve 05.59’da biter; önceki kayıtların günü değiştirilmez. Çalışan üyenin süresi saniye saniye ilerler, sırası canlı değişir.
- Gruplar sekmesinin gökyüzü seçilen temanın renklerindedir (Satürn, Mars, Neptün); yalnız renk değişir.
- Davet kod veya bağlantıyla yapılır. Bağlantı, yeni hesap açan kişide de girişten sonra grubu açar.
- Başvuru, davet, duyuru, takma ad, ad ve gizlilik, bildirme, ayrılma ve silme Ayarlar’dadır. Rol, kuruculuk devri, çıkarma ve engelleme üyenin sayfasındaki menüdedir.

## PWA ve eşitleme deneyimi

- Mobilde giriş yöntemi ilk kez seçildiğinde kurulum rehberi yalnız bir kez; sonra giriş/kayıt ekranında “Hubble'ı yükle” ve oturum açıldıktan sonra Ayarlar'da erişilebilir. Android/iOS seçimi yalnız ilgili kısa yönergeyi verir; desteklenen Android'de doğrudan kurulum. Standalone'da rehber kendiliğinden görünmez.
- Safari ve ana ekran PWA'sı ayrı depolama kullanabilir; ilk PWA girişinde aynı hesapla yeniden giriş gerekebilir. Sonrasında kalıcı oturum cihazda otomatik hatırlanır.
- Hatırlanan, önceden hazırlanmış cihaz geçerli yerel kayıtla önce açılır; ağ/auth bağlantısı arka planda doğrulanır. İlk giriş/yerel kaydı olmayan cihazda geçerli oturum sonucu beklenir; giriş ekranı gereksiz yere yanıp sönmez.
- İnternetsiz kronometre, manuel süre, görev, kaynak, tekrar, deneme ve istatistik kullanılabilir; yeni hesap/giriş, e-posta doğrulama, şifre sıfırlama, hesap silme ağ gerektirir. Cihaz kaydı silinir/tahliye edilirse yeniden çevrimiçi hazırlık gerekir.
- Görünür, çevrimiçi cihazlar başarılı kayıt sonrasında WebSocket üzerinden anında değişiklik bildirimi alır; periyodik bulut yoklaması yoktur. Kronometre zamanı cihazda hesaplanır. Gizli/çevrimdışı cihazlar açıldığında güncel revizyonu alır.
- Tek hesap, tek mantıksal bulut kaydı: ayrı cihaz değişiklikleri otomatik birleştirilir. Normal çakışmada kullanıcıya veri sürümü seçtirilmez. Eşitleme yapılmadan “eşitlendi” denmez.
- Güncel statik sürüm çevrimiçi ağ önceliğiyle açılır; çevrimdışı doğrulanmış kabuk kullanılır. Farklı sürümde çalışan veya bitmemiş kronometre, kayıt, açık form ve hesap işlemi korunur; gereksiz güncelleme bildirimleri yoktur.
- Gerçek cihaz kısıtları için [DATABASE.md](DATABASE.md) ve ROADMAP'in kabul testleri geçerlidir.

## Kapsam

Native mağaza uygulaması, reklam, zorunlu AI, abonelik ve yönetici paneli mevcut ürün kapsamı değildir. Ürünün adı 26 Aralık 2026’da Berat’ın kararıyla Odak’tan Hubble’a değişti.

## Gizlilik

Giriş, kayıt ve Hesabım ekranlarındaki bağlantı /gizlilik sayfasını yeni sekmede açar. Oturum ve form verileri korunur. Bu bağlantı rıza toplamaz.
