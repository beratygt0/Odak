# Odak — Gruplar planı

Bu belge 25 Aralık 2026’da yüklenen grup planının dal kopyasıdır. Önceki G0–G15 planlarının çelişen kararlarının yerine geçer. Üretim yayını ayrı onay ister.

## 1. Amaç ve tasarım

Gruplar, öğrencilerin birlikte çalışmasını sağlayan sade ve canlı bir sosyal alan olmalı. Odak'ın mevcut renkleri, tipografisi, açık/koyu teması ve mobil navigasyonu korunmalı. Yeni ekranlar mevcut tasarım bileşenlerini kullanmalı; birbirine yapışan kutular, tarayıcı varsayılanı checkbox'lar, teknik etiketler ve gereksiz ayarlar kullanılmamalı.

Önce güncel kodu, AGENTS.md, DESIGN.md ve mevcut API tasarruf sistemini incele. Bu plan önceki grup planlarındaki çelişen kararların yerine geçer.

## 2. Gruplar ana ekranı

- Üye olunan gruplar, simge, ad, üye sayısı ve çalışan kişi sayısıyla gösterilir.
- Grup oluşturma ve Keşfet erişimi belirgin fakat sade olmalıdır.
- Kullanıcı kurduğu gruplar dahil en fazla üç gruba üye olabilir. Grup başına ürün kaynaklı üye sınırı yoktur.
- Boş durumlar, yükleme ve hata ekranları mevcut Odak tasarımıyla uyumlu olmalıdır.

## 3. Oluşturma ve katılım

Grup oluşturma alanları: ad, açıklama, simge ve gizlilik. Açıklama kısa olmak zorunda değildir; uzun metinler kartlarda özetlenir ve detayda genişletilebilir. Yalnızca makul teknik veri boyutu sınırı uygulanır.

Varsayılan simge Odak'a özgü, sade bir grup amblemi olsun. Kurucu isterse görsel bir simge galerisinden seçim yapabilsin: kitap, hedef, yıldız, dağ, pusula, alev, gezegen, şimşek gibi yaratıcı ve tutarlı çizimler. Simgeler gerçek görselleriyle gösterilsin, teknik isimleriyle değil. Seçilen simge önizlensin; kurucu sonradan değiştirebilsin. İlk sürümde özel görsel yükleme gerekmez.

Tek gizlilik seçeneği üç durum içerir:
- Herkese açık: doğrudan katılım.
- Onaylı: yönetici onayıyla katılım.
- Özel: yalnız davetle katılım.

Her üç tür de Keşfet'te listelenir. Katılırken (kurucu dahil) gruba özel takma ad seçilir. Gerçek ad zorunlu değildir. Bekleyen istek üyelik sayılmaz; onay sırasında üç grup sınırı sunucuda tekrar kontrol edilir.

## 4. Keşfet

Odak'taki tüm gruplar üye sayısına göre azalan sırada listelenir. Ada göre arama, simge, grup adı, üye sayısı ve katılım türü gösterilir. Kategori ve gereksiz filtre yoktur. Büyük listeler sayfalanır. Özel grupların listelenmesi davetsiz giriş hakkı vermez.

## 5. Grup ekranı

- Üst bölüm: grup simgesi, adı, üye sayısı, çalışan kişi sayısı ve ayarlar simgesi.
- Haftalık ortak çalışma hedefi: sade ilerleme göstergesi; hedef yoksa gereksiz boş kart gösterilmez.
- Ana bölüm: üyelerin takma adı, varsayılan insan silüeti, sırası ve çalışma süresi. Bugün / Haftalık / Aylık seçimi; varsayılan Bugün.
- Aktif çalışan üyeler renkli çerçeve ve çalışma durumuyla ayırt edilir. Süre saniye saniye cihazda ilerler. Ders bilgisi mevcut kronometrede biliniyorsa gösterilir; yeni zorunlu ders seçimi eklenmez.
- Üyeye dokununca gruba özel profil açılır: çalışma toplamları, grafikler, ders dağılımı ve başarımlar. Bağımsız sosyal profil sayfası yoktur.
- Grup içindeki çalışma istatistikleri tüm grup üyelerine varsayılan olarak görünür; ayrı ayrı görünürlük ayarı yoktur. Keşfet ziyaretçileri grup kartını görür, üye bazlı canlı etkinlik ve ayrıntılı istatistikler üyelik gerektirir. E-posta, hesap kimliği, kişisel not ve özel kaynak içerikleri paylaşılmaz. Katılım öncesi çalışma istatistiklerinin üyelerce görüleceği açıkça belirtilir.
- İleride silüetin yerine Odak'a özgü animasyonlu karakterler gelebilir; mağaza ve ödeme bu sürümde yoktur.

## 6. Grup ayarları

Yönetici ve normal üye aynı sade grup ekranını görür. Yetkili işlemler ayarlar menüsünde bulunur: grup bilgileri, simge, gizlilik, davet, katılım istekleri, üyeler/roller, haftalık hedef, duyuru ve grup silme. Kurucu, yönetici ve üye rolleri sunucuda denetlenir. Kurucu ayrılmadan önce kuruculuğu devreder veya grubu kapatır. Üye ayrılabilir, uygunsuz içerik veya kullanıcıyı bildirebilir ve engelleyebilir. Sohbet bu sürümde yoktur.

## 7. Sıralama ve başarımlar

Sadece mevcut kronometreyle kaydedilen geçerli çalışma süreleri sıralamaya girer; elle eklenen süreler girmez. Günlük, pazartesi başlayan haftalık ve takvim aylık toplamlar mevcut istatistiklerle uyumlu olmalıdır. Üyelik dönemindeki süreler sayılır; aynı oturum kişisel istatistikte çoğaltılmaz, ancak üye olunan her gruba yansıyabilir. Haftalık ortak hedef ve küçük, olumlu grup başarımları bulunur; aşırı çalışma veya uykusuzluğu teşvik eden ödüller eklenmez.

## 8. Altyapı ve API tasarrufu

Ücretsiz Cloudflare planı önceliklidir. D1 kalıcı grup verileri, Durable Objects + WebSocket canlı durum için tercih edilir. Güncel Pages uyumluluğu ve ücretsiz kotalar uygulama öncesi doğrulanır; ücretli hizmete otomatik geçilmez.

- Mevcut kronometre ve olay tabanlı kişisel eşitleme korunur. İkinci kronometre oluşturulmaz.
- Grup ekranı açıldığında ilk durum alınır; WebSocket yalnız gerekli ekranlarda açık tutulur. Başlatma, duraklatma, sürdürme ve bitirme olayları sunucuya iletilir; mümkünse mevcut olay akışıyla birleştirilir.
- İstemciler başlangıç zamanı ve birikmiş süre üzerinden sayacı yerelde ilerletir. Saniyelik API isteği, D1 yazması veya sürekli HTTP yoklaması yoktur.
- Bağlantı kopunca yeniden bağlanma ve güncel durum alma uygulanır; kopan istemcinin süresi sonsuza kadar doğrulanmış gibi gösterilmez.
- Sunucu oturum kimliği, zaman doğrulaması ve idempotent olaylarla çift sayımı azaltır. Doğrulanabilir çevrimdışı süreler sıralamaya eklenir; diğerleri kişisel istatistikte kalır.
- Büyük gruplarda indeksli sorgu, sayfalama, sanal liste ve yalnız gerekli canlı değişikliklerin iletimi kullanılır. WebSocket mesajları, fan-out, D1 ve Worker tüketimi ölçülür; üye sınırı olmaması sınırsız ücretsiz altyapı anlamına gelmez.
- Mevcut şifreli study verisi korunur. Grup verileri eklemeli şemada tutulur; kimlik ve yetki sunucuda doğrulanır. Kullanıcı metinleri güvenli işlenir. Hesap silme grup kayıtlarını da kapsar.

## 9. Uygulama sırası ve kabul

1. Güncel grup kodunu ve Odak tasarım sistemini incele; eski kategori, kapasite, bağımsız profil ve gereksiz görünürlük ayarlarını kaldır.
2. Ana ekran, oluşturma, Keşfet, grup ekranı ve ayarlar arayüzünü mevcut tasarım diliyle yeniden düzenle. Mobil ve masaüstü, açık ve koyu tema önizlemelerini kontrol et.
3. Üyelik, davet, roller, takma ad ve eklemeli veri şemasını tamamla; mevcut verileri silme.
4. Canlı kronometre, sıralamalar, profiller, hedefler ve başarımları bağla; bağlantı kopması, eşzamanlı üyelik ve çift sayım testlerini yap.
5. Gerçek API/DB tüketimini ölç; büyük grup senaryolarını test et. Üretim dışı önizlemeyi Berat'a sun. Açık onay olmadan üretime yayınlama.
6. İlgili proje belgelerini güncelle; tamamlanan ve kalan işleri kısa biçimde kaydet.

**Kabul ölçütü:** Grup ekranı ilk bakışta anlaşılır, estetik ve Odak'ın geri kalanıyla tutarlı olmalı. Gereksiz seçenekler eklenmemeli. Canlı sayaç saniyelik sunucu trafiği oluşturmamalı. Mevcut kişisel çalışma verileri ve özellikler bozulmamalı.

## Dal durumu — 25 Aralık 2026

Uygulama `cursor/groups-g1-prototype-8216` dalında ve PR #5 üzerindedir. Üretim, `main`, `odak-yks-db` ve canlı Pages değişmedi. groups-v11 kişi başı 3 üyelik sınırını eklemeli olarak geri getirir; mevcut üyelikler silinmez. Odak şu an Satürn, Mars ve Neptün koyu gezegen temalarını kullanır; ayrı açık tema yoktur.
