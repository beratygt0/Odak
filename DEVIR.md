# Hubble — geliştirici devri

2 Ocak 2027 itibarıyla başlangıç referansı: uygulama 9.8.0. Bu belge yönlendirme içindir; güncel main ve ilgili teknik belgeler esas alınır.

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
10. GROUPS_PLAN.md — grup kararları ve sözleşmesi.
11. CHANGELOG.md — tarihsel kararlar ve yayın kanıtları.

## Göreve göre kod

| Görev | İlk bakılacak dosyalar |
| --- | --- |
| Kaynak ve konu | resources.js, lessons.js, app.js, study.css |
| Tekrar ve oturum | sessions.js, app.js, lessons.js, resources.js, study.css |
| Deneme, sıralama tahmini, saatli deneme | exams.js, ranking.js, examclock.js, analytics.js, study.css |
| Kronometre, hedef, seri | app.js, sessions.js, analytics.js, theme.js |
| Planlayıcı, görevler ve rutinler | app.js, sessions.js, lessons.js, study.css, sync.js |
| Profil ve görünüm | profile.js, theme.js, app.css, study.css |
| Hesap ve çevrimdışı | auth.js, offline.js, sync.js, _worker.js |
| Eşitleme | sync.js, _worker.js, realtime/worker.mjs |
| Gruplar | GROUPS_PLAN.md, groups.js, galaxy.js, groups.css, _worker.js, groups/worker.mjs |
| PWA | index.html, pwa.js, service-worker.js, prepare-pwa.mjs |
| Tanıtım ve herkese açık sayfalar | intro.js, intro.css, pages.mjs, pages.css, pages.js, build.mjs |
| Geri bildirim | sync.js, _worker.js |
| Test ve yayın | odak.test.mjs, build.test.mjs, package.json, .github/workflows/deploy.yml |

Bu liste başlangıç noktasıdır; çağrı ve veri bağımlılıklarını koddan doğrula.

## Şu anki durum

- 9.8.0 kaynak araması, kişisel istatistik detayları ve rutin seçenekleri içerir. D1 şeması ve oda Worker’ları değişmedi. Yayımlanan her sürümün içeriği CHANGELOG.md, kanıtı DEPLOYMENT.md içindedir.
- Sıradaki büyük iş seçilmedi. Adaylar, açık işler ve karar bekleyenler ROADMAP.md’dedir. Önce Berat’ın son geri bildirimini al; açık maddeleri kendiliğinden tamamlanmış sayma.
- Kod `main`e yalnız Berat’ın açık onayıyla alınır, çünkü `main` kendiliğinden yayımlanır.

Kolay gözden kaçan davranışlar:

- Kaynaktaki test işaretleri ile görevdeki işaretler bağlıdır; geri alma, elle veya başka görevde işaretlenmiş testi korur.
- Rutinler her gün bağımsız ilerler ve takvimdeki görev sayısını değiştirmez.
- Görev ayrıntısındaki Kapat yalnızca kapatır; Görev Tamamlandı ayrı eylemdir.
- Çalışma günü bütün uygulamada 06.00’da başlar.
- Saatli deneme ayrı bir sayaç değildir; `db.timer` üstünde çalışır. Kronometreyi değiştiren iş onu da dener.
- Sıralama tahmininin katsayıları tek yılın verisidir ve her yıl yenilenir (PRODUCT.md, “Tahmini puan ve sıralama”).
- Kodda, veritabanında ve cihaz anahtarlarında geçen `odak` adları bilerek korunur (DEPLOYMENT.md, “Ad ve iki adres”).

## Korunacak altyapı

hubblestudy.com.tr ve odak-yks.pages.dev adresleri, Cloudflare Pages ve D1, özel oda Worker’ları (`odak-realtime`, `odak-groups`), Firebase Authentication, GitHub Actions. Kişisel canlı bağlantı yalnız revizyon bildirir, grup bağlantısı yalnız grup ekranı açıkken kurulur; periyodik API yoklaması yoktur. Hesap hız sayacı ve hesap bazlı sunucu yedeği kaldırılmıştır. D1 aktif kayıtları AES-GCM ile şifrelenir. Mevcut kullanıcı verilerini, UID ilişkisini, çevrimdışı taslakları ve güvenli PWA güncellemesini koru. Ücretli hizmet veya yeni altyapı kendiliğinden ekleme. Üretim sırlarını isteme veya paylaşma; normal yayın mevcut Actions üzerinden yapılır.

## Açık doğrulamalar

2 Ocak incelemesindeki Pages Internal kayıtları için DEPLOYMENT.md içindeki ayrımı koru. 9.8.0 için gerçek cihaz, çoklu cihaz, ekran okuyucu ve mobil taşma kontrolleri açıktır.

Fiziksel iPhone alt menüsü, uzun süre kapalı PWA, gerçek telefonlarda gruplar, çoklu cihaz ve çevrimdışı eşitleme, gerçek CPU/kota ölçümü ve felaket kurtarma denemesi tamamlanmış kabul edilmez. iPhone’da Google girişini Berat denedi ve onayladı. Yeni görevde gerekli testleri çalıştır; yalnız belge değişikliğinde diff ve bağlantı kontrolü yap, `[skip ci]` kullan.

## İş teslimi

Değişen dosyaları, davranışı, test sonuçlarını, yayın durumunu, açık riskleri ve ilgili belge güncellemelerini bildir. Kod ile belge çelişkisini sessizce bırakma. Önceki sohbetlere veya belirli bir AI aboneliğine ihtiyaç duyulmaz. Depo: beratygt0/Odak, dal: main. Yeni ajan yalnız ilgili dosyaları okuyarak çalışabilir; kullanıcı verilerine veya üretim sırlarına ihtiyaç duymaz.
