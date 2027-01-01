// Keep the one-shot native prompt until the player explicitly chooses Install.
let offer = null
let installed = false
let update = () => {}

globalThis.addEventListener('beforeinstallprompt', event => {
  event.preventDefault()
  offer = event
  update()
})
globalThis.addEventListener('appinstalled', () => {
  installed = true
  offer = null
  update()
})

function openInstall(container, t) {
  const apple = /iPhone|iPad|iPod/.test(navigator.userAgent) ||
    (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)
  const platform = apple ? 'ios' : /Android/.test(navigator.userAgent) ? 'android' : 'desktop'
  const instructions = {
    ios: ['iPhone / iPad',
      t('Open the game in Safari and tap Share.', 'Άνοιξε το παιχνίδι στο Safari και πάτα Κοινή χρήση.'),
      t('Choose Add to Home Screen. Look in Edit Actions if it’s missing.',
        'Διάλεξε Προσθήκη στην οθόνη Αφετηρίας. Αν λείπει, ψάξε στην Επεξεργασία ενεργειών.'),
      t('Enable Open as Web App if shown, then tap Add.',
        'Αν εμφανιστεί η επιλογή για άνοιγμα ως εφαρμογή ιστού, ενεργοποίησέ την και πάτα Προσθήκη.')],
    android: ['Android',
      t('Open the game in Chrome and tap the ⋮ menu.', 'Άνοιξε το παιχνίδι στο Chrome και πάτα το μενού ⋮.'),
      t('Choose Install app or Add to Home screen, then confirm.',
        'Επίλεξε Εγκατάσταση εφαρμογής ή Προσθήκη στην αρχική οθόνη και επιβεβαίωσε.')],
    desktop: [t('Computer', 'Υπολογιστής'),
      t('Open the game in Chrome or Edge.', 'Άνοιξε το παιχνίδι στο Chrome ή στο Edge.'),
      t('Choose Install in the address bar or browser menu if available, then confirm.',
        'Αν υπάρχει επιλογή Εγκατάσταση στη γραμμή διευθύνσεων ή στο μενού, πάτησέ την και επιβεβαίωσε.')],
  }
  const inRoom = new URL(location.href).searchParams.has('room')
  const brand = `<div class="install-brand"><img src="./assets/apple-touch-icon.png" width="60" height="60" alt="">
    <div><strong>Crack the Code</strong><p>${t('Play from your home screen.', 'Παίξε από την αρχική σου οθόνη.')}</p></div></div>`
  const manual = [platform, ...Object.keys(instructions).filter(k => k !== platform)].map(key => {
    const [label, ...steps] = instructions[key]
    return `<details data-platform="${key}" ${key === platform ? 'open' : ''}>
      <summary>${label}</summary><ol>${steps.map(step => `<li>${step}</li>`).join('')}</ol>
    </details>`
  }).join('')
  container.innerHTML = `<section class="install-guide">${brand}
    <div class="install-state" role="status"></div>
    <div class="install-action"></div>
    <div class="install-manual">
      ${inRoom ? `<p>${t('To avoid saving this invitation, add the', 'Για να μην αποθηκεύσεις την πρόσκληση, πρόσθεσε την')}
        <a href="./" target="_blank" rel="noopener">${t('game homepage', 'αρχική σελίδα του παιχνιδιού')}</a>.</p>` : ''}
      ${manual}
    </div>
    <p class="tiny">${t('After loading the game once online, Solo and Pass & Play work offline. Online rooms need a connection.',
      'Μετά την πρώτη φόρτωση με σύνδεση, μπορείς να παίξεις Σόλο ή Στην ίδια συσκευή και χωρίς ίντερνετ. Τα δωμάτια χρειάζονται σύνδεση.')}</p>
  </section>`

  const action = container.querySelector('.install-action')
  const status = container.querySelector('.install-state')
  const guide = container.querySelector('.install-manual')
  const refresh = () => {
    if (!container.isConnected) return
    action.replaceChildren()
    const standalone = navigator.standalone || matchMedia('(display-mode: standalone)').matches
    guide.hidden = !!(installed || standalone)
    if (guide.hidden) {
      status.textContent = t('The game is installed.', 'Το παιχνίδι είναι εγκατεστημένο.')
      return
    }
    if (!offer) return
    const button = document.createElement('button')
    button.type = 'button'
    button.className = 'big gold'
    button.dataset.installPrompt = ''
    button.textContent = t('Install game', 'Εγκατάσταση παιχνιδιού')
    button.onclick = async () => {
      const current = offer
      if (!current) return
      offer = null
      button.remove()
      try {
        const response = await current.prompt() || await current.userChoice
        if (!installed && response?.outcome === 'accepted') {
          status.textContent = t('Installation requested.', 'Ζητήθηκε εγκατάσταση.')
        }
      } catch {
        if (!installed) status.textContent = t('Use the steps below.', 'Ακολούθησε τα βήματα παρακάτω.')
      }
    }
    action.append(button)
  }
  update = refresh
  container.closest('dialog')?.addEventListener('close', () => {
    if (update === refresh) update = () => {}
  }, { once: true })
  refresh()
}

export { openInstall }
