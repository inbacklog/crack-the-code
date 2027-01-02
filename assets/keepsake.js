import { avatarArt, avatarEmoji, avatarIndex } from './avatars.js'
import { funAwards, nightRows } from './night.js'
import { city } from '../icons.js'

// Project the public photo before loading artwork. A later rematch, rename or
// language change cannot alter an export in progress.
function snapshot(view, t) {
  if (view.phase !== 'ended' || view.waiting || view.arrivedAfterGame) throw new Error('Photo unavailable')
  const players = view.players.filter(p => !p.spectator && !p.waiting && !p.arrivedAfterGame)
  if (players.length < 2 || players.length > 32) throw new Error('Photo unavailable')
  const [lead, ...honors] = nightRows(players, t)
  const tour = view.tournament
  let title = lead?.title
  let winners = lead?.people || []
  if (tour?.finished && !tour.cancelled) {
    winners = players.filter(p => tour.leaders.includes(p.id))
    title = t('Tournament champions', 'Πρωταθλητές τουρνουά')
    if (winners.length === 1) title = t('Tournament champion', 'Πρωταθλητής τουρνουά')
  } else if (view.champions?.length && view.settings.target > 1) {
    winners = players.filter(p => view.champions.includes(p.id))
    title = winners.length === 1 ? t('Series champion', 'Πρωταθλητής σειράς')
      : t('Series champions', 'Πρωταθλητές σειράς')
  }
  const champions = winners.map(p => p.name)
  const faces = players.map(p => ({
    name: p.name, avatar: avatarIndex(p.name, p.avatar), crowned: champions.includes(p.name)
  }))
  const funny = funAwards({
    players, phase: view.phase, winners: view.winners, limit: view.limit,
    settings: { length: view.settings.length }, dealerWin: view.dealerWin,
    tournament: { replay: tour?.replay }
  }, t)
  // Keep the photo compact. Fill an empty award spot with a night highlight.
  const extra = honors.find(row => row.people.length <= 3 &&
    !funny.some(a => a.title.endsWith(row.title)))
  if (funny.length < 2 && extra) funny.push(extra)
  const date = view.startedAt + view.elapsed
  const day = Number.isFinite(date) && date > 0
    ? new Date(date).toLocaleDateString(t('en-GB', 'el-GR'), {day:'numeric', month:'short', year:'numeric'})
    : ''
  const crew = t('The whole crew', 'Όλη η παρέα')
  return {
    heading: t('Game night', 'Η βραδιά μας'),
    subtitle: [day, players.length + t(' players', ' παίκτες')].filter(Boolean).join('   ·   '),
    faces, champions, crew, title: champions.length ? title : crew,
    awards: funny.map(a => ({ title: a.title, names: a.people.map(p => p.name) }))
  }
}

export function keepsakeText(view, t) {
  const {heading, subtitle, faces, champions, title, awards} = snapshot(view, t)
  return [
    'Crack the Code · ' + heading, subtitle, faces.map(p => p.name).join(' · '),
    champions.length ? '👑 ' + title + ' · ' + champions.join(', ') : '',
    ...awards.map(a => a.title + ' · ' + a.names.join(', '))
  ].filter(Boolean).join('\n')
}

function image(src) {
  return new Promise(resolve => {
    const img = new Image()
    img.onload = () => resolve(img)
    img.onerror = () => resolve(null)
    img.src = src
  })
}

// Input is local SVG geometry only. Nicknames are always painted as plain text.
function svg(markup, width, height = width) {
  const sized = markup.replace(' width="100%" height="100%"', '')
    .replace('<svg', `<svg width="${width}" height="${height}"`)
  return image('data:image/svg+xml;charset=utf-8,' + encodeURIComponent(sized))
}

const ink = '#1e163e', paper = '#fff4dd', gold = '#ffcf46', mint = '#79f5dd'
const font = size => `900 ${size}px Nunito, Manrope, sans-serif`

export async function keepsakeImage(view, t) {
  const {heading, subtitle, faces, champions, crew, title, awards} = snapshot(view, t)
  const count = faces.length
  const columns = count <= 3 ? count : count === 4 ? 2 : count <= 6 || count === 9 ? 3 : 4
  const rows = Math.ceil(count / columns)
  const size = rows === 1 ? (count === 2 ? 270 : 220) : rows === 2 ? (columns === 2 ? 200 : 158) : rows < 5 ? 132 : 108
  // Every row can have both a crown and a two-line nickname, including ties.
  const crownScale = Math.min(1.34, size / 164)
  const crownRoom = Math.ceil(63 * crownScale)
  const pitch = size + crownRoom + 99
  const photoHeight = rows * pitch + (rows === 1 ? 104 : 50)
  const portraits = new Map()
  const [logo, skyline] = await Promise.all([
    image(new URL('./heist.webp', import.meta.url).href),
    svg(city(), 944, 500),
    document.fonts?.load(font(48), 'Crack').catch(() => {}),
    document.fonts?.load('800 40px Manrope', 'Α').catch(() => {}),
    ...Array.from(new Set(faces.map(p => p.avatar)), async index => {
      const art = avatarArt(index)
      if (art) portraits.set(index, await svg(art, size * 2))
    })
  ])
  const canvas = document.createElement('canvas')
  canvas.width = 1080
  const ctx = canvas.getContext('2d')
  // Measure full nicknames. No tie can push an award off the page.
  const small = count > 16
  const awardSize = small ? 30 : 38
  ctx.font = font(awardSize)
  for (const award of awards) {
    award.lines = []
    const names = count > 4 && award.names.length === count ? [crew] : award.names
    for (const name of names) {
      const line = award.lines.at(-1)
      const joined = line + '   ·   ' + name
      if (line && ctx.measureText(joined).width <= 920) award.lines[award.lines.length - 1] = joined
      else award.lines.push(name)
    }
    award.height = 101 + award.lines.length * (awardSize + 9)
  }
  const photoTop = 296
  const photoBottom = photoTop + photoHeight
  const captionHeight = champions.length && champions.length <= 2 ? 137 : 92
  const footer = photoBottom + captionHeight + 20
  canvas.height = footer + awards.reduce((h, a) => h + a.height, 0) + 52
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.lineJoin = 'round'
  function write(value, x, y, px, fill, max) {
    ctx.font = font(px)
    const width = ctx.measureText(value).width
    if (width > max) ctx.font = font(Math.max(24, Math.floor(px * max / width)))
    ctx.fillStyle = fill
    ctx.fillText(value, x, y, max)
  }
  function rect(x,y,w,h,fill,r = 0) {
    ctx.beginPath()
    ctx.roundRect(x,y,w,h,r)
    ctx.fillStyle = fill
    ctx.fill()
  }
  function dot(x,y,r,fill) {
    ctx.beginPath()
    ctx.arc(x,y,r,0,Math.PI * 2)
    ctx.fillStyle = fill
    ctx.fill()
  }
  function spark(x,y,r,fill) {
    ctx.save()
    ctx.translate(x,y)
    ctx.scale(r,r)
    ctx.fillStyle = fill
    ctx.fill(new Path2D('M0-1Q.1-.1.8 0Q.1.1 0 1Q-.1.1-.8 0Q-.1-.1 0-1'))
    ctx.restore()
  }
  function wash(top, height, colors) {
    const gradient = ctx.createLinearGradient(0,top,0,top+height)
    colors.forEach((c,i) => gradient.addColorStop(i / (colors.length-1), c))
    return gradient
  }
  function crown(x,y) {
    ctx.save()
    ctx.translate(x,y)
    ctx.rotate(-.13)
    ctx.scale(crownScale,crownScale)
    ctx.lineWidth = 9
    ctx.strokeStyle = ink
    ctx.fillStyle = gold
    const shape = new Path2D('M-42 6L-53-37L-21-19L0-56L21-19L53-37L42 6Z')
    ctx.stroke(shape)
    ctx.fill(shape)
    for (const [px,py] of [[-53,-37],[0,-56],[53,-37]]) dot(px,py,7,'#fff5b4')
    dot(0,-15,8,'#ec3979')
    ctx.restore()
  }

  // Navy album, lettering, and gold flecks.
  rect(0,0,1080,canvas.height,wash(0,canvas.height,['#272155','#100f30','#231748']))
  for (let i = 1; i < 92; i++) dot((i*177)%1080, (i*149)%canvas.height, 1 + i%3, '#d2c4ff55')
  if (logo) ctx.drawImage(logo,69,18,235,235)
  else write('Crack the Code',195,128,40,gold,250)
  write(heading,667,107,81,gold,649)
  write(subtitle,667,190,36,paper,642)
  spark(329,76,19,mint)
  spark(981,154,26,'#fff29a')
  spark(938,53,14,'#ff99c1')

  // Instant-print frame with a skyline and two strips of striped tape.
  rect(44,photoTop-10,992,photoHeight+captionHeight+29,'#080924a8',14)
  rect(44,photoTop-24,992,photoHeight+captionHeight+24,paper,14)
  rect(68,photoTop,944,photoHeight,wash(photoTop,photoHeight,
    ['#171945','#433079','#693e98','#f89180']))
  const horizon = Math.min(photoHeight,500)
  if (skyline) ctx.drawImage(skyline,68,photoBottom-horizon,944,horizon)
  for (const side of [-1,1]) {
    ctx.save()
    ctx.translate(540 + side * 419,photoTop-13)
    ctx.rotate(side*.36)
    rect(-91,-21,182,42,'#ffda79eb',2)
    for (let j=-80;j<85;j+=22) rect(j,-21,7,42,'#fff8b862')
    ctx.restore()
    spark(540+side*421,photoTop+81,18,'#fff0aa')
    spark(540+side*373,photoTop+45,10,'#ffc5df')
  }

  const segmenter = typeof Intl.Segmenter === 'function' && new Intl.Segmenter()
  const cell = 900 / columns
  const radius = size / 2
  faces.forEach(({name,avatar,crowned},i) => {
    const row = Math.floor(i/columns)
    const across = Math.min(count-row*columns, columns)
    const x = 540 + (i%columns-(across-1)/2)*cell
    const y = photoTop + (photoHeight-rows*pitch)/2 + pitch*row + radius + crownRoom
    const color = crowned ? gold : paper
    dot(x,y+3,radius+12,ink)
    dot(x,y,radius+8,color)
    const portrait = portraits.get(avatar)
    if (portrait) ctx.drawImage(portrait,x-radius,y-radius,size,size)
    else {
      dot(x,y,radius,`hsl(${avatar*41%360} 80% 74%)`)
      write(avatarEmoji[avatar] || Array.from(name)[0],x,y+size*.045,size*.65,ink,size*.89)
    }
    if (crowned) crown(x,y-radius+3)
    const width = cell - 30
    const px = columns === 2 ? 42 : small ? 29 : 34
    const top = y+radius+26
    ctx.font = font(26)
    const chars = segmenter && ctx.measureText(name).width > width
      ? Array.from(segmenter.segment(name), part => part.segment) : []
    const mid = Math.ceil(chars.length/2)
    const lines = chars.length > 1 ? [chars.slice(0,mid).join(''),chars.slice(mid).join('')] : [name]
    rect(x-cell/2+5,top-13,cell-10,lines.length === 1 ? px+19 : 70,'#181033e8',18)
    lines.forEach((line,j) => write(line,x,top+(lines.length === 1 ? px/2-2 : 8+29*j),
      lines.length === 1 ? px : 27,color,width))
  })

  write(title,540,photoBottom+45,39,ink,912)
  if (champions.length && champions.length <= 2) {
    write(champions.join('  ·  '),540,photoBottom+96,48,'#7131ad',917)
  }
  let y = footer
  awards.forEach((award,i) => {
    const accent = i ? '#ffa6cb' : mint
    if (i) rect(168,y,744,2,'#b3a5f14d')
    write(award.title,540,y+55,43,accent,828)
    for (const x of [100,980]) spark(x,y+55,18,accent)
    award.lines.forEach((line,j) => write(line,540,y+109+j*(awardSize+9),awardSize,paper,920))
    y += award.height
  })
  return new Promise((resolve,reject) => canvas.toBlob(
    blob => blob ? resolve(blob) : reject(new Error('PNG unavailable')), 'image/png'))
}
