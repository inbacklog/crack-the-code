// Only messages received in this room in this tab. The server echoes accepted
// messages to everyone, including the sender. Never replay a send on reconnect.
const limit = 60
const bubble = `<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor"
  stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
  <path d="M7 3h10q5 0 5 5v5q0 5-5 5h-6l-6 4v-4.3Q2 17 2 13V8q0-5 5-5Z"/>
  <path d="M7.5 10.5v.1M12 10.5v.1M16.5 10.5v.1"/></svg>`

export function createChat({ net, t, esc, modal, avatar, icon }) {
  const messages = []
  let unread = 0, draft = '', pending = '', failure = '', timeout
  const title = () => t('Room chat', 'Συνομιλία δωματίου')
  const log = () => document.querySelector('#modal[open] #chat-log')
  const isOpen = () => !!log()
  const label = () => unread ? title() + t(', unread messages ', ', αδιάβαστα μηνύματα ') + unread : title()
  const count = () => unread > 99 ? '99+' : unread || ''

  function button() {
    return `<button type="button" class="tool chat-trigger" data-act="chat" aria-haspopup="dialog"
      aria-controls="modal" aria-expanded="${isOpen()}"
      title="${esc(title())}" aria-label="${esc(label())}">${bubble}<span aria-hidden="true"
      class="chat-unread">${count()}</span></button>`
  }

  function updateUnread(value) {
    unread = value
    for (const trigger of document.querySelectorAll('.chat-trigger')) {
      trigger.querySelector('.chat-unread').textContent = count()
      trigger.setAttribute('aria-label', label())
    }
  }
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden && log()) updateUnread(0)
  })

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
    if (!log()) return
    const connected = net.status === 'connected'
    const status = document.querySelector('#chat-status')
    const problems = {
      rateLimit: t('Wait a second and try again.', 'Περίμενε λίγο και δοκίμασε ξανά.'),
      badChat: t('Use plain text or emoji, up to 240 characters.', 'Γράψε έως 240 χαρακτήρες με κείμενο ή emoji.'),
      network: t('Delivery not confirmed. Check before resending.', 'Η αποστολή δεν επιβεβαιώθηκε. Έλεγξε πριν το ξαναστείλεις.'),
    }
    status.textContent = !connected ? t('Reconnecting…', 'Επανασύνδεση…')
      : !net.chatSupported ? t('Chat unavailable in this room.', 'Η συνομιλία δεν είναι διαθέσιμη σε αυτό το δωμάτιο.')
      : problems[failure] || (pending ? t('Sending…', 'Αποστολή…') : '')
    document.querySelector('#chat-send').disabled = !connected || !net.chatSupported || !!pending || !draft.trim()
    document.querySelector('#chat-count').textContent = draft.length > 200 ? draft.length + '/240' : ''
  }

  net.onChatError = code => {
    clearTimeout(timeout)
    pending = ''
    failure = code
    updateForm()
  }

  net.onChat = message => {
    const mine = message.id === net.view?.me
    const feed = log()
    if (mine && pending) {
      clearTimeout(timeout)
      if (draft === pending) {
        draft = ''
        if (feed) document.querySelector('#chat-input').value = ''
      }
      pending = failure = ''
      updateForm()
    }
    messages.push(message)
    if (messages.length > limit) messages.shift()
    if (!mine && (!feed || document.hidden)) updateUnread(unread + 1)
    if (!feed) return
    const follow = mine || feed.scrollHeight - feed.scrollTop - feed.clientHeight < 28
    feed.querySelector('.chat-empty')?.remove()
    feed.insertAdjacentHTML('beforeend', row(message))
    if (feed.childElementCount > limit) feed.firstElementChild.remove()
    if (follow) feed.scrollTop = feed.scrollHeight
  }

  function status(state) {
    if (state === 'closed') {
      clearTimeout(timeout)
      messages.length = 0
      draft = pending = failure = ''
      updateUnread(0)
      document.querySelector('#room-chat')?.remove()
    } else if (pending && state !== 'connected') net.onChatError('network')
    else updateForm()
  }

  function open() {
    const hint = t('Write a message…', 'Γράψε ένα μήνυμα…')
    const send = t('Send message', 'Αποστολή μηνύματος')
    modal(title(), `<section id="room-chat">
      <div class="chat-info">${icon('users', 18)}${t('Everyone in the room can read this chat.', 'Όλοι στο δωμάτιο βλέπουν τα μηνύματα.')}</div>
      <div id="chat-log" role="log" tabindex="0" aria-label="${t('Messages', 'Μηνύματα')}">
        ${messages.length ? messages.map(row).join('') : `<div class="chat-empty">${bubble}
          <strong>${t('Say hello!', 'Πες ένα γεια στην παρέα!')}</strong>
          ${t('Messages disappear when you leave or reload.', 'Τα μηνύματα χάνονται με την έξοδο ή την ανανέωση.')}</div>`}
      </div>
      <form autocomplete="off">
        <input id="chat-input" type="text" maxlength="240" enterkeyhint="send" dir="auto"
          placeholder="${hint}" aria-label="${hint}" aria-describedby="chat-status">
        <button id="chat-send" type="submit" aria-label="${send}" title="${send}">${icon('enter', 24)}</button>
      </form>
      <div class="chat-feedback"><span id="chat-status" role="status"></span><span id="chat-count"></span></div>
    </section>`)
    const input = document.querySelector('#chat-input')
    input.value = draft
    input.oninput = () => {
      draft = input.value
      failure = ''
      updateForm()
    }
    input.form.onsubmit = event => {
      event.preventDefault()
      if (pending || !draft.trim()) return
      pending = draft
      failure = ''
      if (!net.chat(pending)) return
      timeout = setTimeout(() => net.onChatError('network'), 12000)
      updateForm()
    }
    const feed = log()
    feed.scrollTop = feed.scrollHeight
    updateUnread(0)
    updateForm()
  }

  return { button, open, status, isOpen }
}
