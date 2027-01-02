# Hubble — Gruplar

Grup kararlarının ve teknik sözleşmesinin tek belgesidir. Berat’ın 25 Aralık 2026 planına ve aynı günkü düzeltmelerine dayanır; önceki G0–G15 planlarının yerine geçer.

## Ürün kararları

- 9.8.0 ile üye düğmelerinde çalışma, mola ve etkin olmama durumu metinle de ifade edilir. Yoldaş ekranı ayrılma ve birleşmeyi açıklar. Bugün’den otomatik geçişte cihazda bir kez bilgi gösterilir. Kişisel kaynak ve deneme istatistikleri grup görünümünün dışındadır.

- Amaç, öğrencilerin birlikte çalıştığı sade ve canlı bir alandır. Gruplar sekmesinde üst çubuk görünmez, yalnız alt menü kalır; arka plan günün saatine göre renk değiştiren (sabah, gündüz, akşam, gece), tepeleri yavaşça akan düz çizim bir manzaradır. Renkler seçilen temaya uyar: Satürn mor, Mars kızıl kahve, Neptün açık mavi. Tarayıcı varsayılanı form öğesi, teknik etiket, gereksiz kutu ve ayar yoktur.
- Kişi, kurdukları dahil en fazla üç gruba üye olur. Grup başına üye sınırı, kategori ve filtre yoktur.
- Keşfet bütün grupları son 7 gündeki toplam çalışma süresine göre çoktan aza listeler, ada göre arar ve sayfalar. Satırda sıra numarası yoktur; ad, açıklamanın başı, son 7 günün toplamı, üye sayısı ve katılım türü yazar. Yanındaki yoldaş, listenin birincisine göre ne kadar çalışıldığını gösterir. Sütun grafiği yoktur.
- Herkese açık ve onaylı grubun içi; sıralama, süreler ve üye özetleriyle giriş yapmış herkese açıktır. Duyurular, başvurular ve yönetim üyelere kalır. Özel grubun yalnız kapağı görünür, açıklaması gösterilmez ve davetle girilir.
- Katılım herkese açık, onaylı veya özeldir. Çıkarılan veya başvurusu reddedilen kişi, açık gruba bile yalnız yönetici onayıyla döner. Kendi ayrılan serbestçe döner.
- Takma ad gruba özeldir; katılırken seçilir, sonra değiştirilebilir. E-posta ve hesap kimliği hiçbir yanıtta yer almaz.
- Çalışma istatistiklerinin görünürlük ayarı yoktur; süreleri kimin göreceği katılmadan önce yazılır.
- Üyeye dokununca o gruptaki sayfası açılır. Bağımsız sosyal profil ve sohbet yoktur.
- Bugün’de oturum başlayınca veya moladan devam edilince son bakılan grup hemen açılır. Kendi grubu olmayan kişide en son baktığı grup açılır, hiç grup açmamış olan Bugün’de kalır. Geri tuşu Bugün’e döner.
- Grubun içinde herkes yan yana, o günkü süresiyle görünür. Dizilim sayıya bağlıdır: üç kişiye kadar tek sıra, dört kişi iki iki, beş-yedi kişi üç sütun, sekiz ve üstü dört sütun; eksik son satır soldan başlar. Çalışanlar öndedir.
- Üyenin görseline yoldaş denir: Ay, Dünya, Satürn, Mars, Neptün veya Güneş. Seçmeyenin yoldaşı aydır. Ay düz, iki boyutlu ve eğlenceli. Güne küçük ve soluk başlar; ilk dört saatte büyür, aydınlanır, kraterleri ve yıldızları artar, 5. saatten sonra çevresine uydu, roket, bayrak, uzaylı ve uçan daire gelir. En iyi hâli 8. saattedir, güneşe benzemez. O an çalışmayan herkesin yoldaşı, molada da olsa ve kaç saat çalışmış olursa olsun, ortadan zigzag biçimde ikiye ayrılmış aynı aydır; parçalar yukarıda dışa açılır. Parçalanmış ay denendi, Berat beğenmedi.
- Dünya aynı kurallarla gelişir: güne soluk başlar; renklenir, çöller, buzul ve bulutlar gelir; 5. saatten sonra çevresine küçük ay ve uçak, üstüne ağaçlar, şehir, rüzgâr türbini, yanına balon eklenir. Çalışmayanın dünyası da aynı zigzagla ayrılır.
- Diğer dördü de aynı kurallarla gelişir (Berat, 30 Aralık 2026). Satürn ilk saatlerde her saat bir halka daha kazanır; sonra Titan, uzay aracı ve halkada giden tren, gözlemevi, astronot gelir. Mars’ta kanyon, yanardağlar, buzul ve toz bulutları belirir; sonra uyduları, keşif aracı, sera, roket ve helikopter gelir. Neptün’de fırtınalar ve bulutlar, sonra Triton ve uzay aracı, yelkenli, elmaslar, üç dişli yaba ve balina gelir. Güneş kor gibi başlar, her saat ışınları çoğalıp uzar; 5. saatten sonra her saat bir gezegeni (Merkür, Venüs, Dünya, Mars), 8. saatte kuyruklu yıldız katılır.
- Gruplarım ve Keşfet’in yanındaki Yoldaş sekmesinde altı yoldaş telefonda tek ekrana sığar; seçili olan işaretlidir. Dokununca 1–8 saat aşamaları aynı boyda yan yana açılır ve “Yoldaşım yap” ile seçilir. Seçim hesabındır: bütün gruplarda geçerlidir, `group_companions` tablosunda durur, odadaki sıralamada üyenin satırına yazılır ve açık ekranlarda hemen görünür. Keşfet’teki kapaklar ay kalır, çünkü kişiyi değil grubu gösterir.
- Ekranda gereksiz yazı olmaz: sıra yazısı, ders seçimi, grup toplamı ve açıklama grup ekranından çıkarıldı. Açıklamayı üye Ayarlar’da, ziyaretçi grubun üstünde görür.
- Hedef kitle 18 yaş civarıdır: yüzlü karakter, baloncuk, taç gibi çocuksu öğe kullanılmaz.
- Yeni yoldaş, `galaxy.js` içindeki `companions` listesine bir ad ve çizim, `_worker.js` içindeki `companionKinds` listesine türü yazılarak eklenir. Oda Worker’ı türü denetlemez, yeniden dağıtılması gerekmez.
- Ortak tur: bir üye 25, 50 veya 75 dakikalık tur açar. Tur sağ üstte herkese görünür, katılanların adı yazar. Açan istediği zaman başlatır; o an grubu açık olan katılımcıların kronometresi de başlar. Başlamış tura sonradan katılınabilir. Açan ayrılırsa başlatma sıradaki kişiye geçer, son kişi ayrılınca veya yarım saat başlatılmayınca kapanır. Kronometreyi durdurmaz.
- Az önce olan şey kronometrenin üstünde, yanıtıyla birlikte 11 saniye görünür: biri çalışmaya başladı, saatini doldurdu, sana söz gönderdi, tur bitti.
- Çalışan veya moladaki üyeye iki hazır sözden biri gönderilebilir: “Kolay gelsin” ve “Biraz mola ver”. Her üye dakikada bir söz gönderir; sınırı oda korur. Söz açık ekranlarda yoldaşın altında kısa süre görünür, saklanmaz; serbest yazı yoktur.
- Grupların simgesi yoktur; kapakta o an çalışanların yoldaşları görünür ve her yoldaş kişinin bugünkü bütün süresini gösterir. Kapaktaki son 7 gün, Keşfet’teki gibi yalnız biten oturumlardır. Üç kapak telefonda tek ekrana sığar. Gerçek fotoğraf, dönen galaksi, grup başına galaksi, üç boyutlu ay ve üyeye göre değişen gezegen Berat’ın isteğiyle kaldırıldı. Açık tema ertelendi.
- Roller kurucu, yönetici ve üyedir; her işlem sunucuda denetlenir. Kurucu ayrılmadan önce kuruculuğu devreder veya grubu siler. Hesabını silerse grup sırasıyla devir önerilen kişiye, en eski yöneticiye, en eski üyeye geçer; kimse yoksa kapanır.
- Grup ekranı YPT düzenindedir: ortada ad, altında duyuru, kaç kişinin çalıştığı, sonra üyeler. Yalnız o gün görünür, dönem seçimi yoktur. Üyeler o günün süresine göre dizilir; çalışanın adı ve süresi parlak, çalışmayanınki soluktur, kişinin kendi yeri çerçevelidir. Süreler her zaman saat, dakika ve saniyedir. Gün Türkiye saatiyle 06.00’da başlar, 05.59’da biter. Bu, kişisel istatistikler dahil bütün uygulamada aynıdır. Yalnız kronometreyle kaydedilen süre, gruba katılınan günden itibaren sayılır.
- Üyenin sayfası kişisel İstatistik ekranının aynısıdır (`studyStats`): haftalık ve aylık grafik, ders dağılımı, gün seçince çalışma saatleri. Üstünde o günün süresi, başlangıcı, bitişi ve aralıksız en uzun çalışması yazar. Bir hafta veya ay tek istekle gelir ve sayfa açıkken yeniden okunmaz. Saatler son 35 gün için saklanır; günlük toplamlar kalır. Çalışma saatlerinin görüneceği katılırken yazılır. Rol, çıkarma, bildirme ve engelleme sağ üstteki menüdedir.
- Grup kurarken üstte grubun Keşfet’te görüneceği kart durur ve yazdıkça değişir.
- Haftalık hedef ve ona bağlı başarımlar Berat’ın kararıyla şimdilik kaldırıldı. Aşırı çalışmayı veya uykusuzluğu özendiren ödül eklenmez.

## Süre nasıl sayılır?

- İkinci bir kronometre yoktur. Uygulama başlatma, duraklatma, sürdürme ve bitirmede tek `timer` isteği gönderir; sunucu bunu kişinin gruplarına dağıtır. Akan süre ekranda, cihazda hesaplanır. Süre akarken istek gitmez. Grubu açan başlatma isteğinin yanıtı odayı da taşır, ayrı okuma yapılmaz.
- Gitmeyen olay beş dakika sonra, süren oturum da en çok saatte bir, yalnız uygulama kullanılırken yeniden bildirilir. Dört saat haber alınmayan kişi çalışıyor görünmez. Grubu olmayan hesap günde en çok bir kez sorar.
- Çevrimdışı biten oturum cihazda sırada bekler ve bağlantı gelince eklenir. Gruba başka cihazda katılan kişinin bu cihazda bekleyen oturumu da böyle eklenir.
- Sunucu gerçek zaman aralıklarını saklar. Aynı dakika bir hesap için yalnız bir kez sayılır; tekrarlanan istek, ikinci cihaz veya uydurma oturum süreyi artıramaz. 12 saatten uzun, 7 günden eski veya ileri tarihli oturum sıralamaya girmez, kişisel kayıtta kalır.
- Geçmişten silinen kronometre oturumu son 7 gün içindeyse gruplardan da düşer. Elle eklenen süre hiç sayılmaz.

## Teknik sözleşme

- D1 esas kaynaktır. Tablolar `_worker.js` içindeki `groupMigrations` listesindedir; eklemelidir ve bir kez uygulanır. Eski kayıtlar silinmez, `study` tablosuna dokunulmaz.
- Her grubun bir odası vardır (`groups/worker.mjs`, `GroupRoom`). Oda kimin çalıştığını ve okunmaya hazır sıralamayı tutar, silinse bile D1’den yeniden kurulur. Yeni günde sıralama ilk açılışta bir kez okunur.
- Grubun son 7 günü `groups.days` ve `groups.week_ms` sütunlarındadır. Biten oturum, katılma ve ayrılma bunları değiştirir; süresi geçen günler günde bir kez düşülür. Keşfet bu yüzden üye kayıtlarını okumaz.
- WebSocket yalnız grup ekranı açıkken kuruludur, bir dakikadan uzun arka planda kalınca kapanır. İstemci yalnız dinler. İletiler: `version` (oda sürümü), `presence` (durum, süre, toplamlar, kişinin sıralama satırı), `cheer` (üyeden üyeye hazır söz), `round` (ortak tur ve kalan süresi), `changed` (ekranı yeniden oku), `left` (üyelik bitti). 50’den fazla ekran açıksa `changed` gönderilmez. Üye olmayan kişi bağlantıyı beş saniye sonra kurar.
- Açık grup tarayıcı geçmişinde bir adımdır: geri tuşu listeye döner, sayfa yenilenince grup açık kalır. Hesaptan çıkınca grup bilgisi, canlı bağlantı ve bu adım temizlenir; hesap değişirken gelen yanıt yok sayılır.
- Davet kodu sunucu anahtarından türetilir, D1’de yalnız özeti durur. Yanlış kod 15 dakikada 8 kez denenebilir.
- Engellenen kişiler birbirinin adını, süresini ve canlı durumunu alamaz.

Ölçüm (25 Aralık 2026, yerel Cloudflare çalışma ortamı, 11 üyeli grup, üç gruba üye kişi). Her satır tek Worker isteğidir:

| İşlem | D1 sorgusu | Okunan satır | Yazılan satır | Oda isteği |
| --- | --- | --- | --- | --- |
| Başlat ve grubu aç | 6 | 16 | 0 | 4, ardından canlı bağlantı 1 |
| Duraklat veya sürdür | 1 | 7 | 0 | grup başına 1 |
| Bitir | 9 | 21 (tek grupta 14) | 8 (tek grupta 4) | grup başına 1 |
| Üyeye söz gönder | 1 | 1 | 0 | 1 |
| Ortak tur başlat, katıl veya ayrıl | 1 | 1 | 0 (odada 1) | 1 |
| Gruplarım | 2 | 13 | 0 | grup başına 1 |
| Keşfet | 1 | grup başına 1 | 0 | 0 |
| Grup ekranı | 5 | 9 (ziyaretçide 4) | 0 | 1 |
| Grup ekranı, günün ilk açılışı | 6 | 85 | 0 | 2 |

Üyenin sayfası bir hafta veya ay için tek istek ve üç sorgudur; üyelik satırlarının yanında aralıktaki gün sayısı kadar satır ve o aralıktaki oturumlar okunur. Odaya istek gitmez, hiçbir şey yazılmaz.

Günün ilk açılışında her üyenin son 30 günde çalıştığı günler okunur; 1.000 üyede bu yaklaşık 27.000 satırdır ve grup başına günde bir kezdir.

### Kapasite

Ücretsiz planın günlük sınırları 100.000 Worker isteği, 100.000 Durable Object isteği (oda ve kişisel canlı bağlantı birlikte), 5 milyon okunan ve 100.000 yazılan D1 satırıdır; her gün 03.00’te sıfırlanır. Veritabanı en çok 500 MB olabilir.

Bir öğrencinin günü, yukarıdaki işlemler ve kişisel kayıt birlikte, iki gruba üye kişi için:

| Gün | Worker | Durable Object | Yazılan satır |
| --- | --- | --- | --- |
| Hafif: 2 oturum | 40 | 55 | 25 |
| Normal: 4 oturum | 80 | 110 | 50 |
| Yoğun: 8 oturum | 165 | 225 | 100 |

İlk dolan sınır Durable Object isteğidir. Karışık bir kitlede (yarısı hafif, üçte biri normal, kalanı yoğun) aynı gün yaklaşık 1.000 aktif öğrenci taşınır. İşlem başına sayılar ölçümdür, günlük alışkanlıklar varsayımdır; yayından sonra gerçek kullanımla karşılaştırılır.

Bir yıl düzenli çalışan öğrencinin kaydı sentetik veride 150–230 KB sıkıştırılmıştır; grup geçmişiyle 200–300 KB sayılır. 500 MB, bir yılını doldurmuş yaklaşık 2.000 öğrenciye yeter.

Worker veya D1 sınırı dolunca site açılır ve kronometre çalışır; kayıtlar cihazda bekler, sınır sıfırlanınca eşitlenir. Gruplar kişisel kayıtla aynı D1’i kullandığı için ikisi birlikte durur.

## Durum ve kalanlar

9.0.0 ile canlıdadır. Tema renkleri 9.3.1–9.3.3, yoldaş seçimi ve Dünya 9.5.0, Satürn, Mars, Neptün ve Güneş 9.6.0 ile geldi. Berat 27 Aralık 2026’da grup çalışmasını tamamlanmış saydı; aşağıdakiler açık kaldı.

- [ ] Gerçek telefonlarda kullanım denemesi
- [ ] İlk haftalarda günlük Cloudflare kullanımını izleme
- [ ] Bildirimleri inceleme ekranı (sunucu hazır, ekran yok)
- Sonraki sürümler için: açık tema
