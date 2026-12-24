# Odak — çalışma grupları geliştirme planı

**Revizyon: 24 Aralık 2026 · G0 ürün kararları onaylandı.** Bu belge geliştirme referansıdır; uygulama kodu, D1 şeması, Cloudflare aboneliği ve üretim yayını bu revizyonla değişmemiştir. G1'den itibaren aşamalı ilerle. Üretim için ayrıca Berat'ın açık onayı gereklidir.

Kaynak: Berat'ın grup sistemi brief'i, Grok'un ilk planı ve 24 Aralık'ta onaylanan mimari/ürün kararları. Çelişki halinde en güncel açık kullanıcı talimatı geçerlidir.

## Mevcut zemin (8.8.9, ilk planın incelemesine göre)

- `#gruplar` menüsü vardır; `groupsPage()` yalnız “Gruplar” başlığını çizer.
- Kimlik: Firebase Google/e-posta. Hesap satırı `study.id = SHA-256("firebase:" + uid)`.
- Çalışma verisi hesap başına tek şifreli `study` satırındadır (packed-v2 / AES-GCM). Grup görünümü bu blob'u çözerek başka üyeye açamaz.
- Kronometre `db.timer` içindedir; süre `tick()` ile cihazda hesaplanır. İstatistikler `sessions` + canlı `capture()` üzerinden yerel hesaplanır.
- Görünen ad `db.name` (en fazla 24 karakter); mevcut varsayılan avatar adın ilk harfidir.
- Kişisel eşitleme olay tabanlıdır; periyodik API yoklaması yoktur.
- D1 tabloları: `study`, `odak_storage_meta`, `odak_key_check`. Mevcut tablo ve veriler korunur.
- Üretim: `main` → GitHub Actions → https://odak-yks.pages.dev. İlk plana göre Markdown + `[skip ci]` yayın tetiklemez; main dışı önizleme üretim D1'e bağlanmaz.
- Uygulamadan önce Grok güncel repo, AGENTS.md, PRODUCT.md, ARCHITECTURE.md, DATABASE.md, DESIGN.md, ROADMAP.md ve dağıtım yapılandırmasından bunları doğrulamalıdır. Bu belgenin revizyonunda kaynak kod veya dağıtım bağımsız olarak incelenmemiştir.

## 1. Onaylanan kapsam ve değişmez kararlar

| Konu | Karar |
| --- | --- |
| Grup üyeliği | Kullanıcı başına toplam en fazla **3** aktif grup; kendi kurduğu gruplar da dahil |
| Grup kapasitesi | Kurucu dahil **8, 16, 24, 32, 48, 64**; kurucu mevcut doluluğun altına inmeden değiştirebilir |
| Grup gizliliği | Herkese açık veya özel |
| Açık grup katılımı | Kurucu doğrudan katılım veya yönetici onayı seçer |
| Özel grup | Sadece geçerli davet kodu/bağlantısı; arama ve keşfette görünmez |
| Kuruculuk | Kurucu gönüllü ayrılmadan önce devretmeli veya grubu silmeli; otomatik devir yok |
| Canlı altyapı | D1 + SQLite-backed Durable Objects + hibernatable WebSocket |
| Cloudflare aboneliği | Ücretsiz planla başla; yükseltme yalnız Berat onayıyla |
| Sıralama | Günlük, haftalık, aylık; sadece doğrulanabilir tamamlanmış kronometre oturumları |
| Çevrimdışı süre | Kişisel çalışma kesintisiz sürer; doğrulanabilen oturumlar grup istatistiklerine dahil olur |
| Ortak grup hedefi | Yalnız haftalık toplam süre |
| Profil | Varsayılan özgün baş-omuz avatarı; izinli detaylı çalışma istatistikleri |
| Başarılar | İlk sürümde grup başarıları |
| Mesajlaşma | Sonraki sürüm; v1'de özel mesaj, sohbet ve sesli iletişim yok |
| Karakter/mağaza | Sonraki sürüm; v1'de sadece genişletilebilir avatar altyapısı |

Bekleyen başvurular üç grup sınırına dahil edilmez; kabul sırasında tekrar atomik denetim yapılır. Grup kurma ve üye katılma işlemleri limitleri aşamaz.

Kapsam dışı: ödeme altyapısı, sanal para, karakter satışı, reklam, native mağazalar, özel mesaj, tam ölçekli moderasyon paneli. Ancak bildirimlerin gerçekten incelenmesi için asgari yetkili inceleme akışı v1'de zorunludur.

Korunacaklar: mevcut hesaplar ve kişisel kayıtlar, tek kronometre, kişisel şifreleme, çevrimdışı kişisel çalışma, olay tabanlı eşitleme, tema, PWA, bağımsızlık ve Cloudflare altyapısı.

## 2. Arayüz ve kullanıcı deneyimi

### Gruplarım

Mevcut alt menüdeki Gruplar sekmesini kullan; yeni ana navigasyon oluşturma. Üye olunan gruplar, 0–3 üyelik göstergesi, grup oluşturma, davetle katılma ve keşfet seçeneklerini sun. Kartlarda grup simgesi, adı, üye/kapasite, aktif paylaşım yapan üye sayısı, gerekiyorsa rol/gizlilik ve haftalık hedef ilerlemesi bulunur. Ortak gruplardaki aynı aktif üye ana ekran toplamında bir kez sayılır. Bu veri gizlilik tercihlerine tabidir. Boş, dolu, çevrimdışı ve hata durumları anlaşılır olmalıdır.

### Grup oluşturma ve keşfet

Ad, kısa açıklama, özgün yerleşik grup simgesi, kategori, kapasite, gizlilik ve açık gruplar için katılma yöntemini seçtir. Kategoriler: Genel YKS, TYT, AYT, Sayısal, Eşit Ağırlık, Sözel, Dil, Arkadaş Grubu, Diğer. Özel gruplar yalnız geçerli davetle açılır; davet yenileme eski kod ve bağlantıyı geçersiz kılar. Açık grup listesinde yalnız grup düzeyinde metadata ve izinli toplu bilgiler göster; üyelerin takma adı, avatarı ve bireysel istatistiği grup dışından görünmez. Keşfette arama, kategori filtresi, boş kapasite filtresi, yeni gruplar ve sayfalama bulunur.

### Grup detayı

Üst bölüm: grup simgesi/adı, üye/kapasite, aktif çalışanların izinli sayısı, bugünkü paylaşılan toplam çalışma süresi, davet/ayarlar, duyuru ve haftalık hedef kartı.

İki görünüm:
- **Çalışma odası (varsayılan):** Mobil uyumlu kompakt kart/grid. Avatar, takma ad, paylaşım iznine bağlı durum ve ders, bugünkü tamamlanmış süre, varsa ayrı canlı oturum sayacı. Çalışıyor, mola, aktif oturum yok, durum paylaşmıyor, veri güncel değil durumlarını ayırt et. Çalışmayanı utandırma; bir kullanıcının durum paylaşmamasını çevrimdışı olarak yorumlama.
- **Sıralama:** Günlük, haftalık, aylık sekmeler; yalnız sıralamaya izin veren üyelerin doğrulanmış tamamlanmış süreleri; aktifler filtresi, kendi sırana erişim. Eşit süreler için tutarlı yöntem. Canlı süre kalıcı sıralamaya eklenmez.

Üye kartına dokunulduğunda profil açılır. 64 üyeli grupta toplu yükleme, küçük yanıt, mobil performans ve erişilebilirlik korunur.

### Sosyal profil ve avatar

Takma ad kişisel hesap adından ayrı düzenlenebilir. Google fotoğrafı, gerçek ad ve e-posta otomatik aktarılmaz. Varsayılan avatar özgün, sade baş-omuz simgesidir; açık/koyu tema ile çalışır. Fotoğraf yükleme yoktur.

Ortak grup üyeleri, kişinin izin verdiği ölçüde şunları görebilir: takma ad, avatar, bugünkü/haftalık/aylık tamamlanmış süre, son 7 günün günlük grafiği, genel ders dağılımı ve grup başarıları. Ders dağılımı ve profil istatistikleri için ayrı izin kullan. Saat saat çalışma geçmişi, kaynaklar, görevler, denemeler, özel notlar ve kişisel hesap bilgileri gösterilmez. Grup üyeliği yoksa veya engel varsa profil erişilemez.

Gelecekte özgün animasyonlu karakterlere geçiş için tek bir avatar render bileşeni ve kararlı avatar anahtarı kullan; varsayılan simge her durumda geri dönüş seçeneği. Gelecekte karakterler çalışırken, molada ve kişisel hedef tamamlandığında farklı animasyonlara sahip olabilir. YPT Studicon işlevi ilhamdır; görsel ve arayüz kopyalanmaz. Mağaza ve ödeme bu sürümde yoktur; gelecekte ücretsiz ve kesin fiyatlı ücretli kozmetikler rekabet avantajı sağlamaz. Rastgele ücretli ödül kutuları veya satın alma baskısı yok.

## 3. Teknik mimari ve ücretsiz çalışma stratejisi

### D1 — kalıcı ve yetkili veri

Gruplar, üyelikler, roller, davetler, profiller, gizlilik, sınırlı çalışma oturum kayıtları/özetleri, haftalık hedefler, başarılar, duyurular, engeller ve raporlar burada tutulur. Kişisel `study` blob'u değişmeden kalır; sosyal veri için minimum gerekli ayrı model kullanılır. Mevcut kişisel oturumun grup başına kopyasını oluşturma.

### Durable Objects + WebSocket — canlı çalışma odası

- SQLite depolamalı Durable Object ile grup başına bir mantıksal oda. Kalıcı üyelik ve izinler için D1 yetkili kaynaktır; canlı oda state'i ve bağlantılar DO'nun sorumluluğundadır.
- Mevcut Pages Functions ile uyumlu ayrı Worker/DO binding ve dağıtım/migration yolunu G1 öncesi test et; Firebase doğrulama ve mevcut CI/PWA akışını bozma. Yeni bağımlılık veya ücretli plan gerekiyorsa önce Berat'a bildir.
- Kullanıcı grup ekranını açınca doğrulanmış WebSocket bağlantısı kurar, kendisine izinli başlangıç snapshot'ı alır. Sonra sadece değişiklik olayları gönderilir; istemci sayaçları zaman damgasından hesaplar.
- Mevcut kronometrenin başlat/duraklat/devam/bitir olayları, kullanıcının izin verdiği ve gerçekten üyesi olduğu en fazla üç odaya dağıtılır. Çalışma odasına bakmıyor olmak kişisel kronometreyi durdurmaz.
- Hibernation WebSocket API kullan. Hibernation/yeniden başlatma, yeniden bağlanma, sıralı olaylar, olay kimliği, eski snapshot ve üyelik değişiminden sonra doğru durum kurulmalıdır.
- Her bağlantının yetkisi sunucuda doğrulanır. Farklı paylaşım/engel tercihleri olan üyeler için veri filtreleme bağlantı bazındadır; ham profili herkese yayınlayıp istemcide gizleme yasaktır.
- Üyelikten ayrılma/çıkarılma, engelleme, izin kapatma veya oturum iptali anında bağlantı ve veri erişimini iptal eder; eski cache veya tekrar bağlanma erişim açığı oluşturmaz.
- Heartbeat, son doğrulanmış çalışma durumu için ölçülü geçerlilik süresi sağlar. Oda izleyicilerinin WebSocket bağlantı kontrolü ile çalışanın kronometre durumu ayrı kavramlardır. Kaybolan bağlantı kesin olarak mola/çevrimdışı anlamına gelmez; süre aşımında “güncel değil” göster.
- Grup ekranı kapanınca/gizlenince oda izleyici bağlantısı kapatılır; aktif kronometre için gerekli sınırlı olay/heartbeat akışı korunabilir. PWA arka plan zamanlayıcılarına güvenme.
- Bağlantı kesilirse artan gecikmeli yeniden bağlanma, görünür ekran için en az 60 saniyelik sınırlı HTTP fallback ve kolay elle yenileme. Normal durumda periyodik D1 yoklaması yoktur; fallback'te de ortak güvenli cache, süre sınırı ve geri çekilme kullan.
- Oda üyelerinin her biri için her saniye D1/Worker isteği, sıralama sorgusu veya yazma yapma. Kalıcı özetler yalnız oturum tamamlandığında veya ilgili değişiklikte oluşturulur.

### Kota ve maliyet doğrulaması

Grok'un ilk planındaki 64 kişi × bir saat × 20 sn yoklama, yaklaşık 11.520 API isteği ve sorgu başına tahmini 200 satırdan 2.304.000 D1 satır okuması üretiyordu. Bu model **varsayılan olarak terk edilmiştir**. 60 sn fallback aynı koşulda 3.840 istek/768.000 satır varsayar; bu bir üst düzey tahmindir, ölçüm değildir.

24 Aralık 2026 itibarıyla incelenen resmi Cloudflare belgeleri:
- [Workers pricing](https://developers.cloudflare.com/workers/platform/pricing/): Free 100.000 istek/gün; Paid taban 5 USD/ay, 10 milyon istek/ay dahil. Bu belge ücretli geçiş yetkisi vermez.
- [D1 pricing](https://developers.cloudflare.com/d1/platform/pricing/) ve [D1 limits](https://developers.cloudflare.com/d1/platform/limits/): önceki planın Free değerleri 5 milyon satır okuma/gün, 100.000 satır yazma/gün, toplam 5 GB; uygulama öncesi tekrar doğrula.
- [Durable Objects pricing](https://developers.cloudflare.com/durable-objects/platform/pricing/): SQLite-backed DO Free'de desteklenir; Free 100.000 hesaplanan DO isteği/gün ve 13.000 GB-s/gün. Giden WebSocket mesajları istek olarak ücretlendirilmez; gelen mesajlar istek hesaplamasında 20:1 oranında değerlendirilir. Hibernation uygunken süre ücreti oluşmaz. Depolama ve alarm limitleri ayrıca kontrol edilir.
- [WebSockets ve Hibernation](https://developers.cloudflare.com/durable-objects/best-practices/websockets/).

Bu sayılar toplam kullanılabilir kullanıcı sayısına doğrudan çevrilemez. G1 prototipinde ve G15 testinde ölç: Worker API çağrısı, D1 rows_read/rows_written, DO istek ve GB-s, SQLite depolama, alarm/heartbeat, yeniden bağlanma, CPU, cache hit, gecikme ve mevcut kişisel tüketim. 8/32/64 üyeli odalar ve 100/500/1.000 günlük aktif kullanıcı, farklı grup ekranı süreleri, yoğun yeniden bağlantı, üç grup üyeliği ve düşük trafikli senaryoları ayrı raporla. Sayılar sentetikse açıkça yaz. Üretim için ücretsiz kota içinde yeterli güvenlik payı, kota aşımında sade durum ve kişisel çalışma bağımsızlığı zorunludur. Aşım riski varsa optimizasyon veya Berat'ın ayrı ücretli plan onayı; otomatik yükseltme yok.

## 4. Minimum veri modeli ve API

Mevcut mimariyi inceleyerek kesin SQL şemasını belirle. Önerilen ek tablolar:

- `groups`: kimlik, ad, açıklama, simge, kategori, görünürlük, katılma yöntemi, kapasite, üye sayısı, kurucu, oluşturma/güncelleme.
- `group_members`: grup + hesap kimliği, rol, katılma zamanı; birleşik benzersizlik.
- `group_join_requests`, `group_invites`: başvurular, davet token özeti, yenileme/iptal, geçerlilik. Güçlü rastgele kod, deneme sınırı; düz kodu loglama.
- `group_profiles`: takma ad, avatar anahtarı ve ayrıştırılmış paylaşım izinleri.
- `group_presence` veya DO state: oturum kimliği, durum, sunucu zaman damgaları ve son geçerli yenileme; minimum saklama.
- `social_timer_sessions` ve gerekli olay/tekilleştirme kayıtları: kişisel blob'dan bağımsız, doğrulanabilir sosyal kronometre oturumu; sadece gerek duyulan alanlar.
- `group_daily` veya eşdeğer kullanıcı-gün özetleri: doğrulanmış tamamlanmış süre, izinli ders toplamı; tek kişisel oturumun gruplar için kopyalanmasını önle. Üyelik ve grup hedefi katkılarını dönem/üyelik sınırıyla ilişkilendir.
- `group_goals`, `group_achievements`, `group_announcements`.
- `group_blocks`, `group_reports`: erişim ve inceleme kayıtları; normal üyeler diğer kişilerin raporlarını okuyamaz.

`study.id` veya Firebase UID içeride hesapla ilişkilendirilebilir; sosyal yanıtlarda ham UID, iç hesap hash'i ve kişisel blob kimliği yerine ayrı opak profil/üye kimliği kullan. Yalnız gerekli alanları döndür.

API yolu ayrı `/api/groups` ve gerekirse ayrı canlı Worker endpoint'i; `/api/cloud` packed-v2 sözleşmesi değişmez. Firebase kimliğini sunucuda doğrula; SQL bind, doğrulanmış enum/uzunluk, güvenli DOM/kaçış, CSRF/origin/token ve hatalarda hassas veri sızıntısı kontrolleri uygula. Yetki istemciye güvenmez.

Grup oluşturma, üyelik kabulü ve sayacın artışı atomik olmalıdır. D1 batch/transaction içinde koşullar ve benzersiz kısıtlar kullan; koşullu yazmanın sıfır satır etkilemesi halinde diğer etkilerin kalmamasını gerçek D1 ortamında doğrula. Önce oku-sonra-yaz yarışı kabul edilmez. Kapasite, kullanıcı başına 3 üyelik, kurucu üyeliği ve tek kurucu değişmezlerini eş zamanlı test et. Sayaçları tutarlılık kontrolüyle doğrula.

Migration yalnız eklemeli, sürümlü, tekrar güvenli ve ayrı test D1 üzerinde doğrulanmış olmalıdır. Mevcut `study` tablosunun silinmesi, yeniden şifrelenmesi veya sıfırlanması yasaktır. Önizleme üretim D1, DO namespace veya gerçek kullanıcı verilerine bağlanmaz.

## 5. Kronometre doğrulaması ve sıralama

Odak'ın mevcut kronometresi tek kronometre olarak kalır. Grup için çalışma başında yeni zorunlu ders seçimi getirme. Ders bilinmiyorsa “Çalışıyor”; biliniyor ve izin varsa ders adını göster.

Kişisel çalışma verisinin şifreli olması nedeniyle istemciden gelen günlük toplamı doğrudan güvenilir grup puanı olarak kabul etme. Grup paylaşımına izinli oturum için:

1. Sunucu, doğrulanmış kullanıcıya benzersiz sosyal oturum kimliği ve başlangıç zamanını verir.
2. Başlat/duraklat/devam/bitir olaylarını kimlik ve sıra numarasıyla ilişkilendir; geçerli durum geçişlerini denetle. Aynı kullanıcıda aynı anda çakışan sosyal süreler sayılmasın.
3. Geçerli süreyi sunucu zamanları, olaylar, doğrulanmış sınırlı bağlantı kesintisi ve güvenlik sınırlarıyla hesapla. İstemci duvar saati değişiklikleri toplamı doğrudan belirlemez.
4. Tamamlanmış oturumu idempotent işle; yeniden gönderim/çoklu cihaz/yarış iki kez sayılmasın. Canlı süre yalnız görsel bilgidir.
5. Çevrimdışı oturumun kişisel kaydı korunur. Daha önce sunucuda doğrulanmış oturum ve güvenilir olay aralığı yeniden bağlanınca doğrulanabilirse grup puanı alır; kanıtlanamayan veya tamamen çevrimdışı başlayan oturum sadece kişisel istatistikte kalır. Kullanıcıya kısa açıklama göster; kişisel veri kaybetme veya tüm oturumu zorla silme.
6. Elle eklenen ve sonradan değiştirilmiş ispatlanamayan süre grup sıralamasına/ortak hedefe girmez.

Bu yöntem yazılım kayıtlarını ve belirli süre manipülasyonlarını kontrol eder; öğrencinin gerçekten ders çalıştığını ispatladığını iddia etme.

Günlük, haftalık, aylık dönemler Odak'ın mevcut zaman dilimi/takvim davranışıyla tutarlı olsun. Haftalık pazartesi-pazar, aylık ayın ilk-son günü; gece yarısı ve hafta/ay sınırında oturumu ilgili dönemlere böl. Üyelikten önceki veya paylaşım izni olmayan süre ortak grup hedefine geçmişe dönük eklenmez; grup sıralaması ilgili grup üyeliği sırasında doğrulanmış ve izinli kayıtları kullanır. Bir oturum aynı dönemde üç gruba izinli katkı verebilir; kişisel süre yalnız bir kez sayılır. Üyenin ayrılması bireysel sıralama/profil erişimini kaldırır, tamamlanmış hedeflerin kişiye bağlanamayan toplu geçmişi korunabilir.

## 6. Ortak hedefler ve grup başarıları

Yalnız **haftalık** toplam çalışma süresi hedefi. Kurucu/yönetici oluşturabilir; dönem pazartesi-pazar. Kartta hedef ve gerçekleşen saat/dakika, ilerleme yüzdesi, kalan süre ve dönem. Geçerli, tamamlanmış ve katkı izni olan kronometre süreleri sayılır; manuel süre ve başlangıçtan önceki kayıtlar sayılmaz. İlk hedef dönem içinde etkinleştirilirse başlangıç zamanı açıkça göster. Hedef değiştirme ve silme geçmişi yanlışlıkla değiştirmesin; tamamlanmış hedefler arşivlenir. Katılım isteğe bağlıdır; hedef başarısızlığı ceza/utandırma üretmez. Tamamlayınca sade, hareket azaltma tercihlerine uygun animasyon.

v1 kalıcı grup başarıları:
- İlk Adım: İlk haftalık ortak hedef tamamlandı.
- Birlikte Başardık: İkinci farklı haftanın hedefi tamamlandı.
- Düzenli Takım: Üç farklı haftalık hedef tamamlandı.
- Takım Ruhu: Bir haftalık hedefe birden fazla izinli üye katkıda bulunarak hedefi tamamladı.

Başarı koşullarını server-side idempotent uygula. Başarımı çalışmayan üyeyi baskılamak, uykusuz kalmak veya süre rekorunu sürekli yükseltmek için kullanma. Ücret/sanal para yoktur.

## 7. Roller, hesap silme, moderasyon ve gizlilik

Kurucu: grup düzenleme, kapasite, gizlilik, katılım yöntemi, davet, başvuru, normal/yönetici üyelerin yönetimi, rol atama, hedef, duyuru, kuruculuk devri ve silme. Kuruculuk devri geçerli üyenin açık kabulüyle atomik yapılır. Gönüllü ayrılma ancak devir kabul edildikten sonra veya grup silinince mümkündür.

Yönetici: davet, başvuru, normal üye çıkarma/engelleme, duyuru, haftalık hedef; kurucuya veya diğer yöneticilere karşı yetkisi yok; grup silme/devir/rol atama yok.

Üye: izinli grup odası/profil/sıralama, isteğe bağlı hedef katkısı, kurucu izin verdiyse davet paylaşma, bildirme, engelleme, ayrılma.

Hesap silme, grup sahipliği nedeniyle engellenemez: kurucunun aktif seçimi varsa devir yap; yoksa kurucu hesabı silinirken sahipsiz grup güvenli biçimde kapatılır (otomatik kurucu atama yok). Grup kapanışı/silme için anlaşılır uyarı, onay ve ilgili üyelerin erişimini iptal et. Üyelerin kişisel verileri korunur; silinen hesabın sosyal profil/presence/üyelik/kişisel katkı ve gerekli olmayan verilerini kaldır veya anonimleştir. Güvenlik raporlarının saklama süresi ve erişimi gerekçeli, sınırlı ve belgelenmiş olsun. Çıkış sonrası tekrar bağlantı izinleri geçersizleşsin.

### Gizlilik ilk günden

Ayarlar ayrı ayrı ve varsayılan kapalı: canlı çalışma durumu, canlı ders, profil özetleri, ders dağılımı, sıralamaya katılım, haftalık hedef katkısı. Takma ad ve avatar yalnız üyelik bağlamında gösterilir. Kişi paylaşımın kimlere açıldığını ve nasıl kapatılacağını bilir. İzin geri çekildiğinde mevcut ve sonraki yanıtlar/bağlantılar derhal güncellenir. İzin yoksa “Durum paylaşmıyor”; sayı veya durumdan dolaylı sızıntıyı önle.

Gerçek isim, e-posta, telefon, konum, okul, Google bilgileri, görev, kaynak, deneme, özel not, saatlik geçmiş, token ve hesap hash'i sosyal API'den sızmamalı. Açık grup herkese açık bireysel profil anlamına gelmez. Ortak üyelik ve engel denetimi REST, WebSocket, cache ve profil endpoint'lerinin tamamında sunucu tarafında olmalı.

Bildirme ve engelleme v1'in zorunlu parçasıdır. Grup, üye, takma ad, ilan/duyuru bildirilebilir. Engellenen kullanıcıya karşı bireysel profil, avatar, takma ad ve durum erişimi iki yönlü engellenir; aggregate bilgiler doğrudan kişiyi ifşa etmemelidir. Grup yönetimi için gerekli minimum güvenli kimlik kullanımı ayrı yetkiyle sınırlandırılır. Raporlar yetkili inceleme akışında ele alınabilir, durum takibi ve kötüye kullanım sınırları bulunur; normal kullanıcılar rapor kayıtlarını okuyamaz. Serbest sohbet ve DM yoktur. Hazır destek tepkileri, yalnız temel v1 tamamlandıktan sonra isteğe bağlı ve spam sınırlı olarak ayrı onayla değerlendirilebilir.

## 8. Uygulama aşamaları (G0–G16)

Mevcut aşama numaraları korunur. Aşamalar bağımsız teslim ve test edilebilir olmalıdır. Güvenlik, gizlilik ve rol denetimi ilgili ilk endpoint ile uygulanır; G10/G13/G14 tamamlanma ve UI aşamalarıdır, güvenliğin ertelenmesi değildir.

### G0 — Ürün planı onayı
- **Bağımlılık:** yok.
- **Durum:** onaylandı — 24 Aralık 2026.
- **Kabul:** Bölüm 1 kararları kilitli; Grok güncel repo ile uyuşmayı kontrol eder. Önemli kapsam/maliyet sapması varsa Berat'a danışır.

### G1 — Hibrit teknik prototip, eklemeli D1 şeması, kimlik ve minimum grup API
- **Bağımlılık:** G0.
- **Durum:** tamamlandı — 25 Aralık 2026. Dal `cursor/groups-g1-prototype-8216`, PR [#5](https://github.com/beratygt0/Odak/pull/5), commit `a493897`. Yerel Node 24 `npm test` 121/121; CI test+preview başarılı, production deploy atlandı. `odak-yks-preview-db` göçü iki kez uygulandı; ikinci geçiş `rows_read=0`, `rows_written=0`. Boş `group_profiles` `rows_read=1`. Worker `odak-groups-preview` SQLite `GroupRoom`; `/health` `odak-groups-v1`. Pages preview `GROUPS` bağlandı. Preview `/api/groups` kimliksiz 403; `/api/groups/live` kötü token 401. Üretim D1/DO, `main` ve odak-yks.pages.dev değişmedi; üretim `/api/groups` 404, health 8.8.9. Preview `/api/health` mevcut preview ortamında `ODAK_DATA_KEY_1` olmadığı için `storage_unavailable`; G1 kabulünü bozmaz. G2 başlanmadı.
- **Kabul:** Pages + ayrı Worker/DO binding ve SQLite/hybrid dağıtım yolu, Hibernation ve Free desteği test ortamında doğrulanır; üretim D1/DO bağlanmaz. API ve WebSocket kimlik doğrulaması, izin bazlı veri modeli, göç tekrar testi, D1 sayaçları ve temel kota ölçümü çalışır. Prototip Free ile mümkün değilse ilerlemeden Berat'a alternatif sun.

### G2 — Oluşturma, üç grup ve kapasite sınırı
- **Bağımlılık:** G1.
- **Durum:** tamamlandı — 25 Aralık 2026. Aynı dal `cursor/groups-g1-prototype-8216`, PR [#5](https://github.com/beratygt0/Odak/pull/5). Kurucu üye sayılır; dördüncü grup 409; kapasite yalnız 8/16/24/32/48/64. Onayda 3 grup ve doluluk yeniden denetlenir. Trigger + batch ile koşullu yazma; idempotency anahtarı tekrarında aynı yanıt. Yerel Node 24 `npm test` 122/122. Üretim D1/DO, `main` ve odak-yks.pages.dev dokunulmadı. G3 başlanmadı.
- **Kabul:** Kurucu üyedir; dördüncü grup reddedilir; altı kapasite seçeneği; doluluk/üye sınırı onayda tekrar denetlenir. Eşzamanlı katılma ve kurma, başarısız koşullu yazma ve idempotency testleri.

### G3 — Açık/özel gruplar, katılım yöntemi, davet ve arama
- **Bağımlılık:** G2.
- **Durum:** tamamlandı — 25 Aralık 2026. Aynı dal `cursor/groups-g1-prototype-8216`, PR [#5](https://github.com/beratygt0/Odak/pull/5). Açık grup doğrudan veya onaylı katılır. Özel grup keşif/aramada yok; yalnız geçerli davet kodu ile açılır. Yenilemede eski kod kapanır. Davet denemesi 8/15 dk. Arama parametreli ve sayfalı; dışarıya yalnız grup metadata. Yerel Node 24 `npm test` 123/123. Üretim D1/DO, `main` ve odak-yks.pages.dev dokunulmadı. G4 başlanmadı.
- **Kabul:** Açık grup doğrudan/onay seçenekli; özel grup keşfette yok; kod/bağlantı yenilenince eskisi kapanır; davet deneme limiti, güvenli arama, sayfalama ve dışarıya yalnız grup metadata.

### G4 — Gruplarım, oluşturma akışı ve detay iskeleti
- **Bağımlılık:** G2, G3.
- **Durum:** tamamlandı — 25 Aralık 2026. Aynı dal `cursor/groups-g1-prototype-8216`, PR [#5](https://github.com/beratygt0/Odak/pull/5). Gruplarım kartları, 0–3 hak, tekil paylaşım sayısı, oluşturma alanları, keşfet/davet, oda ve sıralama sekmeleri eklendi. Alt menü ve tema korundu. Çevrimdışı kişisel çalışma sürer. Yerel Node 24 `npm test` 124/124. Üretim D1/DO, `main` ve odak-yks.pages.dev dokunulmadı. G5 başlanmadı.
- **Kabul:** Üyelik kartları, 3 hak göstergesi, dedup aktif üye sayısı, simge/kategori/açıklama/kapasite/gizlilik/katılım alanları, oda ve sıralama sekmeleri, responsive tema ve navigasyon. Offline kişisel çalışma sürer.

### G5 — Sosyal profil ve esnek avatar
- **Bağımlılık:** G4.
- **Durum:** tamamlandı — 25 Aralık 2026. Aynı dal `cursor/groups-g1-prototype-8216`, PR [#5](https://github.com/beratygt0/Odak/pull/5). Ayrı takma ad, özgün baş-omuz varsayılan avatar, kararlı avatar anahtarı ve bilinmeyen anahtarda varsayılana dönüş. Ortak grup üyeliği ve engel profil erişimini belirler. Profil, ders dağılımı ve diğer paylaşımlar ayrı opt-in. İstatistik alanları G7 için boş bırakıldı. E-posta, ham Firebase ID ve özel bilgiler yok. Yerel Node 24 `npm test` 125/125. Üretim D1/DO, `main` ve odak-yks.pages.dev dokunulmadı. G6 başlanmadı.
- **Kabul:** Ayrı takma ad, özgün varsayılan avatar, ileride karakter desteği; ortak grup bazlı erişim ve ayrı opt-in izinler; istatistik veri bileşenleri G7 ile doldurulur. E-posta/ham Firebase ID ve özel bilgiler yok.

### G6 — Canlı çalışma odası ve doğrulanabilir kronometre entegrasyonu
- **Bağımlılık:** G4, G5.
- **Durum:** tamamlandı — 25 Aralık 2026. Aynı dal `cursor/groups-g1-prototype-8216`, PR [#5](https://github.com/beratygt0/Odak/pull/5). Mevcut tek kronometre start/pause/finish olayları en fazla üç odaya gider. DO snapshot + presence olayları, istemci sayacı, mola, izinli ders, bağlantı bazlı filtre, 90 sn geçerlilik, hibernation, reconnect ve 60 sn sınırlı HTTP fallback vardır. Saniyelik D1 çağrısı yok. Yerel Node 24 `npm test` 126/126. Üretim D1/DO, `main` ve odak-yks.pages.dev dokunulmadı. G7 başlanmadı.
- **Kabul:** Tek kronometre, DO/WebSocket snapshot + olaylar, istemci sayaçları, mola ve izinli ders bilgisi; kullanıcıya özel veri filtreleri, token/üyelik iptali, hibernation, reconnect, geçerlilik süresi, sınırlı fallback. Tek oturum, sunucu zamanları, çakışma ve çevrimdışı doğrulama testleri. Saniyelik D1 çağrısı yok.

### G7 — Sıralamalar ve profil istatistikleri
- **Bağımlılık:** G6.
- **Durum:** tamamlandı — 25 Aralık 2026. Aynı dal `cursor/groups-g1-prototype-8216`, PR [#5](https://github.com/beratygt0/Odak/pull/5). Günlük/haftalık/aylık sıralama, izinli son 7 gün ve ders dağılımı, yalnız sunucuda başlatılıp bitirilen doğrulanmış süre. Elle kayıt sıralamaya girmez. Hafta pazartesi, ayın ilk günü. `social_daily` hesap başına tek kayıt. Aynı `timer_run` ikinci kez sayılmaz. Yanıtlarda rowsRead/rowsWritten ölçülür. Yerel Node 24 `npm test` 127/127. Üretim D1/DO, `main` ve odak-yks.pages.dev dokunulmadı. G8 başlanmadı.
- **Kabul:** Günlük/haftalık/aylık, izinli detaylı profil (son 7 gün, ders dağılımı), doğrulanmış tamamlanmış süre; elle kayıt yok; dönem sınırları, üç grupta tek kişisel kayıt, offline ve multi-device dedup. Gerçek okuma/yazma ölçümü.

### G8 — Haftalık ortak grup hedefi
- **Bağımlılık:** G7.
- **Durum:** tamamlandı — 25 Aralık 2026. Aynı dal `cursor/groups-g1-prototype-8216`, PR [#5](https://github.com/beratygt0/Odak/pull/5). Yalnız haftalık hedef; kurucu/yönetici oluşturur ve değiştirir. İlerleme `share_goal` açık üyelerin doğrulanmış süresinden hesaplanır. Arşiv geçmişi korunur. Tamamlanınca sade kutlama vardır. Ayrılma katkıyı düşürür; hedef zorunlu değildir. Yerel Node 24 `npm test` 128/128. Üretim D1/DO, `main` ve odak-yks.pages.dev dokunulmadı. G9 başlanmadı.
- **Kabul:** Sadece haftalık dönem, yetkili oluşturma/değişiklik, doğru ilerleme ve izinli katkı, geçmiş hedef arşivi, sade kutlama. Ayrılma ve gizlilik değişimi doğru ele alınır; zorunluluk yok.

### G9 — Grup başarıları
- **Bağımlılık:** G8.
- **Durum:** tamamlandı — 25 Aralık 2026. Aynı dal `cursor/groups-g1-prototype-8216`, PR [#5](https://github.com/beratygt0/Odak/pull/5). İlk Adım, Birlikte Başardık, Düzenli Takım ve Takım Ruhu sunucuda idempotent yazılır. Başarılar grup kartında sade listelenir. Baskı, süre rekoru veya satın alma teşviki yok. Yerel Node 24 `npm test` 129/129. Üretim D1/DO, `main` ve odak-yks.pages.dev dokunulmadı. G10 başlanmadı.
- **Kabul:** Bölüm 6'daki dört başarım kalıcı ve idempotent. Baskı, süre rekoru veya satın alma teşviki yok.

### G10 — Yönetim, roller, kuruculuk ve hesap silme
- **Bağımlılık:** G2, G4.
- **Durum:** tamamlandı — 25 Aralık 2026. Aynı dal `cursor/groups-g1-prototype-8216`, PR [#5](https://github.com/beratygt0/Odak/pull/5). Kurucu ayar, kapasite, katılım, davet, başvuru, rol, devir ve silme yetkisine sahiptir. Yönetici davet, başvuru ve normal üye çıkarma yapar; kurucu ve diğer yöneticilere dokunamaz. Kurucu kabul edilmiş devir veya grup silme olmadan ayrılamaz. Hesap silme bekleyen devri tamamlar veya grubu kapatır; diğer üyelerin `study` kaydı durur. Yerel Node 24 `npm test` 130/130. Üretim D1/DO, `main` ve odak-yks.pages.dev dokunulmadı. G11 başlanmadı.
- **Kabul:** Yetki matrisi, davet/üyelik yönetimi, kapasite ve katılım yöntemi; kabul edilmiş devir veya açık silme olmadan gönüllü ayrılma yok. Hesap silme sahipsiz grup bırakmaz ve diğer kişisel verileri bozmaz. Yetki/yarış testleri.

### G11 — Keşfet arayüzü
- **Bağımlılık:** G3, G4.
- **Durum:** tamamlandı — 25 Aralık 2026. Aynı dal `cursor/groups-g1-prototype-8216`, PR [#5](https://github.com/beratygt0/Odak/pull/5). Keşfet açık grupları ada göre arar; kategori, kapasite, katılım tercihi ve boş yer filtreleri vardır. Sayfalama korunur. Özel grup ve bireysel üye verileri listede yoktur. Yerel Node 24 `npm test` 131/131. Üretim D1/DO, `main` ve odak-yks.pages.dev dokunulmadı. G12 başlanmadı.
- **Kabul:** Açık grup arama, kategori ve kapasite filtreleri, katılım tercihi, sayfalama; özel grup ve bireysel üye verileri yok.

### G12 — Duyurular
- **Bağımlılık:** G10.
- **Durum:** tamamlandı — 25 Aralık 2026. Aynı dal `cursor/groups-g1-prototype-8216`, PR [#5](https://github.com/beratygt0/Odak/pull/5). Kurucu ve yönetici kısa duyuru oluşturur, düzenler ve siler. Metin düz yazıdır, istemci `esc()` ile çizer. Her duyurunun raporlanabilir kimliği vardır. Sohbet, yanıt zinciri ve DM yok. Yerel Node 24 `npm test` 132/132. Üretim D1/DO, `main` ve odak-yks.pages.dev dokunulmadı. G13 başlanmadı.
- **Kabul:** Kurucu/yönetici kısa duyuru oluşturur, düzenler ve siler; güvenli metin ve raporlanabilir içerik. Sohbet, yanıt zinciri ve DM yok.

### G13 — Gizlilik ayarları ve uçtan uca erişim kontrolü
- **Bağımlılık:** G5, G6, G7.
- **Durum:** tamamlandı — 25 Aralık 2026. Aynı dal `cursor/groups-g1-prototype-8216`, PR [#5](https://github.com/beratygt0/Odak/pull/5). Paylaşım izinleri ayrı ve varsayılan kapalıdır. Kapatınca canlı durum hemen gizlenir. REST sıralama, profil, oda ve duyuru üyelik ve engeli denetler. Profil formu kimin göreceğini ve nasıl kapatılacağını yazar. Yerel Node 24 `npm test` 133/133. Üretim D1/DO, `main` ve odak-yks.pages.dev dokunulmadı. G14 başlanmadı.
- **Kabul:** Ayrı güvenli varsayılanlar, paylaşım kapatma ve bağlantı iptali, REST/DO/cache engel ve üyelik denetimi, kullanıcı profili düzenleme. Önceki aşamalardan itibaren güvenli olan API'lerin UI ve uçtan uca doğrulaması.

### G14 — Bildirme, engelleme, asgari yetkili inceleme
- **Bağımlılık:** G5, G10, G12.
- **Durum:** tamamlandı — 25 Aralık 2026. Aynı dal `cursor/groups-g1-prototype-8216`, PR [#5](https://github.com/beratygt0/Odak/pull/5). Üye kişi, grup ve duyuru bildirebilir; engel iki yönlü erişimi keser. Bildirim 8/15 dk ile sınırlıdır. İnceleme yalnız `ODAK_GROUP_REVIEWERS` hesabına açıktır; normal kullanıcı kuyruğu okuyamaz. Raporlar 90 gün sonra silinir. Yerel Node 24 `npm test` 134/134. Üretim D1/DO, `main` ve odak-yks.pages.dev dokunulmadı. G15 başlanmadı.
- **Kabul:** Kişi/grup/duyuru raporu, erişim engeli, bildirim kötüye kullanım kontrolleri, yetkili inceleme ve kayıt durumu, saklama/silme kuralları. Moderasyon olmadığı halde yayınlama yok.

### G15 — Önizleme, performans ve kabul testi
- **Bağımlılık:** G1–G14.
- **Durum:** tamamlandı — 25 Aralık 2026. Aynı dal `cursor/groups-g1-prototype-8216`, PR [#5](https://github.com/beratygt0/Odak/pull/5). Önizleme `https://cursor-groups-g1-prototype-8.odak-yks.pages.dev`. Üretim D1/DO kullanılmadı. Yerel Node 24 `npm test` 135/135. Kabul testi 3 grup, kapasite yarışı, açık/özel, başvuru, rol/devir, izin, engel, rapor, hedef ve rowsRead ölçümünü doğrular. Mobil kırılım, gezegen temaları, PWA viewport ve çevrimdışı kişisel çalışma metni kontrol edildi. Preview giriş hatası için preview ortamına üretimden ayrı `ODAK_DATA_KEY_1` eklendi. İlk çalışma alanı kaydı Firebase lookup çağrısında `redirect: "manual"` kullanır. Kimliksiz `/api/groups` 403. Üretim health 8.8.9, `/api/groups` 404. G16 başlanmadı.
- **Kabul:** Main dışı veya eşdeğer izole test ortamı; üretim D1/DO yok. Mobil/masaüstü, açık/koyu tema, PWA ve kişisel çalışma regresyon testi. 3 grup, kapasite yarışı, açık/özel, başvuru, rol/devir, zaman ve offline, izin, engel, rapor, hedef ve DO/kota ölçümü. Başarısız kritik testler giderilir. Berat çalışan önizlemeyi inceler.

### G16 — Üretim (ayrı açık onayla)
- **Bağımlılık:** G15 ve Berat'ın açık üretim onayı.
- **Durum:** başlanmadı.
- **Kabul:** Yedek/rollback planı, eklemeli migration, Worker/DO yapılandırma ve kontrollü yayın. Mevcut `study` korunur. PRODUCT.md, ROADMAP.md, DATABASE.md, ARCHITECTURE.md, DESIGN.md, CHANGELOG.md ve gerekiyorsa AGENTS.md/DEPLOYMENT.md güncellenir. Canlı sağlık kontrolü ve gerçek kullanım testi ayrı raporlanır; ücretli plana geçiş yapılmaz.

## 9. Ajan çalışma ve devir talimatı

1. Güncel main ve ilgili geliştirme dalını kontrol et, belgeleri ve bu dosyayı oku. İlk başlanmadı aşamadan devam et; G0 ürün kararı onaylandı.
2. G1 öncesi mimari doğrulama ve küçük prototip yap; uyum, güvenlik veya ücrette önemli değişiklik çıkarsa Berat'a danış. Bu planın teknik önerileri gerçek repoda doğrulanmadan başarılı kabul edilmez.
3. Yalnız mevcut aşama ve zorunlu bağımlılıklarını geliştir; kapsam dışına çıkma. Ajan/sohbet değişse bile plan ve belgelerden sürdürülebilmelidir.
4. Gereksiz uzun analiz, tekrar test ve araç döngülerinden kaçın; kritik erişim, veri bütünlüğü, sınır yarışları, offline dedup ve kota kontrollerini atlama.
5. Her aşamada Durum satırını, tamamlanma tarihini, ilgili commit/test sonuçlarını ve varsa blocker'ı kısa biçimde güncelle. Gerektiğinde ilgili mimari/veritabanı dokümanını aynı değişiklikte güncelle.
6. Mevcut sürüm numarasını bu plan düzenlemesi nedeniyle yükseltme. Production deploy, ücretli servis aktivasyonu, gerçek veri migration'ı ve ödeme sistemi G16/onay dışında yasaktır.
7. Yeni kullanıcılar için sosyal özelliklerin kapatılabildiği ve kişisel çalışmanın her zaman bağımsız devam ettiği bir ürün teslim et.

## 25 Aralık 2026 — Berat Gruplar arayüz düzeltmesi

Bu bölüm G0 tablosundaki eski sınırları geçersiz kılar. Üretim yayını hâlâ G16 ve ayrı onay ister.

- Gruplar arayüzü mevcut kart, boşluk, renk ve tipografiye uyar. Ham form ve tarayıcı onay kutusu kullanılmaz.
- Gruplar içinde Profil sekmesi ve ayrı sosyal profil ekranı yoktur. Grup içi istatistikler üyelere açıktır; paylaşım izni istenmez.
- Her grupta o gruba özel takma ad vardır. Oluştururken ve katılırken takma ad seçilir.
- Keşfet filtre ekranı değildir. Kategori yoktur. Tüm gruplar katılımcı sayısına göre yüksekten düşüğe listelenir. Özel gruplar da görünür; özel gruba yalnız davetle girilir.
- Oluştururken simgeler görünür; book/star yazısı yoktur.
- Açıklama kısa olmak zorunda değildir; arayüz uzun metni düzgün gösterir.
- Kapasite ve kişi başı 3 grup sınırı yoktur.
- Gizlilik tek seçimdir: herkese açık, onaydan sonra giriş, özel.
- Grup ekranı üyeleri ve o günkü çalışma süresini gösterir. Çalışan üyenin çerçevesi değişir.
- Süre cihazda saniye saniye akar; sürekli API isteği yoktur. Başlatınca varlık gider, durdurunca veya bitirince kayıt gruba yansır.
- Grup ayarları Ayarlar düğmesinden açılır.

## 10. Revizyon notları

Berat'ın onayladığı sekiz karar (hybrid, free, choice, manual, weekly, verified, detailed, yes) uygulanmıştır. İlk Grok planındaki 20 saniyelik sürekli yoklama yerine olay tabanlı hibrit model; eksik aylık sıralama, ders paylaşımı, kategori, detaylı profil, karakter genişletilebilirliği, güvenlik ve gerçek moderasyon kabul kriterleri eklenmiştir. Tasarım gereği sıralama üyelik/izin döneminden başlar; hesap silen kurucu otomatik devredilmez; doğrulanamayan offline kayıt kişiselde kalır; haftalık başarı listesi iş birliği merkezlidir. Bunlar teknik/ürün ayrıntısı olarak eklenmiştir, farklı tercih gelirse güncellenir.
