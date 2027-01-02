# Crack the Code

[**Play in your browser**](https://inbacklog.github.io/crack-the-code/) · English and Greek · Solo or 2–32 players · No account or installation

A player or the game sets a secret. On **Easy**, the default, a secret of `5832` gives players four keys, `2`, `3`, `5` and `8`. The only clue after a guess is **how many characters are exactly in place**. Guessing `5328` scores **1/4**, `5823` scores **2/4**, and `2385` scores **0/4**.

## Start a game

Open **How to play** for illustrated examples, or try **Practice game** on the home screen. Arrange three animals, submit the guess and use the exact-position count to find the right order. The tutorial is local, works offline after the first load and awards no points.

In **Solo**, choose **Levels**, **Daily challenge**, **Blitz** or **Free play**. No nickname or invitation is required. [Δες όλες τις αλλαγές στα ελληνικά](CHANGELOG.el.md).

### Solo Blitz

Open **Solo → Blitz → Start Blitz**. How many codes can you crack in one minute? Use each key exactly once. Begin with two animals, then three colors, digits and letters. From the fifth code on, arrange four symbols. A correct guess starts the next puzzle immediately. The same 60-second clock runs throughout, including while switching tabs or deciding whether to end the game early. Replay with a fresh minute. Reloading ends a run.

The personal best is saved in this browser on each new high score. Blitz uses the same local game rules as Levels and works offline after the first complete load. The timer checks both elapsed and wall time before accepting a guess. A Solo run stays on this device until you choose to invite a friend.

### Blitz Challenge

After a Solo Blitz, choose **Challenge a friend** and copy or share the seven-day link. Anyone with the link can see the target. Each person starts their own minute by pressing **Start Blitz**. Beat the score to win. Equal scores draw. The same browser can resume or view the result using its saved play token. **New Solo Blitz** starts a fresh local game. Sharing a received challenge forwards the original target.

Inviting friends uploads the completed run's sequence, including the final unsolved code. The server validates each code against the Blitz rules, derives the target from the sequence, and supplies the same keys and puzzles in order. When players overtake the original run, the server extends the shared sequence. The public URL contains only an invitation ID. The private play token and the active score travel separately over HTTPS. Only the server checks invited players’ guesses and the 60-second deadline. Reloading or losing connectivity does not stop that clock. This is a casual comparison. The original run is local and network latency can affect invited players. Clearing browser data or switching browsers allows another attempt.

### Rare avatars

| How to unlock | Rewards |
| --- | --- |
| Best score in one Blitz | 3 codes → Cyber Cat · 5 → Cosmic Octopus |
| Best daily winning streak | 3 days → Fire Fox · 7 → Golden Llama · 14 → Celestial Dragon · 30 → Diamond Llama |

Tap **Use** on a new reward or select a portrait later from the avatar picker. Existing daily wins count. Missing a day leaves earned portraits available. The picker shows your best in each category. Rewards are cosmetic and use local browser progress. Clearing site data removes them. If storage is blocked, new rewards last only in this tab.

### Solo levels

Open **Solo → Levels → Play level 1**. Clear 24 safes in four chapters, starting with two animals and finishing with six digits. Each puzzle has a guess limit, no timer and no repeated symbols. Duplicate guesses cost nothing. The first two chapters show only the keys you need. Later puzzles introduce extra keys. The star targets appear below your guesses.

Every win unlocks the next level. Earn up to three stars per level and 72 overall. **Boss levels 6, 12, 18 and 24** require two different codes in succession. Each has a fresh guess budget. Solving both in four and six guesses earns the stars for six guesses. Previous bests carry over. At **3, 12, 30 and 54 stars**, unlock the Keykeeper mouse, Gem penguin, Phoenix and Vault king.

A replay generates a fresh puzzle and keeps your best score. Progress is a list of best guess counts in this browser's local storage. It stays separate from Free play and multiplayer. Reloading ends a level in progress. Clearing site data removes saved scores. With storage blocked, progress lasts only in the current page. Levels and Free play work offline after the first complete load.

**Σόλο → Επίπεδα → Παίξε το επίπεδο 1**. Άνοιξε 24 χρηματοκιβώτια σε 4 κεφάλαια. Βρες τον κωδικό μέσα στο όριο προσπαθειών για να ξεκλειδώσεις το επόμενο επίπεδο. Κάθε νίκη μετράει, ακόμη και με ένα αστέρι. Μπορείς να ξαναπαίξεις για καλύτερο σκορ. Η πρόοδος αποθηκεύεται στον ίδιο browser.

### Solo challenges online

- [**Daily challenge**](https://inbacklog.github.io/crack-the-code/?daily=1) gives everyone the same four distinct symbols and ten guesses. The category rotates at midnight in Athens. Solve on consecutive days for a streak. The last seven days and your best streak appear with the puzzle. **Share result** includes a score and the daily link, which always opens the current day.
- Win a level or Free play game, then select **Challenge a friend**. The seven-day link gives each recipient the same code and keys, including decoys. For a Boss win the challenge uses the second code. The goal is to solve in fewer guesses than the sender. Matching their count is a draw. No room or simultaneous play is required.
- **Σόλο → Γρίφος ημέρας** δίνει σε όλους τον ίδιο γρίφο με 10 προσπάθειες. Παίξε στον ίδιο browser για να κρατήσεις το σερί σου. Ο γρίφος αλλάζει τα μεσάνυχτα ώρα Ελλάδας. Μετά από νίκη σε επίπεδο ή στο Ελεύθερο παιχνίδι πάτα **Προκάλεσε φίλο** και στείλε το link. Ισχύει για επτά μέρες και η λύση μένει κρυφή.

The existing server handles `POST /challenge`. It checks guesses and keeps each run under a separate private token. Only requesting a friend invitation uploads the completed local puzzle, keys, relevant rules and guess count. The link carries only a public identifier. Runs expire with their puzzles. Existing daily runs have until midnight UTC to finish. With `ROOM_REDIS_URL` configured, these records use the shared expiring store. Memory-only deployments lose them when restarted. This browser stores recent resume tokens, outcomes and dates won. Without accounts, different browsers and cleared storage allow separate attempts. Friend scores are for casual play and are supplied by the sender's device.

### Friends daily leaderboard

1. Open **Solo → Daily challenge → Friends**. After finishing you can open the same board from **Friends leaderboard**. Choose a nickname or roll the dice, then press **Create & join**.
2. Select **Invite friends** and share the link. Friends can opt in before or after their daily puzzle. Each person plays on their own time. Use the same browser as your daily game. The server reads the score from that game.
3. Fewest guesses wins. Tied players share a place. Nobody sees another person’s guesses, code, progress count or resume token. Anyone with the invitation can join and see today’s nicknames, avatars and results. The board updates every 15 seconds while visible for up to ten minutes per opening. You can also tap **Refresh**.
4. The board resets at midnight in Athens. Reuse the same invitation and join again each day. The last board link stays on this browser. Use **Board options → Leave board** to remove today’s entry. The daily puzzle and streak are unaffected. Links expire after 30 days without a new daily join or sooner if the free store is cleared.

Up to 32 entries can join per day. Each daily run can appear once on a given board. Without accounts, different browser profiles or cleared storage allow another run. A separate invitation ID keeps the group out of regular daily score shares. The server keeps the current roster only until the daily puzzle expires.

**Σόλο → Γρίφος ημέρας → Παρέα**. Βάλε ψευδώνυμο, πάτα **Φτιάξε την παρέα** και μετά **Πρόσκληση φίλων**. Αν έχεις ήδη παίξει, πάτα **Πίνακας παρέας** στα αποτελέσματα. Αρκεί να έχετε το ίδιο link και να παίξει ο καθένας όποτε θέλει μέσα στη μέρα. Μετά τα μεσάνυχτα ώρα Ελλάδας μπαίνετε ξανά με το ίδιο link.

### Multiplayer

1. Pick a nickname or tap the dice for one of 52 suggestions like **Pharma Llama**. Tap your portrait to choose from 32 starting avatars and ten Solo rewards or let the mystery button reveal an unlocked one at random. Create a room and share the six-character code, invitation link or QR code. Friends can join from the same Wi-Fi or another network.
2. The default is four digits on Easy, one guess each per round with no time limit, scores visible and guesses hidden from other players. The dealer rotates each game. First to three wins takes the series. Change any of these in **Game settings**.
3. For everyone to guess, turn on **Automatic dealer** in the lobby and tap **Start game**. The host plays in every round too. Online the server keeps the secret until the reveal. Rematches keep this choice and generate a new puzzle. For a human dealer, leave the switch off and choose **Set code & start**. Tournament and Dealer Challenge require a human dealer.
4. After the reveal, play again in the same room. Each win earns one point. Series wins reset after someone reaches the target. Room points carry over. Choose **Share results** to preview and save an image.

**Στα ελληνικά** · [Άνοιξε το παιχνίδι](https://inbacklog.github.io/crack-the-code/), διάλεξε ελληνικά και φτιάξε δωμάτιο με το ψευδώνυμό σου. Υπάρχουν 32 αρχικά avatar και άλλα 10 που ξεκλειδώνεις στο Σόλο. Πάτα **Αντιγραφή link** για να στείλεις την πρόσκληση στην παρέα ή δείξε το QR. Ο dealer ορίζει αριθμούς ή γράμματα, μήκος κωδικού, δυσκολία, πόσες νίκες χρειάζονται και ποιος παίρνει σειρά ως dealer. Το **2/4** σημαίνει ότι δύο χαρακτήρες είναι στη σωστή θέση. Το παιχνίδι δεν λέει ποιοι. Με αυτόματο dealer παίζουν όλοι.

### Joining late or coming back

- Join a running game in an unlocked room with space. In Rounds, you enter when the current round closes. In Turns, you enter the next full cycle. In Free-for-all or Survival, you wait until the game ends. Tournaments admit new players after the schedule ends. The host can turn on **Skip the waiting list** for immediate entry outside tournaments.
- Waiting players reserve a seat. They cannot see guesses, use chat or delay play. If the game ends before your first turn, you can chat and vote for a rematch without being counted in the previous results.
- Choose **Leave and keep my seat** to step away. In the same browser profile and site, tap **Return as** or reopen the invitation and enter your original nickname. Your avatar, points, submitted guesses and stats stay with the seat. A fresh browser with only your nickname cannot take it over. A new successful connection replaces the previous tab.
- Before moving to a different device, choose **Preferences → Recovery PIN → Create PIN**. Keep the eight digits private. On the other device choose **Join room → I have a recovery PIN** and enter the original nickname, room code and PIN. This moves the seat and disconnects the old device. One PIN is valid for one use, up to six hours while the room exists. Five incorrect PIN entries invalidate it. You can also cancel it or issue a replacement from the original seat. The room code alone cannot recover a seat.
- **Αλλαγή συσκευής** · Πρώτα πάτα **Προτιμήσεις → PIN επιστροφής → Δημιουργία PIN**. Στη νέα συσκευή επίλεξε **Μπες σε δωμάτιο → Έχω PIN επιστροφής**. Βάλε το ίδιο ψευδώνυμο, τον κωδικό δωματίου και το προσωπικό PIN. Η θέση μεταφέρεται μαζί με το σκορ. Οι προσωπικές σημειώσεις παραμένουν στην παλιά καρτέλα μέχρι την αποσύνδεση.
- **Leave permanently** removes your seat and score. This is also the best option before handing a shared browser to someone else. The host can remove a player to free a seat.

**Επιστροφή** · Από τον ίδιο browser πάτα **Επιστροφή ως** ή χρησιμοποίησε το link με το ίδιο ψευδώνυμο. Η προσωρινή έξοδος κρατά το σκορ όσο ισχύει η θέση σου. Αν μπαίνεις πρώτη φορά, παίζεις από τον επόμενο γύρο. Αν η παρτίδα τελειώσει, μπορείς αμέσως να ψηφίσεις για ρεβάνς.

Πάτα **Βάλε κωδικό και ξεκίνα** και μετά **Έναρξη παρτίδας**. Μόλις τελειώσει η αντίστροφη μέτρηση, ανοίγουν τα πληκτρολόγια όλων. Στην **Εύκολη** δυσκολία με κωδικό `5832`, η παρέα θα δει μόνο τα πλήκτρα `2`, `3`, `5` και `8`. Με `5115` θα δει μόνο το `1` και το `5`. Η **Μέτρια** προσθέτει έως 2 τυχαία πλήκτρα και η **Δύσκολη** έως 5. Στη ρύθμιση **Για ειδικούς** εμφανίζονται όλα τα πλήκτρα. Κάθε παίκτης μπορεί να επαναφέρει την προηγούμενη προσπάθεια και να πατήσει δύο γεμάτα κουτάκια για να αλλάξουν θέση.

Για να παίξετε όλοι, ενεργοποίησε τον **Αυτόματο dealer** στο δωμάτιο και πάτα **Έναρξη παρτίδας**. Ο δημιουργός μαντεύει σε κάθε γύρο μαζί με την παρέα. Online ο κωδικός μένει στον server μέχρι τη λήξη. Στη ρεβάνς το παιχνίδι επιλέγει ξανά κωδικό. Η επιλογή λειτουργεί και **Στην ίδια συσκευή**. Το τουρνουά και η πρόκληση για τον dealer χρειάζονται παίκτη ως dealer.

Στα νέα δωμάτια παίζετε **Με γύρους**, χωρίς χρονικό όριο, με στόχο τις 3 νίκες και αλλαγή dealer μετά από κάθε παρτίδα. Το ✓ στο avatar δείχνει ποιος έχει υποβάλει προσπάθεια. Όταν παίξουν όλοι οι συνδεδεμένοι παίκτες, βλέπετε μαζί τα σκορ. Οι προσπάθειες μένουν κρυφές από τους άλλους παίκτες. Όλοι όσοι βρουν τη λύση στον ίδιο γύρο παίρνουν από έναν πόντο.

Πάτα οποιαδήποτε θέση για να συμπληρώσεις, να αλλάξεις ή να διαγράψεις το σύμβολό της. Με το λουκέτο κάτω από κάθε σύμβολο το κρατάς για τις επόμενες προσπάθειες, ακόμη και μετά τον **Καθαρισμό**. Ξαναπάτα το λουκέτο για να το αλλάξεις. Είναι δική σου εκτίμηση και δεν επιβεβαιώνει αν πέτυχες τη θέση.

Πάτα το συννεφάκι πάνω αριστερά για να ανοίξεις ή να κλείσεις τη **Συνομιλία δωματίου**. Ο κόκκινος αριθμός δείχνει τα αδιάβαστα μηνύματα. Τα μηνύματα τα βλέπουν όλοι όσοι είναι συνδεδεμένοι στο ίδιο δωμάτιο, μαζί και οι θεατές. Με την έξοδο ή ανανέωση καθαρίζει η δική σου συνομιλία.

Για **προσωπικό μήνυμα** πάτα το avatar στη λίστα παικτών ή στη βαθμολογία, ή διάλεξε παραλήπτη από το συννεφάκι. Το μοβ λουκέτο με το κίτρινο θαυμαστικό ανοίγει το αδιάβαστο μήνυμα. Η **Σίγαση** κρύβει τα επόμενα προσωπικά μηνύματα του συγκεκριμένου παίκτη σε αυτή την καρτέλα. Στις **Ρυθμίσεις παιχνιδιού → Προσωπικά μηνύματα** ο οικοδεσπότης επιλέγει «Πάντα», «Μόνο μεταξύ παρτίδων» ή «Κλειστά».

Πάτα το ζάρι δίπλα στο ψευδώνυμο για ένα τυχαίο όνομα όπως «Πράκτορας Φέτα». Πάτα την εικόνα σου και επίλεξε **Avatar έκπληξη** για να διαλέξει το παιχνίδι για σένα.

Αν τρία διαφορετικά άτομα στείλουν αντιδράσεις μέσα σε 2,5 δευτερόλεπτα, ξεκινά το **Πάρτι emoji**. Όταν σου λείπει μία σωστή θέση, π.χ. με **3/4**, το «Παραλίγο!» εμφανίζεται μόνο σε εσένα μετά την αποκάλυψη του σκορ. Η θέση παραμένει μυστική. Στις **Προτιμήσεις** ενεργοποίησε τα **Ηχητικά εφέ** για να ακούσεις το χρηματοκιβώτιο να ξεκλειδώνει όταν βρεθεί ο κωδικός.

Τα **Στατιστικά παρέας** κρατούν τις νίκες, τον μέσο όρο προσπαθειών και την ταχύτερη λύση στο ίδιο δωμάτιο. Αν χαθεί η σύνδεση, κράτησε ανοιχτή την ίδια καρτέλα για να επιστρέψεις στη θέση σου.

Η **Επανάληψη χαρακτήρων** στις ρυθμίσεις ισχύει και για τον dealer και για τους παίκτες. Όταν την κλείσεις, κάθε πλήκτρο κλειδώνει μετά τη χρήση και ξεκλειδώνει με τη διαγραφή. Η «Επανάληψη ίδιου κωδικού» αφορά την υποβολή μιας ολόκληρης προηγούμενης προσπάθειας.

Για ατομικό παιχνίδι πάτα **Σόλο**, διάλεξε κατηγορία και πάτα **Έναρξη παρτίδας**. Με παρέα, θα βρεις τις νέες κατηγορίες **Χρώματα** και **Ζωάκια** στις **Ρυθμίσεις παιχνιδιού → Χαρακτήρες**. Κάθε χρώμα έχει διαφορετικό σύμβολο για να ξεχωρίζει. Οι εικόνες εμφανίζονται και στις σημειώσεις και στο ιστορικό.

Στις **Ρυθμίσεις παιχνιδιού** επίλεξε **Παρέα**, **Σπριντ** ή **Τουρνουά** και πάτα **Αποθήκευση**. Στο τουρνουά κάθε παίκτης γίνεται dealer μία φορά. Για να μπορεί να πάρει πόντο και ο dealer αν κανείς δεν βρει τη λύση, άνοιξε την **Πρόκληση για τον dealer** και διάλεξε χρόνο ή όριο προσπαθειών. Προαιρετικά ενεργοποίησε γύρους έκπληξη, επιτεύγματα και σερί νικών.

Κατά την παρτίδα, πάτα **Σημειώσεις μου** και διάλεξε θέση για να σημειώσεις πιθανούς χαρακτήρες. Στο τέλος πάτα **Κοινοποίηση αποτελεσμάτων** για προεπισκόπηση, αποθήκευση ή αποστολή της εικόνας μέσω της συσκευής σου.

Στην αρχική οθόνη πάτα **Πώς παίζεται** για τον οδηγό, **Εξάσκηση** για μια δοκιμαστική παρτίδα με ζωάκια ή **Επιτεύγματα** για τη συλλογή τίτλων. Στις **Ρυθμίσεις παιχνιδιού** πάτα το **?** δίπλα σε κάθε επιλογή για επεξήγηση. Η **Αποθήκευση αγαπημένων** κρατά τους κανόνες στη συσκευή. Για να τους χρησιμοποιήσεις ξανά, πάτα **Φόρτωση** και μετά **Αποθήκευση**.

Η **Ρεβάνς** διατηρεί τους κανόνες και τους πόντους στο ίδιο δωμάτιο. Με αυτόματο dealer ξεκινά αμέσως νέα παρτίδα. Με άνθρωπο ανοίγει η οθόνη κωδικού στον dealer που έχει σειρά. Από τις **Προτιμήσεις** επάνω δεξιά μπορείς να ενεργοποιήσεις τις ειδοποιήσεις σειράς ή να προσθέσεις το παιχνίδι στην αρχική οθόνη.

Το στέμμα δείχνει ποιοι ισοβαθμούν στην πρώτη θέση με βάση τους συνολικούς πόντους του δωματίου. Το σπιτάκι ξεχωρίζει τον οικοδεσπότη. Μετά από νίκη, άνοιξε τον **Παίκτη της βραδιάς** από τα αποτελέσματα ή τα **Στατιστικά παρέας**. Η ανασκόπηση εμφανίζεται αυτόματα στο τέλος σειράς ή τουρνουά. Πάτα **Κοινοποίηση βραδιάς** για να αποθηκεύσεις ή να μοιραστείς την εικόνα με τους τίτλους.

Για ψηφοφορία online πάτα **Θέλω ρεβάνς**. Η **Αναίρεση** αφαιρεί την ψήφο σου. Ακόμη κι αν όλοι ψηφίσουν ναι, ο οικοδεσπότης ή ο dealer αποφασίζει πότε θα πατήσει **Ξεκίνα ρεβάνς**.

Άνοιξε τις **Βραδιές** στην αρχική οθόνη ή τις **Προτιμήσεις → Ιστορικό βραδιών** για να δεις τους νικητές των 20 τελευταίων ολοκληρωμένων σειρών και τουρνουά στα οποία συμμετείχες. Σε ισοπαλία εμφανίζονται όλοι οι νικητές. Το ιστορικό μένει στον συγκεκριμένο browser και κρατά μόνο ημερομηνία, είδος αγώνα, σκορ, ψευδώνυμα και avatar νικητών. Δεν περιλαμβάνει κωδικούς, προσπάθειες ή μηνύματα. Μπορείς να το διαγράψεις από την ίδια οθόνη.

## ☕ Support development

The footer pairs the local [Mr.Pharmacy llama](https://mrpharmacy.gr/wp-content/uploads/2024/07/favicon-blue-512x512-1-150x150.png) with an **Our sponsor** link to [Mr.Pharmacy](https://mrpharmacy.gr/). The link opens a separate tab without sending the referring room URL. No sponsor scripts or remote images load in the game.

The coffee button at the bottom right opens four support options. During play, scroll down past the board to find it. Choose **Buy Me a Coffee**, **BTC via Lightning**, **BTC on-chain** or **Bitcoin USD (USDB) via Spark**. Scan the QR or copy the address for the option you selected.

The four QR images are bundled with the game and work offline after the first load. The dialog makes no requests to payment providers. Following a link opens the external service or a compatible wallet. Support is optional and the game remains free.

**Κερνάς έναν καφέ;** Το κουμπί κάτω δεξιά ανοίγει τέσσερις επιλογές στήριξης με QR και αντιγραφή. Επίλεξε Buy Me a Coffee, BTC μέσω Lightning, Bitcoin on-chain ή Bitcoin USD (USDB) μέσω Spark. Όσο παίζεις, κάνε κύλιση στο τέλος της σελίδας για να το βρεις. Η στήριξη είναι προαιρετική και το παιχνίδι παραμένει δωρεάν.

## Player of the night

The crown follows the highest positive room point total across all series and tournaments. Tied players share it. The house identifies the host. A short announcement calls out ties and players one win away from the series title. It uses only room totals and series or tournament standings.

Open **Player of the night** from the results or session stats after the first win. The recap appears automatically at the end of a series or tournament. It includes the current seats and preserves ties in every category. The detective has the lowest average number of attempts across solved games. Other records cover the fastest solution, the most first-guess wins and the most successful Dealer Challenge defenses. Empty categories stay hidden. Fun titles such as **Lucky bunny** and **One tiny step away** appear only after a game and give no extra points.

**Share recap** previews a local PNG containing the public nicknames, portraits, titles and statistics. It excludes chat, guesses, codes and invites. New statistics count from this update onward in rooms created with an older release.

Online players, including the host and dealer, can use **Count me in** and **Undo vote** after a game. Spectators can see the count. Only connected players count and reconnecting restores a vote. The host or dealer chooses **Start rematch**. Votes clear for the next game. During tournaments, voting waits until the schedule ends.

**Records & rivals** in Session stats shows your fastest solution, fewest guesses and wins, draws and losses against individual rivals. The featured rivalry is the one with the most games together, breaking ties by the closest score. The comparison uses the final rankings of completed games where both made guesses while competing together. Equal ranks draw. Spectators, human dealers, skipped games and cancelled tournaments do not earn duel results. Improving an existing record gets a personal banner at the reveal.

Send a private 👑, 😂, 🤯 or 👏 to an online winner from the results screen. Select the recipient when more than one won. Cheers share the two-second emoji cooldown. Only sender and recipient see them, and they expire without entering room chat, shared results or later reconnects. Playful titles such as **Two-try llama** and **The almost club** are just for fun.

Open **Nights** on the home screen or **Preferences → Game nights** to revisit the last 20 completed series and tournaments you played, including ties. Solo and spectator sessions are excluded. This browser keeps only the date, event type, winning score and champions’ nicknames and avatars. The history excludes codes, guesses and chat. Clearing it here affects only this browser and retains a timestamp to prevent old results from reappearing on reload.

## Personal preferences

- Turn on **Preferences → Sound effects** to hear a spring on random picks, a squeaky mystery avatar, bubbles at an Emoji Party and the vault unlocking after a win. Your browser synthesizes the short effects locally, including offline.
- Each **?** in Game settings explains one rule, even when you can only view the rules. **Save favorite** keeps one local preset per play type (online, Solo and Pass & Play). It stores rule values, including a custom alphabet if selected. **Load** fills the form for review. **Save settings** applies it. A new game keeps Easy as the default until you choose otherwise.
- **Rematch** keeps the room, scores and rules. Automatic dealers start a new puzzle immediately. Human dealers get the code editor according to the chosen rotation. Surprise draws new options. During a tournament, complete the schedule with **Next game**. Use **Back to lobby** or **Change settings** to adjust the rules between games.
- Turn on **Achievements** in the game rules to earn badges. The home screen collection shows the four goals and keeps unlocked online and Solo titles locally in the same browser. Pass & Play displays each participant’s titles for the current session. Clearing browser data removes saved favorites and device badges.
- In online **Turns** games, a banner and tab title announce your turn. **Preferences → Turn notifications** optionally enables system alerts on compatible devices when your game tab is hidden and still connected. The game uses no external push service. A closed or suspended tab cannot deliver these alerts.
- **Preferences → Add to home screen** offers installation when supported or shows steps for the current device. The manifest uses relative URLs so the home screen icon opens the game, without a room invitation. Online rooms still require a network connection.

## Optional ways to play

The default remains Easy with scores visible and other players’ guesses hidden. Choose a preset at the top of **Game settings**, adjust the rules and save. **Easy party** starts with four digits and a human dealer. **Speed race** gives everyone 60 seconds with a computer dealer. **Tournament** uses rounds and one deal per player. Each preset starts on Easy and keeps the room's visibility and repeat rule.

- **Tournament** locks the roster and rules at the first start. Each participant deals once, in seat order, starting with the chosen dealer. Only tournament points decide the result. Tied high scorers share the title. No title is awarded at zero points. Spectators can still watch if enabled. Everyone must be online before each game. A temporary disconnect preserves the seat. A permanent departure or removal cancels the tournament. The host can stop it between games. Room points carry over.
- **Dealer Challenge** awards the human dealer a point if nobody cracks the code before the game timer expires or everyone uses all attempts. The default limit is two minutes if no limit is set. A correct sealed guess takes precedence. Manual stops give the dealer no point. In a tournament an unfinished deal with no winner is replayed.
- **Surprise round** selects the difficulty, length (3–6) and category (digits, English, Greek, English plus digits, colors or animals) for each game. A human dealer can still enter the secret. Turning surprise off restores the manual selections.
- **Achievements** include Lucky Shot for a first-try win, Speed Demon for solving in under ten seconds, Comeback King for winning on the last of at least two attempts and Vault Keeper for a Dealer Challenge win.
- **Hot streaks** are on in new rooms. The flame on your avatar starts after two consecutive wins, grows after three and turns blue at five. Shared wins count for everyone who solved it. Ordinary dealer turns are skipped. The best streak and collected titles appear in session stats. Toggle **Win streaks** in Game settings. Five surprise messages can also appear on rare results. They never affect points.
- **Share results → Group photo** makes a 1080-pixel-wide PNG on the device after a multiplayer game. It includes the date, player avatars, nicknames, crowns and awards. The roster excludes spectators, waiting seats and late arrivals who missed that game. The camera, room link, chat, guesses and secret are never used. Choose **Save image**, share from supported browsers or copy the text.
- **My notes** marks possible symbols per position. Online, a refresh in the same tab can restore notes, locked symbols and an unfinished guess. The game checks the seat, game, round, turn and attempt before restoring edits. On a new attempt, only locks and notes carry over. Leaving or finishing the game clears saved entries. This uses session storage when available. Dealer input and local games are excluded. Each Pass & Play player gets a separate scratchpad in memory.
- **Share results** opens a preview for the game, current series or tournament, night awards and the table of cumulative room points. Choose a PNG, native sharing where supported, or copy text. Images and text contain nicknames and results. Neither includes invitations, codes, guesses, chat or notes. Nothing is sent automatically.

## Rules

| Mode | How it works |
| --- | --- |
| Free-for-all | Guess independently. The first correct guess received by the server wins. |
| Rounds (default) | Submit once each. Scores appear together when everyone online has submitted or time runs out. All correct players win. |
| Turns | Guess in seating order. Disconnected players are skipped. The optional timer applies to each turn. |
| Survival | The final allowed guess can still win. A miss on that guess eliminates the player. The default is six attempts. |

- **Codes** contain 2–10 symbols from digits, English, Greek, English plus digits, colors, animals or a custom pool. Leading zeroes count. Input is uppercased and accents are removed. Repeated characters within a code and resubmitting a previous guess are separate settings.
- **Picture codes** use 12 colors with distinct shapes or 12 illustrated animals. Tap the picture keys to create a secret or guess. Each picture is one symbol. The same images appear in notes, attempts and the final reveal. Players using different interface languages see the same pictures and keyboard order.
- **Difficulty** starts on Easy with one key per distinct character in the secret. Medium adds up to two randomly selected unused keys, Hard up to five. Expert shows the entire alphabet. The server chooses one keyboard per game in alphabet order. It stays the same for everyone, including players who reconnect.
- **Player keyboards** unlock after a shared three-second countdown online. The server withholds the keys and refuses early guesses. The clocks start at zero when the countdown ends. The same rules apply to taps, typing, paste and direct submissions. With repeats on, each key can be used any number of times. No occurrence counts are sent. Tap **Last guess** to reuse a guess, then tap two filled boxes to swap them.
- **Reactions** let anyone in an online game send a quick emoji during play or at the reveal, once every two seconds. Three different people reacting within 2.5 seconds trigger **Emoji Party**. The room waits eight seconds before another burst.
- **Near misses** get a playful cue when your score is one short of a perfect guess, such as **3/4** or **4/5**. Only you see the cue, and only after scores are revealed. It gives no clue about the missing position.
- **Round progress** shows who has submitted, even with private scores. The host can set an optional timer. Disconnecting before submitting takes you out of the wait count. A guess already submitted still counts during a disconnect.
- **Group nudges** work with at least four online guessers in Rounds or Turns. In Rounds, submit first and tap a bell next to an outstanding player. In Turns, nudge the current player while you wait. Three different people trigger a single private wave. In **Preferences**, choose a visual notice (default), a 90 ms vibration where available, or Off. It works in the visible game tab. Reconnecting does not replay the alert. The llama picks a different quip for each consecutive nudge.
- **Skip move** is available only to the online host after the room has waited 45 seconds for one player's guess in Rounds or Turns. Pauses, the countdown and cooldown do not count. The host must confirm. It keeps the seat in play, consumes a move under an attempt limit and counts towards a ranking tie-break without recording a guess or score. Normal timer expiry is unchanged. The board and stats label the starting round for late arrivals.
- **After the reveal**, compare your own exact final-round guess with the code and score. A missed round has no guess. On a shared device, select your nickname, then hide the comparison before passing the device on.
- **Position locks** are private reminders. Select any box and type or erase without shifting other boxes. Use the padlock below a filled position to keep it across guesses or clear it by unlocking first. Locks never confirm correctness. Each local player has a separate draft. Online locks survive a refresh in the same tab until you leave or the game ends.
- **Room chat** opens from the speech bubble at the top of an online room. Each admitted player and spectator receives new messages. Each tab keeps its most recent 60 messages in memory until refresh or exit. The server validates and rate-limits short plain text (up to 240 UTF-16 units), attaches the sender’s seat and broadcasts only within the room. Chat is excluded from saved snapshots, replays and result images.
- **Private messages** open from a player’s avatar in the lobby or scores, the room chat recipient list or the purple lock with a yellow **!** for unread messages. Quick replies fill the composer for review. Each conversation has its own draft and up to 60 messages in this tab. Muting a player discards new incoming private messages from them locally until unmuted or until this visit ends. The red counter remains dedicated to room chat.
- The host can set **Game settings → Private messages** to **Always** (default), **Between games only** (lobby and results), or **Off**. Both seats must be online and admitted. The server routes a separate `whisper` event to those two sockets only, with no privileged copy for the host or dealer. The server processes the text for delivery, so this is not end-to-end encryption. Messages have no offline queue or server history. Room closure, leaving or refreshing clears the tab’s messages.
- **Chat settings** open from the sliders in chat. Read receipts are off by default. When you enable them in this browser, private senders can see **✓✓ Read** when you view the latest message. **Do Not Disturb** quiets private alerts for 15 minutes, 30 minutes or until you leave. Messages continue arriving and you can resume alerts early. The moon indicates a pause.
- **Reactions** open with the smile beside a room or private message. Choose one of six emoji. Another choice replaces yours and the same one removes it. Reactions are limited to the original recipients. Read receipts and reactions are live events. The server keeps a temporary index of recent message IDs in memory. Refresh, device transfer or server restart ends access to earlier events.
- **Podium and session stats** show the first three places, including ties. Winners share first place. Others rank by best result, then fewest attempts including host skips. The stats count completed games as a competitor, wins, average attempts per game and fastest correct submission excluding pauses. Players keep their records across series in the same room.
- **Limits** apply per player or per game. Timers and cooldowns use seconds. Zero disables a limit, except for the survival default. A game can end without a winner.
- **Visibility** controls what other players and spectators see. Public shows guesses and scores. Scores only (the default) hides the guesses. Private hides other players’ results and attempt counts. The human dealer sees live submissions, including pending guesses in rounds. Everyone sees the winning code and rankings at the end. Enable **Share all guesses after the game** to reveal previously hidden guesses too.
- **Roles** stay separate. The host can lock the room, remove players and control admission. Ready status is advisory. The host or dealer can edit rules in the lobby, pause, resume or end play. The human dealer starts the game and cannot change the active secret. Keep the same dealer, rotate in order, choose the winner or pick randomly. You can also transfer the role in the lobby.

## Offline play

After an initial online load, **Solo → Free play** works offline with all six built-in categories and additional custom sets in settings. You can play again on the same device, adjust timers or attempts and track your stats. Refreshing ends the local session.

Open the page while online, choose **Pass & Play**, add the players and pass the device at each privacy screen. Once the game has loaded, shared play works offline. Even free-for-all uses one guess at a time on one device. The device holds the secret in memory, so play with people you trust. Refreshing ends the local session.

## Run locally

From the repository root, use [Deno 2](https://deno.com/) with no package installation or build step.

```sh
deno run --allow-net --allow-env=PORT,HOST,ALLOWED_ORIGINS,ROOM_REDIS_URL --allow-read=. server.js
```

If you prefer Docker, build and run the image locally.

```sh
docker build -t crack-the-code .
docker run --rm -p 8000:8000 crack-the-code
```

Open [localhost:8000](http://localhost:8000/). For a local game on a trusted network, open the computer’s LAN address on each phone, for example `http://192.168.1.20:8000/`. Create invitations from that address so they work on the other devices. The server defaults to `HOST=0.0.0.0` and `PORT=8000`. Use HTTPS for public play.

## Publish your own copy

### Multiplayer server

1. Create a [Render Web Service](https://render.com/docs/web-services) from your GitHub repository. Select `main`, Docker, the root `Dockerfile` and the Free instance type. Use one instance and set the health check path to `/health`. The app reads Render’s `PORT`.
2. Optionally set `ALLOWED_ORIGINS` to a comma-separated list such as `https://your-name.github.io,https://your-service.onrender.com`. Use origins without paths or trailing slashes. Leaving it empty accepts any browser origin.
3. Deploy and check that `https://your-service.onrender.com/health` returns `ok`. The service also hosts the whole game at its root, with WebSockets on `/ws`.

A [free Render instance](https://render.com/docs/free) can sleep after 15 idle minutes. Allow about a minute for the first connection after sleep. Open the game and create a room before inviting friends.

### Optional room recovery

The hosted game uses a separate [Free Render Key Value](https://render.com/docs/free#free-key-value) instance. To enable recovery in your own deployment, create a Free instance in the same workspace and region as the web service. Leave external access disabled. Copy its internal Redis URL into the web service's `ROOM_REDIS_URL` environment variable and redeploy. Keep it out of the frontend and repository. Check the `X-Room-Store` response header on `/health`. Expect `redis` when connected, `memory` when unconfigured, or HTTP 503 with `unavailable` when the configured store is unreachable.

The free store uses volatile memory. A web server restart can recover the game while its snapshot survives. A store restart, eviction under memory pressure or expiry can erase the room. The server must still have the room and seat to restore your score. Keep the same browser profile and site. Clearing browser data, using another device or closing a private browsing session may prevent recovery.

### GitHub Pages

Pages serves the frontend. Online rooms require a running WebSocket server. In a fork, set `BACKEND` in `config.js` to your own service URL for Pages visitors. An empty value uses the current host’s `/ws` for local or standalone deployments.

The homepage and room invitations share a 1200 × 630 [preview image](assets/crack-the-code-social.jpg). If you publish a fork, set `og:image` and `twitter:image` in `index.html` to the absolute HTTPS URL of your copy. Keep the original `?room=` query on invitations by omitting a fixed `og:url` or canonical URL.

```js
export const BACKEND = location.hostname.endsWith('.github.io')
  ? 'wss://your-service.onrender.com/ws'
  : ''
```

For a custom domain, match its hostname too. Keep `.nojekyll`, push to `main`, then open **Settings → Pages → Deploy from a branch**. Choose **main** and **/(root)** and save. See [GitHub’s publishing guide](https://docs.github.com/en/pages/getting-started-with-github-pages/configuring-a-publishing-source-for-your-github-pages-site). Verify the published site by joining a room from a second browser.

## Architecture and limits

- `app.js` renders the browser UI. `settings.js` provides the bilingual rules form. `game.js` runs on the server for multiplayer and locally for Pass & Play.
- `server.js` owns the rooms and validates each action. Only a filtered `Game.view(id)` reaches each browser. Before the reveal only the human dealer receives the secret. With a computer dealer it stays on the server.
- `transport.js` reconnects using a private seat token held in the tab’s session storage. To recover closed tabs, the same browser can remember up to eight recent player seats in local storage, including the room code, nickname and private token. These entries expire after six hours and are pruned on access. The invitation includes only the room code. When persistent storage is blocked, returning after a closed tab may be unavailable. Sequence numbers prevent duplicate submissions on retry. Game, round and turn identifiers reject stale guesses. After 45 seconds offline, the host role can pass to another online player.
- `recovery.js` issues randomized, single-use PINs for players. Only the requesting socket receives the digits. Room snapshots retain a salted PBKDF2 verifier, attempt budget and expiry. The server rotates the private seat token on successful transfer and rejects replays. A lost browser with no previously created PIN cannot be recovered using a nickname alone.
- A room code grants access while the room is open. Share it privately and lock the room once everyone has joined. Use nicknames. No database or player accounts are required.
- Without a store, rooms and points live in one process until restart. With `ROOM_REDIS_URL`, `room-store.js` saves expiring private snapshots including the secret, guesses and seat tokens before actions are acknowledged. The last disconnect unloads the room from the web server. The first client to return restores the snapshot. Version checks prevent a previous process from overwriting newer state during deployment.
- Rooms expire after five minutes with everyone disconnected or six hours without gameplay or joins. A temporary exit disconnects the player without deleting their seat. Permanent exit and removal revoke it.

## Tests

With Node.js 24 and Deno 2 on your path, run `node --test tests/*.test.js`. The engine tests cover scoring, visibility, timeouts, roles and series. The integration tests start an ephemeral Deno server and connect independent WebSocket clients to check reconnects, simultaneous wins and filtering.

The restart test uses real Deno processes with a local Redis protocol fixture. To exercise a separate disposable Redis instance, provide its URL in `TEST_ROOM_REDIS_URL`.

For a browser check, run the game locally and make Playwright and its Chromium browser available, or set `BROWSER_PATH` to an installed Chromium-based browser. Run `node tests/browser.mjs` to play two games in three independent sessions including mobile profiles. Set `EXTENDED=1` for a full disconnect and recovery, a fourth tablet profile and three more games covering all difficulty levels. Set `BASE_URL` to test a hosted copy.

Run `node tests/offline.mjs` to check Solo, Greek mobile Pass & Play, private notes and local image export after an offline refresh. Run `node tests/party.mjs` for the tournament and optional rules, and `node tests/pictures.mjs` for a bilingual room using color and animal codes. Run `node tests/capacity.mjs` to check one 32-seat room on a server you control. This last test requires a server URL instead of a static Pages URL.

Run `node tests/welcome.mjs` to check the guide, interactive lesson, manifest, achievement collection, favorite rules, help buttons, turn alerts and rematches. Browser installation and notification permission are simulated so the test cannot install software or request real OS permissions.

Run `node tests/rounds.mjs` for default rounds, waiting avatars, private edits and locks, shared wins and bilingual room chat in three separate browser profiles.

Run `node tests/whispers.mjs` for private delivery, host exclusion, alerts, mute, draft isolation, host rules and reload behavior on mobile and desktop.

Run `node tests/chat-extras.mjs` for read preferences, Do Not Disturb, expiry and reactions. The `tests/challenges.mjs` browser test also checks an invitation-only daily board, a nickname conflict, opt-in after solving, automatic refresh and withdrawal.

Run `node tests/night.mjs` for a complete two-game series with a spectator, reversible voting, reconnection, new illustrated avatars, shared crowns, individual awards and recap image export in Greek and English.

Run `node tests/auto.mjs` to verify the automatic dealer in three browser sessions, hidden secrets, simultaneous rounds, shared wins, rematch and return to a human dealer.

Run `node tests/reentry.mjs` to check rejoining from home and a fresh tab, nickname protection, sealed history, automatic admission including a winning round, and permanent exit. Run `node tests/nudges.mjs` for the four-player nudge threshold with simulated vibration and muting.

Run `node tests/transfer.mjs` to move a sealed guess to another profile in a locked room and cheer a joint winner. Run `node tests/refresh.mjs` for online tab restoration and cleanup. Run `node tests/attendance.mjs` for a real 45-second wait, confirmed skip, limits and late entry. Run `node tests/rivalry.mjs` for bilingual duels, ties and personal records.

Run `node tests/levels.mjs` for bilingual offline Solo progression, retry, unlocking, storage and Free play at mobile and desktop sizes.

Run `node tests/blitz.mjs` for offline play, keyboard changes, countdown, replay, early exit, personal bests and both Blitz portraits. The daily tests in `tests/challenges.mjs` cover all four streak thresholds with past dates seeded only in isolated test profiles.

Run `node tests/blitz-friends.mjs` to check sharing, identical keypads, automatic resume, scoring, privacy and the final screen. Set `EXTENDED=1` to include an independent 60-second run with a brief connectivity loss. The extended `tests/night.mjs` run also checks a first-try hat trick and a five-win flame.

Run `node tests/boss.mjs` to check two-stage wins, losses and the avatar rewards. Run `node tests/challenges.mjs` against the server to check two separate daily runs, reload, streaks, sharing, friend invites and result comparison.

Run `node tests/coffee.mjs` to verify the bilingual sponsor link, the support button, all four QR files and destinations, copying, offline availability and game input isolation. The test never opens a payment page or wallet.

Run `node tests/fun.mjs` to check nickname dice, mystery avatars, three-person Emoji Party, private near misses after a sealed round, optional vault sound and local champion history across reloads and deletion.

## Credits

QR codes use [Kazuhiko Arase’s QR Code Generator](assets/qr.js) under MIT. [Nunito](assets/nunito-LICENSE.txt) and [Manrope](assets/manrope-LICENSE.txt) are bundled under the SIL Open Font License. See the [title artwork notes](ART.md).
