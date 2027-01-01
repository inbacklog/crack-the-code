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

function standings(view, tournament) {
  const rows = view.players
    .filter(p => !p.spectator && (tournament ? tournament.roster.includes(p.id) : p.rank || p.id === view.dealer))
    .map(p => ({
      name: p.name, avatar: avatarIndex(p.name, p.avatar), rank: p.rank, points: p.points,
      score: tournament ? tournament.scores[p.id] ?? 0 : p.id === view.dealer ? 'Dealer' : p.attempts,
      highlighted: (tournament ? tournament.leaders : view.winners).includes(p.id),
    }))
  if (!tournament) return rows.sort((a, b) => (a.rank ?? 100) - (b.rank ?? 100))
  rows.sort((a, b) => b.score - a.score)
  rows.forEach((row, i) => {
    row.rank = i && row.score === rows[i - 1].score ? rows[i - 1].rank : i + 1
    if (!tournament.finished) row.highlighted = row.rank === 1 && row.score > 0
  })
  return rows
}

export async function resultsImage(view, t) {
  if (view.phase !== 'ended') throw new Error('Results unavailable')
  const tournament = view.tournament?.cancelled ? null : view.tournament
  const rows = standings(view, tournament)
  const winners = rows.filter(row => row.highlighted)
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

  const title = tournament
    ? `${t('Tournament', 'Τουρνουά')} ${tournament.index}/${tournament.total}`
    : `${t('Game', 'Παρτίδα')} ${view.game}`
  const headline = winners.length === 1 ? winners[0].name
    : winners.length ? t('Tie for first', 'Ισοπαλία στην κορυφή') : t('No winner', 'Χωρίς νικητή')
  const outcome = !winners.length ? tournament && !tournament.finished ?
    t('Standings', 'Κατάταξη') : t('Final results', 'Τελικά αποτελέσματα')
    : tournament ? tournament.finished ? t('Tournament final', 'Τελική κατάταξη') : t('In the lead', 'Στην κορυφή')
    : view.dealerWin ? t('Dealer wins', 'Νίκη του dealer')
    : winners.length === 1 ? t('Code cracked!', 'Έσπασε τον κωδικό!')
    : t(`${winners.length} winners`, `${winners.length} νικητές`)
  text(title, 715, 86, 38, '#70efe1', 620)
  text(headline, 715, 181, 78, gold, 620)
  text(outcome, 715, 265, 36, white, 620)

  const nameX = 230, scoreX = 756, pointsX = 946
  const labels = tournament ? t('Tournament pts', 'Πόντοι τουρνουά') : t('Tries', 'Προσπάθειες')
  text('#', 97, 395, 28, muted, 56)
  text(t('Player', 'Παίκτης'), nameX, 395, 31, muted, 350, 'left')
  text(labels, scoreX, 395, 30, muted, 205)
  text(t('Room pts', 'Σύνολο'), pointsX, 395, 30, muted, 150)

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
    text(row.name, nameX, y, 40, ink, 410, 'left')
    text(row.score ?? '–', scoreX, y, row.score === 'Dealer' ? 30 : 39, ink, 170)
    text(row.points, pointsX, y, 42, row.highlighted ? ink : gold, 148)
  })
  return new Promise((resolve, reject) => {
    canvas.toBlob(blob => blob ? resolve(blob) : reject(new Error('PNG unavailable')), 'image/png')
  })
}
