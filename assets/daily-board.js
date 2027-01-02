import { icon } from '../icons.js'
import { randomName } from './fun.js'
import { challengeId, challengeRequest, linkFor } from './challenges.js'

// Only solved puzzles earn a place. Equal scores share it, including first.
export function rankedFriends(entries) {
  const score = e => e.state === 'won' ? e.attempts : e.state === 'playing' ? 11 : 12
  const sorted = [...entries].sort((a,b) => score(a) - score(b))
  let rank
  return sorted.map((e,i) => {
    if (!i || score(e) !== score(sorted[i-1])) rank = i + 1
    return {...e,rank:e.state === 'won' ? rank : null}
  })
}

// No daily tokens, room IDs, scores or nicknames are ever included in an invitation.
export function createDailyBoard({backend,t,esc,btn,avatar,read,save,dialog,modal,dismiss,share,shortDate}) {
  const heading = () => t('Friends today','Η παρέα σήμερα')
  const boardKey = 'friendsBoard'
  const remembered = () => challengeId(read(boardKey)) ? read(boardKey) : ''
  const invitation = id => linkFor(location.href,'board',id)

  function scores(board) {
    return rankedFriends(board.entries).map(e => {
      const result = e.state === 'playing' ? t('Playing','Παίζει') : e.state === 'lost' ? t('Unsolved','Δεν το βρήκε')
        : e.attempts === 1 ? t('1 guess','1 προσπάθεια') : t(`${e.attempts} guesses`,`${e.attempts} προσπάθειες`)
      const score = e.state === 'won' ? `<span class="friends-compact">${e.attempts}<small> / 10</small></span>` : ''
      return `<li class="friend-score${e.me ? ' is-me' : ''}${e.rank === 1 ? ' leading' : ''}">
        <span class="friend-rank">${e.rank === 1 ? icon('crown',19) : e.rank || '–'}</span>
        ${avatar(e.name,e.avatar)}
        <div><bdi>${esc(e.name)}</bdi>${e.me ? `<small>${t('You','Εσύ')}</small>` : ''}</div>
        <span aria-label="${result}">${score}<span>${result}</span></span></li>`
    }).join('')
  }

  function open({token,id:day}, name, face, finished) {
    // Keep an incoming invitation active even if someone closes the panel
    // to play first and only opts in after finishing.
    const invite = new URL(location.href).searchParams.get('board')
    let id = challengeId(invite) ? invite : remembered()
    let last, busy = false, timer
    const request = (action,extra) => challengeRequest(backend,{action,token,...(id ? {id} : {}),...extra})
    const boardTitle = icon('cup',23) + heading()
    modal(boardTitle, `<section class="friend-board">
      <div class="friend-day">${t('Daily challenge','Γρίφος ημέρας')} · ${shortDate(day)}</div>
      <div class="friend-panel"></div><p role="status" class="friend-notice"></p></section>`)
    const root = dialog.querySelector('.friend-board')
    const panel = root.querySelector('.friend-panel')
    const notice = root.querySelector('.friend-notice')
    const visible = () => dialog.open && root.isConnected
    const play = () => finished ? t('See my result','Δες το σκορ μου') : t('Play','Παίξε')
    function remember(value) {
      id = value
      save(boardKey,id)
      history.replaceState(null,'',id ? invitation(id) : linkFor(location.href,'daily'))
    }
    function joinForm(count) {
      const nickname = name || randomName(t,[])
      panel.innerHTML = `<div class="friend-welcome">
          <div class="friend-emblem">${icon('users',32)}</div>
          <strong>${id ? t('Join your friends','Μπες στην παρέα') : t('Start a leaderboard','Φτιάξε πίνακα παρέας')}</strong>
          <p>${t('Same puzzle, any time today. Fewest guesses wins.',
            'Ίδιος γρίφος για όλους. Κερδίζει όποιος τον λύσει με τις λιγότερες προσπάθειες.')}</p>
          </div>
          <form id="friend-entry" autocomplete="off">
          <label for="friend-name">${t('Nickname','Ψευδώνυμο')}<span>${count} / 32</span></label>
          <div class="row">${avatar(nickname,face)}
            <input id="friend-name" required maxlength="20" value="${esc(nickname)}">
            <button type="button" class="tool" data-board="dice" aria-label="${t('Random name','Τυχαίο όνομα')}">${icon('dice')}</button>
          </div>
          <small>${t('Others joining this link see your nickname, avatar and today’s result.',
            'Όσοι μπουν με το link βλέπουν το ψευδώνυμο, το avatar και το σημερινό σκορ σου.')}</small>
          <button type="submit" class="big gold" data-board="join">${icon('users')}${id ?
            t('Join for today','Συμμετοχή για σήμερα') : t('Create & join','Φτιάξε την παρέα')}</button></form>
          ${btn('close',finished ? play() : t('Play on my own','Παίξε χωρίς παρέα'),'plain')}`
      const input = panel.querySelector('#friend-name')
      panel.querySelector('[data-board=dice]').onclick = () => { input.value = randomName(t,[input.value]) }
      input.form.onsubmit = event => {
        event.preventDefault()
        if (!input.value.trim()) return input.focus()
        update(id ? 'boardJoin' : 'boardCreate',{name:input.value.trim(),avatar:face})
      }
    }

    function show(board) {
      if (!board.joined) {
        joinForm(board.count)
        return
      }
      remember(board.id)
      panel.innerHTML = `<div class="line friend-count">
          <b>${icon('users',18)}<span></span> / 32</b>
          <button type="button" class="mini" data-board="refresh">${icon('replay',16)}${t('Refresh','Ανανέωση')}</button>
        </div><ol class="friend-ranks" aria-live="polite"></ol>
        <small>${t('Fewest guesses wins. Use the same link tomorrow. Join again each day.',
          'Κερδίζει όποιος κάνει τις λιγότερες προσπάθειες. Αύριο ξαναμπαίνετε με το ίδιο link.')}</small>
        <button type="button" class="big gold" data-board="invite">${icon('share')}${t('Invite friends','Πρόσκληση φίλων')}</button>
        ${btn('close',icon(finished ? 'cup' : 'play',17)+play(),'big navy')}
        <details><summary>${t('Board options','Επιλογές πίνακα')}</summary>
          <small>${t('The link expires after 30 days without a join. Leaving removes your entry for today and keeps your puzzle progress.',
            'Το link λήγει μετά από 30 μέρες χωρίς συμμετοχή. Η αποχώρηση αφαιρεί τη σημερινή εγγραφή σου και διατηρεί την πρόοδό σου.')}</small>
          <button type="button" class="plain" data-board="leave">${t('Leave board','Αποχώρηση από τον πίνακα')}</button></details>`
      panel.querySelector('[data-board=refresh]').onclick = () => update('board')
      panel.querySelector('[data-board=invite]').onclick = () => share({
        text:t('Crack the Code · Join our daily leaderboard! Can you solve it in fewer guesses?',
          'Crack the Code · Έλα στον ημερήσιο πίνακα της παρέας! Σε πόσες προσπάθειες θα το βρεις;'),
        url:invitation(board.id),
      })
      panel.querySelector('[data-board=leave]').onclick = () => update('boardLeave')
    }

    function retry() {
      panel.innerHTML = `<button type="button" class="mini" data-board="retry">${icon('replay',16)}${t('Retry','Ξανά')}</button>`
      panel.querySelector('[data-board=retry]').onclick = () => update('board')
    }
    const until = Date.now() + 10 * 60 * 1000
    function schedule() {
      clearTimeout(timer)
      if (Date.now() >= until) return
      timer = setTimeout(() => {
        if (visible()) {
          if (document.hidden) schedule()
          else update('board')
        }
      },15000)
    }

    async function update(action, extra) {
      if (busy) return
      busy = true
      clearTimeout(timer)
      const pending = panel.querySelector('[data-board=join], [data-board=refresh], [data-board=retry]')
      if (pending) pending.disabled = true
      if (action !== 'board' || !last) notice.textContent = t('Opening…','Άνοιγμα…')
      try {
        const board = await request(action,extra)
        if (!visible()) return
        if (action === 'boardLeave') {
          remember('')
          dismiss()
          return
        }
        notice.textContent = ''
        if (!last || board.joined !== last.joined) show(board)
        if (board.joined) {
          panel.querySelector('.friend-count span').textContent = board.count
          if (JSON.stringify(last?.entries) !== JSON.stringify(board.entries)) {
            panel.querySelector('.friend-ranks').innerHTML = scores(board)
          }
          schedule()
        }
        last = board
      } catch (error) {
        if (!visible()) return
        const problems = {
          expired:t('That board has expired. Start a new group.', 'Ο πίνακας έληξε. Φτιάξε νέα παρέα.'),
          nameTaken:t('That nickname is taken. Try another.', 'Το ψευδώνυμο χρησιμοποιείται. Δοκίμασε άλλο.'),
          full:t('All 32 spots are taken today.', 'Οι 32 θέσεις συμπληρώθηκαν για σήμερα.'),
          invalid:t('Choose a nickname of up to 20 characters.', 'Διάλεξε ψευδώνυμο έως 20 χαρακτήρες.'),
          newDay:t('A new day has started. Reopen the daily challenge.', 'Άλλαξε η μέρα. Άνοιξε ξανά τον γρίφο ημέρας.'),
          rateLimit:t('Please try again in a moment.', 'Περίμενε λίγο και δοκίμασε ξανά.'),
        }
        notice.textContent = problems[error.message] || t('Connection lost. Try again.', 'Χάθηκε η σύνδεση. Δοκίμασε ξανά.')
        if (error.message === 'expired') {
          if (id === remembered()) remember('')
          id = ''
          last = null
          joinForm(0)
        } else if (error.message === 'newDay') {
          panel.innerHTML = `<button type="button" class="big gold" data-board="today">${t('Open today’s puzzle','Άνοιξε τον νέο γρίφο')}</button>`
          panel.querySelector('[data-board=today]').onclick = () => location.reload()
        }
        else if (!last && action === 'board') retry()
        else if (last?.joined && action === 'board') schedule()
      } finally {
        if (pending) pending.disabled = false
        busy = false
      }
    }
    if (id) update('board')
    else joinForm(0)
  }
  return {open}
}
