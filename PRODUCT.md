# Ürün vizyonu ve iş kuralları

## Ürünün aşaması ve felsefesi

Odak henüz **erken erişim öncesi** geliştirme aşamasındadır. Projenin tek kurucusu, geliştiricisi ve yöneticisi Berat'tır. Temel ürün felsefesi **yüzeyde sade, derinlikte güçlü** olmaktır: minimum işlem adımı, gereksiz karmaşıklıktan kaçınma, isteğe bağlı gelişmiş özellikler, veri güvenliği ve mümkün olduğunca sıfır işletme maliyeti.

Mevcut çalışan sürüm (8.2) korunur. Kapsamlı yeniden tasarım ve değerlendirilecek 16 sistem **Odak V2** başlığı altında [ROADMAP.md](ROADMAP.md) içinde izlenir; bu belgedeki diğer bölümler yalnız mevcut sürümde doğrulanmış davranışları anlatır.

## Kime hizmet ediyoruz?

Odak, YKS öğrencisinin planını, gerçek çalışma süresini, kullandığı kitapları, denemelerini ve unuttuğu tekrarları aynı yerde toplar. Öğrenci sayısal, eşit ağırlık, sözel, dil veya sadece TYT odaklı olabilir. Hedef bir kişinin kaynak listesini kopyalamak değil, herkesin kendi sistemini kurmasına yardımcı olmaktır. Yeni kullanıcıya zorunlu hedef, üniversite veya hazır kitap dayatılmaz. Odak'ın başarısı öğrencinin verisini kontrol edebilmesi, çalışmayı kolay kaydetmesi ve ilerlemeyi anlayabilmesidir.

## İlk kullanım ve profil

Firebase Authentication ile Google veya e-posta/şifre kullanılır; e-posta doğrulaması, şifre sıfırlama ve oturum kalıcılığı desteklenir. Diğer cihazda aynı hesapla giriş yapılır. Eski giriş kodu sistemi kaldırılmıştır.

Hedef alanları isteğe bağlıdır. Puan türü, bölüm (özel bölüm yazılabilir), hedef sıralama ve günlük dakika hedefi kaydedilir. Eski `university` (hedef üniversite) alanı ilk kurulum formunda gizlidir; ancak ayarlar/hedef düzenleme formunda (`profile.js`, `editing=true`) hâlâ isteğe bağlı olarak görünür. Sıralama 1–9.999.999 arasında tam sayı, günlük hedef 1–1440 dakika veya boş olabilir. Sınav tarihi lessons.js'de sabit 19 Haziran 2027; arayüz AYT/YDT için 20 Haziran bilgisini de gösterir. Bu değer kaynak kodundaki tarihtir, gelecekteki ÖSYM takvimleri ayrıca doğrulanarak güncellenmelidir.

Ders grupları seçilen alana bağlıdır. TYT ortak dersler, ilgili AYT dersleri, dil sınavında seçilebilen diller ve genel çalışma kategorisi vardır. Geometri TYT/AYT ortak kategoridir. Ders kimlikleri kaydedilmiş verilere gömülüdür. Alan değiştiğinde uygun olmayan çalışmalar ayrılarak gösterilebilir; verilerini otomatik silme.

## Gezinme ve planlayıcı

Beş alt menü: Bugün; Çalışma (Kaynaklar, Tekrarlar ve Denemeler alt sekmeleri); İstatistik; Planlayıcı; Gruplar (yalnız başlık, henüz işlev yok). Eski kaynak/tekrar/deneme bağlantıları ilgili alt sekmeye yönlenir. Planlayıcı mevcut görevlerin takvimini gösterir, ay ve gün seçimiyle görevleri listeler; seçilen tarihe yeni görev eklenebilir. Bugün günün görevlerini, kronometreyi, hedefi ve özetleri gösterir. Veri şeması ve mevcut modüllerin iş kuralları değişmez.

## Bugün

- Kronometre başlat, duraklat, devam et, bitir. Aktif süre ölçümü milisaniye cinsinden zaman damgalarıyla yapılır. Gece yarısını aşan çalışma günlere ayrılır. Manuel süre girişi de vardır.
- Görevler tarih, ders, ad, hedef süre ve isteğe bağlı kayıtlı kaynak/konu taşır. Bugün yalnız günün görevleri gösterilir; planlayıcıda diğer günlere ve geciken görevlere erişilir. Görev tamamlanabilir veya geri alınabilir.
- Yeni görevlerde “Bitirince tekrar planla” varsayılan olarak seçili değildir. Seçilmişse görev tamamlanır ve konu adı/kaynak bilgisiyle tekrar takvimi açılır; tarih seçilmeden tekrar oluşturulmaz. Form kapatılsa bile görev tamamlanmış kalır. İşaretlenmiş tekrar varsa görevi geri alırken ilgili tekrarların da kaldırılacağı uyarısı gösterilir.
- Hedef çemberinde çalışılan süre ve derslere göre renkli oranlar gösterilir. Hedef aşılabilir. Hedef yokken toplam süre gösterilir.
- Seri, günlük en az 60 dakika ile bir gün artar. Pazartesi başlayan haftada, devam eden bir serinin geçmiş ve yetersiz çalışılan günlerine en fazla iki dinlenme günü otomatik tanınır. Üçüncü yetersiz gün seriyi sıfırlar. Bugün tamamlanmadan seri yanmaz. Bu süre hedefin yarısına bağlı değildir.
- Hedef satırındaki motivasyon soruları günlük hedefin yüzde 10'luk dilimlerine göre değişir. Aynı dilim için tarih bazlı iki varyant vardır. Amaç kısa ve anlamlı düşünme soruları sunmaktır.
- Gezegen görünümü her tamamlanan bir saat ile, sekiz saate kadar değişir. Bu görsel ilerleme teşvikidir ve öğrencinin günde sekiz saat çalışmak zorunda olduğu anlamına gelmez.

## Oturum sonlandırma

Kaynak seçimi ilk adımdır. Kullanıcı birden fazla kayıtlı kaynak seçebilir, seçili kaynağın çözdüğü testlerini veya tamamladığı adımlarını işaretleyebilir, yeni kaynak ekleyebilir veya “Kaynak kullanmadım” ile ders seçimine geçebilir. Birden fazla kaynak varsa süre başlangıçta eşit bölünür; kaydırıcılarla değiştirilebilir. Her kaynağın süresi toplamı gerçek süreyle eşit kalır. Kaynakların dersleri korunur; genel kaynak için ders seçilebilir. Ardından özet kapsamında oturum kaydedilir ve kullanıcı isterse birden çok tekrar ekleyebilir. Tekrar konusu tek bir giriş alanına yazılır veya aynı alandaki ders ve kaynak konu önerilerinden seçilir. Kaynak bağlantısı isteğe bağlıdır. Tekrar tarihleri takvimden seçilir; sabit aralık dayatılmaz. Akışın tam uygulaması sessions.js'dedir.

## Kaynak yönetimi

Kitap, video, soru bankası, test veya deneme türü fark etmeksizin birim seçilebilir. Mevcut birimler test, gün, sayfa, soru, bölüm, ünite, video ve denemedir. Basit kaynak adı, ders, birim ve isteğe bağlı toplamla kaydedilebilir. İçindekiler bölümü isteğe bağlı olarak açılır; ders konu kataloğundan birden çok konu tek seferde eklenebilir ve her birinin birim sayısı düzenlenebilir. Hiyerarşi isteğe bağlıdır: düz ilerleme, bölüm → konu → numaralı birimler veya doğrudan konu ve test. Bir bölümde konular tamamlanınca bölümün, tüm ilerleme tamamlanınca kaynağın tamamlandığı görsel olarak belirtilir. Kaynağın toplamı ve ilerlemesi alt satırlardan yeniden hesaplanır. İşaret kesin test numarasını temsil eder. Tek işaret geri alınabilir, tamamlanma mesajları ve ilerleme vurgusu bulunur. Büyük test listeleri 24'lü sayfalara ayrılır.

Kaynaktaki konu görev veya tekrar ile ilişkilendirilebilir. Bağlantıda kaynak kimliği, alt başlık kimliği ve gerektiğinde okunabilir ad saklanır. Eski sayısal ilerlemeyi yeni işaretli konu yapısına geçirirken koru.

## Tekrarlar

Kullanıcı tek konu alanında kendi metnini yazabilir veya ders ve kayıtlı kaynak önerilerinden seçebilir; ayrı yöntem sekmeleri yoktur. Aylık takvimde istediği tarihleri seçer ve tekrar seçerek kaldırır; aylar arasında dolaşabilir. En az bir tarih gereklidir, otomatik seçilen gün yoktur. Yeni tarihler bugün veya sonrasıdır; eski geçmiş tarihler düzenlenebilir. Tamamlanan tarihleri kaybetmemek için düzenleyicide kaldırmak yerine önce tekrar ekranında tamamlanma işareti geri alınır. Önceki 1, 7, 14, 28 günlük planlar kayıtlı tarih ve işaretleriyle aynen gösterilir. Ekran bugün/geciken, yaklaşan ve tamamlanan tekrarları gösterir. Her tekrar ayrı işaretlenebilir. Aynı konu adı ile farklı kaynakları ayrı kayıtlar olarak tutmak mümkündür. Konu araması Türkçe karakterleri normalize eder ve kodda belirlenmiş anahtar kelime eş anlamlarını kullanır. Ders konu kataloğunu güncellerken sınav uygunluğunu ve adların yazımını doğrula. Soru bankalarının içindekilerinde ayrı test grubu olarak kullanılan yaygın konu başlıklarına öncelik ver; yayınevine özel test sayılarını veya kitap düzenini kopyalama.

## Denemeler

TYT 120 soru, AYT puan türü için ilgili 80 soru, YDT 80 soru. TYT sosyal ve fen alanları ayrı dersler halinde kaydedilir. TYT Türkçe 40, tarih 5, coğrafya 5, felsefe 5, din/ek felsefe 5, temel matematik 40, fizik 7, kimya 7, biyoloji 6. AYT EA matematik 40 + edebiyat 24 + tarih-1 10 + coğrafya-1 6. AYT SAY matematik 40 + fizik 14 + kimya 13 + biyoloji 13. AYT SÖZ edebiyat-sosyal 1 ve tarih-2 11 + coğrafya-2 11 + felsefe grubu 12 + din/ek felsefe 6. Ders başına doğru ve yanlış toplamı soru sayısını aşamaz. Net = doğru - yanlış / 4; negatif net mümkün. Eski dört satırlı TYT denemeleri ayrı şema üzerinden okunur. AYT ana sekme etiketi AYT, tür kodu içeride korunur. Eksik konu alanının eski veride bulunabilmesi yeni formda gösterilmesi gerektiği anlamına gelmez.

## İstatistikler ve ayarlar

Haftalık grafik pazartesi–pazar, aylık grafik seçili takvim ayının başından sonuna kadar. Çubuklar ders sürelerinin oranıyla renklenir. Gün seçilince o günün ders dağılımı ve saat aralıkları gösterilir. Eski veya elle eklenmiş kayıtlarda gerçek başlangıç/bitiş bilinmiyorsa kesin saat uydurulmaz. Haftalar ve aylar arasında gezinilebilir. Gelecek günler etkileşim dışıdır.

Ayarlar tema, profil ve hedefleri, ayrıca PWA kurulum rehberini içerir. Kullanıcıya yönelik JSON yedekleme, dışa/içe aktarma ve eski arşivden geri yükleme seçenekleri bulunmaz. Oturumu açık tutulan cihazda internet olmadan uygulama yeniden açılabilir; çalışma işlevleri yerel çalışır, yeni hesap/giriş ve hesap silme bağlantı gerektirir. Şifreli bulut kaydı ve cihazlar arası senkronizasyon otomatik çalışır; ayrı kayıtlar birleşir, kullanıcıdan kayıt sürümü seçmesi istenmez; altyapı düzeyindeki yedekleme/kurtarma ürün içi kayıt dışa aktarmadan ayrıdır. Satürn, Mars ve Neptün temaları vardır. Türkçe, koyu ve telefon uyumlu görünüm ürün kimliğidir.

## PWA kurulumu ve çevrimdışı sınırı

Odak, desteklenen iOS/Android tarayıcılarından ana ekrana eklenebilir. iOS'ta Safari paylaşım menüsünü anlatan rehber, Android'de tarayıcı olayı destekliyorsa doğrudan yükleme düğmesi sunulur. Kurulum ekranı ilk uygun mobil açılışta bir kez gösterilir; gösterildiği bilgisi tarayıcıda kalıcı saklanır. Daha sonra giriş/kayıt ekranındaki Odak’ı yükle bağlantısından veya Ayarlar bölümünden açılabilir. Android/iOS seçilince yalnız ilgili kısa kurulum yönergeleri gösterilir. Standalone görünümde otomatik açılmaz. Kurulumun Safari'den ayrı bir depolama alanı kullanması mümkündür: oturum veya cihaz hatırlama ayarı otomatik aktarılmayabilir; aynı hesapla giriş yapıldığında şifreli bulut kaydı ve revizyon korunur.

Service worker uygulama kabuğunu çevrimdışı açabilmek için önbelleğe alır; API yanıtları ve kullanıcı verileri cache dışıdır. Açık oturumda yapılan değişiklikler, tarayıcı depolaması kullanılabiliyorsa şifreli olarak saklanır ve aynı hesapla çevrimiçi yeniden açıldığında geri alınabilir. Çakışan kayıtlar otomatik birleştirilir. Kalıcı oturumda çevrimdışı erişim otomatik hazırlanır. İnternetsiz ilk giriş/hesap açma ve depolamanın zorla silinmesi durumunda kurtarma desteklenmez.

## Kapsam dışı veya henüz doğrulanmamış

Mevcut web uygulamasında yerleşik yapay zekâ asistanı, native iOS/Android uygulaması, arkadaş grubu/yarış, ücretli abonelik, yönetici paneli ve sunucu tabanlı bildirim sistemi doğrulanmamıştır. Bunlar ROADMAP.md'de aday fikir olarak değerlendirilebilir. Öğrencilerin hak etmediği bir sosyal karşılaştırma baskısı oluşturmadan değer üretmek önemlidir.
