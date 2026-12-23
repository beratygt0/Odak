# Odak — geliştirici devri

23 Aralık 2026 itibarıyla başlangıç referansı: uygulama 8.6.5, son doğrulanmış uygulama yayını df7fdc2. Bu belge yönlendirme içindir; güncel main ve ilgili teknik belgeler esas alınır.

## İlk okumada

1. AGENTS.md — çalışma ve yetki kuralları.
2. README.md — ürün, ortam ve belge haritası.
3. ROADMAP.md — aktif aşama ve bekleyen işler.
4. PRODUCT.md — mevcut iş kuralları.
5. ARCHITECTURE.md — modüller ve çalışma akışı.
6. DATABASE.md — veri, güvenlik ve eşitleme.
7. DESIGN.md — görsel ve etkileşim ilkeleri.
8. DEPLOYMENT.md — test ve yayın.
9. BACKUP.md — kurtarma ve bağımsızlık.
10. CHANGELOG.md — tarihsel kararlar ve yayın kanıtları.

## Göreve göre kod

| Görev | İlk bakılacak dosyalar |
| --- | --- |
| Kaynak ve konu | resources.js, lessons.js, app.js, study.css |
| Tekrar ve oturum | sessions.js, app.js, lessons.js, resources.js |
| Deneme | exams.js, analytics.js |
| Kronometre, hedef, seri | app.js, sessions.js, analytics.js, theme.js |
| Planlayıcı | app.js, sessions.js |
| Profil ve görünüm | profile.js, theme.js, app.css, study.css |
| Hesap ve çevrimdışı | auth.js, offline.js, sync.js, _worker.js |
| Eşitleme | sync.js, _worker.js, realtime/worker.mjs |
| PWA | index.html, pwa.js, service-worker.js, prepare-pwa.mjs |
| Test ve yayın | odak.test.mjs, package.json, .github/workflows/deploy.yml |

Bu liste başlangıç noktasıdır; çağrı ve veri bağımlılıklarını koddan doğrula.

## Şimdi yapılacak iş

Kaynaklar, konu listesi ve tekrarlar aktif aşamadır. Önce mevcut akışları incele ve ürün sahibiyle belirlenen iyileştirmeleri uygula. Ardından denemeler, kronometre/hedef/seri, planlama, istatistik, profil/tema/geri bildirim, en son gruplar. Gruplar şimdilik boş kalır. Yol haritasındaki açık maddeler otomatik olarak tamamlanmış sayılmaz.

## Korunacak altyapı

Mevcut odak-yks.pages.dev adresi, Cloudflare Pages ve D1, Firebase Authentication, GitHub Actions. WebSocket yalnız revizyon bildirir; periyodik API yoklaması yoktur. Hesap hız sayacı ve hesap bazlı sunucu yedeği kaldırılmıştır. D1 aktif kayıtları AES-GCM ile şifrelenir. Mevcut kullanıcı verilerini, UID ilişkisini, çevrimdışı taslakları ve güvenli PWA güncellemesini koru. Ücretli hizmet veya yeni altyapı kendiliğinden ekleme. Üretim sırlarını isteme veya paylaşma; normal yayın mevcut Actions üzerinden yapılır.

## Açık doğrulamalar

Fiziksel iPhone alt menü ve Google giriş dönüşü, uzun süre kapalı PWA, çoklu cihaz ve çevrimdışı eşitleme, gerçek CPU/kota ölçümü ve felaket kurtarma denemesi henüz tamamlanmış kabul edilmez. Önceki otomatik test ve yayın kanıtı DEPLOYMENT.md içindedir. Yeni görevde gerekli testleri çalıştır; yalnız belge değişikliğinde diff ve bağlantı kontrolü yap, [skip ci] kullan.

## İş teslimi

Değişen dosyaları, davranışı, test sonuçlarını, yayın durumunu, açık riskleri ve ilgili belge güncellemelerini bildir. Kod ile belge çelişkisini sessizce bırakma. Önceki sohbetlere veya belirli bir AI aboneliğine ihtiyaç duyulmaz.
