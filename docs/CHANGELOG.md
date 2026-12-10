# Changelog

One entry per deploy, newest first. Each entry is dated and grouped as **Added / Improved / Fixed / Removed**
(only the groups that apply). Write in plain words, the way Russell would describe it. Commit counts per day
come from `git log --format=%ad --date=short | sort | uniq -c`.

| Day | Commits |
| --- | --- |
| 2026-12-10 | 2 |
| 2026-12-09 | 2 |
| 2026-12-08 | 7 |
| 2026-12-03 | 22 |
| 2026-11-29 | 41 |
| 2026-11-28 | 46 |
| 2026-11-27 | 20 |
| 2026-11-24 | 3 |
| 2026-11-19 | 15 |
| 2026-11-18 | 4 |
| 2026-11-17 | 19 |
| 2026-11-16 | 1 |
| 2026-11-14 | 11 |
| 2026-11-13 | 27 |
| 2026-11-12 | 52 |
| 2026-11-11 | 31 |
| 2026-11-10 | 24 |
| 2026-11-09 | 130 |
| 2026-11-08 | 8 |

---

## 2026-12-10 — Wooden board depth (deployed 1:32 PM)

### Improved
- Wooden board: more depth, closer to a real hand-carved set. A warm light from one side now shades the pieces and casts real shadows across the board. The dark pieces are a deep ebony-brown instead of red mahogany, the squares are golden maple and dark chocolate walnut, the board and pieces have a hand-oiled satin finish (no plastic shine) with visible grain and pores, the squares have fine seams between them, and the frame is dark walnut. The cuts under each collar of a piece now sit in shadow, so they read as carved. The Default board is unchanged.
- Wooden board: the inlaid lines that ran under the A–H and 1–8 letters on the frame are gone, so the coordinates sit on clean wood.

## 2026-12-09 — Tap to talk, both at once (deployed 8:40 PM)

### Improved
- Voice: tap the mic button to turn your mic on and tap it again to turn it off. You no longer have to hold it.
- Both players can have their mic on at the same time, like a phone call. The button shows "Mic on", "<name> is talking" or "Both talking".
- Leaving the app or the game ending still turns the mic off right away.

## 2026-12-09 — Music keeps playing (deployed 8:28 PM)

### Fixed
- On iPhone, opening the app or making a move no longer stops music or podcasts playing from another app. Move sounds now mix in on top. When the ringer switch is set to silent, move sounds are muted too.

## 2026-12-08 — Buttons, tabs and spacing pass (deployed 8:42 PM)

### Improved
- Tabs no longer show doubled outlines. The Matches filter and the Settings switches are one dark track with the chosen tab lit inside it; every other set of tabs (Endgame Challenges, Your style, the editor) is a row of separate pills.
- Play online: the friend code and "Friend's code" boxes are two clean cards; the extra outline behind them is gone.
- Training, Matches and stats pages now use one spacing scale (4, 8, 16, 24, 32): 8 between cards, 16 after a title, 24 before a new section, 16 inside every card.
- Position editor: the piece palette is readable again (black pieces sit on light tiles) and its buttons match the rest.

## 2026-12-08 — Game-over banner fix (deployed 8:23 PM)

### Fixed
- On phones, the "Check" / "Checkmate — White wins" notice no longer sits on top of the captured-pieces strip under the top name plate. It now slides to the right of the strip; on very narrow phones the strip steps aside instead.

## 2026-12-08 — All Season look, part 2 (deployed 8:04 PM)

### Improved
- Visual upgrade, part 2: the All Season look now covers the rest of the app. Training (home, 21-day course, chapters, lessons, drills, speed rounds, Review, Endgame Academy and Challenges, saved games, the position editor, About, Your style), Matches, the stats pages, the "Your game, read" sheet, and the accuracy and plan blocks on the end-of-game card.
- On a computer, the course and stats pages now sit in one centered column (the course card used to hang to the left, and stats stretched across the whole screen).
- The board is unchanged, and the drill screens keep the board exactly where it was.

## 2026-12-08 — All Season look, part 1 (deployed 5:00 PM)

### Improved
- Visual upgrade, part 1: the app now matches the All Season / bugRoots look. Geist type everywhere, charcoal background, graphite cards lit from the top left, glass pills and bars, silver titles and small spaced labels.
- Restyled: sign-in, home screen and side picker, in-game plates, toolbar, Hint and gear, Settings, piece color picker, Boards, Play online, challenge pop-up, chat, end-of-game card and confirm dialogs.
- The board itself is unchanged.

## 2026-12-08 — New app icon (deployed 4:02 PM)

### Improved
- App icon is a sculpted red knight on black (home screen, browser tab, notifications).

## 2026-12-03 — Security headers and cleanup (deployed 6:12 PM)

### Improved
- Security: the site now sends a Content-Security-Policy that only allows the app's own files, the code libraries on jsDelivr, your Supabase project and the lichess endgame tablebase. Any other connection is refused. Other sites can no longer show the app inside a frame. Checked in a browser: the computer, Stockfish, puzzles and 2D/3D all still work.

### Removed
- Cleanup with no visible change: 9 CSS declarations that were always overridden, the hidden logo image on the sign-in screen (it was still downloading) and its styles, and duplicate line-wrapping rules. Measured on 26 screens: no style or pixel changes outside run-to-run noise.

## 2026-12-03 — Springy switches and sliding segmented controls (deployed 5:37 PM)

### Improved
- Settings switches now spring across with a little bounce, and the knob stretches while you press it, like iOS. Before, the list redrew instantly, so the switch never visibly moved.
- Segmented controls (Computer speed, Moving pieces, Timer, …) slide the highlight to your choice instead of jumping.

## 2026-12-03 — Swipe-to-close sheets, smoother sign-in, Online/Offline (deployed 5:18 PM)

### Improved
- Sign-in feels smoother. The form glides into place with the artwork instead of jumping. Safari's autofill no longer turns the fields yellow. After signing in, the keyboard closes, the board re-fits to the full screen, and the sign-in screen fades away (before, the board could show zoomed in until something resized it).
- Swipe down to close sheets, like iOS: Play online (on phones), "Your game, read", Training's pop-up cards and the phone chat sheet follow your finger and close when you let go far enough down.
- Friends now show just Online or Offline (no more "Last online …"), and the app no longer reports your last-seen time every minute.
- The live-games list stops refreshing while the app is in the background.
- Easier tapping: Pause, Resign, Piece colors, Reset camera and Training's close button respond to taps in a slightly bigger area (they look the same).
- Headings wrap into balanced lines and paragraphs avoid a lone last word.

## 2026-12-03 — Steel-blue app icon (deployed 4:20 PM)

### Improved
- App icon is now a sculpted steel-blue knight on black (home screen, browser tab, notifications).

## 2026-12-03 — New icon, Google-ready sign-in, no white flash (deployed 4:05 PM)

### Fixed
- Opening the app from the home screen in light mode no longer flashes white: iPhones and iPads now get black launch screens.

### Improved
- New app icon: a sculpted red knight on black. It's used on the home screen, the browser tab, notifications and the sign-in screen.
- Sign-in screen restyled: no logo row, so the knight artwork fills more of the screen, with pill buttons below. "Continue with Google" (white, appears once Google sign-in is switched on) sits above "Continue with email". A "Last used" tag sits on the edge of the one you used last. Create account now lives inside the email sheet.

## 2026-12-03 — New sign-in screen (deployed 2:03 PM)

### Improved
- New sign-in screen. Artwork of the app's own red knight facing the black army, then the name and two buttons within thumb reach: "Sign in with email" and "Create account". There are no more tabs. The form opens in one sheet (back arrow, show-password eye, errors right under the button) that also handles password resets.
- The email you last signed in with on this device shows on the sign-in button with a "Last used" badge and is filled in for you.

## 2026-12-03 — Faster speed rounds, honest course times, and I disagree (deployed 2:45 AM)

### Added
- "I disagree" on review cards from your games. Pick a reason (and say more if you like). The engine looks deeper at both moves. If your move holds up, the card goes away, that move won't be flagged again, and small slips stop being flagged. If not, it shows both lines side by side. Review → From your games lists those cards and what the engine has learned, with a way to reset it.

### Improved
- Black pieces are plain black everywhere: your color no longer outlines them on the 2D board. Only White pieces wear a color.
- Against the computer, when you play Black the computer's White pieces are plain white instead of your color.
- Speed rounds: a big clock that fills toward the 15-second target and a dot for each puzzle. A miss no longer stops the round to show the answer; you go over your misses at the end, with no clock, and they still go into your review deck.
- Course times are honest now: each step's estimate comes from what it holds (the first morning is about 45 minutes, not 2 hours), and every session stays under 90 minutes.
- "The idea" lesson page has an iOS reading layout: a read-time line, the text in one card, "What to look for" as a checklist, and full-width buttons ("Start practice").

## 2026-11-29 — New About Training and swipe back everywhere (deployed 2:00 PM)
### Improved
- About Training is rewritten and redesigned. It opens with your own numbers: your rating on the five difficulty bands, how settled it is, and your chance of solving a puzzle below, at and above your level with exactly what a solve or a miss would do to your rating right now. Each section now explains why things work the way they do (Elo, where Lichess puzzles come from, spaced review, Lucena and Philidor) in a quieter line under the row, and shows your Review deck.
- Swiping in from the left edge now also works on puzzle, drill, lesson and challenge screens: a round back arrow follows your finger and letting go goes back one step (to the chapter or list you came from), not out to the board.
### Fixed
- Choosing a side: touching or swiping on the White / Black pill no longer lights up a big gray box over half of it; it looks the same as swiping the board.

## 2026-11-29 — Clearer pieces on the Default board (deployed 1:15 PM)
### Improved
- Default board: the 1–8 and A–H labels sit a little farther out on the frame, away from the pieces.
- Default board: pieces stand out more on the dark squares (a brighter edge light and stronger reflections), and the dark gray background is about 10% brighter.

## 2026-11-29 — Side chooser pill and Training tweaks (deployed 1:09 PM)
### Improved
- Training home: About Training now sits right under Your style instead of at the bottom.
- Choosing a side is one clean card: the White and Black buttons became a single pill (White on the left, where its army sits) above the difficulty slider. Tap a half to pick it, or swipe the board or the pill itself: that side fills with color from its end, smoothly, the further the board turns toward it (and drains back as you swipe back), with no jumps; its arrow slides out and the pill glows once letting go would pick that side.

## 2026-11-29 — Faster start-up and cleanup (deployed 11:31 AM)
### Improved
- Faster start-up: three.js, its add-ons and chess.js now load as their minified builds (about 1.3 MB less code to download and parse on a first visit), and the marble board's painted stone is kept on the device after the first visit instead of being repainted on the graphics chip every time the app opens. Nothing looks different.
### Removed
- Leftover code: an unused function, two unused variables and 39 style declarations that were always overridden by later rules. The offline cache drops the old full-size library copies.

## 2026-11-29 — Marble, wood and Training polish (deployed 3:24 AM)
### Improved
- Training: swipe in from the left edge of the screen to go back a page, like Safari. The page follows your finger; on the Training home it closes back to the game.
- About Training: paragraphs fill the full width on iPhone (Safari was breaking lines too early), and the note about saved progress at the bottom is gone.
- About Training: the same iOS grouped finish as the Training home (bold section titles, rounder groups, inset hairlines, easier-to-read text), and the note at the bottom no longer runs off the edge on phones.
- Training home: everything is listed out (no More practice fold) in the same order: Your style, then Sharpen, then Practice. The whole page has an iOS grouped-list finish: one surface color, rounder groups, smaller icon tiles, inset hairlines, thin chevrons and bold section titles.
- Phones: the chat button is now the same dark glass as the gear, with the chat bubble in your color; the gear is an outline drawn with the same line weight as the chat bubble.
- Default (marble) board: new, believable polished marble (soft cloudy white with grey veining, deep black with bright calcite veins) painted once on the graphics chip; hairline joints between squares; a calm frame of quiet polished black marble (no bright veins) with the floating coordinates kept, and a bright inlay line round the field. Reflections of the pieces in the black squares are much softer, so black pieces no longer cloud the dark squares.
- Wooden board: the pieces are now polished boxwood and rosewood with real turned-wood grain (soft, irregular growth lines that fade in and out, fine pores, a hard glossy finish) instead of a dull matte look; the squares' grain is calmer and less busy.
- 3D board: dragging with one finger now turns the view around a point at the depth you touched (level with your finger, centered left to right), with a short glide when you let go. Before, it orbited a fixed point, which felt jumpy when zoomed in.
- 2D board: black pieces are easier to read, with lighter, bolder detail lines and a softer highlight on top.

## 2026-11-29 — Your style, own palette (deployed 2:17 AM)
### Improved
- Your style no longer uses your color anywhere: it has its own calm silver palette with softer greens and corals. The accuracy chart is a smooth line over a soft fade with ringed dots, Focus next is a quiet card with a white button, and the bars have a subtle depth. The chart is drawn at its real width so the dots stay perfectly round.

## 2026-11-29 — Play online polish (deployed 2:05 AM)
### Improved
- Play online: tighter iOS layout — section titles line up with the card text, even spacing between groups, friend-list dividers start at the name like iOS, and the account email has room above Sign out.

## 2026-11-29 — Dock final pass (deployed 2:00 AM)
### Improved
- Phones: a solid, cleaner gear icon; Hint is now the same height as the gear and your plate so the top row lines up; buttons give a small press feedback.

## 2026-11-29 — Glass phone dock (deployed 1:58 AM)
### Improved
- Phones: the bottom toolbar, chat, gear and Hint share one glass look like iOS Safari: same 52px height for the toolbar and round buttons, even 12px side margins, an 8px gap, evenly spaced controls and a soft top highlight.

## 2026-11-29 — Your style, second polish (deployed 1:47 AM)
### Improved
- Your style: the action button under By phase is a quiet gray pill, more room between traits, softer section titles, smoother sliders.

## 2026-11-29 — Calmer Your style page (deployed 1:50 AM)
### Improved
- Your style: the sliders and bars are plain neutral sliders now instead of your color, the weakest phase is marked in red, and the tabs are neutral. Green and red still mean good and bad.

## 2026-11-28 — Settings gear, declined-invite alerts (deployed 11:07 PM)
### Added
- When someone declines your invite, you get a push notification saying so.
### Improved
- Phones: Settings is now its own gear button right above the chat button (black, the gear in your color); the "…" left the toolbar and Hint sits just left of the gear.
### Fixed
- Color picker: the last digit of the color code was slightly cut off; the field is a touch wider now.

## 2026-11-28 — Fix for older browsers (deployed 10:18 PM)
### Fixed
- The 10:05 PM update didn't start in Firefox or on older iPhones and browsers (Safari before 18.4, Chrome before 133): the board never loaded. It loads everywhere again.

## 2026-11-28 — Hints vs the computer, your exact color, stats look, faster start (deployed 10:05 PM)
### Added
- Hint button in games against the computer: shows one good move as a green arrow and says it ("Hint: Knight to f3"). Three per game; tap again to hide it or bring the same hint back for free. It floats at the bottom right of the board area (on phones level with your name plate), so the toolbar keeps its size.
### Improved
- Full stats page matches the new Matches look: a segmented win/draw/loss bar, the record with colored dots, and flatter endings and sections.
- Settings switches keep a thin edge on the knob, so it stays visible when your color is very light.
- The app opens a little faster: Training's code loads the first time you open Training (or quietly in the background after the board is up), not at startup.
- Online games check for your opponent's move less often while the app is in the background, saving battery, and catch up the moment you come back.
- Your color now matches everywhere: buttons, sliders, badges and highlights use the exact color you picked (a faint color stays faint), with dark text on light colors so it stays readable. While picking, the Save button and slider show the color you're choosing.
- Settings → Timer: cleaner layout with even margins; the amount reads "Minutes each … 10" with a tidy number field that lights up in your color while you type; the time-out rule's explanation sits right under its choices in smaller type.
- Color picker: the # stays put while you type (only the six digits are editable, and anything that isn't a hex digit is ignored); the code and brightness sit in one clean group, no blue box around the field, and the gray shortcut you're on is ringed.
- Vs the computer, the White pieces are always your color (even when you play Black), and the 2D board shows your color just like an online game.
- Play online: the color wheel button sits a little further in from the left edge of the name field.
### Fixed
- On iPhone-size screens (up to 400 px wide) the "…" button ran under the chat button once a game had moves (the Save button made the toolbar too wide); the toolbar's icons are a touch narrower there now.
- The color picker's piece preview showed dark, nearly black pieces; it now shows the real color.
- Settings no longer squeezes its rows on shorter screens (the timer amount slid under "When time runs out"); the card scrolls instead.
### Removed
- Play online no longer shows the leftover "Live match connected · N half-moves saved" line under the invite link.

## 2026-11-28 — Polished 3D pieces, Matches page, color picker, cleanup (deployed 5:38 PM)
### Improved
- Color picker: tap the hex code to type any 6-digit color and save exactly that; cleaner flat layout (color dot + code field, brightness row, even Cancel/Save buttons).
- Game over bar has back/forward arrows, so you can step through the finished game right on the board (3D too) without opening the full review.
- Play online: your color sits as an icon left of your name; tap it to change color, tap the name to rename.
- Home: the Friends button keeps its edge after you tap it, matching Training.
- The last three Training icons (Unlimited Puzzles, Endgame Academy, Endgame Challenges) are line icons like the rest.
- Sliders like Brightness in the color picker use your color instead of system blue.
- 3D pieces polished up close: the knight's eye is a clean round ball in a smooth socket, its ears and mane locks are smooth, the bishop's cut is crisp, the queen's crown points are clean, and the rook's and king's edges no longer show facets.
- Matches page: the All / Humans / Computer filter is one even control; the record card is flatter (win rate, counts with colored dots, a segmented bar) with Average accuracy and the full stats as rows; Accuracy is labelled once over its column, and each game's line shows your side, how it ended and the date.
- 3D pieces load faster: they are carved once per device and kept, so later visits skip the carving; the board also draws about a fifth fewer triangles and uses much less memory.
### Removed
- Leftover styling that never showed and a few duplicated bits of code (nothing looks or works differently).
- The old Daily puzzle card code (its Play button lives in the rating card now).

## 2026-11-28 — Flat visual pass (deployed 1:48 PM)
### Improved
- Blunder check: the Blunder button no longer gets squeezed to "Blund...".
- Flat visual pass across the whole app: no gloss, glows or gradients; quiet cards with hairline edges; sentence-case labels; lighter number weights; row actions and selections tinted in your color; line icons in Training; green, blue and gold leftovers (switches, running clock, chat bubble, side picker, end card) now use your color.
- Your path and the course day page: your color instead of green, cleaner Day badges, neutral lock icons, scrolling filter pills, shorter intro.

## 2026-11-28 — Daily puzzle Play in the rating card (deployed 1:00 PM)
### Improved
- Daily puzzle row removed from Training; its Play button now sits at the right edge of the puzzle rating card.

## 2026-11-28 — Your color on every button, friend colors, one-screen Training (deployed 12:51 PM)
### Improved
- Daily puzzle card lost its gold glow; it matches the other rows and Play uses your color.
- Training home icons are now matching dark neutral tiles in your color, lined up in one column.
- Training home fits on one phone screen: tighter spacing, "You" label removed, Your style now above More practice, shorter Daily puzzle line.
- Course card on Training: dropped the "21-day course" label; the day now sits centered on the right, with cleaner spacing.
- Blue buttons, links and highlights across the app now use your piece color; the Play online sheet got a polish pass (matching card surfaces, glossy buttons, neutral Waiting badge, "In Training → Matches").
- Friend avatars now show each friend's chosen piece color (light gray if they haven't picked one).

## 2026-11-28 — Your color everywhere, Training and Friends, walkthrough fixes (deployed 12:25 PM)

**Improved**
- Swipe to remove (Review and Saved games) works like iPhone Mail: the row slides as a solid card, a short swipe leaves a Remove button to tap, a quick flick removes, and swiping right on Review does nothing.
- Course order: day 16's "Defending" now teaches defending against combinations (forcing moves first, overloaded pieces, declining sacrifices) and proves it with defensive puzzles. The king-and-pawn defense lesson and the "hold it" challenge moved to day 18's "Stopping a pawn", the same day as the opposition and the square rule.
- About Training explains the 21-day course and that chapters, lessons and challenges open with it.
- Spot the threat and Blunder check fade the board while a position loads, so it no longer looks like a new game.
- Your path badges read "Day 1"; shorter subtitles in More practice; saved games show opponents by their current name.
- Training polish: cards have a soft top light, hairline edge and shadow; icon tiles and red buttons have a glassy highlight; the next step glows; rows dip slightly when pressed; section labels and numbers are tidier; Review on Training home reads "2 cards due today".

- The app's main color follows your own piece color: buttons, icons, highlights, the course card and progress all switch to it, and change again the moment you pick a new color. Red until you choose one; very light or dark picks are adjusted so they stay readable. Win/loss and warning colors stay green and red.
- Home buttons renamed: **Training** (puzzles & lessons) and **Friends** (play online).

**Fixed**
- By phase: a tie now says so ("Opening and middlegame tie at 75%, but the opening cost you more accuracy") instead of the broken sentence.
- The Training home course card names the current session's chapter ("Morning: Checkmate basics"), not the whole day.

## 2026-11-28 — Review swipe, simpler Training home, course path lines (deployed 11:39 AM)

**Added**
- Review: swipe a row (Spot the threat, Blunder checks, From your games, Puzzles) left to remove those cards from your review, with a few seconds to undo.

**Improved**
- Review page spacing: more room between the summary, the rows and the Start button, and taller rows.
- Training home is simpler: the course and the daily puzzle lead, Review shows up top when cards are due, and the drills and tools fold under **More practice** (it remembers if you leave it open).
- The course reads as a path: a line joins each session's steps (green as you finish them), every unit's days run in one sideways strip joined by a line with the next day peeking in, and Spot the threat's two steps are joined too.

## 2026-11-27 — Cleanup and performance audit (deployed 10:53 PM)

**Improved**
- The Play online lobby stops its every-3-seconds refresh while the app is in the background (it refreshes the moment you come back), and the friends list is only redrawn when something in it changes.
- Online games sync faster: the game, its moves and the clock actions are read together, so each sync takes 2 trips to the server instead of 4.
- App icons recompressed without any visible change (about 9 KB smaller).

**Fixed**
- The "Pick your side" panel now gets out of the way as soon as you open the chat on a phone, and comes back when you close it.
- Remove → "Sure?" on a friend no longer flips back early (the list was being redrawn every few seconds).
- Reopening "Your game, read" no longer leaves the previous sheet's Escape-key handler behind.

**Removed**
- 351 CSS declarations that never applied (always overridden by a later rule), three style rules no element uses, two unused animations, an unused icon, a setting that was saved but never read, and five unused entries on the app’s internal API. Nothing on screen changes.

## 2026-11-27 — Spot the threat upgrade (deployed 9:19 PM)

**Improved**
- Spot the threat explains itself: a two-step tracker (1 Find their threat → 2 Your move: stop it), the setup in plain words ("You (White) just played Nf3. That gave Black a strong threat…"), and pieces named by color instead of "enemy". Once the threat is found it says clearly that it's your move.

**Fixed**
- Spot the threat: finding the threat yourself shows a green success card (Show me stays yellow).

## 2026-11-27 — 21-day course, defense days (deployed 9:04 PM)

**Changed**
- The course is now 21 days instead of 30, still with a morning and an evening session of about 2 hours each. Topics that belong together share a day: the morning teaches the attack, the evening how to stop it (or the second half of the skill).
- New order, each day resting on the ones before it. Every attack the course teaches now has a defense day partner where one fits: the morning teaches the attack, the evening ("How to stop it") the defense, finishing with Spot the threat.
  - Foundations: Checkmate basics + Develop and castle · Free pieces + Guard your pieces · Attacking f2 and f7 + Stopping early attacks · Unit test
  - First tactics: Forks · Pins · Skewers + Forks and pins coming · Discovered attacks · Trapped pieces · Unit test
  - Checkmates and attack: Back-rank mates + Back-rank danger · King and queen mate + Rook mates · Mate in two + Longer mates · Attack the king + Escaping mate threats · Unit test
  - Combinations: Deflection and sacrifice + Defending · Unit test
  - Endgames: King and pawn basics + Stopping a pawn · Winning pawn endings · Winning rook endings + Holding rook endings · Final test
- Three new defense chapters: Stopping early attacks (with the …g6 / …Nf6 defense shown on the board), Stopping a pawn, and Holding rook endings (Philidor). Rook endgames split into Winning rook endings (Lucena) and Holding rook endings.
- Course days restart at day 1 with the new plan; chapters, lessons and challenges you already finished carry over and tick their blocks off automatically.

## 2026-11-24 — 30-day course (deployed 3:43 PM)

**Added**
- 30-day course: one locked course for every account, in six units (Foundations, First tactics, Checkmates, Openings and attack, Combinations, Endgames), with a unit test at the end of each and a final test on day 30.
  - Each day teaches one topic: a morning session to learn it (warm-up, the idea, practice, prove it, a game) and an evening session to make it stick (speed round, more puzzles on the topic, mixed review from earlier days, Spot the threat or Blunder check, a game). Each session is about 2 hours.
  - A day opens when the day before is finished; the evening opens after the morning. Puzzles, drills, speed rounds and finished games count toward the block you started.
  - Chapters, Academy lessons and endgame challenges stay locked until the course reaches them; everything else opens once the course is done.
  - The 30-day course card replaces the Your path card at the top of Training; Your path now lists chapters in course order.
- Five new chapters: Develop and castle (with a model opening on the board), Attacking f2 and f7 (with the four-move mate), Trapped pieces, Attack the king, and Rook endgames.
- Your path filter gains Openings.

**Changed**
- Everyone starts the course at day 1: Academy lessons, endgame challenges and chapter progress reset once when the update loads. Puzzle rating, review cards, drill and speed records, and your game history (Your style) are kept.
- Your path numbers each chapter by its course day, and chapter pages say which day they belong to.
- Your style never sends you into a locked chapter: locked fixes show the day they open, and Focus next offers Spot the threat until then.
- A course game counts as soon as the block before it is done, so there's no need to tap Start first; review cards of any kind count toward the warm-up; every session adds up to about 2 hours.

## 2026-11-19 — Your path: filter, steps, goals (deployed 11:15 PM)

**Improved**
- Your path: a filter at the top (All, Tactics, Mates, Endgames, Defense), so chapters like Skewers are quick to find.
- The Your path card counts steps as well as whole chapters, so Academy lessons you've already mastered show as progress.
- Each chapter page says what you'll be able to do once it's finished.
- Your path follows your games from 3 games instead of 5, so it agrees with Your style's Focus next sooner.

## 2026-11-19 — How you finish, Your style visual pass, cleanup (deployed 9:14 PM)

**Added**
- Your style: a "How you finish" card with sliders for how you trap the king once you're winning — Lets wins slip ↔ Closes out wins, Chases with checks ↔ Boxes the king in, Slow to finish ↔ Finishes fast, and King hides ↔ King joins in. They read games where you got a rook or more ahead (computer games already on your phone count; online games count from now on).
- How you play: a sixth slider, Slow start ↔ Quick development.

**Improved**
- Your style, visual pass: your clearest traits show as chips under your style word (green = a strength, red = costing you games, blue = just your style); slider fills and labels use the same colors; Focus next moves up, right under the summary.

**Removed**
- Cleanup: one shared helper now rebuilds a computer game's moves (it was copied in four places), and an unused accuracy style left from the old Your style page is gone.

## 2026-11-19 — Your style: How you play sliders (deployed 8:59 PM)

**Improved**
- Your style: a new "How you play" card near the top with five sliders between opposites (Patient–Aggressive, Keeps pieces–Trades pieces, Solid–Loose, Punishes mistakes–Misses chances, Quick games–Long grinds). Each shows where you sit, what that means for your games and the games behind it.

## 2026-11-19 — Skewers, Your style, walkie-talkie polish, app badge (deployed 8:52 PM)

**Fixed**
- Walkie-talkie: the microphone turns off the moment you let go (about 0.2 seconds: your last syllable still goes out, then it closes and the iPhone's mic light goes out). The button lets go instantly.
- Walkie-talkie: fixed a quick press-release-press opening the microphone twice and leaving one running.
- Walkie-talkie: "Talking…" now appears only once your voice is actually going out (the button shows pressed while the mic starts), the other phone's speaker fades out instead of clicking when you stop, pressing again right after letting go reuses the same mic, a second finger lifting no longer ends your press, and an incoming call, Siri or switching apps ends the press cleanly.
- The number on the app icon: opening the app resets it to 0, and an invite's alert and number go away when it's declined or runs out.
- Puzzle hints and results no longer lead with "Endgame tactic: count tempi…" on puzzles that are also tagged endgame (most skewers are). The chapter's own theme comes first, then the tactic, then broad tags.

**Improved**
- Skewers chapter:
  - The Learn step adds two worked examples on the board, one tap per step: a check that wins the queen, and a queen in front of a rook. The reading now covers when a skewer works (your piece can't just be taken, and the piece behind is worth winning).
  - Practice and Speed rounds use puzzles where the skewer is your first move, so you practice the pattern itself. Prove it can still need a setup move first.
  - The first hint rings the two pieces on the line and names them, for example "The king on f7 and the queen on e7 stand on the same rank."
  - After each skewer puzzle, solved or shown, the explanation describes that skewer: the move, the two pieces and what it won.
  - Spot the threat calls a skewering check a skewer even when a block was possible.
- Your style page, rebuilt:
  - The Training card shows your style and what to work on at a glance, for example "Builder · focus: guard your pieces".
  - A summary card on top: your style in a word (Builder, Attacker, Finisher, Trader or Defender), your record, win rate, average accuracy, results as White and as Black, and an accuracy line across your games with each dot colored by the result. Tap a dot to see that game and open it.
  - A filter for All, Online and Computer (it appears once you have at least 3 games of each).
  - What you go for: marks the plan you win most with; tap a plan for what it means and how to get more out of it.
  - What costs you: each mistake fits on one line with its Practice button, then how often and whether it's Improving or happening More often lately; tap it for your latest real example and a button to open that game.
  - By phase: three side-by-side tiles ("solid in 8 of 10") with the weakest one highlighted, the reason it's weakest and a button straight into the drill for it.

## 2026-11-18 — Audit cleanup, invite line, pop-up overlap (deployed 7:33 PM)

**Improved**
- Fixed: "Pick your side" and the mic button no longer sit on top of Settings (or other pop-ups) before an online game starts.
- Code audit: removed 98 lines of unused code and styles (a permanently hidden "Live games" shortcut, hidden Instant/Preview/History buttons, account-strip styles no layout uses) and a stray 93 KB test screenshot that was being deployed. No visible change.
- The invite status fits on one line: "Waiting for Lindsay · 53s left".

## 2026-11-17 — Walkie-talkie voice, names and wording polish (deployed 7:20 PM)

**Changed**
- Voice chat is now a walkie-talkie: while you're both in an online game, hold the mic button to talk and let go when you're done. While you hold it, the other player's mic button lights up green with "<name> is talking". No more ringing or Join; the line connects quietly in the background, and the mic turns off after 45 seconds without talking.

**Fixed**
- Voice chat on iPhone: the microphone failed to start ("InvalidStateError") because move sounds had switched the phone's audio to playback-only. Calls now switch it to play-and-record, and move sounds leave it alone during a call.
- Invite button turns back to the blue Invite as soon as the countdown reaches 0, and the "Waiting for…" line clears.
- American spelling throughout: practice and defense (chapter progress carries over).

**Improved**
- One name for each thing: asking someone to play is always an "invite" (Challenges is only the training hub), the online sheet is "Play online" and messages point to the Online button, and messages say "Couldn’t…" consistently. End-of-game headings read like sentences ("Checkmate — White wins").
- Removed leftover setup messages ("needs the new database update") and the old voice-call notification from the server.
- Wording pass over every message in the app: 116 fixes (71 clearer or more grammatical sentences, 45 American spellings such as color, center and gray).

## 2026-11-17 — Stockfish analysis, online draws and takebacks, premoves, PGN, offline (deployed 11:05 AM)

**Added**
- Stockfish (the world's strongest engine) now runs on your device for game review, accuracy grades, hints and lesson checks. It loads the first time you open a review. The computer opponents are unchanged.
- Online games: offer a draw or ask to take back your last move from the Resign (×) button. Your opponent gets Accept / Decline.
- Premoves: during the computer's or your opponent's turn, tap a piece and a square; the move plays the moment it's your turn (if still legal). Tap a piece to cancel.
- Settings → Game record: Copy PGN (paste into any chess site), and Set up… to start from a pasted FEN position or continue a pasted PGN game.
- The app now works offline for practice games and lessons.
- Crash reports from signed-in players are saved so bugs can be found and fixed.
- Browser tests run on every push (computer game, premove, PGN, review, home buttons).

**Improved**
- The computer opponent searches deeper in the same time (it remembers positions it has already looked at), most noticeably in endgames.
- Adaptive puzzles: every third one comes from the theme you miss most.

**Fixed**
- Online games now end in a draw on threefold repetition (the server already handled mate, stalemate, insufficient material and the fifty-move rule).
- Security: the friends check only answers about your own friendships.

---

## 2026-11-16 — Pawn rule for the Seconds timer (deployed 6:30 PM)

**Added**
- The pawn rule now works with the Seconds (per-move) timer too. At 10 seconds left (or half the move time on very short clocks) you can give up one of your pawns instead of moving; the next move starts with a fresh clock. Let it run out and your opponent removes one of your pawns, then you get a fresh clock to move. Settings → When time runs out offers Game ends or Pawn trade for Seconds. (Database and server changes are already live.)

## 2026-11-14 — Settings title clear, home buttons and name plate fixed (deployed 12:50 PM)

**Fixed**
- Challenges and Online buttons are back on the home screen, and your name plate shows again during games (a pop-up rule was matching pop-ups that were closed).
- Settings: the Challenges / Online buttons no longer cover the Settings title. Top controls step back while a pop-up is open, and Settings starts just below them (it scrolls on small phones).

## 2026-11-14 — Swipe to close, green Online outline, timer at the bottom of Settings (deployed 12:24 PM)

**Added**
- Pull the Play online sheet down to close it (phones).
- The Online button's outline turns green when any friend is online (red when none).

**Improved**
- Settings: the timer is laid out like the others (label on top, None / Seconds / Minutes full width, the amount on its own line) and now sits at the bottom, with "When time runs out" under it for minute clocks. The Settings box stays pinned near the top, so picking a timer option no longer makes everything jump.

## 2026-11-14 — Back to the iOS look on black, overlap sweep (deployed 10:10 AM)

**Improved**
- Back to the iOS look (system font, blue iOS buttons and links, iOS section headers, the difficulty slider and SWIPE hint), now on a blacked-out background: near-black sheets with dark-grey iOS cards.

**Removed**
- The chess-clock skin and the Newsreader / Instrument Sans fonts (ivory buttons, serif headings, strength keys).

**Fixed**
- Your name plate no longer sits on top of pop-ups (Settings, Boards, colour picker, End this game?).
- Your path: chapter rows grow to fit their text (the highlighted chapter's title was cut off).
- Lessons: the board fits above the lesson panel instead of running under it (the A–H letters were hidden), on phone and desktop.
- Chat panel and Boards sheet now match the near-black of the other sheets.

**Kept**
- Settings: "When time runs out" on its own full-width row. Review bar: the empty status capsule stays hidden.

## 2026-11-14 — New fonts, roomier spacing, Settings and review bar fixes (deployed 8:29 AM)

**Improved**
- New fonts, served from the site itself: Newsreader (book serif) for headings and Instrument Sans for everything else, so the app looks the same on iPhone, Android and desktop. Small text is now at least 13.5px, and list rows and settings rows have more room.

**Fixed**
- Settings: "When time runs out" choices no longer get cut off; they sit on their own full-width row.
- Review bar: the empty status capsule no longer sits on top of "Full review".

## 2026-11-13 — Chess-clock look, Play online polish, Now Playing fix (deployed 10:47 PM)

**Improved**
- New look across the app ("chess clock"): matte warm-charcoal panels, ivory text, buttons that press like clock keys, headings in Apple's book serif, sentence-case labels, and your own piece colour as the only accent. Gone: glossy red gradient tiles, glows, frosted glass and letterspaced capitals. Home screen strength is now five keys instead of a slider. Settings matches too: ivory selected options and switches, and the timer note lines up with its row. All in `chess-skin.css`.
- Play online sheet polish: one clean name field (Save lights up only when you change it), a colour for each friend's avatar, "In game" in green, friend-code row matching the cards, each of your games shows Your turn / Their turn / pawn choice / Paused and when the last move was, small link and cancel icons instead of pills, and Record & past matches as a proper row.

**Fixed**
- Leaving or closing the app no longer leaves it stuck in iPhone's Now Playing bar: the sound engines close and the audio session is handed back; sound starts again on your next tap.
- Watch live no longer shows abandoned games. Paused games and games waiting on a pawn choice drop off after an hour without a move; other games after 20 minutes.

## 2026-11-13 — Accurate threat explanations, Stockfish-checked Blunder check (deployed 10:07 PM)

**Fixed**
- Blunder check answers are now checked by Stockfish (depth 18) instead of the quick in-browser engine, which got about 1 in 8 "safe" moves wrong. Puzzles whose first move isn't really a mistake are skipped, and "their best reply" is Stockfish's. Old review cards are re-checked against the verified answer. Answers ship in `chess-blunder-check.json` (no database change).
- Spot the threat and Blunder check now name the tactic from what the move actually does (skewer, pin, fork, free capture, check, mate) and say which pieces are involved. A plain check is no longer called a skewer just because the puzzle is tagged that way. A skewer, pin or fork is only named when the puzzle's solution really wins the piece it names (checked on all 5,627 drill puzzles: 100% match); a check that can be blocked or captured says "you have to answer the check" instead of "your king has to move".

## 2026-11-13 — Typed timers, time-out rule, End game, Matches, swipes, landscape (deployed 8:51 PM)

**Added**
- Settings → Timer is now **None / Seconds / Minutes** with a box to type any amount (5–600 seconds per move, or 1–180 minutes each).
- Settings → **When time runs out**: Game ends, Switch to 60 seconds a move, or Pawn trade (minutes clocks only). In Pawn trade you can give up a pawn of your choice for +1:30 once you're at 10 seconds or less; if the clock hits zero, your opponent removes any pawn and you get +3:00.
- **End** button for online games (was Leave): it truly ends the game for both players, and ended games are deleted and never count or show up anywhere.
- Challenges → **Matches**: your W/L/D record with All / Humans / Computer buttons, plus every finished game. Tapping a computer game opens its plan read (what you aimed for and what to fix).
- Saved games: swipe left (red) to delete, with a few seconds to undo; swipe right (green) to send an online game straight back to the same opponent, same position and sides.

**Improved**
- Play online sheet is simpler: your name is at the top, then friends, your current games and spectating. Records and past matches moved to Challenges → Matches.
- Watch live only lists games between two people that are still being played (one friend in the game is enough to watch). Paused games and games waiting on a pawn choice stay listed.

**Removed**
- Leftover code from the old record cards on the Play online sheet, and unused styles.
- Deploys now ship only the app: database scripts, tests, tools, docs and server source stay in the repo (`.vercelignore`).

**Fixed**
- Pawn trade works with the new typed minute clocks on the server too.
- Online clocks wait for the first move: nobody loses time before a move is played (database change, already live). Pausing or changing the clock before the first move keeps it stopped.
- After a game you can always get back into the full review: a **Full review** button appears when the breakdown panel is closed, and after leaving review the banner offers **Full review** and **Result**.
- Phones turned sideways: controls sit in a column on the left between the two name plates, the board uses the full height, captured pieces sit beside the plates, and chat opens as a side panel below the Challenges/Online buttons. Nothing runs off the screen or under the board.
- The captured-pieces line no longer runs under the mic button; when it is too long it moves above your name plate.
- Voice chat: the mic is asked for immediately on tap, retried with plainer settings if the phone refuses, and errors now say why (blocked, busy, no mic, connection) instead of "could not start".

## 2026-11-13 — Pattern training: review, drills, new lessons, plan read (deployed 6:43 PM)

**Added** (training: see the patterns, both yours and the ones aimed at you)
- **Review**: every missed puzzle, drill or game move comes back after 1, 3 and 7 days; three right in a row and it is learned.
- **Spot the threat**: tap the enemy piece about to strike, then play a move that stops it.
- **Blunder check**: safe move or blunder? If it loses, tap the piece that punishes it.
- **Speed rounds**: five easy puzzles on one pattern against a soft 15-second pace, with best times.
- **4 defense chapters** in Your path (🛡): Guard your pieces, Back-rank danger, Forks and pins coming, Escaping mate threats.
- **9 new Academy lessons** (21 total): Queen vs pawn on the 7th, Lucena, Philidor, outside passed pawn, king activity, opposite-coloured bishops, trading down, and two defender-side lessons (survive the queen / the rook). Rook-ending lines move to new files so the idea is learned, not the squares.
- **Your plan** on the end card: what you were trying to do in the opening, middlegame and endgame, how it went, one way to do it better, and a link to the drill that fixes it.
- **Your style** in Training: plans you go for, mistakes that keep costing you, weakest phase, accuracy trend. Its top finding becomes your recommended chapter. Positions where you missed a much better move go into Review.
, voice chat upgrades, daily puzzle (deployed 5:35 PM)
- Improved: on desktop the Online sheet is wider with two columns (friends and records left, Live now, My matches and Settings right), so it fits without scrolling. Phones unchanged.

**Improved** (desktop)
- Name plates are bigger and each clock sits inside its plate; the bottom bar is one bar instead of two boxes.

**Added**
- Voice chat: a soft ring sound for incoming calls; calls reach a friend anywhere in the app (Home, Challenges, review), not only inside the same game; a push notification ("Russell wants to talk") so a closed app can open and join; the caller keeps ringing for 35 s so a phone opened from the notification still catches it.
- Voice chat can use a relay server for mobile networks that block direct calls, once one is configured (Edge Secrets `CHESS_TURN_URLS`, `CHESS_TURN_USERNAME`, `CHESS_TURN_CREDENTIAL`).
- **Daily puzzle** on the Challenges page: one puzzle a day from the chapter you're on, with a 🔥 streak.
- End card: when your biggest swing missed a checkmate, a free piece or a fork, a **Practice** link opens that chapter of Your path.
- **Voice chat**: tap the mic in a live game; the other player gets "X wants to talk — Join / Not now". Once connected it stays on through the end of the game, review, Home and new games, until either of you taps the green mic or leaves the app. Separate mute button. No phone numbers; audio goes app to app, encrypted, never recorded; the handshake channel is private to the two friends.

## 2026-11-12 — Your path, desktop polish (deployed 11:11 PM)

**Added**
- **Your path** in Challenges: 16 chapters from checkmate basics to two-bishop mates. Each chapter is Learn → Practice → Prove it, using the existing lessons, themed puzzles and endgame challenges. All chapters are open; the first unfinished one is marked Recommended next. Progress is saved to your account.

**Improved** (desktop)
- Top right is now two matching pills, **Challenges** and **Online**, instead of the email / "Practice mode" strip (email and Sign out stay in Online → Settings).
- Opening screen: the board is much bigger and centred above the White/Black card, and the card sits under the board (not under the chat).
- Chat header is just "Chat" with clear and close (game controls are in the bottom bar), so nothing overlaps.
- 2D board no longer has the 3D board ghosting behind it.
- "Pick your side" sits in the left column so it never covers the board.

## 2026-11-12 — Computer stays plain, black-piece colour fixes (deployed 10:00 PM)

**Fixed**
- The computer never wears a colour: as White vs the computer, its black pieces are plain; as Black, its white pieces are plain white (2D and 3D) and its name plate is neutral grey.
- 2D black-piece accents only show for a human playing Black (online: their colour; vs computer: yours when you're Black), and the lines are thinner.

**Improved**
- 2D black pieces update to a new colour right away (no need to leave and re-enter 2D), and coloured black pieces drop the light rim.
- Name plates use each person's own colour (online, the Black player's plate now shows their colour too).

## 2026-11-12 — Rematch, chat across games, pick your side (deployed 9:43 PM)

**Added**
- Online end card: **Rematch** sends your opponent a new challenge in one tap (and you can pick sides once they accept).
- Chat follows the two of you: messages from your recent games together stay in the thread (with a "New game" marker), and you can keep chatting after a game ends.
- Online games: a **Pick your side** card (White / Black) shows for both players until the first move. Tap the other side to switch seats for both of you. Not shown for resumed saved games.

**Improved**
- End card redesign: badge beside the result, tighter spacing, names instead of White/Black online; your plate, captured pieces and the status pill no longer show through it.
- Opening a new online game closes the last game's review, so chat is back right away.
- 3D board re-frames itself after an online game opens, so it never sits off in the distance.
- 2D boards: black pieces stay black, but their outline and inner lines (and the bishop's slit) are drawn in the player's colour (practice: yours; online: the Black player's).

## 2026-11-12 — Your plate, biggest swing, softer 3D last move (deployed 8:37 PM)

**Added**
- End card: **Biggest swing** line under accuracy (your costliest move, e.g. "move 14… Nf3"); tap it to jump straight into Review at that move. A clean game says so.

**Improved**
- Phones: your own name plate now floats above the bottom bar with your clock inside, matching the opponent's plate. Captured pieces sit beside it.
- Long names show the first name only on phones; names are a little smaller on narrow screens.
- 3D last move is a softer yellow, matching the 2D board.

## 2026-11-12 — Clock in the name plate, tidier chat header (deployed 7:30 PM)

**Improved**
- Phones: the opponent's clock sits inside their name plate (one button, player colour border) instead of a separate box below. Challenges and Online pills are a little slimmer in games to make room. The plate stays the same size with chat open or closed.
- Chat header on phones: clock, tools, clear and close are one even row of matching pills (the clock turns green on your turn, red when low); the reset-view button is left out there since the board is flat with chat open.
- Captured pieces and +N stay visible with chat open (just above the chat), and sit beside your clock instead of covering it.

## 2026-11-12 — Accuracy, captured pieces, new opening screen (deployed 5:53 PM)

**Added**
- **Accuracy** (0–100, like chess.com): worked out on your phone after every game and shown on the end card,
  next to each finished game in My matches, and as an average on both record cards. Saved with online games.
- **Captured pieces and +N**: on phones, each player's taken pieces show in a small strip (opponent under their
  name, yours above the bottom bar) with the material lead, e.g. +3.

**Fixed**
- New friends now appear in your Friends list right after accepting (server fix, live already).

**Removed**
- "Play the computer / Choose your side" text on the opening screen.

**Improved**
- The **New** button is now **Home**: it takes you straight back to the opening screen (asks first mid-game).
- End card "New game" link is now "Home".
- 2D last move toned down: a soft yellow on both squares, no frames.
- Going home fades smoothly through black into the opening screen instead of snapping.
- Tapping **Your friend code** always shows it (loads it if it hadn’t appeared yet), then copies it.
- Watching a game shows one clear "Watching · A vs B — Leave" bar; Leave goes straight to the start screen.
- In online games the New button reads **Leave**.
- Saved games and Create game use the real board and pieces (your chosen 2D board colours).
- The top-right profile circle is now an **Online** button, styled like Challenges.
- Opening screen redesign: **Challenges** and **Online** are two big equal cards across the top (small again once a game starts), darker spotlight background, glass panel, red difficulty slider.
- No white flash while the app loads, in light or dark mode.

## 2026-11-12 — Friends, colour wheel, last move (deployed 4:16 PM)

**Added**
- **Friends**: everyone has a friend code; add friends by code, accept or decline requests, remove friends (Edit).
  Only friends show in the list, can see you online, can invite you or send you games, and can watch your games.
  People who had already played together start as friends. Joining through an invite link makes you friends.
- Friend requests send a push notification.
- Custom 2D board colours open the colour wheel.

**Improved**
- Opponent's last move is much easier to see (yellow squares, gold frame on 2D; brighter in 3D).
- Chat header and opponent name plate stay on one line with clocks showing.
- A saved game against someone who isn't a friend offers Play vs computer instead of a failing Invite.
- Automatic tests for friends.

## 2026-11-12 — Create game, per-player saves, saved clocks (deployed 1:46 PM)

**Added**
- **Create game** (Challenges → Saved games): set up any position (place, move and erase pieces, side to move),
  save it, then play it against the computer, on one screen, or send it to family. Load any saved game into the
  editor and save it as new or overwrite the original.
- Saved games pick up with the **same time on both clocks** as when they were saved (online and practice).
- Saving a game that already has a save asks **Overwrite last save / Save as new**.
- Bookmark fills in once the current position is saved.
- Board picker shows **2D and 3D boards on one screen**.

**Improved**
- Each player saves games for themselves (no longer saved for both).
- Saved game page and list fit on one screen; Keep and Delete side by side.
- Intro is a plain black fade into the board.
- Declining a saved-game invite closes the sender's waiting board and tells them.
- Games with pawn-for-time changes can now be saved.
- "Picking up where you left off" shows in a compact form while chat is open.
- Saved games limit is 30 per player.
- My matches shows "Open invite" instead of a cut-off "vs No opponent yet"; Load-saved sheet has a quiet Cancel.
- Automatic tests for saving, clocks, sending, Create game and early resign.

**Removed**
- "Setting the board" loading text.

## 2026-11-12 — Saved games, early resign, invites (deployed)

**Added**
- Save button (bookmark) next to resign; Saved games in Challenges with Invite / Continue / Send / Keep / Delete;
  resumed games mark both players' last moves.
- About Training page; puzzle settings sheet with rating ranges.

**Improved**
- Training board marks: outlined red zone, solid 3D zone, arrows above pieces, a key under the task, clearer lesson text.
- Training menu is a full-screen page (board hidden behind it).
- Invites stay open 70 s (notification still says 60 s); the "Invited" button clears on accept/decline.

**Fixed**
- Resigning in the first 3 moves removes the game instead of counting it (older ones cleaned up).

## 2026-11-11

**Added**
- Training mode: puzzles, Endgame Academy, Endgame Challenges. Live clock changes, "Last online".
- Record cards with full stats (vs players overall, vs computer per level).

**Improved**
- Chat open on phones: board keeps full width; clocks sit in the name plate and chat header.
- End-of-game card, opening screen, bottom bar and chat header redesigns.
- Computer levels 4/5 opening books and styles; pawn-for-time picked on the board.

**Removed**
- Four 3D boards (kept Default and Wooden); dead code sweep.

## 2026-11-10

**Added**
- Opening side chooser (swipe to pick White/Black, difficulty slider); five numbered computer levels.

**Improved**
- Settings and menus simplified; Play online simplified; review steps through key moments.

**Removed**
- Old pre-Supabase live layer and abandoned matches.

## 2026-11-09

**Added**
- Online play through Supabase: invites, 60-second challenges, push notifications, chat, clocks, pawn-for-time,
  per-profile piece colours.

## 2026-11-08

**Added**
- First version of the family chess app.
