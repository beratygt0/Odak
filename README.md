# Odak · YKS

Cloudflare Pages üretim adresi: https://odak-yks.pages.dev
Kaynak: depo kökü (yayındaki odak-yks.zip ile aynı 19 dosya). CI yalnızca uygulama varlıklarını dist/ klasörüne kopyalar.
Node.js 24 ile npm test yerel ve geçici veritabanında çalışır.

## Yayın
GitHub özel deposunda main dalı kullanılır. Pages projesi doğrudan yükleme projesi olarak kalır. GitHub Actions Wrangler ile aynı projeye yükler. D1 şemasına ve verilere dokunmaz; DB bağlantısı Cloudflare proje ayarlarında kalır.

GitHub Settings / Secrets and variables / Actions bölümünde CLOUDFLARE_API_TOKEN adlı repository secret (yalnızca ilgili hesap için Cloudflare Pages: Edit) ve CLOUDFLARE_ACCOUNT_ID adlı repository variable gerekir. Son olarak ODAK_AUTO_DEPLOY adlı variable true yapılır. Actions > Odak Pages > Run workflow ile ilk yayın doğrulanır. Sonraki main push işlemleri testler geçince yayınlanır. GitHub Free ve Cloudflare Free sınırları takip edilmelidir. Anahtar yalnız secret alanında tutulur. DB kopyaları veya giriş kodları depoya eklenmez.
