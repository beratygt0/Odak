# Odak — çalışma grupları planı

**Durum: 24 Aralık 2026 · yalnız plan.** Uygulama kodu, D1 şeması ve yayın bu belgede değişmez. Kodlama Berat’ın bu planı onaylamasından sonra başlar.

Bu dosya gruplar işinin devam referansıdır. Sonraki sohbet güncel `main`’i, [AGENTS.md](AGENTS.md), [ROADMAP.md](ROADMAP.md) ve bu planı okuyarak kaldığı aşamadan sürer. Aşama bitince yalnız o aşamanın **Durum** satırı güncellenir.

Kaynak brief: ürün sahibinin gruplar talimatı. Çelişirse Berat’ın güncel açık talimatı geçerlidir.

## Mevcut zemin (8.8.9)

- `#gruplar` menüsü vardır; `groupsPage()` yalnız “Gruplar” başlığını çizer.
- Kimlik: Firebase Google/e-posta. Hesap satırı `study.id = SHA-256("firebase:" + uid)`.
- Çalışma verisi hesap başına tek şifreli `study` satırındadır. Grup görünümü bu blob’u başka üyeye açamaz; grup için ayrı, en az veri gerekir.
- Kronometre `db.timer` içindedir; süre `tick()` ile cihazda hesaplanır. Saniyelik sunucu çağrısı yoktur.
- İstatistik `sessions` + canlı `capture()` üzerinden yerel hesaplanır. Grup sıralaması bu kişisel kaydı kopyalamadan, üyenin paylaştığı özet süreyle kurulmalıdır.
- Görünen ad `db.name` (en fazla 24 karakter). Varsayılan avatar şu an adın ilk harfidir.
- Kişisel eşitleme olay tabanlıdır; periyodik API yoklaması yoktur. Grup ekranı için brief, yalnız o ekran açıkken yoklamaya izin verir.
- D1’de `study`, `odak_storage_meta`, `odak_key_check` vardır. Yeni tablolar eklenir; mevcut satırlar silinmez.
- Üretim: `main` → GitHub Actions → https://odak-yks.pages.dev. Yalnız Markdown + `[skip ci]` yayın tetiklemez. `main` dışı push önizleme Pages üretir; üretim D1 bağlanmaz.
- Yol haritasında Gruplar hâlâ “en son, menü boş”tur. Bu plan o sırayı kodlamadan belgeler.

## v1 kapsamı

Dahil: en fazla 3 grup, kapasite, herkese açık keşif/arama, özel davet, Gruplar ana ekranı, oluşturma, detay (çalışma odası + sıralama), profil ve varsayılan avatar, mevcut kronometre, sıralamalar, ortak hedefler, başarımlar, roller, keşfet, duyurular, gizlilik, bildirme ve engelleme.

Dışarıda: sohbet, karakter mağazası, ödeme, reklam, native mağaza, yönetici paneli, ücretli servis.

Korunacaklar: mevcut hesaplar, `study` kayıtları, packed-v2 / AES-GCM, olay tabanlı kişisel eşitleme, çevrimdışı kişisel çalışma, PWA güncellemesi, ücretsiz mimari.

## Değişmez kurallar

1. Kullanıcı en fazla **3** gruba üye olabilir; kurduğu gruplar bu sayıya dahildir. Bekleyen katılma istekleri sayıya girmez. Onay anında sunucu sayıyı yeniden denetler.
2. Kapasite yalnız **8, 16, 24, 32, 48, 64**. Kurucu dahildir. Kurucu kapasiteyi yükseltebilir veya düşürebilir; yeni kapasite mevcut üye sayısının altına inemez. Denetim sunucuda ve eşzamanlı yazmaya dayanıklıdır.
3. Herkese açık grup keşfedilir ve aranır. Özel grup yalnız davet kodu veya bağlantısıyla bulunur. Kurucu kodu yenileyebilir; eski kod ve bağlantı geçersiz olur.
4. İkinci kronometre yoktur. Grup odası mevcut `db.timer` durumunu kullanır.
5. Saniyelik sunucu güncellemesi yoktur. Grup yoklaması yalnız grup ekranı açıkken çalışır; ekran kapanınca, sekme gizlenince veya çıkışta durur.
6. D1 göçü mevcut veriyi silmez. `DELETE FROM study`, tablo düşürme, packed-v2 sıfırlama tekrarı yasaktır. Yalnız `CREATE TABLE IF NOT EXISTS` / ek indeks.
7. İlk gruplar sürümü üretim `main` yayını değildir. Berat önizleme veya test derlemesinde inceler; onay olmadan üretime alınmaz.
8. Grup API’leri doğrulanmış Firebase hesabı ister. SQL `.bind()` kullanır. Kullanıcı metni `esc()` veya güvenli DOM ile yazılır.
9. Kişisel `study` blob’u grup için çözülüp başka üyeye verilmez. Paylaşılan alanlar bu plandaki en az listedir; genişletme Berat kararıdır.

## Önerilen en az veri

Sunucunun grup için tutması önerilenler (uygulama öncesi Berat onaylar):

| Alan | Kim görür | Not |
| --- | --- | --- |
| Grup adı, açıklama, görünürlük, kapasite, üye sayısı | Açık grup: herkes; özel: üyeler ve geçerli davet | Arama için ad |
| Üye hesap özeti, rol, katılma zamanı | Grup üyeleri | Ham Firebase UID yazılmaz; mevcut `study.id` özeti kullanılır |
| Görünen ad, varsayılan avatar | Grup üyeleri; açık grup kartında ad | `db.name` kopyası; e-posta yok |
| Çalışıyor / durakladı / boşta + başlangıç zamanı | Grup üyeleri, oda açıkken | Süre istemcide hesaplanır |
| Günlük / haftalık paylaşılan çalışma süresi | Grup üyeleri | Kaynak, görev, deneme, not paylaşılmaz |
| Ortak hedef ilerlemesi, başarım işaretleri | Grup üyeleri | |
| Duyuru metni | Grup üyeleri | |
| Davet kodu özeti | Yalnız kurucu/yetkili | Düz kod yanıtta bir kez gösterilir |
| Bildirim ve engel kayıtları | Bildiren / engelleyen ve sunucu | |

Gizlilik varsayılanı önerisi: kişisel istatistik, kaynak ve deneme grupta görünmez. Üye, grupta görünen adı kendi hesap adından ayrı tutabilir.

## Önerilen D1 tabloları

Uygulama aşamasında kesinleşir. Hepsi eklemelidir.

- `groups` — kimlik, ad, açıklama, görünürlük, kapasite, üye sayısı, kurucu, davet özeti, oluşturma/güncelleme
- `group_members` — grup + hesap özeti, rol, durum (`active`)
- `group_join_requests` — bekleyen istek; 3 grup sınırına dahil değil
- `group_presence` — çalışma durumu ve `started_at`; saniyelik yazılmaz
- `group_daily` — üye + gün + paylaşılan süre özeti
- `group_goals`, `group_achievements`, `group_announcements`
- `group_profiles` — görünen ad ve avatar anahtarı
- `group_blocks`, `group_reports`

Kapasite ve 3 grup sınırı: üye ekleme, `INSERT` ile birlikte koşullu `UPDATE ... WHERE member_count < capacity` ve kullanıcının aktif üyelik sayısı `< 3` olacak şekilde tek D1 batch / koşullu yazma ile yapılır. Önce oku-sonra-yaz yarışı kabul edilmez.

Hesap silme: mevcut `study` silme akışına grup üyelikleri, kurucuysa grubun kapatılması veya kuruculuğun devri eklenir. Devir kuralı G4 öncesi Berat’a sorulur; varsayılan öneri: kurucu ayrılırsa en eski yönetici, yoksa en eski üye kurucu olur; tek üyeyse grup kapanır.

## Kota notu (64 kişilik grup)

**Doğrulanan Cloudflare ücretsiz sınırlar** (resmî belgeler, 24 Aralık 2026):

- D1: günde 5 milyon satır okuma, günde 100 bin satır yazma; hesap toplam 5 GB; veritabanı başına 500 MB; ücretsiz hesapta en fazla 10 D1; günlük kota 00:00 UTC’de sıfırlanır. Kaynak: [D1 pricing](https://developers.cloudflare.com/d1/platform/pricing/), [D1 limits](https://developers.cloudflare.com/d1/platform/limits/).
- Workers Free istek kotası bu bakışta ayrıca doğrulanmadı. Aşağıdaki API sayıları D1 kotasıyla birlikte okunmalıdır.

**Varsayımlar**

- Tek grup, 64 üye, hepsi aynı anda grup ekranını açık tutuyor.
- Yoklama aralığı **20 saniye** (uygulamada 15–30 sn önerilir; kesin değer G7’de seçilir).
- Her yoklama tek API isteği; grup satırı + 64 üye + 64 presence + günlük özet okunur. İndeksli sorguda yaklaşık **200 satır okuma / yoklama**. Tam tablo taraması yok.
- Süre yazması saniyelik değil: kronometre başlat/duraklat/bitir olayında presence + günlük özet, yaklaşık 4 satır yazma / olay.
- Kişisel `study` eşitlemesi bu hesaba dahil değildir; o kota ayrıca durur.
- Sıralama, hedef ve duyuru aynı yoklama yanıtına katılır; ayrı saniyelik uç yoktur.

**Tahmin, 64 kişi × 1 saat açık oda**

| Kalem | Hesap | Sonuç |
| --- | --- | --- |
| Yoklama / kişi | 3600 / 20 | 180 istek |
| API isteği | 64 × 180 | **11.520** |
| D1 satır okuma | 11.520 × 200 | **≈ 2,3 milyon** |
| D1 satır yazma (ör. kişi başı 6 olay) | 64 × 6 × 4 | **≈ 1.500** |

Aynı gün 64 kişilik iki grup, her biri bir saat dolu açık kalırsa okuma ücretsiz günlük 5 milyon sınıra yaklaşır. Bu yüzden: yoklama yalnız grup ekranında; yanıt küçük tutulur; indeks zorunlu; 20 sn altına inilmez; presence yazması olay bazlıdır. Gerçek `rows_read` önizlemede ölçülmeden üretim kotası yeterli sayılmaz.

## Aşamalar

Tüm aşamaların durumu: **başlanmadı**. Kodlama G0 onayı olmadan başlamaz.

### G0 — Plan onayı

- **Bağımlılık:** yok
- **Durum:** başlanmadı
- **Kabul:** Berat bu dosyayı onaylar veya maddeleri düzeltir. Onaysız G1 başlamaz. Açık ürün soruları kapanır: kurucu ayrılınca grup, ortak hedef birimi, başarım listesi, yoklama aralığı.

### G1 — Eklemeli D1 şeması ve grup API iskeleti

- **Bağımlılık:** G0
- **Durum:** başlanmadı
- **Kabul:** Yeni tablolar `IF NOT EXISTS` ile oluşur. `study` satır sayısı ve içerik biçimi değişmez. Sağlık kontrolü mevcut sözleşmeyi bozmaz. Kimliksiz istek reddedilir. Sentetik SQLite testi göçün ikinci çalıştırmada veri silmediğini gösterir. Üretim D1’e bu aşamada yazılmaz.

### G2 — Grup oluşturma, 3 grup sınırı, kapasite

- **Bağımlılık:** G1
- **Durum:** başlanmadı
- **Kabul:** Oluşturma kurucuyu üye yapar ve 3’lük sayıya girer. Dördüncü üyelik sunucuda reddedilir. Bekleyen istek sayıya girmez; onayda sayı yeniden bakılır. Kapasite yalnız izinli değerlerdir; kurucu dahil doluluk aşılmaz. Kapasite mevcut üyenin altına inmez. Eşzamanlı iki katılma kapasiteyi aşamaz. Testler sentetik hesaplarla yarış durumunu kapsar.

### G3 — Açık keşif/arama, özel davet, kod yenileme

- **Bağımlılık:** G2
- **Durum:** başlanmadı
- **Kabul:** Açık grup listelenir ve ada göre aranır. Özel grup listede ve aramada yoktur; yalnız geçerli kod veya bağlantı ile görünür. Yenilenen kod eski kodu ve bağlantıyı keser. LIKE kalıbı D1’in 50 bayt sınırına uyar. Özel grup kimliği tahminle içerik vermez.

### G4 — Gruplar ana ekranı, oluşturma akışı, detay iskeleti

- **Bağımlılık:** G2, G3
- **Durum:** başlanmadı
- **Kabul:** Boş menü yerine üye olunan gruplar, oluştur ve katıl durur. Oluşturma: ad, açık/özel, kapasite. Detayda çalışma odası ve sıralama yer tutucuları vardır. Mobil öncelikli, mevcut tema ve alt menü korunur. Çevrimdışıyken kişisel çalışma sürer; grup işlemi ağ ister ve bunu kısa söyler.

### G5 — Grup profili ve varsayılan avatar

- **Bağımlılık:** G4
- **Durum:** başlanmadı
- **Kabul:** Üye grupta görünen ad ve varsayılan avatarla durur. Avatar yükleme, karakter veya mağaza yoktur. Ad `esc()` ile yazılır. E-posta ve Firebase UID grup yanıtında yoktur.

### G6 — Çalışma odası ve mevcut kronometre

- **Bağımlılık:** G4, G5
- **Durum:** başlanmadı
- **Kabul:** Odada kimlerin çalıştığı görünür. Başlat/duraklat/bitir mevcut Bugün kronometresidir; ikinci sayaç yoktur. Süre istemcide `started_at` ile akar. Sunucuya saniyelik yazılmaz. Grup yoklaması yalnız grup ekranı açık ve görünürken çalışır; çıkınca durur. Kişisel olay tabanlı eşitleme değişmez.

### G7 — Sıralamalar

- **Bağımlılık:** G6
- **Durum:** başlanmadı
- **Kabul:** Günlük ve haftalık (pazartesi başlangıç, mevcut istatistikle aynı) paylaşılan süre sıralanır. Çift sayım ve sahte saat yoktur. Kaynak/görev dökümü sıralamada yoktur. Kota notundaki okuma varsayımı önizlemede ölçülür; sapma bu dosyaya yazılır.

### G8 — Ortak hedefler

- **Bağımlılık:** G7
- **Durum:** başlanmadı
- **Kabul:** Yetkili üye grup hedefi koyar. İlerleme paylaşılan sürelerden hesaplanır. Hedef zorunlu çalışma dayatmaz; uyarı utandırıcı değildir. Hedef yokken ekran sade kalır.

### G9 — Başarımlar

- **Bağımlılık:** G7
- **Durum:** başlanmadı
- **Kabul:** v1 listesi küçüktür ve G0’da kilitlenir. Başarım kişisel rekor yarışı veya uyku karşıtı teşvik üretmez. Kilitli/açık durum grup detayında görünür. Mağaza veya ücret yoktur.

### G10 — Roller

- **Bağımlılık:** G2, G4
- **Durum:** başlanmadı
- **Kabul:** En az kurucu, yönetici, üye. Kurucu kapasite, davet, görünürlük, rol atama yapabilir. Yönetici duyuru ve istek onayı yapabilir; grubu silemez. Yetkisiz işlem sunucuda reddedilir. Kurucu tek kişiyse ayrılamaz veya G0’daki kapatma kuralı işler.

### G11 — Keşfet ekranı

- **Bağımlılık:** G3, G4
- **Durum:** başlanmadı
- **Kabul:** Gruplar içinde Keşfet, açık grupları arar ve katılma isteği veya doğrudan katılma sunar (açık grup kuralı G0’da kilitlenir; öneri: açık grup doğrudan katılır, doluysa reddeder). Özel grup keşfette çıkmaz. 3 grup ve kapasite yine sunucuda denetlenir.

### G12 — Duyurular

- **Bağımlılık:** G10
- **Durum:** başlanmadı
- **Kabul:** Kurucu ve yönetici kısa duyuru yazar, düzenler, siler. Üyeler okur. Sohbet, yanıt zinciri veya tepki yoktur. Metin kaçışlanır.

### G13 — Gizlilik

- **Bağımlılık:** G5, G6, G7
- **Durum:** başlanmadı
- **Kabul:** Paylaşım en az listededir. Üye grupta görünür adını değiştirebilir. Çalışma durumu paylaşımı kapatılabilir; kapatınca odada süre görünmez, kişisel kronometre etkilenmez. Grup verisi kişisel `study` eşitlemesine yazılmaz.

### G14 — Bildirme ve engelleme

- **Bağımlılık:** G5, G10
- **Durum:** başlanmadı
- **Kabul:** Üye kişiyi veya duyuruyu bildirir; kişiyi engeller. Engel, engellenenin adını/avatarını/presence’ını gizler. Bildirim kaydı sunucuda durur. v1’de ayrı yönetici paneli yoktur; kayıtlar önizlemede Berat’ın incelemesine yetecek kadar tutulur. Kötüye kullanım metni kısa ve Türkçedir.

### G15 — Önizleme / test yayını

- **Bağımlılık:** G1–G14
- **Durum:** başlanmadı
- **Kabul:** İlk gruplar derlemesi `main` üretimine alınmaz. `main` dışı dal önizlemesi veya eşdeğer test yayını kullanılır; üretim D1 bağlanmaz. Otomatik testler geçer. Berat önizlemede oluşturma, 3 grup, kapasite, açık/özel, oda, sıralama, gizlilik, bildirme/engeli dener. Sürüm numarası bu onaydan önce üretim için yükseltilmez.

### G16 — Üretim (yalnız Berat onayıyla)

- **Bağımlılık:** G15 ve Berat’ın açık üretim onayı
- **Durum:** başlanmadı
- **Kabul:** Onay sonrası `main` yayını. `PRODUCT.md`, `ROADMAP.md`, `DATABASE.md`, `ARCHITECTURE.md`, `DESIGN.md`, `CHANGELOG.md` güncellenir. Mevcut `study` verisi durur. Canlı sağlık kontrolü ve Berat’ın gerçek kullanım testi ayrı kaydedilir.

## Sonraki sohbetin başlangıcı

1. Güncel `main`’i al. Bu dosyada ilk **başlanmadı** aşamayı bul.
2. G0 onaylı değilse kod yazma; Berat’a açık soruları sor.
3. Onaylıysa yalnız o aşamanın dosyalarına dokun. Şema değişince `DATABASE.md` ve sentetik test ekle.
4. Üretim dağıtımı G16’ya kadar yok. Önizleme G15’tedir.
5. Aşama bitince bu dosyada durumu güncelle; uygulama sürümünü gruplar üretimi dışında bu plan için yükseltme.

## Açık sorular (G0)

- Açık gruba katılma doğrudan mı, istek-onay mı?
- Kurucu ayrılınca devir / kapatma kuralı
- Ortak hedef: günlük mü, haftalık mı, ikisi de mi?
- v1 başarım listesi
- Yoklama aralığı (öneri 20 sn)
- Grup API yolu: mevcut `/api/cloud` genişlemesi mi, ayrı `/api/groups` mi? Öneri: ayrı yol; packed-v2 çalışma sözleşmesi değişmez.
