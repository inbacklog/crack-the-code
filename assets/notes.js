import { icon } from '../icons.js'
import { pictures, pictureName, picture } from './pictures.js'

// Keep separate scratchpads for players sharing a device. Nothing leaves the
// tab, and starting a new game drops the previous game's notes for all seats.
const seats = new Map()
let game

export function clearNotes() {
  seats.clear()
  game = undefined
}

export function snapshotNotes(view) {
  const pad = game === view.game && seats.get(view.me)
  if (!pad || !pad.marks.some(row => row.size)) return
  return { active: pad.active, marks: pad.marks.map(row => [...row].join('')) }
}

export function restoreNotes(view, saved) {
  const { length } = view.settings
  if (!Number.isInteger(saved?.active) || saved.active < 0 || saved.active >= length ||
      !Array.isArray(saved.marks) || saved.marks.length !== length ||
      !saved.marks.every(row => typeof row === 'string' && [...row].every(c => view.choices.includes(c)))) return
  game = view.game
  seats.set(view.me, { active: saved.active, marks: saved.marks.map(row => new Set(row)) })
}

export function openNotes(container, view, t, onChange) {
  const { me, choices, settings: { length, pool } } = view
  const visual = pictures(pool)
  const name = key => visual ? pictureName(pool, key, t) : key
  if (game !== view.game) {
    clearNotes()
    game = view.game
  }
  if (!seats.has(me)) {
    seats.set(me, { active: 0, marks: Array.from({ length }, () => new Set()) })
  }
  const pad = seats.get(me)
  const symbols = [...choices]
  const positionName = i => t('Position ', 'Θέση ') + (i + 1)
  const panel = document.createElement('div')
  panel.className = 'scratchpad'
  panel.innerHTML = `
    <p>${t('Choose a position, then tap possible characters. Tap again to unmark.',
      'Διάλεξε θέση και σημείωσε πιθανούς χαρακτήρες. Πάτα ξανά για να τους αφαιρέσεις.')}</p>
    <div class="note-positions" role="group" aria-label="${t('Positions', 'Θέσεις')}"></div>
    <div class="line note-actions">
      <strong aria-live="polite"></strong>
      <button type="button" class="mini note-clear">${icon('clear', 16)}${t('Clear position', 'Σβήσε τη θέση')}</button>
    </div>
    <div class="note-keys" role="group"></div>
    <small>${icon('lock', 16)}${onChange
      ? t('Private to this tab. Refreshing keeps your notes until you leave or the game ends.',
        'Μόνο σε αυτή την καρτέλα. Οι σημειώσεις μένουν μετά την ανανέωση, μέχρι να φύγεις ή να λήξει η παρτίδα.')
      : t('Private to this tab until you refresh or start a new game.',
        'Μόνο σε αυτή την καρτέλα μέχρι την ανανέωση ή την επόμενη παρτίδα.')}</small>`
  const positions = panel.querySelector('.note-positions')
  const keys = panel.querySelector('.note-keys')
  const heading = panel.querySelector('strong')
  const clear = panel.querySelector('.note-clear')
  positions.style.setProperty('--note-cols', length > 5 ? Math.ceil(length / 2) : length)

  const tabs = pad.marks.map((_, i) => {
    const button = document.createElement('button')
    button.type = 'button'
    button.dataset.notePosition = i + 1
    button.innerHTML = `<span>${i + 1}</span><b dir="ltr"></b>`
    button.onclick = () => {
      pad.active = i
      update()
    }
    positions.append(button)
    return button
  })
  const buttons = symbols.map(symbol => {
    const button = document.createElement('button')
    button.type = 'button'
    button.dataset.noteKey = symbol
    if (visual) {
      button.innerHTML = picture(pool, symbol)
      button.setAttribute('aria-label', name(symbol))
      button.title = name(symbol)
    } else button.textContent = symbol
    button.onclick = () => {
      const marks = pad.marks[pad.active]
      if (marks.has(symbol)) marks.delete(symbol)
      else marks.add(symbol)
      update()
    }
    keys.append(button)
    return button
  })
  clear.onclick = () => {
    pad.marks[pad.active].clear()
    update()
    tabs[pad.active].focus()
  }

  function update() {
    tabs.forEach((tab, i) => {
      const selected = symbols.filter(symbol => pad.marks[i].has(symbol))
      const preview = selected.length > 3 ? `×${selected.length}` : selected.join('') || '–'
      if (visual && selected.length && selected.length <= 3) {
        tab.lastElementChild.innerHTML = selected.map(key => picture(pool,key)).join('')
      } else tab.lastElementChild.textContent = preview
      tab.setAttribute('aria-label', [positionName(i), ...selected.map(name)].join(', '))
      tab.setAttribute('aria-pressed', i === pad.active)
    })
    const marks = pad.marks[pad.active]
    heading.textContent = positionName(pad.active)
    keys.setAttribute('aria-label', heading.textContent)
    clear.disabled = !marks.size
    buttons.forEach((button, i) => button.setAttribute('aria-pressed', marks.has(symbols[i])))
    onChange?.()
  }
  update()
  container.replaceChildren(panel)
  // Don't leave a previous player's marked characters in a closed dialog.
  container.closest('dialog')?.addEventListener('close', () => panel.remove(), { once: true })
}
