import { icon } from '../icons.js'

// These two public destinations and the original QR images are shared with
// Inbacklog's Wealth Goal Planner. Nothing here needs room or player data.
const coffee = 'https://buymeacoffee.com/inbacklog'
const lightning = 'doableshrimp862@walletofsatoshi.com'

export function createSupport(card, t) {
  const title = () => t('Buy us a coffee?', 'Κερνάς έναν καφέ;')
  const button = () => `<button type="button" class="coffee-btn" data-act="coffee"
    aria-haspopup="dialog" aria-controls="supportCard" aria-label="${title()}">
    ${icon('coffee', 21)}<span aria-hidden="true">${title()}</span>
  </button>`

  function method(wallet) {
    const name = wallet ? 'Bitcoin Lightning' : 'Buy Me a Coffee'
    const address = wallet ? lightning.replace('@', '@<wbr>') : coffee.slice('https://'.length).replace('/', '/<wbr>')
    const href = wallet ? 'lightning:' + lightning : coffee
    const file = wallet ? 'wallet-of-satoshi' : 'buymeacoffee'
    const label = wallet ? t('Copy address', 'Αντιγραφή διεύθυνσης') : t('Copy link', 'Αντιγραφή link')
    const alt = wallet ? 'Wallet of Satoshi' : name
    return `<section class="support-method">
      <img width="164" height="164" src="assets/${file}-qr.png" alt="${t('QR code for ', 'Κωδικός QR για ')}${alt}">
      <div>
        <a href="${href}" ${wallet ? '' : 'target="_blank"'} rel="noopener noreferrer" aria-label="${name}">
          <strong>${name} ${icon('external', 15)}</strong>
          <bdi dir="ltr">${address}</bdi>
        </a>
        <button type="button" id="${wallet ? 'supportCopy' : 'supportCopyLink'}">
          ${icon('copy', 16)}${label}
        </button>
      </div>
    </section>`
  }

  async function copy(button, value) {
    const status = card.querySelector('[role=status]')
    try {
      await navigator.clipboard.writeText(value)
      status.textContent = t('Copied!', 'Αντιγράφηκε!')
    } catch {
      const address = button.parentElement.querySelector('bdi')
      address.textContent = value
      const range = document.createRange()
      range.selectNodeContents(address)
      const selection = getSelection()
      selection.removeAllRanges()
      selection.addRange(range)
      status.textContent = t('Copy the selected text.', 'Αντίγραψε το επιλεγμένο κείμενο.')
    }
  }

  function show() {
    card.innerHTML = `<div class="line">
      <h2 id="supportTitle">${icon('coffee', 25)}${title()}</h2>
      <button type="button" autofocus id="supportClose" class="tool" aria-label="${t('Close', 'Κλείσιμο')}">${icon('close')}</button>
    </div>
    <p id="supportIntro">${t(
      'Every coffee helps us keep developing Crack the Code. Thank you for playing!',
      'Κάθε καφές μάς βοηθά να συνεχίσουμε την ανάπτυξη του Crack the Code. Ευχαριστούμε που παίζεις!',
    )}</p>
    ${method(false)}${method(true)}
    <p role="status">${t('Support is optional. The game stays free.', 'Η στήριξη είναι προαιρετική. Το παιχνίδι παραμένει δωρεάν.')}</p>`
    card.querySelector('#supportClose').onclick = () => card.close()
    card.querySelector('#supportCopy').onclick = e => copy(e.currentTarget, lightning)
    card.querySelector('#supportCopyLink').onclick = e => copy(e.currentTarget, coffee)
    card.showModal()
    card.scrollTop = 0
  }

  card.addEventListener('click', e => {
    if (e.target !== card) return
    const box = card.getBoundingClientRect()
    if (e.clientX < box.left || e.clientX > box.right || e.clientY < box.top || e.clientY > box.bottom) card.close()
  })

  return { button, show, get open() { return card.open }, close() { if (card.open) card.close() } }
}
