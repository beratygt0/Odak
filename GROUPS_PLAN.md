# Odak — Gruplar

Grup kararlarının ve teknik sözleşmesinin tek belgesidir. Berat’ın 25 Aralık 2026 planına ve aynı günkü düzeltmelerine dayanır; önceki G0–G15 planlarının yerine geçer. Üretim yayını Berat’ın ayrı onayını ister.

## Ürün kararları

- Amaç, öğrencilerin birlikte çalıştığı sade ve canlı bir alandır. Odak’ın renkleri, yazı tipi ve menüsü kullanılır. Tarayıcı varsayılanı form öğesi, teknik etiket, gereksiz kutu ve ayar yoktur.
- Kişi, kurdukları dahil en fazla üç gruba üye olur. Grup başına üye sınırı, kategori ve filtre yoktur.
- Keşfet bütün grupları üye sayısına göre çoktan aza listeler, ada göre arar ve sayfalar. Özel grup da görünür; açıklaması gösterilmez ve yalnız davetle girilir.
- Katılım herkese açık, onaylı veya özeldir. Çıkarılan veya başvurusu reddedilen kişi, açık gruba bile yalnız yönetici onayıyla döner. Kendi ayrılan serbestçe döner.
- Takma ad gruba özeldir; katılırken seçilir, sonra değiştirilebilir. E-posta ve hesap kimliği hiçbir yanıtta yer almaz.
- Çalışma istatistikleri gruptaki herkese açıktır, görünürlük ayarı yoktur. Bu, katılmadan önce yazılır. Grup dışından yalnız grup kartı görünür.
- Üyeye dokununca gruba özel özeti açılır. Bağımsız sosyal profil ve sohbet yoktur.
- Bütün gruplar tek Odak amblemini kullanır; simge seçimi Berat’ın isteğiyle kaldırıldı. Açık tema ertelendi.
- Roller kurucu, yönetici ve üyedir; her işlem sunucuda denetlenir. Kurucu ayrılmadan önce kuruculuğu devreder veya grubu siler. Hesabını silerse grup sırasıyla devir önerilen kişiye, en eski yöneticiye, en eski üyeye geçer; kimse yoksa kapanır.
- Sıralama bugün, pazartesi başlayan hafta ve takvim ayıdır; günler Türkiye saatiyle değişir. Yalnız kronometreyle kaydedilen süre, gruba katılınan günden itibaren sayılır.
- Haftalık hedef ortaktır, her pazartesi kendiliğinden yeniden başlar ve o haftanın toplamından yüksek seçilir. Başarımlar İlk Adım, Birlikte Başardık, Düzenli Takım ve Takım Ruhu’dur. Aşırı çalışmayı veya uykusuzluğu özendiren ödül eklenmez.

## Süre nasıl sayılır?

- İkinci bir kronometre yoktur. Uygulama başlatma, duraklatma, sürdürme ve bitirmede tek `timer` isteği gönderir; sunucu bunu kişinin gruplarına dağıtır. Akan süre ekranda, cihazda hesaplanır. Süre akarken istek gitmez.
- Gitmeyen olay beş dakika sonra, süren oturum da en çok saatte bir, yalnız uygulama kullanılırken yeniden bildirilir. Dört saat haber alınmayan kişi çalışıyor görünmez. Grubu olmayan hesap günde en çok bir kez sorar.
- Çevrimdışı biten oturum cihazda sırada bekler ve bağlantı gelince eklenir. Gruba başka cihazda katılan kişinin bu cihazda bekleyen oturumu da böyle eklenir.
- Sunucu gerçek zaman aralıklarını saklar. Aynı dakika bir hesap için yalnız bir kez sayılır; tekrarlanan istek, ikinci cihaz veya uydurma oturum süreyi artıramaz. 12 saatten uzun, 7 günden eski veya ileri tarihli oturum sıralamaya girmez, kişisel kayıtta kalır.
- Geçmişten silinen kronometre oturumu son 7 gün içindeyse gruplardan da düşer. Elle eklenen süre hiç sayılmaz.

## Teknik sözleşme

- D1 esas kaynaktır. Tablolar `_worker.js` içindeki `groupMigrations` listesindedir; eklemelidir ve bir kez uygulanır. Eski kayıtlar silinmez, `study` tablosuna dokunulmaz.
- Her grubun bir odası vardır (`groups/worker.mjs`, `GroupRoom`). Oda kimin çalıştığını ve okunmaya hazır sıralamayı tutar, silinse bile D1’den yeniden kurulur. Sıralama 24 saat sonra yenilenir.
- WebSocket yalnız grup ekranı açıkken kuruludur, bir dakikadan uzun arka planda kalınca kapanır. İstemci yalnız dinler. İletiler: `version` (oda sürümü), `presence` (durum, süre, toplamlar, hedef), `changed` (ekranı yeniden oku), `left` (üyelik bitti). 50’den fazla ekran açıksa `changed` gönderilmez.
- Açık grup tarayıcı geçmişinde bir adımdır: geri tuşu listeye döner, sayfa yenilenince grup açık kalır. Hesaptan çıkınca grup bilgisi, canlı bağlantı ve bu adım temizlenir; hesap değişirken gelen yanıt yok sayılır.
- Davet kodu sunucu anahtarından türetilir, D1’de yalnız özeti durur. Yanlış kod 15 dakikada 8 kez denenebilir.
- Engellenen kişiler birbirinin adını, süresini ve canlı durumunu alamaz.

Ölçüm (25 Aralık 2026, yerel Cloudflare çalışma ortamı, 1.000 üyeli grup):

| İşlem | D1 sorgusu | Okunan satır | Yazılan satır | Oda isteği |
| --- | --- | --- | --- | --- |
| Başlat veya duraklat | 1 | 1–2 | 0 | grup başına 1 |
| Bitir | 7 | 8–10 | 2–3 | grup başına 1 |
| Gruplarım | 2 | 4–5 | 0 | grup başına 1 |
| Grup ekranı | 7 | 5–6 | 0 | 1 |
| Grup ekranı, sıralama hazır değilken | 8 | yaklaşık 27.000 (40 üyede 1.060) | 0 | 2 |

Ücretsiz planın günlük sınırları 5 milyon okunan ve 100.000 yazılan D1 satırı, 100.000 Worker ve 100.000 oda isteğidir. Gruplar kişisel kayıtla aynı D1’i kullanır: sınır aşılırsa kişisel eşitleme de gün sonuna kadar durur. Yayından sonra kullanım izlenmelidir.

## Durum ve kalanlar

`cursor/groups-g1-prototype-8216` dalında (PR #5) ve önizlemededir. Üretimde `main`, `odak-yks-db` ve canlı site değişmedi.

- [ ] Berat’ın önizlemede ve gerçek telefonda denemesi
- [ ] Bildirimleri inceleme ekranı (sunucu hazır, ekran yok)
- [ ] Üretime geçiş onayı; adımlar [DEPLOYMENT.md](DEPLOYMENT.md) içinde
- Sonraki sürümler için: silüet yerine Odak karakterleri, açık tema
