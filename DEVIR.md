# Odak — geliştirici devri

24 Aralık 2026 itibarıyla başlangıç referansı: uygulama 8.8.9. Bu belge yönlendirme içindir; güncel main ve ilgili teknik belgeler esas alınır.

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
| Tekrar ve oturum | sessions.js, app.js, lessons.js, resources.js, study.css |
| Deneme | exams.js, analytics.js |
| Kronometre, hedef, seri | app.js, sessions.js, analytics.js, theme.js |
| Planlayıcı, görevler ve rutinler | app.js, sessions.js, lessons.js, study.css, sync.js |
| Profil ve görünüm | profile.js, theme.js, app.css, study.css |
| Hesap ve çevrimdışı | auth.js, offline.js, sync.js, _worker.js |
| Eşitleme | sync.js, _worker.js, realtime/worker.mjs |
| Grup prototipi | GROUPS_PLAN.md, groups.js, _worker.js, groups/worker.mjs, groups/schema.sql |
| PWA | index.html, pwa.js, service-worker.js, prepare-pwa.mjs |
| Test ve yayın | odak.test.mjs, package.json, .github/workflows/deploy.yml |

Bu liste başlangıç noktasıdır; çağrı ve veri bağımlılıklarını koddan doğrula.

## Şimdi yapılacak iş

8.8.9 ile tekrarlar Çalışma’dan Planlayıcı’ya taşındı. Planlayıcıda ekleme sırası Rutin ekle, Tekrar ekle, Görev ekle’dir; rutin ve görev kutularının altında Tekrarlar kutusu vardır. Günlük hedef düzenlemesi görev süresindeki saat-dakika seçicisini kullanır. 8.8.8 ile mobil kaydırma çubuğu gizlenir. Alan, bölüm ve sıralama Ayarlar’dadır. 8.8.7 ile Planlayıcı kalemi görev içeriğini açar. 8.8.6 ile sürükle-bırak silme ve satırdaki kalem eklendi. Tamamlanmamış normal görev başka güne sürüklenebilir. Son kullanıcı talebi buydu. Rutinler günlük bağımsız ilerler ve takvimdeki görev sayısını değiştirmez. Kaynak test işaretleriyle görev işaretleri arasındaki mevcut bağlantıyı ve güvenli geri almayı koru. Görev ayrıntısındaki Tamam yalnızca kapatır; Görev Tamamlandı ayrı eylemdir. Önce ürün sahibinin son geri bildirimini al; açık yol haritası maddelerini kendiliğinden tamamlanmış sayma. Gruplar dalda Gruplarım, sosyal profil, canlı oda, sıralama, haftalık hedef, başarılar, yönetim, keşfet, duyurular, gizlilik, bildirme ve engeli gösterir. G1–G15 `cursor/groups-g1-prototype-8216` dalında; üretim yayını yok. Önizleme: https://cursor-groups-g1-prototype-8.odak-yks.pages.dev Preview D1 ve `odak-groups-preview` test Worker kullanıldı.

## Korunacak altyapı

Mevcut odak-yks.pages.dev adresi, Cloudflare Pages ve D1, Firebase Authentication, GitHub Actions. WebSocket yalnız revizyon bildirir; periyodik API yoklaması yoktur. Hesap hız sayacı ve hesap bazlı sunucu yedeği kaldırılmıştır. D1 aktif kayıtları AES-GCM ile şifrelenir. Mevcut kullanıcı verilerini, UID ilişkisini, çevrimdışı taslakları ve güvenli PWA güncellemesini koru. Ücretli hizmet veya yeni altyapı kendiliğinden ekleme. Üretim sırlarını isteme veya paylaşma; normal yayın mevcut Actions üzerinden yapılır.

## Açık doğrulamalar

Fiziksel iPhone alt menü ve Google giriş dönüşü, uzun süre kapalı PWA, çoklu cihaz ve çevrimdışı eşitleme, gerçek CPU/kota ölçümü ve felaket kurtarma denemesi henüz tamamlanmış kabul edilmez. 8.8.4 için 117/117 otomatik test, dar ekran simülasyonları ve canlı yayın doğrulandı. 8.8.5 için ürün sahibinin talebiyle ek yerel test çalıştırılmadı. 8.8.7 için 118/118 otomatik test, canlı 8.8.7 sağlık kontrolü ve yerel Planlayıcı tarayıcı denemesi yapıldı; canlı hesapla Planlayıcı denenmedi. 8.8.8 için 119/119 otomatik test, canlı 8.8.8 sağlık kontrolü ve yerel mobil tarayıcı denemesi yapıldı; canlı hesapla denenmedi. 8.8.9 için 119/119 otomatik test, canlı 8.8.9 sağlık kontrolü ve yerel dar tarayıcı denemesi yapıldı; canlı hesapla denenmedi. Yayın kanıtı DEPLOYMENT.md içindedir. Yeni görevde gerekli testleri çalıştır; yalnız belge değişikliğinde diff ve bağlantı kontrolü yap, [skip ci] kullan.

## İş teslimi

Değişen dosyaları, davranışı, test sonuçlarını, yayın durumunu, açık riskleri ve ilgili belge güncellemelerini bildir. Kod ile belge çelişkisini sessizce bırakma. Önceki sohbetlere veya belirli bir AI aboneliğine ihtiyaç duyulmaz. Depo: beratygt0/Odak, dal: main. Yeni ajan yalnız ilgili dosyaları okuyarak çalışabilir; kullanıcı verilerine veya üretim sırlarına ihtiyaç duymaz.
