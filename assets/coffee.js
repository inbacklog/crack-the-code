import { icon } from '../icons.js'

// These are public receiving addresses only. Opening this panel never contacts
// a provider and never needs room or player information.
const methods = [
  { id: 'coffee', name: 'Buy Me a Coffee', tab: 'Buy Me a Coffee', file: 'buymeacoffee',
    value: 'https://buymeacoffee.com/inbacklog', button: 'supportCopyLink' },
  { id: 'lightning', name: 'Bitcoin Lightning', tab: 'BTC · Lightning', file: 'wallet-of-satoshi',
    value: 'doableshrimp862@walletofsatoshi.com', button: 'supportCopy', scheme: 'lightning:' },
  { id: 'bitcoin', name: 'Bitcoin on-chain (BTC)', tab: 'BTC · On-chain', file: 'bitcoin-onchain',
    value: 'bc1psws0u5ezpcwfr4xezjljy08nwazll0nnzkyg2u2vaqlljaul0llq2q8q5e', button: 'copyBitcoin', scheme: 'bitcoin:' },
  { id: 'spark', name: 'Bitcoin USD (USDB) · Spark', tab: 'USDB · Spark', file: 'usdb-spark',
    value: 'spark1pgss8affpsp7yc5jy24cr8xwq8rv404f5l4v590423gkyrgzgae99r3u3yvvdc', button: 'copySpark' },
]

export function createSupport(card, t) {
  const title = () => t('Buy us a coffee?', 'Κερνάς έναν καφέ;')
  const footer = () => `<div class="support-row">
    <a class="sponsor-link" href="https://mrpharmacy.gr/" target="_blank" rel="sponsored noopener noreferrer">
      <img src="assets/mrpharmacy.png" width="40" height="40" alt="">
      <span><small>${t('Our sponsor', 'Χορηγός μας')}</small>Mr.Pharmacy</span>${icon('external', 13)}
    </a>
    <button type="button" class="coffee-btn" data-act="coffee"
    aria-haspopup="dialog" aria-controls="supportCard" aria-label="${title()}">
    ${icon('coffee', 21)}<span aria-hidden="true">${title()}</span>
    </button>
  </div>`

  function method({ id, name, file, value, button, scheme }) {
    const coffee = id === 'coffee'
    const label = coffee ? t('Copy link', 'Αντιγραφή link') : t('Copy address', 'Αντιγραφή διεύθυνσης')
    const address = coffee ? value.slice('https://'.length).replace('/', '/<wbr>') : value.replace('@', '@<wbr>')
    const link = coffee ? value : scheme ? scheme + value : null
    const details = `<strong>${name}${link ? icon('external', 15) : ''}</strong><bdi dir="ltr">${address}</bdi>`
    return `<section class="support-method" data-method="${id}" ${coffee ? '' : 'hidden'}>
      <img width="164" height="164" src="assets/${file}-qr.png" alt="${t('QR code for ', 'Κωδικός QR για ')}${name}">
      <div>
        ${link ? `<a href="${link}" ${coffee ? 'target="_blank"' : ''} rel="noopener noreferrer" aria-label="${name}">${details}</a>` : details}
        <button type="button" id="${button}">${icon('copy', 16)}${label}</button>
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
    if (button.getClientRects().length) card.scrollTop = card.scrollHeight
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
    <div class="support-picker" role="group" aria-labelledby="supportTitle">
      ${methods.map(({id, tab}) => `<button type="button" data-support="${id}" aria-pressed="${id === 'coffee'}">${tab}</button>`).join('')}
    </div>
    ${methods.map(method).join('')}
    <p role="status">${t('Support is optional. The game stays free.', 'Η στήριξη είναι προαιρετική. Το παιχνίδι παραμένει δωρεάν.')}</p>`
    card.querySelector('#supportClose').onclick = () => card.close()
    const status = card.querySelector('[role=status]')
    const note = status.textContent
    for (const { id, button, value } of methods) {
      card.querySelector('#' + button).onclick = e => copy(e.currentTarget, value)
      card.querySelector(`[data-support="${id}"]`).onclick = () => {
        for (const tab of card.querySelectorAll('[data-support]')) tab.setAttribute('aria-pressed', String(tab.dataset.support === id))
        for (const pane of card.querySelectorAll('[data-method]')) pane.hidden = pane.dataset.method !== id
        status.textContent = id === 'spark'
          ? t('Use a wallet that supports USDB on Spark.', 'Χρησιμοποίησε πορτοφόλι που υποστηρίζει USDB στο Spark.')
          : note
      }
    }
    card.showModal()
    card.scrollTop = 0
  }

  card.addEventListener('click', e => {
    if (e.target !== card) return
    const box = card.getBoundingClientRect()
    if (e.clientX < box.left || e.clientX > box.right || e.clientY < box.top || e.clientY > box.bottom) card.close()
  })

  return { footer, show, get open() { return card.open }, close() { if (card.open) card.close() } }
}
