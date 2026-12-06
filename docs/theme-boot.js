/* Apply saved day/night before the app bundle paints (no white flash). */
try {
  var raw = localStorage.getItem('pulsefans-tipbuzz-v1')
  if (raw) {
    var saved = JSON.parse(raw)
    if (saved && saved.nightMode === false) {
      document.documentElement.classList.remove('night')
      document.documentElement.classList.add('day')
    }
  }
} catch (e) {}
