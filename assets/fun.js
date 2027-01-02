import { avatarUnlocked } from './avatars.js'

// Keep every name within the room's 20-character limit, including on mobile.
const names = [
  ['Agent Feta', 'Πράκτορας Φέτα'],
  ['The Suspect', 'Ο Ύποπτος'],
  ['Secret Souvlaki', 'Μυστικό Σουβλάκι'],
  ['Sherlock Fries', 'Σέρλοκ Πατάτας'],
  ['Captain Pickle', 'Καπετάν Αγγούρι'],
  ['Pajama Ninja', 'Νίντζα με Πιτζάμες'],
  ['Disco Duck', 'Πάπια Ντίσκο'],
  ['Sneaky Sneaker', 'Ύποπτη Παντόφλα'],
  ['Professor Popcorn', 'Δόκτωρ Ποπ Κορν'],
  ['The Missing Sock', 'Η Χαμένη Κάλτσα'],
  ['Espresso Spy', 'Κατάσκοπος Φρέντο'],
  ['Lucky Loukoumas', 'Τυχερός Λουκουμάς'],
  ['Pocket Pirate', 'Πειρατής Τσέπης'],
  ['Waffle Wizard', 'Μάγος της Βάφλας'],
  ['Cosmic Pigeon', 'Κοσμικό Περιστέρι'],
  ['Masked Muffin', 'Μάφιν με Μάσκα'],
  ['Chief Tzatziki', 'Αρχηγός Τζατζίκι'],
  ['Stealthy Sloth', 'Κρυφός Βραδύποδας'],
  ['Sir Snoozes', 'Σερ Υπναράς'],
  ['Drama Llama', 'Λάμα με Δράμα'],
  ['Snack Inspector', 'Επιθεωρητής Σνακ'],
  ['Rocket Snail', 'Σαλιγκάρι Πύραυλος'],
  ['Turbo Tortoise', 'Χελώνα Τούρμπο'],
  ['Banana Bandit', 'Ληστής Μπανάνας'],
  ['The Last Donut', 'Το Τελευταίο Ντόνατ'],
  ['Silent Nacho', 'Αθόρυβο Νάτσο'],
  ['Pocket Dragon', 'Δράκος Μινιατούρα'],
  ['The Invisible DJ', 'Ο Αόρατος DJ'],
  ['Plot Twist', 'Η Ανατροπή'],
  ['Spicy Jellyfish', 'Πικάντικη Τσούχτρα'],
  ['Pizza Detective', 'Ντετέκτιβ Πίτσα'],
  ['Cookie Commander', 'Στρατηγός Μπισκότο'],
  ['Double Espresso', 'Διπλός Εσπρέσο'],
  ['Secret Weapon', 'Το Κρυφό Όπλο'],
  ['Queen of Chaos', 'Βασίλισσα του Χάους'],
  ['Suspicious Toast', 'Ύποπτο Τοστ'],
  ['Pharma Llama', 'Λάμα Φαρμακοποιός'],
  ['Sir Llamalot', 'Σερ Λάμαλοτ'],
  ['Sleepy Capybara', 'Καπιμπάρα σε Σιέστα'],
  ['Sushi Sensei', 'Δάσκαλος Σούσι'],
  ['Karaoke Cactus', 'Κάκτος Καραόκε'],
  ['Feta Accompli', 'Φέτα Τετελεσμένη'],
  ['The Gyro Hero', 'Σούπερ Γύρος'],
  ['Count Snackula', 'Κόμης Σνάκουλας'],
  ['Zero Clues', 'Ιδέα Δεν Έχω'],
  ['Nacho Average Spy', 'Κατάσκοπος Νάτσο'],
  ['Operation Baklava', 'Σχέδιο Μπακλαβάς'],
  ['Drama Tomato', 'Ντομάτα με Δράμα'],
  ['Code Croissant', 'Κρουασάν με Κωδικό'],
  ['Sir Guessalot', 'Σερ Μαντέψαλοτ'],
  ['The Last Meatball', 'Ο Τελευταίος Κεφτές'],
  ['Oopsie Daisy', 'Μου Ξέφυγε'],
]

export function randomName(t, used) {
  const taken = new Set(used.map(s => s.trim().normalize().toUpperCase()))
  const choices = names.map(pair => t(...pair)).filter(s => !taken.has(s.toUpperCase()))
  return choices[Math.floor(Math.random() * choices.length)]
}

export function randomFace(count, current, stars = 0, bestStreak = 0, blitzBest = 0) {
  const faces = []
  for (let i = 0; i < count; i++) {
    if (i !== current && avatarUnlocked(i, stars, bestStreak, blitzBest)) faces.push(i)
  }
  return faces[Math.floor(Math.random() * faces.length)]
}

function effect(className, duration, label) {
  document.querySelector('.' + className)?.remove()
  const node = document.createElement('div')
  node.className = className
  node.setAttribute('role', 'status')
  node.setAttribute('aria-label', label)
  document.body.append(node)
  setTimeout(() => node.remove(), duration)
  return node
}

export function revealFace(portrait, name) {
  const node = effect('mystery-reveal', 1550, name)
  const disc = document.createElement('div')
  disc.innerHTML = '<i aria-hidden="true">?</i>' + portrait
  const label = document.createElement('b')
  label.textContent = name
  node.append(disc, label)
}

export function emojiParty(emojis, t) {
  const title = t('Emoji Party!', 'Πάρτι emoji!')
  const node = effect('emoji-party', 2100, title)
  // On a scrolled phone the keypad may be at the top of the viewport.
  const editor = document.querySelector('#editor')?.getBoundingClientRect()
  if (editor && editor.top < 74 && editor.bottom > 0) node.classList.add('at-bottom')
  const banner = document.createElement('b')
  banner.textContent = title + ' ' + emojis.join('')
  node.append(banner)
  // Two short sprays from the lower corners leave the keyboard clickable.
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return
  for (const side of [-1, 1]) {
    for (let i = 0; i < 9; i++) {
      const spark = document.createElement('i')
      spark.textContent = emojis[i % 3]
      spark.setAttribute('aria-hidden', 'true')
      spark.style[side === 1 ? 'left' : 'right'] = '0'
      spark.style.setProperty('--dx', side * (4 + 3.5 * (i % 5)) + 'vw')
      spark.style.setProperty('--dy', -(27 + ((i * 13) % 46)) + 'vh')
      spark.style.setProperty('--spin', side * (18 + i * 7) + 'deg')
      spark.style.animationDelay = i * 57 + 'ms'
      node.append(spark)
    }
  }
}
