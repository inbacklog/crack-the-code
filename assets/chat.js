import { reactions } from '../game.js'

// Public and private conversations stay in memory in this tab only.
// Each thread owns its draft. There is no route from a private draft to room chat.
const limit = 60
const bubble = `<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor"
  stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
  <path d="M7 3h10q5 0 5 5v5q0 5-5 5h-6l-6 4v-4.3Q2 17 2 13V8q0-5 5-5Z"/>
  <path d="M7.5 10.5v.1M12 10.5v.1M16.5 10.5v.1"/></svg>`
const smile = `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor"
  stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
  <path d="M21 12a9 9 0 1 1-9-9M8.8 10v.4m6.4-.4v.4M8 14.5q4 5 8 0M19 2v6m-3-3h6"/></svg>`
const receiptsKey = 'crack.readReceipts'

export function createChat({ net, t, esc, modal, avatar, icon }) {
  const threads = new Map()
  const room = ''
  let pending, timeout, quietTimer, quietKey, quietMode = 'off', quietUntil = 0, receipts = false
  try { receipts = localStorage.getItem(receiptsKey) === '1' } catch { /* Optional preferences */ }
  const title = () => t('Room chat', 'Συνομιλία δωματίου')
  const privateTitle = () => t('Private message', 'Προσωπικό μήνυμα')
  const panel = () => document.querySelector('#modal[open] #room-chat')
  const isOpen = () => !!panel()
  const current = () => panel()?.dataset.peer
  const peer = id => net.view?.players.find(p => p.id === id)
  const policy = () => net.view?.settings.whispers ?? 'always'
  const allowed = () => net.whisperSupported && net.view && !net.view.waiting &&
    (policy() === 'always' || (policy() === 'between' && ['lobby','ended'].includes(net.view.phase)))
  const canWrite = p => allowed() && p?.online && !p.waiting && p.id !== net.view.me
  const quiet = () => quietMode !== 'off'
  const nextUnread = () => quiet() ? null : Array.from(threads).find(([id, state]) => id && state.unread)?.[0]
  const time = at => new Date(at).toLocaleTimeString(t('en-GB', 'el-GR'), {hour:'2-digit', minute:'2-digit'})
  const quietLabel = () => quietMode === 'leave'
    ? t('Private alerts paused until you leave.', 'Σίγαση προσωπικών ειδοποιήσεων μέχρι την έξοδο.')
    : t('Private alerts paused until ', 'Σίγαση προσωπικών ειδοποιήσεων έως ') + time(quietUntil)
  const preferences = () => t('Chat settings', 'Ρυθμίσεις συνομιλίας')

  function syncQuiet() {
    clearTimeout(quietTimer)
    if (quietUntil) {
      const delay = quietUntil - Date.now()
      if (delay <= 0) return setQuiet('off')
      quietTimer = setTimeout(syncQuiet, delay)
    }
    const prefs = panel()?.querySelector('[data-chat-dnd]')
    if (prefs) {
      prefs.value = quietMode
      panel().querySelector('.quiet-status').textContent = quiet() ? quietLabel() :
        t('Pause private alerts. Your messages still arrive.', 'Σίγαση ειδοποιήσεων για προσωπικά μηνύματα. Τα μηνύματα φτάνουν κανονικά.')
      panel().querySelector('[data-chat-resume]').hidden = !quiet()
    }
    updateUnread()
  }
  function setQuiet(mode) {
    quietMode = mode
    quietUntil = ['15','30'].includes(mode) ? Date.now() + Number(mode) * 60000 : 0
    try {
      if (quiet()) sessionStorage.setItem(quietKey, JSON.stringify({ mode, until:quietUntil }))
      else if (quietKey) sessionStorage.removeItem(quietKey)
    } catch { /* The timer also works without storage */ }
    syncQuiet()
  }
  function restoreQuiet() {
    if (quietKey || !net.view) return
    quietKey = 'crack.quiet.' + net.view.me
    try {
      const saved = JSON.parse(sessionStorage.getItem(quietKey))
      if (saved?.mode === 'leave') quietMode = 'leave'
      else if (['15','30'].includes(saved?.mode) && Number.isFinite(saved.until) && saved.until > 0) {
        quietMode = saved.mode
        quietUntil = saved.until
      }
    } catch { /* Start with alerts on */ }
    syncQuiet()
  }
  function thread(id) {
    if (!threads.has(id)) threads.set(id, { messages:[], unread:0, draft:'', failure:'', muted:false })
    return threads.get(id)
  }

  const count = () => Math.min(thread(room).unread, 99) + (thread(room).unread > 99 ? '+' : '')
  const label = () => title() + (thread(room).unread ? t(', unread messages ', ', αδιάβαστα μηνύματα ') + count() : '') +
    (quiet() ? ' · ' + quietLabel() : '')
  const alertLabel = () => t('Read private message', 'Διάβασε προσωπικό μήνυμα')
  function button() {
    return `<button type="button" class="tool chat-trigger" data-act="chat" aria-haspopup="dialog"
      aria-controls="modal" aria-expanded="${current() === room}"
      title="${esc(label())}" aria-label="${esc(label())}">${bubble}<span class="quiet-moon" aria-hidden="true" ${quiet() ? '' : 'hidden'}>🌙</span><span aria-hidden="true"
      class="chat-unread">${thread(room).unread ? count() : ''}</span></button>
      <button type="button" class="tool whisper-alert" data-act="whisper-alert" aria-haspopup="dialog"
        aria-controls="modal" aria-label="${alertLabel()}" title="${alertLabel()}" ${nextUnread() ? '' : 'hidden'}>
        ${icon('lock',22)}<span aria-hidden="true">!</span>
      </button>`
  }
  function updateUnread() {
    const trigger = document.querySelector('.chat-trigger')
    if (!trigger) return
    trigger.querySelector('.chat-unread').textContent = thread(room).unread ? count() : ''
    trigger.setAttribute('aria-label', label())
    trigger.title = label()
    trigger.querySelector('.quiet-moon').hidden = !quiet()
    const alert = document.querySelector('.whisper-alert')
    if (alert) alert.hidden = !nextUnread()
  }
  function markRead() {
    const id = current()
    const feed = panel()?.querySelector('#chat-log')
    if (document.hidden || !feed?.clientHeight || feed.scrollHeight - feed.scrollTop - feed.clientHeight > 28) return
    const state = thread(id)
    state.unread = 0
    updateUnread()
    if (!id || !receipts || state.muted || !net.chatEventsSupported || !canWrite(peer(id)) || net.status !== 'connected') return
    const last = state.messages.findLast(m => m.id === id)
    if (!last?.mid || state.lastReceipt === last.mid) return
    if (net.readChat(last.mid)) state.lastReceipt = last.mid
  }
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden) {
      syncQuiet()
      markRead()
    }
  })
  window.addEventListener('storage', event => {
    if (event.key === receiptsKey || event.key === null) {
      receipts = event.newValue === '1'
      const toggle = panel()?.querySelector('[data-chat-receipts]')
      if (toggle) toggle.checked = receipts
    }
  })

  function counts(message) {
    if (!message.votes?.size) return ''
    const votes = [...message.votes.values()]
    return reactions.map(emoji => {
      const n = votes.filter(v => v === emoji).length
      return n ? `<button type="button" data-chat-emoji="${emoji}" aria-pressed="${message.votes.get(net.view.me) === emoji}">${emoji} ${n}</button>` : ''
    }).join('')
  }
  const readLabel = () => '✓✓ ' + t('Read', 'Διαβάστηκε')
  function row(message) {
    const { id, name, avatar: face, text, at, mid, to } = message
    const mine = id === net.view?.me
    const react = t('React to message', 'Αντίδραση στο μήνυμα')
    return `<div class="chat-message${mine ? ' mine' : ''}" data-mid="${esc(mid)}">
      <div class="chat-face">${avatar(name, face)}
        ${mid && net.chatEventsSupported ? `<button type="button" data-chat-react aria-expanded="false"
          title="${react}" aria-label="${react}">${smile}</button>` : ''}</div>
      <div class="chat-bubble">
        <div><bdi>${mine ? t('You', 'Εσύ') : esc(name)}</bdi><time>${esc(time(at))}</time></div>
        <span dir="auto">${esc(text)}</span>
        <footer class="chat-counts">${counts(message)}</footer>
        ${mine && to ? `<small class="chat-read">${message.read ? readLabel() : ''}</small>` : ''}
      </div></div>`
  }

  function closePicker(feed) {
    feed.querySelector('.chat-reactions')?.remove()
    feed.querySelector('[data-chat-react][aria-expanded=true]')?.setAttribute('aria-expanded','false')
  }
  function chooseReaction(event) {
    const feed = event.currentTarget
    const button = event.target.closest('button')
    const entry = button?.closest('.chat-message')
    const expanded = button?.getAttribute('aria-expanded') === 'true'
    closePicker(feed)
    if (!entry || expanded) return
    const id = current()
    if (id && (!canWrite(peer(id)) || thread(id).muted)) return
    if (button.dataset.chatEmoji) {
      net.reactChat(entry.dataset.mid, button.dataset.chatEmoji)
    } else if (button.hasAttribute('data-chat-react')) {
      const selected = entry.querySelector('[data-chat-emoji][aria-pressed=true]')?.dataset.chatEmoji
      button.setAttribute('aria-expanded','true')
      entry.insertAdjacentHTML('beforeend', `<div class="chat-reactions" role="group" aria-label="${t('Reactions','Αντιδράσεις')}">
        ${reactions.map(emoji => `<button type="button" data-chat-emoji="${emoji}" aria-pressed="${selected === emoji}">${emoji}</button>`).join('')}
      </div>`)
      entry.lastElementChild.scrollIntoView({block:'nearest'})
    }
  }

  // Events apply only to messages already delivered to this tab.
  net.onChatEvent = ({type,mid,id,emoji}) => {
    for (const [key,state] of threads) {
      const index = state.messages.findIndex(m => m.mid === mid)
      if (index < 0) continue
      if (key && state.muted && id !== net.view.me) return
      const feed = current() === key && document.querySelector('#chat-log')
      const follow = feed && feed.scrollHeight - feed.scrollTop - feed.clientHeight < 28
      if (type === 'read' && key === id && key) {
        for (let i=0; i<=index; i++) {
          const m = state.messages[i]
          if (m.id !== net.view.me || m.read) continue
          m.read = true
          if (feed) feed.children[i].querySelector('.chat-read').textContent = readLabel()
        }
      } else if (type === 'reaction') {
        const m = state.messages[index]
        m.votes ??= new Map()
        if (emoji) m.votes.set(id,emoji)
        else m.votes.delete(id)
        if (feed) feed.children[index].querySelector('.chat-counts').innerHTML = counts(m)
      }
      if (follow) feed.scrollTop = feed.scrollHeight
      return
    }
  }
  net.onChatEventError = (code,type) => {
    if (!isOpen() || type === 'read') return
    const status = document.querySelector('#chat-status')
    status.textContent = code === 'rateLimit' ? t('Try again in a moment.', 'Δοκίμασε ξανά σε λίγο.')
      : t('Reaction unavailable.', 'Η αντίδραση δεν είναι διαθέσιμη.')
    setTimeout(() => { if (status.isConnected) updateForm() }, 3000)
  }

  function updateForm() {
    const id = current()
    if (id === undefined) return
    const state = thread(id)
    const problems = {
      rateLimit: t('Wait a second and try again.', 'Περίμενε λίγο και δοκίμασε ξανά.'),
      badChat: t('Use plain text or emoji, up to 240 characters.', 'Γράψε έως 240 χαρακτήρες με κείμενο ή emoji.'),
      network: t('Delivery not confirmed. Check before resending.', 'Η αποστολή δεν επιβεβαιώθηκε. Έλεγξε πριν το ξαναστείλεις.'),
      unavailable: t('This player is unavailable.', 'Ο παίκτης δεν είναι διαθέσιμος.'),
      whispersOff: policy() === 'between' ? t('Private messages between games only.', 'Προσωπικά μηνύματα μόνο μεταξύ παρτίδων.')
        : t('Private messages are off.', 'Τα προσωπικά μηνύματα είναι κλειστά.'),
    }
    const blocked = !net.chatSupported ? t('Chat unavailable.', 'Μη διαθέσιμη συνομιλία.')
      : id && !allowed() ? problems.whispersOff : id && !canWrite(peer(id)) ? problems.unavailable : ''
    const connected = net.status === 'connected'
    const status = document.querySelector('#chat-status')
    status.textContent = !connected ? t('Reconnecting…', 'Επανασύνδεση…')
      : blocked || problems[state.failure] || (pending?.id === id ? t('Sending…', 'Αποστολή…')
      : state.muted ? t('New messages from this player are hidden.', 'Τα νέα μηνύματα αυτού του παίκτη κρύβονται.') : '')
    document.querySelector('#chat-input').disabled = !!blocked
    document.querySelector('#chat-send').disabled = !connected || !!blocked || !!pending || !state.draft.trim()
    document.querySelector('#chat-count').textContent = state.draft.length > 200 ? state.draft.length + '/240' : ''
    for (const chip of document.querySelectorAll('[data-whisper-quick]')) chip.disabled = !!blocked || !!state.draft
    const mute = document.querySelector('[data-whisper-mute]')
    if (mute) {
      mute.setAttribute('aria-pressed', String(state.muted))
      mute.textContent = state.muted ? t('Unmute', 'Άρση σίγασης') : t('Mute', 'Σίγαση')
    }
    panel().classList.toggle('no-reactions', !!blocked || state.muted || !connected)
  }

  net.onChatError = code => {
    if (!pending) return
    clearTimeout(timeout)
    thread(pending.id).failure = code
    pending = null
    updateForm()
  }

  net.onChat = message => {
    const mine = message.id === net.view?.me
    const id = message.to === undefined ? room : mine ? message.to : message.id
    if (id !== room && !peer(id)) return
    const state = thread(id)
    if (!mine && state.muted) return
    const feed = current() === id && document.querySelector('#chat-log')
    if (mine && pending?.id === id && pending.text.trim() === message.text) {
      clearTimeout(timeout)
      if (state.draft === pending.text) {
        state.draft = ''
        if (feed) document.querySelector('#chat-input').value = ''
      }
      pending = null
      state.failure = ''
      updateForm()
    }
    state.messages.push(message)
    if (state.messages.length > limit) state.messages.shift()
    if (!mine && (!feed || document.hidden || !feed.clientHeight)) {
      state.unread++
      updateUnread()
    }
    if (!feed) return
    const follow = mine || feed.scrollHeight - feed.scrollTop - feed.clientHeight < 28
    feed.querySelector('.chat-empty')?.remove()
    feed.insertAdjacentHTML('beforeend', row(message))
    if (feed.childElementCount > limit) feed.firstElementChild.remove()
    if (follow) feed.scrollTop = feed.scrollHeight
    if (!mine && id) markRead()
  }

  // Keep history through a temporary reconnect, but discard it on exit or a
  // permanent seat removal. A new player with the same nickname has a new ID.
  function refresh() {
    restoreQuiet()
    for (const id of threads.keys()) {
      if (id && !peer(id) && current() !== id && pending?.id !== id) threads.delete(id)
    }
    updateUnread()
    const picker = document.querySelector('#modal[open] [data-whisper-picker]')
    if (picker) {
      const people = net.view.players.filter(p => canWrite(p) || (p.id !== net.view.me && threads.has(p.id)))
      const options = `<option value="">${privateTitle()}…</option>` + people.map(p =>
        `<option value="${esc(p.id)}">${esc(p.name)}${threads.get(p.id)?.muted ? ' 🔕' : ''}</option>`).join('')
      if (picker.dataset.options !== options) {
        picker.innerHTML = options
        picker.dataset.options = options
      }
      picker.parentElement.hidden = !people.length
    }
    updateForm()
  }

  function status(state) {
    if (state === 'closed') {
      clearTimeout(timeout)
      setQuiet('off')
      quietKey = null
      pending = null
      threads.clear()
      document.querySelector('#room-chat')?.remove()
    } else if (pending && state !== 'connected') net.onChatError('network')
    else updateForm()
  }

  function settingsPanel() {
    return `<section id="chat-options" hidden>
      <label for="chat-quiet">🌙 ${t('Do Not Disturb','Μην ενοχλείτε')}</label>
      <select id="chat-quiet" data-chat-dnd>
        <option value="off">${t('Off','Ανενεργό')}</option>
        <option value="15">${t('15 minutes','15 λεπτά')}</option>
        <option value="30">${t('30 minutes','30 λεπτά')}</option>
        <option value="leave">${t('Until I leave the room','Μέχρι να φύγω από το δωμάτιο')}</option>
      </select>
      <small role="status" class="quiet-status"></small>
      <button type="button" class="mini" data-chat-resume hidden>${t('Resume alerts now','Επαναφορά ειδοποιήσεων')}</button>
      ${net.chatEventsSupported ? `<label class="chat-confirm">${t('Send read receipts','Αποδείξεις ανάγνωσης')}
        <input type="checkbox" role="switch" data-chat-receipts ${receipts ? 'checked' : ''}>
      </label>
      <small>${t('Let senders know when you read their private messages on this device.',
        'Ενημέρωσε τον αποστολέα όταν διαβάζεις τα προσωπικά του μηνύματα σε αυτή τη συσκευή.')}</small>` : ''}
      <button type="button" class="big purple" data-chat-done>${icon('check',18)}${t('Done','Έτοιμο')}</button>
    </section>`
  }
  function bindOptions(feed) {
    const options = document.querySelector('#chat-options')
    const content = panel().querySelector('.chat-content')
    document.querySelector('#modalTitle').insertAdjacentHTML('afterend',
      `<button type="button" data-chat-settings class="tool" aria-expanded="false" aria-controls="chat-options"
        aria-label="${preferences()}" title="${preferences()}">${icon('sliders',19)}</button>`)
    const settings = document.querySelector('[data-chat-settings]')
    let scroll = 0
    settings.onclick = () => {
      if (options.hidden) scroll = feed.scrollTop
      content.hidden = options.hidden
      options.hidden = !options.hidden
      settings.setAttribute('aria-expanded', String(!options.hidden))
      if (options.hidden) {
        feed.scrollTop = thread(current()).unread ? feed.scrollHeight : scroll
        settings.focus({preventScroll:true})
        markRead()
      } else {
        closePicker(feed)
        syncQuiet()
        panel().parentElement.scrollTop = 0
      }
    }
    options.querySelector('[data-chat-done]').onclick = () => settings.click()
    options.querySelector('[data-chat-dnd]').onchange = e => setQuiet(e.target.value)
    options.querySelector('[data-chat-resume]').onclick = () => setQuiet('off')
    const optIn = options.querySelector('[data-chat-receipts]')
    if (optIn) optIn.onchange = () => {
      receipts = optIn.checked
      try { localStorage.setItem(receiptsKey, receipts ? '1' : '0') } catch { /* Tab only */ }
    }
  }

  function open(id = room) {
    if (!net.view || net.view.waiting || !net.chatSupported) return
    const person = peer(id)
    if (id && (!person || (!canWrite(person) && !threads.has(id)))) return
    const state = thread(id)
    const hint = id ? t('Write privately…', 'Γράψε ιδιωτικά…') : t('Message everyone…', 'Μήνυμα σε όλους…')
    const send = id ? t('Send privately', 'Προσωπική αποστολή') : t('Send message', 'Αποστολή μηνύματος')
    const quick = [t('Got you!', 'Σε έχω!'), t('Act natural!', 'Μην καρφωθείς!'), t('Team up?', 'Συμμαχία;')]
    const info = id ? `<div class="whisper-person">
        ${avatar(person.name,person.avatar)}<bdi>${esc(person.name)}</bdi>
        <button type="button" class="mini" data-whisper-mute></button></div>` :
      `<div class="chat-info">${icon('users', 18)}${t('Everyone in the room can read this chat.', 'Όλοι στο δωμάτιο βλέπουν τα μηνύματα.')}</div>
        <label class="whisper-picker" hidden>${icon('lock',16)}
          <select aria-label="${privateTitle()}" data-whisper-picker></select></label>`
    const empty = id ? `${icon('lock',30)}<strong>${t('Just the two of you', 'Μόνο οι δυο σας')}</strong>`
      : `${bubble}<strong>${t('Say hello!', 'Πες ένα γεια στην παρέα!')}</strong>`
    modal(id ? icon('lock',20) + privateTitle() : title(), `<section id="room-chat" data-peer="${esc(id)}" class="${id ? 'whisper' : ''}">
      ${settingsPanel()}
      <div class="chat-content">${info}
      <div id="chat-log" role="log" tabindex="0" aria-label="${t('Messages', 'Μηνύματα')}">
        ${state.messages.length ? state.messages.map(row).join('') : `<div class="chat-empty">${empty}
          ${t('Messages disappear when you leave or reload.', 'Τα μηνύματα χάνονται με την έξοδο ή την ανανέωση.')}</div>`}
      </div>
      ${id ? `<div class="whisper-quick">${quick.map(text =>
        `<button type="button" data-whisper-quick>${text}</button>`).join('')}</div>` : ''}
      <form autocomplete="off">
        <input id="chat-input" type="text" maxlength="240" enterkeyhint="send" dir="auto"
          placeholder="${hint}" aria-label="${hint}" aria-describedby="chat-status">
        <button id="chat-send" type="submit" aria-label="${send}" title="${send}">${icon('enter', 24)}</button>
      </form>
      <div class="chat-feedback"><span id="chat-status" role="status"></span><span id="chat-count"></span></div></div>
    </section>`)
    document.querySelector('.chat-trigger').setAttribute('aria-expanded', String(!id))
    const input = document.querySelector('#chat-input')
    input.value = state.draft
    input.oninput = () => {
      state.draft = input.value
      state.failure = ''
      updateForm()
    }
    if (id) {
      document.querySelector('[data-whisper-mute]').onclick = () => {
        state.muted = !state.muted
        updateForm()
      }
      for (const chip of document.querySelectorAll('[data-whisper-quick]')) {
        chip.onclick = () => {
          input.value = chip.textContent
          input.oninput()
          input.focus({preventScroll:true})
        }
      }
    } else {
      document.querySelector('[data-whisper-picker]').onchange = e => {
        if (e.target.value) open(e.target.value)
      }
    }
    input.form.onsubmit = event => {
      event.preventDefault()
      if (pending || current() !== id || !state.draft.trim() || input.disabled) return
      pending = { id, text:state.draft }
      state.failure = ''
      const sent = id ? net.whisper(id, state.draft) : net.chat(state.draft)
      if (!sent) return
      timeout = setTimeout(() => net.onChatError('network'), 12000)
      updateForm()
    }
    const feed = document.querySelector('#chat-log')
    bindOptions(feed)
    feed.onclick = chooseReaction
    feed.onscroll = markRead
    feed.scrollTop = feed.scrollHeight
    markRead()
    refresh()
  }

  function openUnread() {
    const id = nextUnread()
    if (id) open(id)
  }
  return { button, open, openUnread, status, isOpen, current, refresh, canWrite }
}
