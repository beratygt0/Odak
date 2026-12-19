# Ürün yol haritası

Amaç Türkiye'deki YKS öğrencilerine güvenilir, hızlı ve kolay kullanılan bir çalışma merkezi sunmaktır. Aşağıdaki maddeler öneridir; tamamlanmış özellikler olarak yorumlanmamalıdır. Her yeni özellik ürün sahibinin isteğine, öğrenci yararına, maliyetine ve mevcut kullanıcı verilerine etkisine göre değerlendirilir.

## P0 — Güvenilirlik ve sahiplik

- Bağımsız kaynak, Cloudflare hesabı, özel GitHub deposu ve kurtarma becerisini koru. Dokümantasyonu kodla birlikte güncelle.
- Üretim verisine dokunmayan yerel uçtan uca test ortamı kur ve tekrar üretilebilir hale getir.
- Çevrimdışı değişiklikleri sekme kapanması veya yenilenmesinden sonra da kaybetmemek için istemci tarafında kalıcı bir yazma kuyruğu değerlendir. Şifreli veriyi koru; kota dolması, bozuk yerel kayıt, yeniden bağlantıda eşzamanlama ve cihaz revizyonu çakışmaları için kurtarma/test senaryolarını tanımla. Tasarım veri kaybı veya sessiz üzerine yazma riski taşımamalı.
- Geçici DB ve sahte hesap ile hesap oluşturma/giriş/çıkış/silme, ikinci cihaz, ağ kesilmesi, çakışma, yedek yükleme senaryolarını test et.
- Sınır değerlerini doğrula: gece yarısını aşan oturum, kronometrenin arka planda kalması, ay/yıl geçişi, seri istisnaları, kaynak hiyerarşisinde tamamlama, net hesapları.
- Bir kullanıcıya ait JSON yedeğinin deneme hesabında gerçekten geri yüklenebildiğini ve D1 felaket kurtarma planının ayrı bir deneme ortamında çalıştığını doğrula.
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

- Kurulabilir PWA için manifest, güvenli service worker ve güncelleme stratejisi değerlendir. Bu özellik henüz doğrulanmış/teslim edilmiş değildir. Hassas API cevaplarının önbelleğe alınmaması ve ağ kesintisindeki durumun açıkça gösterilmesi şart.
- Hesap büyüdüğünde ölçülebilir performans ve veri boyutu sınırlarına göre arşiv/export yaklaşımı değerlendir. Şema değişikliği önce yedek ve test gerektirir.
- Kullanıcının kendi haftalık değerlendirmesi, hedef dengesi ve konu tekrarlarını görmesi için sade araçlar değerlendir. Dinlenme ve uyku sürelerini feda etmeye yönlendiren tasarımlardan kaçın.
- İsteğe bağlı bildirim, ilerleme geri alma ve çalışma geçmişini dışa aktarma özelliklerini kullanıcı kontrolüyle planla.

## P3 — Yalnız ihtiyaç doğarsa

- Sosyal çalışma grupları: gereklilik, gizlilik, güvenli paylaşım, moderasyon ve kötüye kullanım maliyeti belirlenmeden ekleme.
- Mobil mağaza yayını: PWA olasılığını önce değerlendir. Apple/Google geliştirici hesapları, şartlar, doğrulama ve ücretler ayrıca araştırılmalı; ücretsiz yayın garantisi verilmemeli.
- Yapay zekâ: normal çalışma için zorunlu olmamalı. Kullanıcı verisini açık izin olmadan harici servislere yollama. Ücretsiz API kotalarının kalıcı veya limitsiz olduğu varsayılmamalı. İlk aşamada deterministik yerel özetlerle ihtiyacı karşıla.
- Özel domain: ücretli alan adı satın almadan mevcut pages.dev adresi korunabilir. Üçüncü taraf ücretsiz domain güvenilirliği ve yenileme koşulları önce araştırılmalı.

## Gereksiz işler

Şimdilik yönetici paneli, reklam, abonelik, zorunlu yapay zekâ, karmaşık mikroservisler, gereksiz framework dönüşümü veya sırf yeni tasarım için baştan yazma öncelikli değildir. Mevcut öğrenci verilerine zarar verecek ve ücretsiz işletimi riske atacak önerilere karşı dikkatli ol.

## Tamamlanma kriteri

Her iş için kullanıcı senaryosu, kabul koşulu, etkilenmiş dosyalar, güvenlik/veri/maliyet etkisi, test sonuçları ve yayın gerekip gerekmediği belirlenir. Başarısız test veya bilinmeyen bir durum varsa iş tamamlanmış sayılmaz. Üretim yayınını sadece birim testin yeşil olmasıyla değil, uygun uçtan uca kontrollerle doğrula.
