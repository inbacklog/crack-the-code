import { icon } from '../icons.js'
import { animalArt, animalNames } from './animals.js'
import { picture } from './pictures.js'

const trio = [0, 1, 5]
const match = (keys, answer) => keys.filter((key, index) => key === answer[index]).length
const animal = (key, t) => `<span role="img" aria-label="${t(...animalNames[key])}">${animalArt(key)}</span>`
const strip = (keys, t) => `<span class="guide-trio">${keys.map(key => animal(key, t)).join('')}</span>`

function sections(t) {
  const section = (iconName, heading, ...paragraphs) =>
    `<details><summary>${icon(iconName)}<span>${heading}</span>${icon('right', 17)}</summary>${
      paragraphs.map(text => `<p>${text}</p>`).join('')
    }</details>`
  return [
    section('users', t('Invite your friends', 'Παίξε με την παρέα σου'),
      t('Choose a nickname and avatar, then tap <b>Create room</b>. Use <b>Copy link</b> to send the invitation or show the QR code. Friends can also enter the six-character room code under <b>Join room</b>.',
        'Διάλεξε ψευδώνυμο και avatar και πάτα <b>Νέο δωμάτιο</b>. Με την <b>Αντιγραφή link</b> στείλε την πρόσκληση ή δείξε το QR. Οι φίλοι σου μπορούν επίσης να πατήσουν <b>Μπες σε δωμάτιο</b> και να βάλουν τον κωδικό των έξι χαρακτήρων.'),
      t('To play together, the host turns on <b>Automatic dealer</b> in the lobby and taps <b>Start game</b>. Everyone guesses, including the host. The game picks a secret for each game and rematch.',
        'Για να μαντεύετε όλοι, ο οικοδεσπότης ανοίγει τον διακόπτη <b>Αυτόματος dealer</b> στο δωμάτιο και πατάει <b>Έναρξη παρτίδας</b>. Παίζει και ο ίδιος σε κάθε γύρο. Το παιχνίδι επιλέγει κωδικό σε κάθε νέα παρτίδα και ρεβάνς.'),
      t('With a human dealer, choose <b>Set code & start</b>, enter a secret or generate one, then tap <b>Start game</b>. Tournament and Dealer Challenge both need a human dealer.',
        'Αν ένας παίκτης αναλάβει τον ρόλο του dealer, πατάει <b>Βάλε κωδικό και ξεκίνα</b>, βάζει δικό του ή τυχαίο κωδικό και πατάει <b>Έναρξη παρτίδας</b>. Το τουρνουά και η πρόκληση για τον dealer χρειάζονται παίκτη σε αυτόν τον ρόλο.'),
      t('Ready tells the host you’re set. The host can lock entry or remove a player. If you lose your connection, stay in the same tab to reconnect.',
        'Το «Είμαι έτοιμος» ενημερώνει τον οικοδεσπότη. Εκείνος μπορεί να κλειδώσει την είσοδο ή να αφαιρέσει παίκτη. Αν χαθεί η σύνδεση, μείνε στην ίδια καρτέλα για να ξαναμπείς.'),
      t('Already playing? New friends automatically join the next round. In Free-for-all or Survival they join after the game, and in a tournament after the final game. The host can allow immediate entry outside tournaments.',
        'Ξεκινήσατε ήδη; Οι νέοι παίκτες μπαίνουν αυτόματα στον επόμενο γύρο. Στο Ελεύθερο και στην Επιβίωση μπαίνουν στο τέλος της παρτίδας και στο τουρνουά μετά τον τελικό. Εκτός τουρνουά ο οικοδεσπότης μπορεί να επιλέξει άμεση είσοδο.'),
      t('Changing devices? First open <b>Preferences → Recovery PIN → Create PIN</b>. On the new device choose <b>Join room → I have a recovery PIN</b>. Use the original nickname, room code and private PIN. The PIN works once for up to six hours while the room is active. Keep it to yourself.',
        'Αλλάζεις συσκευή; Πρώτα πάτα <b>Προτιμήσεις → PIN επιστροφής → Δημιουργία PIN</b>. Στη νέα συσκευή επίλεξε <b>Μπες σε δωμάτιο → Έχω PIN επιστροφής</b>. Γράψε το ίδιο ψευδώνυμο, τον κωδικό δωματίου και το προσωπικό PIN. Ισχύει για μία χρήση έως έξι ώρες όσο υπάρχει το δωμάτιο. Κράτησέ το μυστικό.'),
      t('Closed the tab? Choose <b>Return as</b> on the home screen or use the invite with your original nickname in the same browser. <b>Leave and keep my seat</b> keeps your score while the room is active. Leaving permanently deletes it.',
        'Έκλεισες την καρτέλα; Πάτα <b>Επιστροφή ως</b> στην αρχική ή μπες από την πρόσκληση με το ίδιο ψευδώνυμο στον ίδιο browser. Η <b>Έξοδος με διατήρηση θέσης</b> κρατά το σκορ όσο το δωμάτιο είναι ενεργό. Η οριστική αποχώρηση το διαγράφει.')),
    section('phone', t('Solo and Pass & Play', 'Σόλο και στην ίδια συσκευή'),
      t('<b>Solo → Blitz</b> gives you 60 seconds to crack as many codes as possible. Use each symbol once. The clock keeps running between codes and in other tabs. Crack 3 codes in one run to unlock Cyber Cat or 5 for Cosmic Octopus.',
        'Στο <b>Σόλο → Blitz</b> έχεις 60 δευτερόλεπτα για να βρεις όσους κωδικούς μπορείς. Βάλε κάθε σύμβολο μία φορά. Το ρολόι συνεχίζει ανάμεσα στους κωδικούς και όταν αλλάζεις καρτέλα. Με 3 λύσεις στο ίδιο Blitz κερδίζεις την Κυβερνογάτα και με 5 το Κοσμικό χταπόδι.'),
      t('After a Solo Blitz, choose <b>Challenge a friend</b> and send the link. Friends get the same codes in order, and 60 seconds each from Start. Beat the original score to win. Tied scores draw. Invitations last seven days. This challenge needs an internet connection.',
        'Μετά από ένα Σόλο Blitz πάτα <b>Προκάλεσε φίλο</b> και στείλε το link. Καθένας έχει 60 δευτερόλεπτα από την έναρξη για τους ίδιους κωδικούς με την ίδια σειρά. Με μεγαλύτερο σκορ κερδίζεις, με το ίδιο έρχεσαι ισόπαλος. Η πρόσκληση ισχύει επτά ημέρες. Χρειάζεται σύνδεση στο διαδίκτυο.'),
      t('Open <b>Solo → Levels</b> to crack 24 safes. Solve each code within the guess limit to unlock the next. Fewer guesses earn more stars. Check the targets below your guesses. Replay any open level to improve your best.',
        'Στο <b>Σόλο → Επίπεδα</b> σε περιμένουν 24 χρηματοκιβώτια. Βρες τον κωδικό μέσα στο όριο προσπαθειών για να ανοίξεις το επόμενο. Όσο λιγότερες προσπάθειες κάνεις, τόσο περισσότερα αστέρια κερδίζεις. Δες τους στόχους κάτω από το ιστορικό σου. Παίξε ξανά για να βελτιώσεις το ρεκόρ σου.'),
      t('Each <b>Boss</b> (6, 12, 18 and 24) has two codes with separate guess limits. Solve both to win. The higher guess count determines your stars. Unlock avatars at 3, 12, 30 and 54 stars.',
        'Κάθε <b>Boss</b> (6, 12, 18 και 24) έχει δύο κωδικούς με ξεχωριστά όρια. Βρες και τους δύο για να κερδίσεις. Για τα αστέρια μετράει ο κωδικός που χρειάστηκε περισσότερες προσπάθειες. Στα 3, 12, 30 και 54 αστέρια ξεκλειδώνεις νέο avatar.'),
      t('Completed levels stay in this browser when storage is available. <b>Free play</b> lets you pick your own rules. Neither mode needs a nickname.',
        'Τα επίπεδα που πέρασες μένουν σε αυτόν τον browser εφόσον επιτρέπεται η αποθήκευση. Στο <b>Ελεύθερο παιχνίδι</b> επιλέγεις τους δικούς σου κανόνες. Και στις δύο περιπτώσεις παίζεις χωρίς ψευδώνυμο.'),
      t('In <b>Pass & Play</b> enter the names and choose a human or automatic dealer. After guessing, hide your screen before handing over the device. Both options work offline after the first load. Refreshing ends the session.',
        'Για παιχνίδι <b>Στην ίδια συσκευή</b> πρόσθεσε όλα τα ονόματα και διάλεξε παίκτη ή αυτόματο dealer. Μετά την προσπάθειά σου κρύψε την οθόνη και δώσε τη συσκευή στον επόμενο. Και οι δύο επιλογές λειτουργούν offline μετά την πρώτη φόρτωση. Η ανανέωση τερματίζει την παρτίδα.')),
    section('users', t('Daily and friend challenges', 'Γρίφος ημέρας και προκλήσεις φίλων'),
      t('Open <b>Solo → Daily challenge</b>. Everyone gets the same four symbols and ten guesses. A new puzzle arrives at midnight in Athens. Solve on consecutive days in this browser to grow your streak. <b>Share result</b> keeps your guesses and the answer private.',
        'Πάτα <b>Σόλο → Γρίφος ημέρας</b>. Όλοι έχουν τα ίδια τέσσερα σύμβολα και δέκα προσπάθειες. Ο γρίφος αλλάζει τα μεσάνυχτα ώρα Ελλάδας. Λύσε τον συνεχόμενες μέρες στον ίδιο browser για να χτίσεις σερί. Με την <b>Κοινοποίηση σκορ</b> η λύση και οι προσπάθειές σου μένουν κρυφές.'),
      t('Your best daily streak unlocks Fire Fox (3 days), Golden Llama (7), Celestial Dragon (14) and Diamond Llama (30). A missed day never takes an avatar away. Keep your browser data to retain rewards.',
        'Το καλύτερο σερί σου ξεκλειδώνει την Πύρινη αλεπού (3 μέρες), το Χρυσό λάμα (7), τον Ουράνιο δράκο (14) και το Διαμαντένιο λάμα (30). Αν χάσεις μια μέρα κρατάς τα avatar. Η πρόοδός σου αποθηκεύεται στον browser.'),
      t('Tap <b>Friends</b> in the daily challenge or <b>Friends leaderboard</b> after playing. Choose a nickname, create your board, then tap <b>Invite friends</b>. Up to 32 people can join today, even after solving. Fewest guesses wins and ties share a place. At midnight in Athens the board resets. Join again with the same link.',
        'Πάτα <b>Παρέα</b> στον γρίφο ημέρας ή <b>Πίνακας παρέας</b> στα αποτελέσματα. Διάλεξε ψευδώνυμο, πάτα <b>Φτιάξε την παρέα</b> και μετά <b>Πρόσκληση φίλων</b>. Μπορείτε να μπείτε έως 32 άτομα, ακόμη κι αν έχετε ήδη παίξει. Κερδίζει όποιος το βρει με τις λιγότερες προσπάθειες. Σε ισοπαλία μοιράζεστε τη θέση. Μετά τα μεσάνυχτα ώρα Ελλάδας μπαίνετε ξανά με το ίδιο link.'),
      t('After winning a level or a Free play game, tap <b>Challenge a friend</b>. Send the link within seven days. Your friend plays the same code and keys on their own time. Fewer guesses win, the same count is a tie. Both challenges need internet access.',
        'Μετά από νίκη σε επίπεδο ή στο Ελεύθερο παιχνίδι πάτα <b>Προκάλεσε φίλο</b>. Το link ισχύει για επτά μέρες. Ο φίλος σου παίζει όποτε θέλει με τον ίδιο κωδικό και τα ίδια πλήκτρα. Με λιγότερες προσπάθειες κερδίζει, με τις ίδιες έρχεστε ισόπαλοι. Και οι δύο προκλήσεις χρειάζονται σύνδεση στο διαδίκτυο.')),
    section('lock', t('Codes and difficulty', 'Κωδικοί και δυσκολία'),
      t('Choose 2–10 digits, English or Greek letters, letters and digits, colors, animals or your own set. Each picture counts as one symbol. Each color also has a different shape.',
        'Διάλεξε 2–10 αριθμούς, ελληνικά ή αγγλικά γράμματα, γράμματα με αριθμούς, χρώματα, ζωάκια ή δικά σου σύμβολα. Κάθε εικόνα πιάνει μία θέση. Κάθε χρώμα έχει και δικό του σχήμα.'),
      `<div class="guide-colors" aria-label="${t('Color examples', 'Παραδείγματα χρωμάτων')}" role="img">${
        [...'ABCDFG'].map(key => picture('colors', key)).join('')
      }</div>`,
      t('On <b>Easy</b> the keys show each symbol in the code once. For 5115 you see just 1 and 5. <b>Medium</b> adds up to two extra keys, <b>Hard</b> up to five. <b>Expert</b> gives you the whole set.',
        'Στην <b>Εύκολη</b> δυσκολία βλέπεις κάθε σύμβολο του κωδικού μία φορά. Για το 5115 βλέπεις μόνο 1 και 5. Η <b>Μέτρια</b> προσθέτει έως δύο επιπλέον πλήκτρα, η <b>Δύσκολη</b> έως πέντε. <b>Για ειδικούς</b> εμφανίζονται όλα.'),
      t('Turn off repeated characters to use each symbol at most once in a code. A separate setting controls whether you can resubmit the same guess.',
        'Κλείσε την επανάληψη χαρακτήρων για να χρησιμοποιείς κάθε σύμβολο μόνο μία φορά. Άλλη ρύθμιση ορίζει αν επιτρέπεται να υποβάλεις ξανά την ίδια προσπάθεια.')),
    section('notes', t('Make better guesses', 'Δοκίμασε με στρατηγική'),
      t('Tap any box, even an empty one, then choose a symbol or press backspace. The other boxes stay in place.',
        'Πάτα όποιο κουτάκι θέλεις, ακόμη και άδειο. Διάλεξε σύμβολο ή πάτα διαγραφή. Τα υπόλοιπα μένουν στις θέσεις τους.'),
      t('Tap the lock under a symbol to keep it through clears and future guesses. Tap again to unlock. Your locks are private reminders for this game and give no clue about the answer.',
        'Πάτα το λουκέτο κάτω από ένα σύμβολο για να μείνει στη θέση του στον καθαρισμό και στις επόμενες προσπάθειες. Ξαναπάτα για ξεκλείδωμα. Το λουκέτο είναι προσωπική σημείωση για την παρτίδα και δεν επιβεβαιώνει αν βρήκες τη θέση.'),
      t('Fill the boxes and submit. Tap <b>Last guess</b> to bring it back, then tap two filled boxes to swap them. Compare the score before and after the swap.',
        'Γέμισε τα κουτάκια και πάτα <b>Υποβολή</b>. Με την <b>Προηγούμενη</b> επαναφέρεις την προσπάθειά σου. Πάτα δύο γεμάτα κουτάκια για να αλλάξουν θέση και σύγκρινε το νέο σκορ με το προηγούμενο.'),
      t('For example, 5832 scores <b>2/4</b> against 5823. The game tells you only the total. If a guess scores zero, every symbol needs a different position.',
        'Για παράδειγμα, αν ο κωδικός είναι 5823, το 5832 δίνει <b>2/4</b>. Μαθαίνεις μόνο το σύνολο. Με μηδενικό σκορ κανένα σύμβολο δεν είναι στη σωστή θέση.'),
      t('In <b>My notes</b>, pick a position and mark possible symbols. Tap again to unmark. Refreshing the same tab online restores your notes and locks until you leave or the game ends. An unfinished guess returns if the same attempt is still open.',
        'Στις <b>Σημειώσεις μου</b> διάλεξε θέση και σημείωσε πιθανά σύμβολα. Πάτα ξανά για να τα αφαιρέσεις. Online, η ανανέωση της ίδιας καρτέλας διατηρεί σημειώσεις και κλειδώματα μέχρι την έξοδο ή τη λήξη. Επανέρχεται και η ημιτελής προσπάθεια, αν προλαβαίνεις ακόμη να την υποβάλεις.')),
    section('clock', t('Modes and timers', 'Τρόποι παιχνιδιού και χρόνος'),
      t('New rooms start in <b>Rounds</b> with no timer. Online, everyone plays at once with one guess each per round. A check on an avatar means that player has submitted. Scores appear together when everyone online has played or the optional timer expires. All correct players win.',
        'Τα νέα δωμάτια ξεκινούν <b>Με γύρους</b> χωρίς χρονόμετρο. Online παίζετε όλοι ταυτόχρονα, μία προσπάθεια ο καθένας ανά γύρο. Το ✓ στο avatar δείχνει ποιος έπαιξε. Τα σκορ βγαίνουν μαζί όταν απαντήσουν όλοι οι συνδεδεμένοι παίκτες ή λήξει ο προαιρετικός χρόνος. Κερδίζουν όσοι το βρήκαν.'),
      t('When one person holds up a round or turn online for 45 seconds, only the host can choose <b>Skip move</b>. It takes confirmation and uses up one move if tries are limited. The player stays in the room. Late arrivals have their starting round on the board.',
        'Όταν η παρέα περιμένει έναν μόνο παίκτη για 45 δευτερόλεπτα σε γύρους ή με σειρά, ο οικοδεσπότης μπορεί να πατήσει <b>Παράλειψη σειράς</b>. Χρειάζεται επιβεβαίωση. Αν υπάρχει όριο, χάνεται μία ευκαιρία. Ο παίκτης παραμένει στο δωμάτιο. Για όσους μπήκαν αργότερα, ο πίνακας δείχνει τον γύρο εισόδου.'),
      t('<b>Free-for-all</b> opens everyone’s keyboard after 3–2–1 online. The first correct guess to reach the server wins.',
        'Στο <b>Ελεύθερο</b> ανοίγουν όλα τα πληκτρολόγια μετά το 3–2–1 online. Κερδίζει η πρώτη σωστή προσπάθεια που φτάνει στον διακομιστή.'),
      t('<b>Turns</b> lets one person guess at a time. Watch for your turn. In <b>Survival</b> a miss on your last try knocks you out. The default is six tries.',
        '<b>Με σειρά</b> παίζει ένας κάθε φορά. Πρόσεχε πότε έρχεται η σειρά σου. Στην <b>Επιβίωση</b> αποκλείεσαι αν αστοχήσεις στην τελευταία προσπάθεια. Ξεκινάς με έξι αν δεν οριστεί άλλο όριο.'),
      t('Set a limit on guesses, the whole game, a round or a turn. You can also set a wait between guesses. Times are in seconds. Zero removes a limit except for the Survival default.',
        'Μπορείς να περιορίσεις τις προσπάθειες, τον χρόνο παρτίδας, γύρου ή σειράς και να βάλεις αναμονή ανάμεσα στις προσπάθειες. Οι χρόνοι είναι σε δευτερόλεπτα. Το μηδέν καταργεί το όριο, με εξαίρεση τις προσπάθειες στην Επιβίωση.')),
    section('cup', t('Points and tournaments', 'Πόντοι και τουρνουά'),
      t('By default the first to three wins takes the series. The dealer changes after each game.',
        'Αρχικά ο στόχος είναι τρεις νίκες. Ο dealer αλλάζει μετά από κάθε παρτίδα.'),
      t('Each win earns one point. Reach the win target to take the series. Room points carry over. The next dealer can be the same person, the next player, the winner or a random player.',
        'Κάθε νίκη δίνει έναν πόντο. Φτάσε τον στόχο νικών για να πάρεις τη σειρά. Οι πόντοι δωματίου παραμένουν. Επόμενος dealer μπορεί να είναι ο ίδιος, ο επόμενος, ο νικητής ή ένας τυχαίος παίκτης.'),
      t('In a <b>Tournament</b> everyone deals once. The roster and rules lock at the start. Everyone must reconnect before the next game. Leaving permanently cancels the tournament. The highest positive score wins, including ties.',
        'Στο <b>Τουρνουά</b> όλοι γίνονται dealer μία φορά. Παίκτες και κανόνες κλειδώνουν στην αρχή. Όλοι πρέπει να είναι συνδεδεμένοι για την επόμενη παρτίδα. Η οριστική αποχώρηση ακυρώνει το τουρνουά. Κερδίζει όποιος έχει τους περισσότερους πόντους, τουλάχιστον έναν. Επιτρέπονται ισοπαλίες.'),
      t('<b>Dealer Challenge</b> gives the dealer a point if nobody solves it before time or guesses run out. Ending manually gives the dealer no point.',
        'Στην <b>Πρόκληση για τον dealer</b> ο dealer παίρνει πόντο αν κανείς δεν το βρει πριν λήξει ο χρόνος ή τελειώσουν οι προσπάθειες. Η χειροκίνητη λήξη δεν του δίνει πόντο.')),
    section('crown', t('Player of the night and rematches', 'Παίκτης της βραδιάς και ρεβάνς'),
      t('The crown goes to everyone tied for the most room points. The small house marks the host. Watch for announcements about ties and the next win that could decide a series.',
        'Το στέμμα πηγαίνει σε όσους έχουν τους περισσότερους πόντους στο δωμάτιο. Το σπιτάκι δείχνει τον οικοδεσπότη. Οι ανακοινώσεις σάς ενημερώνουν για ισοβαθμίες και για το ποιος απέχει μία νίκη από τον τίτλο.'),
      t('After a win, open <b>Player of the night</b> from the results or session stats. At the end of a series or tournament, the recap appears automatically. Use <b>Share recap</b> to save a picture of the awards.',
        'Μετά την πρώτη νίκη πάτα <b>Παίκτης της βραδιάς</b> στα αποτελέσματα ή στα στατιστικά παρέας. Στο τέλος σειράς ή τουρνουά η ανασκόπηση εμφανίζεται αυτόματα. Με την <b>Κοινοποίηση βραδιάς</b> αποθηκεύεις τα βραβεία σε εικόνα.'),
      t('The detective averages the fewest tries per solved game. Other records reward speed, first-try wins and successful dealer challenges. Fun titles like “One tiny step away” for a near miss are just for laughs and give no extra points.',
        'Ο Ντετέκτιβ έχει τον μικρότερο μέσο όρο προσπαθειών στις παρτίδες που έλυσε. Βραβεύονται επίσης η ταχύτερη λύση, οι νίκες με την πρώτη και οι επιτυχημένες άμυνες του dealer. Τίτλοι όπως το «Για ένα τσακ» είναι για πλάκα και δεν δίνουν πόντους.'),
      t('After a win, send an emoji directly to a winner. In <b>Session stats → Records &amp; rivals</b> see your best time, fewest tries and head-to-head scores. A higher finish wins the duel. Tied places count as a draw.',
        'Στείλε emoji στον νικητή μετά τη νίκη. Αν υπάρχουν πολλοί, διάλεξε παραλήπτη. Στα <b>Στατιστικά παρέας → Ρεκόρ και μονομαχίες</b> θα βρεις τον καλύτερο χρόνο σου, τις λιγότερες προσπάθειες και τις μονομαχίες σας. Κερδίζει όποιος τερματίζει ψηλότερα. Ίδια θέση σημαίνει ισοπαλία.'),
      t('Online, tap <b>Count me in</b> to vote for a rematch. Tap again to undo. Only connected players count. The host or dealer starts the rematch. In tournaments you can vote once the schedule ends.',
        'Online πάτα <b>Θέλω ρεβάνς</b> για να ψηφίσεις ή <b>Αναίρεση</b> για να αλλάξεις γνώμη. Μετράνε μόνο οι συνδεδεμένοι παίκτες. Ο οικοδεσπότης ή ο dealer πατάει <b>Ξεκίνα ρεβάνς</b>. Στα τουρνουά ψηφίζετε όταν ολοκληρωθούν οι παρτίδες.')),
    section('spark', t('Party tricks and game nights', 'Εκπλήξεις και βραδιές'),
      t('Tap the die beside your name for a funny nickname. Tap your portrait and choose <b>Mystery avatar</b> for a surprise.',
        'Πάτα το ζάρι δίπλα στο όνομά σου για ένα αστείο ψευδώνυμο. Πάτα την εικόνα σου και διάλεξε <b>Avatar έκπληξη</b> για μια τυχαία επιλογή.'),
      t('Three people reacting within 2.5 seconds start an <b>Emoji Party</b>. Everyone online sees it.',
        'Αν τρία άτομα στείλουν αντιδράσεις μέσα σε 2,5 δευτερόλεπτα, ξεκινά <b>Πάρτι emoji</b> για όλο το δωμάτιο.'),
      t('One symbol short? You’ll see <b>So close!</b> when your score appears. Turn on sound to hear the vault unlock when someone solves the code.',
        'Έπεσες έξω σε ένα μόνο σύμβολο; Θα δεις <b>Παραλίγο!</b> μαζί με το σκορ σου. Άνοιξε τον ήχο για να ακούσεις το χρηματοκιβώτιο να ξεκλειδώνει όταν κάποιος βρει τον κωδικό.'),
      t('Open <b>Nights</b> on the home screen to see or clear the last 20 titles from series and tournaments you played. This browser keeps only dates, winners’ nicknames, avatars and scores.',
        'Στην αρχική οθόνη πάτα <b>Βραδιές</b> για να δεις ή να διαγράψεις τους 20 τελευταίους τίτλους από σειρές και τουρνουά που έπαιξες. Το ιστορικό κρατά μόνο ημερομηνίες, ψευδώνυμα νικητών, avatar και σκορ σε αυτόν τον browser.')),
    section('dice', t('Quick settings and rewards', 'Γρήγορες ρυθμίσεις και επιτεύγματα'),
      t('Try <b>Easy party</b> for four digits, <b>Speed race</b> for a 60-second sprint or <b>Tournament</b> to rotate the dealer. Save favorite settings on this device to use them again.',
        'Δοκίμασε <b>Παρέα</b> για τέσσερα ψηφία, <b>Σπριντ</b> για 60 δευτερόλεπτα ή <b>Τουρνουά</b> για εναλλαγή dealer. Αποθήκευσε τις αγαπημένες σου ρυθμίσεις στη συσκευή για την επόμενη φορά.'),
      t('<b>Surprise round</b> draws a category, difficulty and length of 3–6 symbols. <b>Hot streak</b> lights up your avatar after two consecutive wins. The flame grows at three and turns blue at five. Ordinary dealer turns are skipped. Disable it in Game settings → Win streaks.',
        'Ο <b>Γύρος έκπληξη</b> επιλέγει τυχαία κατηγορία, δυσκολία και μήκος 3–6 συμβόλων. Με δύο σερί νίκες ανάβει φλόγα στο avatar σου. Στις τρεις δυναμώνει και στις πέντε γίνεται μπλε. Οι απλές παρτίδες ως dealer παραλείπονται. Το κλείνεις από τις Ρυθμίσεις παιχνιδιού → Σερί νικών.'),
      t('Turn on achievements to earn titles for solving on the first try, in under ten seconds, on your last allowed try or by winning a Dealer Challenge.',
        'Άνοιξε τα επιτεύγματα για να κερδίσεις τίτλους με λύση στην πρώτη προσπάθεια, σε λιγότερο από δέκα δευτερόλεπτα, στην τελευταία διαθέσιμη προσπάθεια ή με νίκη στην πρόκληση ως dealer.')),
    section('sliders', t('Preferences and alerts', 'Προτιμήσεις και ειδοποιήσεις'),
      t('Tap the sliders at the top to find <b>Preferences</b>. Choose sound, vibration or turn notifications where supported. In an online game, keep the tab open to get an alert when your turn starts.',
        'Πάτα το εικονίδιο με τους διακόπτες στο επάνω μέρος για τις <b>Προτιμήσεις</b>. Διάλεξε ήχο, δόνηση ή ειδοποιήσεις σειράς όπου υποστηρίζονται. Στο online παιχνίδι άφησε την καρτέλα ανοιχτή για να ειδοποιηθείς όταν έρθει η σειρά σου.'),
      t('With four or more online guessers in Rounds or Turns, tap the bell while you wait. Three different players trigger one private wave per wait. In <b>Group nudges</b>, choose a visual notice, vibration where supported, or Off.',
        'Με τουλάχιστον τέσσερις συνδεδεμένους παίκτες που μαντεύουν, πάτα το καμπανάκι όσο περιμένεις σε γύρους ή με σειρά. Τρεις διαφορετικοί παίκτες στέλνουν μαζί ένα προσωπικό 👋 ανά αναμονή. Στα <b>Σκουντήματα</b> διάλεξε μήνυμα, δόνηση όπου υποστηρίζεται ή απενεργοποίηση.'),
      t('For quicker access, choose <b>Add to home screen</b> and follow the steps for your device. In game settings tap the question mark next to any rule to see what it changes.',
        'Για γρήγορη πρόσβαση διάλεξε <b>Προσθήκη στην αρχική οθόνη</b> και ακολούθησε τα βήματα για τη συσκευή σου. Στις ρυθμίσεις παιχνιδιού πάτα το ερωτηματικό δίπλα σε έναν κανόνα για να δεις τι αλλάζει.')),
    section('eye', t('Privacy and results', 'Ιδιωτικότητα και αποτελέσματα'),
      t('Tap the speech bubble at the top to open or close room chat. The red number counts unread messages. Everyone connected, including spectators, can read them. Your chat clears on exit or refresh.',
        'Πάτα το συννεφάκι πάνω αριστερά για να ανοίξεις ή να κλείσεις τη συνομιλία. Ο κόκκινος αριθμός δείχνει τα αδιάβαστα μηνύματα. Τα βλέπουν όλοι οι συνδεδεμένοι, μαζί και οι θεατές. Η δική σου συνομιλία καθαρίζει με την έξοδο ή την ανανέωση.'),
      t('For a <b>Private message</b>, tap someone’s avatar in the lobby or scoreboard, or choose them in room chat. Only the two of you see the conversation. Tap the purple lock with the yellow <b>!</b> to read a new message. Pick a quick reply, then press send. <b>Mute</b> hides new private messages from that player in this tab.',
        'Για <b>Προσωπικό μήνυμα</b> πάτα το avatar του άλλου παίκτη στο δωμάτιο ή στη βαθμολογία, ή διάλεξέ τον από τη συνομιλία. Μόνο οι δυο σας βλέπετε τη συζήτηση. Πάτα το μοβ λουκέτο με το κίτρινο <b>!</b> για να διαβάσεις νέο μήνυμα. Διάλεξε μια ατάκα και πάτα αποστολή. Η <b>Σίγαση</b> κρύβει τα νέα προσωπικά μηνύματα αυτού του παίκτη σε αυτή την καρτέλα.'),
      t('Tap the sliders inside chat to send <b>read receipts</b> for private messages. They start off. <b>Do Not Disturb</b> pauses private alerts for 15 minutes, 30 minutes or until you leave. Messages still arrive. Tap the smile beside any message to react. Choose the same emoji again to remove it.',
        'Πάτα τους διακόπτες μέσα στη συνομιλία για να ενεργοποιήσεις τις <b>αποδείξεις ανάγνωσης</b> στα προσωπικά μηνύματα. Αρχικά είναι κλειστές. Με το <b>Μην ενοχλείτε</b> σταματούν οι προσωπικές ειδοποιήσεις για 15 ή 30 λεπτά ή μέχρι να φύγεις. Τα μηνύματα φτάνουν κανονικά. Πάτα το χαμόγελο δίπλα στο μήνυμα για αντίδραση. Το ίδιο emoji δεύτερη φορά την αφαιρεί.'),
      t('The host can set <b>Game settings → Private messages</b> to Always (default), Between games only (lobby and results), or Off. Private messages require both people to be online and clear when you leave or refresh.',
        'Ο οικοδεσπότης επιλέγει <b>Ρυθμίσεις παιχνιδιού → Προσωπικά μηνύματα</b> και ορίζει «Πάντα» (προεπιλογή), «Μόνο μεταξύ παρτίδων» (αναμονή και αποτελέσματα) ή «Κλειστά». Πρέπει να είστε και οι δύο συνδεδεμένοι. Η έξοδος ή η ανανέωση καθαρίζει τα μηνύματα.'),
      t('<b>Scores only</b> shows scores and attempt counts to others. <b>Public</b> also shows guesses. <b>Private</b> hides both until the end. The human dealer sees all guesses. The host can allow spectators and late arrivals.',
        'Στο <b>Μόνο σκορ</b> οι άλλοι βλέπουν βαθμούς και πλήθος προσπαθειών. Στο <b>Δημόσια</b> βλέπουν και τους συνδυασμούς. Στο <b>Ιδιωτικά</b> τα αποτελέσματα κρύβονται μέχρι τη λήξη. Ο dealer βλέπει όλες τις προσπάθειες. Ο οικοδεσπότης μπορεί να επιτρέπει θεατές και είσοδο κατά την παρτίδα.'),
      t('Send a quick emoji during online play. At the end everyone sees the code and rankings. Sharing every guess at the end is optional.',
        'Στείλε emoji όσο παίζετε online. Στο τέλος όλοι βλέπουν τον κωδικό και την κατάταξη. Η εμφάνιση όλων των προσπαθειών στη λήξη είναι προαιρετική.'),
      t('Compare your guess from the final round with the secret after the reveal. On a shared device, pick your name and hide your guess before passing the device on.',
        'Μόλις αποκαλυφθεί ο κωδικός, σύγκρινέ τον με τη δική σου προσπάθεια του τελευταίου γύρου. Σε κοινή συσκευή, διάλεξε το όνομά σου και κρύψε την προσπάθεια πριν τη δώσεις στον επόμενο.'),
      t('After a game, open <b>Share results → Group photo</b> to save a souvenir with the players’ avatars, names, champions and awards. Some rare results also unlock hidden surprises. They never affect points.',
        'Μετά την παρτίδα πάτα <b>Κοινοποίηση αποτελεσμάτων → Φωτογραφία παρέας</b> για μια αναμνηστική εικόνα με avatar, ονόματα, πρωταθλητές και βραβεία. Κάποια σπάνια αποτελέσματα κρύβουν και εκπλήξεις. Δεν αλλάζουν τη βαθμολογία.'),
      t('Use <b>Share results</b> to choose the game, series or tournament, night awards or the full table. Send a picture or copy text. The room link, secret, guesses and notes stay private. <b>Rematch</b> keeps the rules and starts a fresh game.',
        'Στην <b>Κοινοποίηση αποτελεσμάτων</b> διάλεξε παρτίδα, σειρά ή τουρνουά, βραβεία βραδιάς ή τελικό πίνακα. Στείλε εικόνα ή αντίγραψε κείμενο. Το link, ο κωδικός, οι προσπάθειες και οι σημειώσεις μένουν εκτός. Με τη <b>Ρεβάνς</b> παίζετε με τους ίδιους κανόνες και νέο κωδικό.')),
  ].join('')
}

export function openGuide(container, t, practice = false) {
  function show(markup) {
    container.innerHTML = markup
    const dialog = container.closest('dialog')
    if (dialog) dialog.scrollTop = 0
    container.querySelector('[tabindex="-1"]')?.focus({preventScroll: true})
  }
  const action = key => container.querySelector(`[data-guide="${key}"]`)

  function overview() {
    show(`<p tabindex="-1">${t(
      'Find the secret order. Your score counts only the symbols in the right place. Which ones? That’s for you to work out!',
      'Βρες τη μυστική σειρά. Το σκορ δείχνει πόσα σύμβολα είναι στη σωστή θέση. Ποια είναι; Αυτό θα το ανακαλύψεις εσύ!',
    )}</p>
    <div class="guide-example">
      <div><small>${t('Example secret', 'Παράδειγμα κωδικού')}</small>${strip(trio, t)}</div>
      <div><small>${t('Your guess', 'Προσπάθεια')}</small>${strip([0,5,1], t)}</div>
      <b>1/3</b>
    </div>
    <button type="button" class="big gold" data-guide="practice">${icon('play')}${t('Play a practice round', 'Δοκιμαστική παρτίδα')}</button>
    <div class="guide-topics">${sections(t)}</div>
    <button type="button" class="big navy" data-act="close">${t('Got it', 'Το έπιασα')}</button>`)
    action('practice').onclick = () => lesson([5,0,1])
  }

  function lesson(secret) {
    let draft = []
    const attempts = []
    const instruction = t('Use all three animals once. Tap them in the order you want to try.',
      'Βάλε και τα τρία ζωάκια από μία φορά. Πάτα τα με τη σειρά που θέλεις να δοκιμάσεις.')
    show(`<button type="button" class="plain" data-guide="back">${icon('back', 18)}${t('Instructions', 'Οδηγίες')}</button>
      <section class="guide-game">
        <h3 tabindex="-1">${t('Guess the animal code', 'Βρες τον κωδικό με τα ζωάκια')}</h3>
        <p>${instruction}</p>
        <div class="guide-draft"></div>
        <div class="guide-keys">${trio.map(key =>
          `<button type="button" data-guide="key" data-animal="${key}">${animalArt(key)}<span>${t(...animalNames[key])}</span></button>`
        ).join('')}</div>
        <div class="guide-submit">
          <button type="button" class="mini" data-guide="undo" aria-label="${t('Undo last animal', 'Σβήσε το τελευταίο ζωάκι')}">${icon('clear', 24)}</button>
          <button type="button" class="big gold" data-guide="submit">${icon('check')}${t('Submit guess', 'Υποβολή')}</button>
        </div>
      </section>
      <p class="guide-tip" role="status"></p>
      <div class="guide-history"></div>
      <p class="guide-foot">${t('Practice is just for you. It gives no points and doesn’t pause a live game.',
        'Η δοκιμή είναι μόνο για σένα. Δεν δίνει πόντους και δεν διακόπτει την κανονική παρτίδα.')}</p>`)
    action('back').onclick = overview
    const keys = [...container.querySelectorAll('[data-animal]')]
    const submit = action('submit')
    const undo = action('undo')
    const tip = container.querySelector('.guide-tip')
    const history = container.querySelector('.guide-history')
    const draftBox = container.querySelector('.guide-draft')

    function update() {
      draftBox.innerHTML = trio.map((_, i) => draft[i] == null ?
        `<span class="guide-empty" aria-label="${t('Empty position', 'Κενή θέση')} ${i + 1}">${i + 1}</span>` : animal(draft[i], t)
      ).join('')
      keys.forEach((button, i) => button.disabled = draft.includes(trio[i]))
      undo.disabled = !draft.length
      submit.disabled = draft.length !== 3
    }
    keys.forEach((button, i) => button.onclick = () => {
      draft.push(trio[i])
      update()
      if (draft.length === 3) {
        tip.textContent = t('Ready? Submit your guess to see the score.', 'Έτοιμος; Πάτα Υποβολή για να δεις το σκορ.')
        submit.focus({preventScroll:true})
      } else keys.find(b => !b.disabled).focus({preventScroll:true})
    })
    undo.onclick = () => {
      const key = draft.pop()
      tip.textContent = ''
      update()
      keys[trio.indexOf(key)].focus({preventScroll:true})
    }
    submit.onclick = () => {
      const score = match(draft, secret)
      if (attempts.includes(draft.join(''))) {
        tip.textContent = t('Already tried! Undo the last two animals to swap their order.',
          'Το δοκίμασες ήδη! Σβήσε τα δύο τελευταία ζωάκια για να αλλάξεις τη σειρά τους.')
        undo.focus({preventScroll:true})
        return
      }
      attempts.push(draft.join(''))
      history.insertAdjacentHTML('afterbegin', `<div><small>#${attempts.length}</small>${strip(draft,t)}<b>${score}/3</b></div>`)
      if (score === 3) {
        container.querySelector('.guide-game').innerHTML = `<div class="guide-success" tabindex="-1">
          ${icon('cup', 38)}<h3>${t('Code cracked!', 'Το βρήκες!')} 3/3</h3>${strip(draft,t)}
          <p>${t('All three animals are in the right place. You’re ready for a real game!',
            'Και τα τρία ζωάκια είναι στη σωστή θέση. Ώρα για κανονική παρτίδα!')}</p>
          <button type="button" class="big gold" data-guide="replay">${t('Practice again', 'Νέα δοκιμή')}</button>
          <button type="button" class="big navy" data-act="close">${t('Done', 'Τέλος')}</button>
        </div>`
        tip.textContent = ''
        container.querySelector('.guide-success').focus()
        action('replay').onclick = () => {
          const next = [...secret]
          const a = Math.floor(Math.random()*3), b = (a + 1) % 3
          ;[next[a],next[b]] = [next[b],next[a]]
          lesson(next)
        }
        return
      }
      tip.textContent = score === 0 ?
        t('0/3 · Every animal must move. Try moving the first one to the end.',
          '0/3 · Όλα χρειάζονται άλλη θέση. Δοκίμασε να βάλεις το πρώτο στο τέλος.') :
        t('1/3 · One animal is in place. Keep one still and swap the other two.',
          '1/3 · Ένα ζωάκι είναι στη σωστή θέση. Κράτησε ένα σταθερό και αντάλλαξε τα άλλα δύο.')
      draft = []
      update()
      keys[0].focus({preventScroll:true})
    }
    update()
  }
  if (practice) lesson([5,0,1])
  else overview()
}
