# Ürün yol haritası

Amaç Türkiye'deki YKS öğrencilerine **yüzeyde sade, derinlikte güçlü**, güvenilir, hızlı ve mümkün olduğunca sıfır maliyetli bir çalışma merkezi sunmaktır. Aşağıdaki maddeler mevcut çalışan sürüm (8.2) özelliklerinden ayrı olarak **planlanan veya değerlendirme aşamasındaki** konuları gösterir; uygulanmış özellik olarak yorumlanmamalıdır.

## Bir sonraki güncelleme — 20 Aralık 2026

- [x] **Beş ana menü ve takvimli planlayıcı:** Bugün, Çalışma (Kaynaklar/Tekrarlar/Denemeler), İstatistik, Planlayıcı, Gruplar (boş). Mevcut veri şeması ve modül iş kuralları korunuyor.
- [x] **Kurulum rehberi tek seferlik:** İlk uygun mobil açılışta göster; sonra Ayarlar’dan erişilebilir.
- [x] **Çevrimdışı erişimi otomatikleştir:** Oturumu bu cihazda açık tutan mevcut ve yeni kullanıcılar ek izin veya ayar gerektirmeden çevrimdışı erişim kazanmalı. Geçici oturumlarda ve hesaptan çıkıldığında çevrimdışı erişim kapalı kalmalı. Hesap izolasyonu ve arka plan güvenlik kontrolleri korunmalı. Mevcut oturumların geçişini, yeniden açılışı ve eşitlemeyi test et.
- [ ] **Erken erişim hesaplarını sıfırla:** Erken erişim hazırlığı aşamasında o tarihe kadar oluşturulmuş tüm eski hesapların ve ilişkili çalışma verilerinin kontrollü olarak temizlenmesi planlanıyor (Firebase Authentication ve D1). Bu madde bir plan, şimdi silme işlemi yapılmayacak. Üretim projesi, yapılandırma ve D1 şeması korunacak. Silme kapsamını, geri dönüş imkânını ve eski çevrimdışı oturumların veriyi yeniden oluşturmamasını doğrula; geri döndürülemez silme öncesinde kesin kapsamı ve yürütme zamanını onaylat. Rutin dağıtımlara otomatik hesap silme ekleme.

## Toplu geliştirme aşamaları
1. Altyapı ve navigasyon — canlıda; gerçek cihaz/hesap çevrimdışı açılış testi bekliyor.
2. Akademik takip — konu kataloğu, kaynaklar, tekrarlar, denemeler, Çalışma menüsü. Kaynaklar ve tekrarlar önce; denemeler planı ardından. İlgili değişiklikler test dalında önizleme olarak kullanıcı tarafından denenir.
3. Günlük çalışma — kronometre, oturumlar, günlük hedef, seri ve Bugün; akademik takip ile entegre edilir.
4. Planlama — görevler, takvim ve YKS geri sayımı.
5. İstatistik ve performans analizi.
6. Tasarım, profil, gezegen temaları, ayarlar ve geri bildirim.
7. Gruplar — son işlevsel geliştirme.
8. Erken erişim hazırlığı — test, performans, güvenlik ve kontrollü hesap temizliği.

Yeni aşama gerektiğinde önceki aşamadaki ilgili işlevleri uyumlu hale getirir; diğer sistemler gereksiz yere değişmez. Otomatik test, dokümantasyon ve test ortamı dağıtımı her geliştirme paketinde yapılır. Berat gerçek kullanım testlerini üstlenir; geliştirici geri bildirimleri düzeltir. Erken erişim onaylanana kadar üretim main dalı ve canlı adres güncellenmez. Tüm geliştirmeler sabit test dalında birikir.

## Odak V2 — Değerlendirilecek 16 Sistem

Mevcut çalışan 8.2 sistemi korunacaktır. Odak V2 kapsamında yeniden tasarlanması ve/veya değerlendirilmesi planlanan 16 sistem aşağıdadır (kesin teknik mimari henüz kararlaştırılmamıştır):

1. Kronometre
2. İstatistik
3. Görev sistemi
4. Günlük çalışma hedefi
5. Bulut senkronizasyonu
6. Çalışma serisi
7. Geri bildirim sistemi *(henüz mevcut değil — yeni aday)*
8. Çalışma grupları *(henüz mevcut değil — yeni aday)*
9. Tekrar sistemi
10. Kaynak sistemi
11. Konu listelemesi
12. Deneme takip sistemi
13. YKS'ye kalan süre
14. Profil özelleştirme
15. Gezegen temaları
16. Hesap oluşturma sistemi

> **Kimlik doğrulama notu:** `v2-firebase-auth` dalında **Firebase Authentication** tek kimlik doğrulama sistemidir (Google + e-posta/şifre, doğrulama, şifre sıfırlama, çıkış, silme). Eski 32 karakterli giriş kodu sistemi kaldırılmıştır; Apple ile giriş kapsam dışıdır. Canlıya almadan önce Firebase Console ve Cloudflare Pages ortam değişkenleri yapılandırılmalıdır ([DEPLOYMENT.md](DEPLOYMENT.md)).

## P0 — Güvenilirlik ve sahiplik

- Bağımsız kaynak, Cloudflare hesabı, özel GitHub deposu ve kurtarma becerisini koru. Dokümantasyonu kodla birlikte güncelle.
- Üretim verisine dokunmayan yerel uçtan uca test ortamı kur ve tekrar üretilebilir hale getir.
- **Paket 1 — yerel geliştirme/test tamamlandı, gerçek cihaz ve yayın doğrulaması bekliyor:** Şifreli bekleyen kayıt, yeniden açılışta aynı hesapla kurtarma, güvenli 409 inceleme/birleştirme ve hesap değişiminde oturum ayrımı eklendi. Çevrimdışı yeni giriş kapsam dışı; fiziksel iOS/Android cihazlarda depolama ve iki cihaz eşitlemesi yayın öncesinde denenmeli. API hız sınırlaması, şema doğrulaması, D1 kurtarma testi ve 940 KB hesap sınırı ayrı paketlerde ele alınacaktır.
- Geçici SQLite ve sahte Firebase kimlikleriyle hesap, iki istemci, ağ kesilmesi ve otomatik çakışma senaryoları test edildi. Güvenilen cihazda tam çevrimdışı açılış, tekrar açılış, bağlantı sonrası birleşme ve otomatik güvenli PWA güncellemesi için testler eklendi. Gerçek iOS/Android cihaz davranışını ayrıca doğrula. Kullanıcı yedek dışa/içe aktarma özelliği kaldırıldı; doğrulanmış D1 düzeyindeki kurtarma süreci ayrı ele alınmalı.
- Sınır değerlerini doğrula: gece yarısını aşan oturum, kronometrenin arka planda kalması, ay/yıl geçişi, seri istisnaları, kaynak hiyerarşisinde tamamlama, net hesapları.
- D1 felaket kurtarma planının ayrı bir deneme ortamında çalıştığını doğrula; kullanıcı JSON dışa/içe aktarma bu ürün kapsamına dahil değildir.
- Güvenlik incelemesinde tarayıcı XSS, erişim anahtarı yönetimi, istek büyüklüğü, istek sınırlama, sır yönetimi ve örnek verilerin ayrılması öncelikli olsun.
- Sırları ve gerçek kullanıcı kayıtlarını hiçbir test çıktısına koyma.

## P1 — YKS uyumu ve günlük kullanım

- TYT/AYT/YDT konu ve alt başlık listesini güncel resmi MEB/ÖSYM kapsamıyla karşılaştır. Öğrencinin aradığı yaygın konu adlarını bulmasını sağla. Sınav tarihini resmi sınav takviminden doğrula ve tarih güncellemesini merkezi olarak yönet.
- Öğrencilerin farklı puan türlerine geçişinde kayıp olmadan ders erişimini ve eski çalışma kayıtlarının görünümünü test et.
- Kaynak ekleme ve kaynak seçme akışını çok büyük kitaplarda test et. Kullanıcının birden fazla kaynak işaretlemesi, geri alma ve eksik testleri görmesi kolay olsun.
- Oturum bitirme akışındaki gereksiz adımları azalt; hiçbir seçim çalışma süresinin yanlışlıkla kaybolmasına neden olmasın.
- Görev, tekrar, kaynak ve istatistikler arasında gerçek kullanım senaryolarını ölç; aynı verinin gereksiz iki kez girilmesini azalt.
- Grafikler ve tema renklerinde erişilebilirlik, kontrast, okunabilirlik, renk dışı etiketler ve dar ekranları iyileştir.

## P2 — Daha iyi deneyim (tercihe bağlı)

- PWA manifesti, tek seferlik ana ekrana ekleme rehberi ve güvenli otomatik service worker güncellemesi uygulandı. Sonraki iyileştirmelerde tarayıcı/cihaz uyumluluğu ve çevrimdışı davranış gerçek mobil cihazlarda doğrulanmalı; hassas API cevapları önbelleğe alınmamalıdır.
- D1 sistem yedeklerinin saklama, erişim ve geri yükleme koşullarını doğrula. Kullanıcı verisini ürün içinden dışa aktarma özelliği planlanmamaktadır.
- Kullanıcının kendi haftalık değerlendirmesi, hedef dengesi ve konu tekrarlarını görmesi için sade araçlar değerlendir. Dinlenme ve uyku sürelerini feda etmeye yönlendiren tasarımlardan kaçın.
- İsteğe bağlı bildirim ve ilerleme geri alma özelliklerini kullanıcı kontrolüyle planla.

## P3 — Yalnız ihtiyaç doğarsa

- Sosyal çalışma grupları: gereklilik, gizlilik, güvenli paylaşım, moderasyon ve kötüye kullanım maliyeti belirlenmeden ekleme.
- Mobil mağaza yayını: PWA olasılığını önce değerlendir. Apple/Google geliştirici hesapları, şartlar, doğrulama ve ücretler ayrıca araştırılmalı; ücretsiz yayın garantisi verilmemeli.
- Yapay zekâ: normal çalışma için zorunlu olmamalı. Kullanıcı verisini açık izin olmadan harici servislere yollama. Ücretsiz API kotalarının kalıcı veya limitsiz olduğu varsayılmamalı. İlk aşamada deterministik yerel özetlerle ihtiyacı karşıla.
- Özel domain: ücretli alan adı satın almadan mevcut pages.dev adresi korunabilir. Üçüncü taraf ücretsiz domain güvenilirliği ve yenileme koşulları önce araştırılmalı.

## Gereksiz işler

Şimdilik yönetici paneli, reklam, abonelik, zorunlu yapay zekâ, karmaşık mikroservisler, gereksiz framework dönüşümü veya sırf yeni tasarım için baştan yazma öncelikli değildir. Mevcut öğrenci verilerine zarar verecek ve ücretsiz işletimi riske atacak önerilere karşı dikkatli ol.

## Tamamlanma kriteri

Her iş için kullanıcı senaryosu, kabul koşulu, etkilenmiş dosyalar, güvenlik/veri/maliyet etkisi, test sonuçları ve yayın gerekip gerekmediği belirlenir. Başarısız test veya bilinmeyen bir durum varsa iş tamamlanmış sayılmaz. Üretim yayınını sadece birim testin yeşil olmasıyla değil, uygun uçtan uca kontrollerle doğrula.
