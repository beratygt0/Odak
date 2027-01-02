# Hubble — tasarım ve etkileşim

## Tasarım hedefi

Öğrencinin çalışmaya başlamasını, çalışma kaydını işlemesini ve ilerlemesini görmesini kolaylaştır. **Yüzeyde sade, derinlikte güçlü.** Modern, koyu, sakin ve özgün bir çalışma alanı; tasarım süs için değil işlev için değişir.

- Tek, kısa ve anlaşılır Türkçe etiketler. Ekranın zaten anlattığını tekrar eden cümleler, dekoratif etiketler, gereksiz seçenekler ve aşamalar ekleme.
- Ana eylem belirgin, ikincil eylemler ulaşılabilir. Gitgide karmaşıklaşan formlar yerine ihtiyaca bağlı açılan gelişmiş alanlar.
- Mevcut görsel kimliği koru; küçük iyileştirmeleri başka ekranları sebepsiz değiştirmeden yap. Görünüm değişikliği işlevi veya mevcut kayıtları bozmasın.

## Görsel kimlik

| Tema | Vurgu | Koyu taban |
| --- | --- | --- |
| Satürn (varsayılan) | Lavanta / mor | #101016 |
| Mars | Sıcak kırmızı ve turuncu | #181315 |
| Neptün | Soğuk mavi ve turkuaz | #0c151e |

`theme.js` tema dataset'ini, ikon/favikon, meta rengi ve sahneyi yönetir; `app.css` ve `study.css` renk değişkenleri. Gerçek palet değerleri koddan okunur. Açık tema Berat’ın kararıyla ertelendi. Yerel gezegen/sahne SVG'leri ve sistem yazı tipleri; yeni zorunlu harici görsel/font bağımlılığı ekleme.

Ders renkleri `lessons.js` ile sabit; aynı ders her ekranda aynı renkte. Renk hiçbir zaman tek anlam taşıyıcı olmasın. Kronometre sahnesi çalışılan tamamlanmış saatlerle 0–8 seviyelerinde değişir; gereksiz her saniye yeniden üretme, süreyi dekorla örtme.

## Ekran düzeni

- Masaüstü ve mobil alt navigasyonu: Bugün, Çalışma, İstatistik, Planlayıcı, Gruplar. Çalışma içeriğinde Kaynaklar/Denemeler ayrı alt sekmeler. Tekrarlar Planlayıcı’dadır. Mobilde üst ve alt çubuklar ekranın güvenli alanlarında kalır; yalnız içerik kayar ve ana menü aynı yükseklikte korunur.
- Masaüstünde dengeli iki sütun, küçük telefonda tek sütun. Kart köşeleri, boşluk, başlık ve form hiyerarşisi tutarlı; 800/600/370px ve ilgili ek breakpoint'lerde taşma kontrolü.
- Üstte marka, profil, ayarlar ve eşitleme durumu uygun biçimde erişilebilir olmalı. iOS standalone'da koyu, şeffaf olmayan durum çubuğu (`black`) kullanılır. `viewport-fit=cover` ile bildirilen `safe-area-inset-top` başlığa ve `safe-area-inset-bottom` alt menüye uygulanır. WebKit [313800](https://bugs.webkit.org/show_bug.cgi?id=313800) nedeniyle eski `black-translucent` kurulumları ekranın altında erişilemeyen bir şerit bırakabilir; kurulum meta ayarı iOS'ta simge eklenirken alınır. Eski simgeyi kaldırıp tekrar eklemeden önce yerel değişikliklerin buluta kaydedildiği doğrulanmalıdır. İçerik sabit menü altında kalmasın; yukarı/aşağı kaydırmada kontroller kaybolmasın.
- Bugün ilk bakışta çalışma süresi, günlük plan ve hedefi gösterir. Büyük okunur kronometre, ayrışan başlat/duraklat/bitir eylemleri. Bitirirken yalnız ders seçilir.
- Mobil tarayıcı ve PWA’da içerik kayar; sağdaki kaydırma çubuğu görünmez. Tarih ve süre için tek seçici vardır: `dateField`/`bindDate` ve `durationField`/`bindDuration` (`sessions.js`); yeni form tarayıcının tarih, saat veya sayı kutusunu kullanmaz.

## Kaynak, tekrar ve grafik

- Tek arama kutusunun yanındaki Filtre düğmesi ders ve ilerleme seçeneklerini açar. Rutin günleri yalnız Belirli günler seçilince görünür. İstatistik özetleri kapalı başlar. Tarih seçiciler çalışma günü ile takvim günü ayrıldığında 06.00 kuralını hatırlatır.
- Saat ve dakika seçicilerinde yukarı ok artırır, aşağı ok azaltır. Görsel değer ve ekran okuyucu değeri aynı kalır. Grup üye durumları klavye ve ekran okuyucu için metinle de belirtilir.

- Kaynaklar masaüstünde soldan sağa sırayla iki bağımsız sütuna yerleşir. Bir kart açılınca yalnız aynı sütundaki alt kartlar kayar. 800 px ve altında tek sütunda kayıt sırası korunur.

- Kaynak kartında ilerleme yüzdesi, miktar, tamamlanma durumu. %100 olunca açık tamamlanma metni. İşaretleme/geri alma anında anlaşılır geri bildirim; açık bölüm ve odak korunur, büyük liste sayfalanır. Biten konular tek satıra toplanır. Açılır her satırın sağında aynı ok bulunur.
- Yeni kaynak formunda temel bilgiler önde, içindekiler isteğe bağlı açılır. Toplu konu seçimi ve özel bölüm/konu ekleme aynı mantığı izler.
- Tekrar formunda ders, tek konu alanı (elle metin veya katalog/kaynak önerisi), isteğe bağlı kaynak ve çoklu tarih takvimi. Ayrı yöntem düğmeleri ve dayatılan tarih aralıkları yoktur. Seçili günler anlaşılır işaretlenir.
- Deneme grafiği hesabın gezegeninin altında bir sıradağdır. Gökyüzü ve kaya temaya, katmanlar ders rengine uyar; hedef çizgisi gezegenin hizasındadır, hedefe ulaşılınca gezegen dağların önüne geçer. Sayılar grafiğin altında ayrıca yazılıdır. Çok deneme olunca grafik kendi içinde yana kayar. Deneme formu telefonda tam ekrandır; toplam net ve Kaydet altta sabittir.
- Saatli deneme her cihazda tam ekrandır: gezegen gökyüzünü bir kez geçer, ardında çözülen derslerin renginde iz bırakır; ders kutuları ve Bitir ekranın altındadır. Küçültünce denemeler sayfasının üstünde ince bir satır kalır.
- Tahmini sıralama netin yanında tek karttır: sıra, değişim, puan ve hedefe kalan net. Ayrıntısı ayrı pencerededir. Hedefe giden yol logaritmiktir, çünkü sıralamayı yarıya indirmek her yerde benzer çaba ister. Yükselen sıra yeşil yukarı oktur.
- Kaybetme nedenlerinin simgeleri (soru işareti, çarpı, saat) her ekranda aynıdır ve adıyla birlikte veya açıklamasıyla kullanılır.
- İstatistikte ders renkli hedef halkası, haftalık/aylık dağılım ve gün detayı; gerçek kayıttan türetilen süreler. Önceki dönemle fark yansızdır: artış yeşil, azalış düz renktir; kırmızı veya övgü sözü kullanılmaz. Grafik yazıları telefonda .7rem altına inmez. Animasyon veri onayı anlamına gelmez.

## Giriş, kurulum ve açılış

- Google ve e-posta eşdeğer giriş düğmeleri; e-posta formu yalnız seçilince açılır. Oturum tercihi okunur, gereksiz açıklama metinleri kaldırılır. “Hubble'ı yükle” mobil girişte belirgin.
- Kurulum rehberinde Android/iOS seçimine göre kısa yol; desteklenen Android'de doğrudan yükle, iOS'ta paylaşım menüsü yönergesi. İlk giriş yöntemi seçiminde bir kez; sonra giriş ekranı/Ayarlar. Standalone'da otomatik gösterim yok.
- Kayıtlı oturum açılırken giriş sayfası bir anlığına gösterilmemeli. Geçerli yerel kayıt varsa önce çalışma alanı; yoksa sakin başlangıç ekranı. Hata/yeniden dene yalnız gerçek bekleme veya bağlantı sorununda.
- Çevrimdışı veya eşitleme bekliyor durumu doğru ve kısa; ayrı cihaz seçimi yok. Güncelleme güvenli anda sessiz; gerçek kronometre nedeniyle ertelendiğinde gerekli bilgi gösterilir. Başka durumlarda sürekli “yeni sürüm” uyarısı yok.

## Gruplar

- Üst çubuk gizlenir; arka plan saate göre renklenen düz bir gökyüzü ve yavaşça akan üç tepe katmanıdır (`paintSky`; renkler `groups.css` içinde saat için `data-sky`, tema için `data-planet`). Fotoğraf veya üretilmiş görsel yoktur. Kartlar yarı saydam koyudur, böylece her saatte ve temada okunur. Telefonda belge sabittir, yalnız içerik kayar; alt çubuk yerinden oynamaz.
- Yoldaş (`companion()`) düz SVG’dir: iki boyutlu, az tonlu, birkaç basit şekil. Üç boyutlu gölge, doku ve fotoğraf kullanılmaz; ışın yalnız Güneş yoldaşındadır, ay ışın saçmaz. Aşamalar `drawMoon(step)`, `drawEarth(step)`, `drawSaturn(step)`, `drawMars(step)`, `drawNeptune(step)` ve `drawSun(step)`, çalışmayanın ikiye ayrılmış yoldaşı aynı adlı `rest…()` işlevlerindedir. Büyüme, yıldız, ışık, yörünge ve kenarda duran nesneler hepsinde `drawMate()` ile ortaktır; yalnız çalışan üyede hareket eder. Aynı yoldaş kapakta, Keşfet’te, grupta ve üye sayfasında kullanılır.
- Kronometre grubun altında sabit durur. Olaylar üstündeki küçük balonda, gelen söz yoldaşın altında kısa süre görünür. Grup ekranında ad ve süre dışında yazı yoktur.
- Gruplarda iki vurgu vardır: sıcak sarı çalışanı, soğuk mavi ortak turu gösterir. Üyeye göre renk yoktur.
- Ayrıntılar ve yönetim işlemleri aynı tür açılır pencerededir; ayrı yönetim ekranı yoktur.
- Canlı değişiklik ekranı topluca yeniler; süren dokunuşu ve klavye odağını bozmaz.

## Erişilebilirlik ve metin

Okunur kontrast, görünür klavye odağı, dokunulabilir hedef, aria-label/pressed/current ve doğru durum mesajları. İkon tek başına anlamı taşımıyorsa etiket ekle. Hareket azaltma tercihine saygı göster. Motivasyon kısa, suçluluk yaratmayan, gönüllü; uyku/dinlenmeyi feda etmeye veya zorunlu rekabete itme.

Kontrol senaryoları: dar iPhone PWA durum çubuğu ve alt menü, Android tarayıcı/standalone, masaüstü, büyük sayılar ve uzun ders adları, boş liste, form klavyesi, tema kontrastı. Kapsamlı ekran okuyucu veya fiziksel cihaz denetimi yapılmış kabul edilmez; gerçek kullanım testleri ROADMAP'te takip edilir.
