// Public and private conversations stay in memory in this tab only.
// Each thread owns its draft. There is no route from a private draft to room chat.
const limit = 60
const bubble = `<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor"
  stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
  <path d="M7 3h10q5 0 5 5v5q0 5-5 5h-6l-6 4v-4.3Q2 17 2 13V8q0-5 5-5Z"/>
  <path d="M7.5 10.5v.1M12 10.5v.1M16.5 10.5v.1"/></svg>`

export function createChat({ net, t, esc, modal, avatar, icon }) {
  const threads = new Map()
  const room = ''
  let pending, timeout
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
  const nextUnread = () => Array.from(threads).find(([id, state]) => id && state.unread)?.[0]
  function thread(id) {
    if (!threads.has(id)) threads.set(id, { messages:[], unread:0, draft:'', failure:'', muted:false })
    return threads.get(id)
  }

  const count = () => Math.min(thread(room).unread, 99) + (thread(room).unread > 99 ? '+' : '')
  const label = () => thread(room).unread ? title() + t(', unread messages ', ', αδιάβαστα μηνύματα ') + count() : title()
  const alertLabel = () => t('Read private message', 'Διάβασε προσωπικό μήνυμα')
  function button() {
    return `<button type="button" class="tool chat-trigger" data-act="chat" aria-haspopup="dialog"
      aria-controls="modal" aria-expanded="${current() === room}"
      title="${esc(title())}" aria-label="${esc(label())}">${bubble}<span aria-hidden="true"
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
    const alert = document.querySelector('.whisper-alert')
    if (alert) alert.hidden = !nextUnread()
  }
  function markRead() {
    if (!document.hidden && isOpen()) {
      thread(current()).unread = 0
      updateUnread()
    }
  }
  document.addEventListener('visibilitychange', markRead)

  function row({ id, name, avatar: face, text, at }) {
    const mine = id === net.view?.me
    const when = new Date(at).toLocaleTimeString(t('en-GB', 'el-GR'), {hour: '2-digit', minute: '2-digit'})
    return `<div class="chat-message${mine ? ' mine' : ''}">${avatar(name, face)}
      <div class="chat-bubble">
        <div><bdi>${mine ? t('You', 'Εσύ') : esc(name)}</bdi><time>${esc(when)}</time></div>
        <span dir="auto">${esc(text)}</span>
      </div></div>`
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
    if (!mine && (!feed || document.hidden)) {
      state.unread++
      updateUnread()
    }
    if (!feed) return
    const follow = mine || feed.scrollHeight - feed.scrollTop - feed.clientHeight < 28
    feed.querySelector('.chat-empty')?.remove()
    feed.insertAdjacentHTML('beforeend', row(message))
    if (feed.childElementCount > limit) feed.firstElementChild.remove()
    if (follow) feed.scrollTop = feed.scrollHeight
  }

  // Keep history through a temporary reconnect, but discard it on exit or a
  // permanent seat removal. A new player with the same nickname has a new ID.
  function refresh() {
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
      pending = null
      threads.clear()
      document.querySelector('#room-chat')?.remove()
    } else if (pending && state !== 'connected') net.onChatError('network')
    else updateForm()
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
      ${info}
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
      <div class="chat-feedback"><span id="chat-status" role="status"></span><span id="chat-count"></span></div>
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
