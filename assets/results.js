import { avatarArt, avatarEmoji, avatarIndex } from './avatars.js'
import { city } from '../icons.js'

// Draw only public standings and local artwork. No invitations, codes or guesses.
const gold = '#ffcf53'
const white = '#f9f8ff'
const muted = '#c9cdef'

function loadImage(src) {
  return new Promise(resolve => {
    const img = new Image()
    img.onload = () => resolve(img)
    img.onerror = () => resolve(null)
    img.src = src
  })
}

function svg(markup, width, height = width) {
  const sized = markup.replace(' width="100%" height="100%"', '')
    .replace('<svg', `<svg width="${width}" height="${height}"`)
  return loadImage('data:image/svg+xml;charset=utf-8,' + encodeURIComponent(sized))
}

// Project a public scorecard once. Both the text and PNG use the same
// snapshot, even if another player reconnects while the image renders.
export function scoreCard(view, kind, t) {
  const game = kind === 'game'
  const totals = kind === 'totals'
  const tour = kind === 'tournament' && view.tournament
  if ((!totals && view.phase !== 'ended') || (kind === 'tournament' && (!tour || tour.cancelled))) {
    throw new Error('Results unavailable')
  }
  const title = game ? `${t('Game', 'Παρτίδα')} ${view.game}`
    : totals ? t('Night standings', 'Πίνακας βραδιάς')
    : tour ? `${t('Tournament', 'Τουρνουά')} ${tour.index}/${tour.total}`
    : t('Series', 'Σειρά')
  const points = t('Room pts', 'Σύνολο')
  const headers = game ? [t('Tries', 'Φορές'), t('Last', 'Τώρα'), t('Best', 'Ρεκόρ'), points]
    : totals ? [t('Games', 'Παρτίδες'), t('Points', 'Πόντοι')]
    : [tour ? t('Tournament pts', 'Πόντοι τουρνουά') : t('Series wins', 'Νίκες σειράς'), points]
  const ratio = n => n == null ? '–' : n + '/' + view.settings.length
  const rows = []
  for (const p of view.players) {
    if (p.spectator || p.waiting || p.arrivedAfterGame || (tour && !tour.roster.includes(p.id))) continue
    const dealer = p.id === view.dealer
    if (game && !p.rank && !dealer) continue
    const score = totals ? p.points : tour ? tour.scores[p.id] ?? 0 : p.wins
    rows.push({
      name: p.name, avatar: avatarIndex(p.name, p.avatar),
      rank: game ? p.rank : null, highlighted: game && view.winners.includes(p.id),
      values: game ? [dealer ? 'Dealer' : p.attempts, ratio(p.latest), ratio(p.best), p.points]
        : totals ? [p.games, score] : [score, p.points],
    })
  }
  if (game) rows.sort((a, b) => (a.rank ?? 100) - (b.rank ?? 100))
  else {
    const index = totals ? 1 : 0
    rows.sort((a, b) => b.values[index] - a.values[index])
    rows.forEach((row, i) => {
      const score = row.values[index]
      row.rank = i && score === rows[i - 1].values[index] ? rows[i - 1].rank : i + 1
      row.highlighted = row.rank === 1 && score > 0
    })
  }
  const winners = rows.filter(row => row.highlighted)
  const headline = winners.length === 1 ? winners[0].name
    : winners.length ? t('Tie for first', 'Ισοπαλία στην κορυφή') : t('No winner', 'Χωρίς νικητή')
  const outcome = totals ? t('All games', 'Όλες οι παρτίδες')
    : !game ? (tour ? tour.finished : view.champions.length)
      ? t('Final standings', 'Τελική κατάταξη') : t('Standings', 'Κατάταξη')
    : !winners.length ? t('Final results', 'Τελικά αποτελέσματα')
    : view.dealerWin ? t('Dealer wins', 'Νίκη του dealer')
    : winners.length === 1 ? t('Code cracked!', 'Έσπασε τον κωδικό!')
    : t(`${winners.length} winners`, `${winners.length} νικητές`)
  return { title, headline, outcome, headers, rows }
}

export function resultsText(card, night) {
  const lines = night ? night.map(row => `${row.title} · ${row.people.map(p => p.name).join(', ')} · ${row.value}`)
    : [`${card.title} · ${card.outcome}`, card.headers.join(' · '),
      ...card.rows.map(row => `${row.rank ?? '–'}. ${row.name} · ${row.values.join(' · ')}`)]
  return ['Crack the Code', ...lines].join('\n')
}

export async function resultsImage({ title, headline, outcome, headers, rows }, t) {
  const faces = new Map()
  for (const { avatar } of rows) {
    const art = avatarArt(avatar)
    if (art && !faces.has(avatar)) faces.set(avatar, svg(art, 96))
  }
  const [logo, skyline] = await Promise.all([
    loadImage(new URL('./heist.webp', import.meta.url).href),
    svg(city(), 1080, 430),
    document.fonts?.load('900 40px Nunito').catch(() => {}),
    document.fonts?.load('800 40px Manrope', 'Α').catch(() => {}),
    ...Array.from(faces, async ([key, image]) => faces.set(key, await image)),
  ])
  const canvas = document.createElement('canvas')
  const rowHeight = rows.length > 12 ? 94 : 110
  canvas.width = 1080
  canvas.height = 480 + rows.length * rowHeight
  const ctx = canvas.getContext('2d')
  ctx.textBaseline = 'middle'
  function text(value, x, y, size, color, width, align = 'center') {
    ctx.textAlign = align
    ctx.fillStyle = color
    ctx.font = `900 ${size}px Nunito, Manrope, sans-serif`
    const measured = ctx.measureText(value).width
    if (measured > width) {
      const smaller = Math.max(26, Math.floor(size * width / measured))
      ctx.font = `900 ${smaller}px Nunito, Manrope, sans-serif`
    }
    ctx.fillText(value, x, y, width)
  }

  const sky = ctx.createLinearGradient(0, 0, 420, 400)
  sky.addColorStop(0, '#101333')
  sky.addColorStop(.72, '#483079')
  sky.addColorStop(1, '#101333')
  ctx.fillStyle = sky
  ctx.fillRect(0, 0, canvas.width, canvas.height)
  if (skyline) ctx.drawImage(skyline, 0, 0)
  if (logo) ctx.drawImage(logo, 30, 0, 366, 366)
  else text('Crack the Code', 211, 170, 45, gold, 345)

  text(title, 715, 86, 38, '#70efe1', 620)
  text(headline, 715, 181, 78, gold, 620)
  text(outcome, 715, 265, 36, white, 620)

  const nameX = 230
  const game = headers.length === 4
  const columns = game ? [594, 719, 844, 969] : [756, 946]
  const width = i => game ? 113 : i ? 148 : 205
  text('#', 97, 395, 28, muted, 56)
  text(t('Player', 'Παίκτης'), nameX, 395, 31, muted, 290, 'left')
  headers.forEach((label, i) => text(label, columns[i], 395, 30, muted, width(i)))

  rows.forEach((row, i) => {
    const y = 436 + (i + .5) * rowHeight
    const ink = row.highlighted ? '#2e1f4b' : white
    ctx.beginPath()
    ctx.roundRect(40, y - rowHeight / 2 + 3, 1000, rowHeight - 6, 24)
    ctx.fillStyle = row.highlighted ? gold : i % 2 ? '#202448' : '#2c2d5a'
    ctx.fill()
    text(row.rank ?? '–', 97, y, 42, row.highlighted ? ink : muted, 62)
    const face = faces.get(row.avatar)
    if (face) ctx.drawImage(face, 138, y - 34, 68, 68)
    else {
      ctx.beginPath()
      ctx.arc(172, y, 34, 0, Math.PI * 2)
      ctx.fillStyle = `hsl(${row.avatar * 41 % 360} 75% 70%)`
      ctx.fill()
      text(avatarEmoji[row.avatar] || row.name[0], 172, y + 3, 43, ink, 61)
    }
    text(row.name, nameX, y, 40, ink, game ? 286 : 410, 'left')
    row.values.forEach((value, j) => text(value, columns[j], y, value === 'Dealer' ? 30 : 39,
      j === columns.length - 1 && !row.highlighted ? gold : ink, width(j)))
  })
  return new Promise((resolve, reject) => {
    canvas.toBlob(blob => blob ? resolve(blob) : reject(new Error('PNG unavailable')), 'image/png')
  })
}

// The poster receives localized award captions and the winners' public
// nicknames and portraits. It never needs a room or a game object.
export async function nightImage(rows, t) {
  const [lead, ...awards] = rows
  if (!lead?.people.length) throw new Error('No leaders')
  const faces = new Map()
  for (const { people } of rows) {
    for (const p of people) {
      const index = avatarIndex(p.name, p.avatar)
      const art = avatarArt(index)
      if (art && !faces.has(index)) faces.set(index, svg(art, 220))
    }
  }
  const crowded = lead.people.length > 2
  const skyHeight = crowded ? 320 : 570
  const [logo, skyline] = await Promise.all([
    loadImage(new URL('./heist.webp', import.meta.url).href),
    svg(city(), 1080, skyHeight),
    document.fonts?.load('900 40px Nunito').catch(() => {}),
    document.fonts?.load('800 40px Manrope', 'Α').catch(() => {}),
    ...Array.from(faces, async ([key, image]) => faces.set(key, await image)),
  ])
  const gridHeight = people => Math.ceil(people.length / 2) * 92 + 38
  const bandHeight = row => row.people.length > 2 ? 84 + gridHeight(row.people)
    : row.people.length === 2 ? 222 : 174
  const canvas = document.createElement('canvas')
  canvas.width = 1080
  canvas.height = skyHeight + (crowded ? gridHeight(lead.people) : 0)
    + awards.reduce((total, row) => total + bandHeight(row), 0) + 52
  const ctx = canvas.getContext('2d')
  const mint = '#73f2dd'
  ctx.textBaseline = 'middle'
  function write(value, x, y, size, color, width, align = 'center') {
    ctx.textAlign = align
    ctx.fillStyle = color
    ctx.font = `900 ${size}px Nunito, Manrope, sans-serif`
    const measured = ctx.measureText(value).width
    if (measured > width) {
      const fit = Math.max(26, Math.floor(size * width / measured))
      ctx.font = `900 ${fit}px Nunito, Manrope, sans-serif`
    }
    ctx.fillText(value, x, y, width)
  }
  function circle(x, y, radius, color) {
    ctx.fillStyle = color
    ctx.beginPath()
    ctx.arc(x, y, radius, 0, Math.PI * 2)
    ctx.fill()
  }
  function portrait(p, x, y, size, crowned = false) {
    const key = avatarIndex(p.name, p.avatar)
    const art = faces.get(key)
    const r = size / 2
    if (crowned) {
      circle(x, y, r + 12, '#251943')
      circle(x, y, r + 8, gold)
      circle(x, y, r + 3, '#251943')
    }
    if (art) ctx.drawImage(art, x - r, y - r, size, size)
    else {
      circle(x, y, r, `hsl(${key * 41 % 360} 75% 70%)`)
      write(avatarEmoji[key] || Array.from(p.name)[0], x, y + size * .04, size * .63, white, size * .9)
    }
    if (!crowned) return
    ctx.save()
    ctx.translate(x, y - r)
    ctx.scale(size / 190, size / 190)
    ctx.rotate(-.12)
    ctx.lineJoin = 'round'
    ctx.lineWidth = 9
    ctx.strokeStyle = '#28194d'
    ctx.fillStyle = gold
    const crown = new Path2D('M-42 9L-53-37L-21-19L0-56L21-19L53-37L42 9Z')
    ctx.stroke(crown)
    ctx.fill(crown)
    for (const [px, py] of [[-53,-37],[0,-56],[53,-37]]) circle(px, py, 7, '#fff3aa')
    circle(0, -15, 8, '#eb458b')
    ctx.restore()
  }

  const sky = ctx.createLinearGradient(0, 0, 0, skyHeight)
  sky.addColorStop(0, '#111438')
  sky.addColorStop(.82, '#573693')
  sky.addColorStop(1, '#0b0d27')
  ctx.fillStyle = sky
  ctx.fillRect(0, 0, canvas.width, canvas.height)
  if (skyline) ctx.drawImage(skyline, 0, 0)
  const logoSize = crowded ? 250 : 340
  if (logo) ctx.drawImage(logo, 42, (skyHeight - logoSize) / 2, logoSize, logoSize)
  else write('Crack the Code', 42 + logoSize / 2, skyHeight / 2, 44, gold, logoSize)
  const heading = lead.title || t('Player of the night', 'Παίκτης της βραδιάς')
  const center = crowded ? 680 : 710
  write(heading, center, crowded ? 116 : 74, 62, gold, crowded ? 708 : 640)
  if (!crowded) {
    const tie = lead.people.length === 2
    lead.people.forEach((p, index) => {
      const x = tie ? center + (index ? 164 : -164) : center
      portrait(p, x, 279, tie ? 168 : 192, true)
      write(p.name, x, 433, tie ? 50 : 64, white, tie ? 310 : 638)
    })
    for (const [x, y, size] of [[412,216,17], [976,163,13], [1001,322,21], [452,348,12]]) {
      ctx.save()
      ctx.translate(x, y)
      ctx.scale(size, size)
      ctx.fillStyle = '#fff6b8'
      ctx.fill(new Path2D('M0-1Q.1-.1.8 0Q.1.1 0 1Q-.1.1-.8 0Q-.1-.1 0-1'))
      ctx.restore()
    }
  }
  write(lead.value, center, crowded ? 204 : 506, 41, mint, 624)

  // Tied awards expand vertically instead of dropping nicknames or choosing
  // an arbitrary winner. Even five 32-way ties fit a mobile canvas.
  function grid(people, top, crowned = false) {
    people.forEach((p, i) => {
      const x = 95 + (i % 2) * 490
      const y = top + 64 + Math.floor(i / 2) * 92
      portrait(p, x, y, crowned ? 58 : 66, crowned)
      write(p.name, x + 52, y, 35, white, 386, 'left')
    })
  }
  let top = skyHeight
  if (crowded) {
    grid(lead.people, top, true)
    top += gridHeight(lead.people)
  }
  for (const row of awards) {
    const mid = top + bandHeight(row) / 2
    const many = row.people.length > 2
    const accent = { brain: mint, fast: gold, defense: '#bda6ff', lucky: '#ff9ac6' }[row.key] || mint
    ctx.fillStyle = '#393963'
    ctx.fillRect(60, top, 960, 2)
    write(row.title, 64, many ? top + 62 : mid - 24, 42, accent, 430, 'left')
    if (many) {
      write(row.value, 1016, top + 62, 33, muted, 494, 'right')
      grid(row.people, top + 84)
    } else {
      write(row.value, 64, mid + 29, 32, muted, 430, 'left')
      row.people.forEach((p, i) => {
        const y = row.people.length === 1 ? mid : mid + (i ? 45 : -45)
        portrait(p, 562, y, row.people.length === 1 ? 90 : 74)
        write(p.name, 628, y, 43, white, 390, 'left')
      })
    }
    top += bandHeight(row)
  }
  return new Promise((resolve, reject) => {
    canvas.toBlob(blob => blob ? resolve(blob) : reject(new Error('PNG unavailable')), 'image/png')
  })
}
