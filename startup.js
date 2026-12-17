// The initial HTML remains usable even if one of the deferred scripts fails.
(() => {
  const panel = document.getElementById('startup')
  const message = document.getElementById('starting')
  const retry = document.getElementById('retry-start')
  if (!panel || !message || !retry) return
  const pending = () => panel.isConnected && !panel.closest('[hidden]')
  const showProblem = () => {
    if (pending()) message.textContent = 'Odak açılamadı. Bağlantını kontrol edip yeniden dene.'
  }
  document.addEventListener('DOMContentLoaded', showProblem, {once: true})
  setTimeout(showProblem, 12000)
  retry.addEventListener('click', async event => {
    event.preventDefault()
    if (!pending() || retry.getAttribute('aria-busy') === 'true') return
    retry.setAttribute('aria-busy', 'true')
    message.textContent = 'Uygulama dosyaları yenileniyor…'
    // Refresh static assets only. Never clear stored login codes or call the account API.
    const urls = Array.from(document.querySelectorAll('script[src],link[rel="stylesheet"]'), el => el.src || el.href)
      .filter(url => new URL(url).origin === location.origin)
    await Promise.race([
      Promise.allSettled(urls.map(url => fetch(url, {cache: 'reload'}))),
      new Promise(resolve => setTimeout(resolve, 6000))
    ])
    if (pending()) location.reload()
  })
})()
