# Tasarım ve etkileşim rehberi

Odak'ın görsel kimliği koyu renkli modern bir çalışma alanı ile gezegen temasının birleşimidir. Amaç rahat okunurluk, hızlı etkileşim ve sakin, odaklanmaya uygun bir ortamdır. Görsel değişiklikler gerçek öğrenme işini desteklemelidir.

## Kimlik

- Ürün adı Odak. Türkçe arayüz ve sade, kısa, yazım kurallarına uygun ifadeler.
- Satürn (varsayılan, mor/lavanta vurgu, koyu taban #101016), Mars (sıcak kırmızı/turuncu, #181315), Neptün (soğuk mavi/deniz tonları, #0c151e). theme.js root dataset.planet değerini, marka ikonunu, favicon'u ve tarayıcı meta tema rengini değiştirir. app.css ve study.css renk değişkenleri kullanır. Son değerler koddan okunmalı.
- Eldeki SVG simgeler ve gece sahnesi yerel varlıklardır. Harici font, görüntü ya da servis yüklemek gerekmez. İkonografi tutarlı, işlevsel, sade.
- Ders renkleri lessons.js courses dizisinde belirlenir. Aynı ders aynı rengi korur. Alanlar arasında ortak olabilecek paletler kontrollü kullanılır. Zorunlu olmayan dekorasyon için kategori renklerini değiştirme.
- Kronometre kahraman bölümünün uzay sahnesi çalışılan tam saat başına 0–8 seviye günceller. Satürn halkaları, yıldızlar, uydular ve izler seviyeye göre biçimlenir. Sayfa açıkken bunu gereksiz yere her saniye yeniden üretme. Görsel süreyi örtmemeli.

## Düzen

Masaüstü ve telefonda sabit beşli alt gezinme: Bugün, Çalışma, İstatistik, Planlayıcı, Gruplar. Masaüstünde dengeli iki sütun, telefonda tek sütun. Çalışma alt sekmeleri sabit alt menüden ayrı, sayfa içindedir. Kartların kalınlığı, yuvarlak köşeleri, boşlukları, form hizaları ve mevcut anlam hiyerarşisi korunur. Mobil safe-area ve alt navigasyon boşluğu gözetilir. 800px ve daha dar ekranlardaki responsive kuralları, 600px ve 370px gibi ek kompakt kuralları dikkate al.

Bugün ekranı ilk bakışta “şimdi ne yapıyorum, bugün hedefim ne, sırada ne var?” sorularına cevap vermeli. Sıralama hedefi ve motivasyon hedef satırında kalmalı. Kronometre okunaklı, büyük, az kontrolle yönetilebilir. Duraklat ve bitir farklı işlevlerdir, kullanıcı yanlışlıkla oturumu kaybetmemeli.

## Görsel ilerleme

- Günlük hedef halkası derslere göre segmentlere ayrılır. Ders rengi ikon, çember ve grafikle eşleşir.
- İstatistik haftalık/aylık çubukları çalışılan dersleri birbirinden ayırır. Yüksekten düşük paya sıralama korunur. Gün ayrıntısı seçilebilir, saat aralıklarının görseli gerçek kayıttan gelir.
- Kaynak kartında yüzde, miktar ve tamamlanma durumunu birlikte göster. Yüzde 100 tamamlandığında ilerleme etiketinde bunu anlaşılır yaz. Test işaretleme sonucu kısa vurgulu animasyon ve durum mesajıyla gösterilir. Kullanıcının açtığı bölüm ve odak mümkün olduğunda korunur. Büyük kitaplarda sayfalama kullan.
- Animasyon görsel ödüldür; veri kaydının tamamlandığı konusunda yanlış güven oluşturmasın, anlam yalnızca renk veya animasyona bağlı kalmasın.

## Formlar ve erişilebilirlik

Hedef süre ve tarih birbirine girmemeli. Form elemanları mobilde taşmamalı, belirgin etiket taşımalı. Kaynak/birim listeleri seçilebilir; gereksiz serbest metin alanları eklenmez. Tekrar düzenleyicisinde ayrı yöntem düğmeleri yoktur: ders, tek konu giriş alanı (aranabilir katalog/kaynak önerileri), isteğe bağlı kaynak ve çoklu tarih takvimi. Seçilmiş tarihler takvimin altında özetlenir. Yeni kaynak formunda içindekiler başlangıçta kapalıdır, açıkken ders listesinden toplu konu seçimi ve özel bölüm/konu ekleme bulunur. Onay pencereleri, ana/ikincil aksiyon, geri ve çıkış seçenekleri anlaşılır olsun.

Metin kontrastları, görünür klavye odağı, aria-label, aria-pressed, aria-current, durum mesajları ve dokunulabilir hedefler korunmalı. Form veya buton için ikon tek başına yeterli olmayabilir. Hareket azaltma tercihinin etkisini yeni animasyonlarda değerlendir. Testte dar iPhone ekranı, Android genişlikleri ve masaüstü, uzun Türkçe ders adları, büyük istatistik sayıları ve boş durumlar görülmeli. Ekran okuyucu/kontrast açısından kapsamlı denetim henüz yapılmış kabul edilmemelidir.

## İçerik tonu

Motivasyon kısa, samimi ve somut olmalı. Soru ve molayı hatırlatan dil, monoton slogan veya suçluluk hissi yaratan cümleden daha uygundur. Kullanıcılara çalışma sürelerinin sağlık, dinlenme veya uyku ihtiyacının önüne geçmesi gerektiğini ima etme. Zorunlu rekabet, hesap açmaya zorlama ve dikkat dağıtıcı tanıtımlar üründen uzak tutulur.

## Giriş ekranı

Google ve e-posta iki ayrı giriş düğmesidir. E-posta formu yalnız seçildikten sonra açılır; giriş/kayıt sekmeleri ve şifre sıfırlama burada sunulur. Oturum tercihi korunur. Mobil tarayıcıda kurulum düğmesi ayrı, belirgin bir alanda gösterilir. Gereksiz açıklama ve tekrar eden metinler kullanılmaz.

## Kurulabilir mobil deneyim

Kurulum ekranı “Odak hep yanında.” başlığını kullanır. iOS için paylaşım menüsünden ana ekrana ekleme, Android için desteklenen yükleme düğmesi veya tarayıcı menüsü gösterilir. İlk uygun gösterim tarayıcıda kalıcı hatırlanır; sonrasında rehber giriş/kayıt ekranından veya Ayarlar bölümünden açılır; Android/iOS seçimine göre kısa yönergeler sunar. Mobil standalone görünümde rehber otomatik açılmaz. Kullanıcıya görünen hata ve başarı mesajları anlaşılır Türkçedir.

Özellikle iOS standalone modunda üst menü, saydam durum çubuğunun altında kalmaması için güvenli üst ekran boşluğunu kullanır; alt menü mevcut güvenli alt boşluğu korur.
