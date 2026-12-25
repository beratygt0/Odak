// Keep the initial loading screen until account restoration has resolved.
(() => {
  const panel = document.getElementById('startup')
  const message = document.getElementById('starting')
  const retry = document.getElementById('retry-start')
  if (!panel || !message || !retry) return
  const pending = () => panel.isConnected && !panel.closest('[hidden]')
  setTimeout(() => {
    if (!pending()) return
    message.textContent = 'Hubble açılışı beklenenden uzun sürüyor.'
    retry.hidden = false
  }, 12000)
  retry.addEventListener('click', event => {
    event.preventDefault()
    if (!pending() || retry.getAttribute('aria-busy') === 'true') return
    retry.setAttribute('aria-busy', 'true')
    // Reload normally; never clear login data, drafts or the offline cache.
    location.reload()
  })
})()
