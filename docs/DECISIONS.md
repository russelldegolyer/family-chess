# Chess — Decisions

Active decisions are authoritative. Superseded ones stay for history; don't restore them.
Dates are when the decision was made or shipped (2026).

| ID | Decision | Reason | Date | Affects | Status |
| --- | --- | --- | --- | --- | --- |
| D-01 | Host as a static site on Vercel, backend on the existing League Lab Supabase project, Chess data only in `chess_*` | Reuse one Supabase project; keep apps separate | Nov | all | Active |
| D-02 | Online moves, clock actions and challenges go through Edge Functions / SECURITY DEFINER RPCs, never direct client writes | Server-authoritative play | Nov | online | Active |
| D-03 | Five computer levels, shown as numbers 1–5 only: 1 easy, 2 casual, 3 hard, 4 and 5 extreme (4 Gukesh-style tactical/dynamic, 5 Magnus-style positional/adaptable); never the old 3-level system | Russell's request, clarified Nov 11 | Nov 9 / Nov 11 | computer | Active |
| D-04 | `move60` timeout is a sudden-death loss; pawn-for-time and pawn penalty apply to 10/12/15-min clocks | Recorded in move60 migration | Nov 9 | clocks | Active |
| D-05 | Practice clock does not start until the first move of the game | Opening/thinking shouldn't cost time | Nov 10 | clocks | Active |
| D-06 | Opening screen: side-on 3D board, swipe (or tap) to pick White/Black, difficulty slider 1–5; replaces auto-starting a computer game | Russell's request | Nov 10 | start, New | Active |
| D-07 | Black pieces are always black; a player's colour paints only White pieces (practice: yours; online: the White player's). Nothing recolours when a side is picked | Swiping to Black looked like the sides swapped | Nov 10 | colours, chooser | Active |
| D-07a | Each player's colour on their own side, plus a separate computer colour | — | Oct–Nov 10 | colours | Superseded by D-07 |
| D-08 | New returns to the opening screen; asks to confirm only if moves have been made | Russell's request | Nov 10 | toolbar | Active |
| D-09 | Old "New game" sheet (Two Players / Play Computer / starting side) retired and its code removed; no same-screen two-player unless Russell asks for it back | Replaced by D-06 | Nov 10–11 | setup | Active |
| D-10 | ⋯ menu holds only Choose board, Move history, Settings; Pause/Resign/Flip removed from it (Pause/Resign are on the toolbar) | Redundant entries | Nov 10 | menu | Active |
| D-11 | Toolbar order: New, Undo, Resign, Pause, Reset view, 2D/3D, colours, ⋯; chat header mirrors New/Undo/Resign/Pause/Reset view | Russell's request | Nov 10 | toolbar, chat | Active |
| D-12 | Abandoned matches (closed by a newer invite/challenge) are deleted by trigger, not stored | Russell's request, approved deletion | Nov 10 | DB, My matches | Active |
| D-13 | Opening an online match ends the current practice game; leaving online returns to the opening screen | Avoid leftover computer games | Nov 10 | practice/online | Active |
| D-14 | Play online is one sheet: players → share invite → live now → My matches → Settings disclosure | Simplify clutter | Nov 10 | lobby | Active |
| D-15 | Game review steps only through key moments (mistakes, blunders, inaccuracies, strong replies) by default, with an "Every move" toggle | Skip pointless "best/reasonable" stops | Nov 10 | review | Active |
| D-16 | Leaked-password protection stays off | Russell declined | Nov 10 | Supabase Auth | Active |
| D-17 | iPhone-style UI (system font, frosted panels, flat toolbar) | Russell's request | Nov 5 | UI | Active |
| D-19 | Settings is one compact list (clock, computer speed, moving pieces, 2D pieces, last move, sound, board FX) with no explanatory text, fitting one phone screen | Russell's request | Nov 11 | settings | Active |
| D-18 | Computer colour retired: one colour per account, used for White pieces only (completes D-07) | Russell confirmed Nov 11 | Nov 11 | colours, profiles | Active |
| D-20 | Training mode (puzzles, Endgame Academy, Endgame Challenges) reuses the real board via a bridge; entering saves the game in progress and leaving restores it (online matches are detached and reopened) | Russell's spec, Nov 11 | Nov 11 | training | Active |
| D-21 | Changing the clock applies to the game in progress: total→total shifts both clocks by the difference; switching to/from 60 s per move starts the new mode fresh; pauses stay paused | Russell's spec | Nov 11 | clocks | Active |
| D-22 | Academy curriculum: Fundamentals (mate/stalemate, restricting, opposition, square rule, key squares) → basic mates → pawn endgames → advanced mates. Exercises are judged by exact tables: any move that keeps the result is right; a much slower win is "inefficient", never wrong | Russell: profound lessons, fundamentals first | Nov 11 | training | Active |
| D-23 | Only two 3D boards: Default (black & white) and Wooden; the other four were removed, and anyone who had one falls back to Default | Russell: the extra 3D boards were pointless | Nov 11 | boards | Active |
| D-24 | Saved games live in the player's account (chess_saved_games), including computer games; each player saves for themselves (a second save of the same game asks overwrite or save new). Resuming with a person goes through the chess-saved-game Edge Function (moves re-checked with chess.js, 10-minute "saved" invite, inviter keeps their side). Unkept saves are deleted once picked up | Russell's spec, Nov 12 | Nov 12 | saved games, supabase | Active |
| D-25 | Friends system: you only see, invite, watch and look up people you are friends with (friend codes; existing opponents auto-friended). Invite links still work for anyone holding the link | Russell, Nov 12 | Nov 12 | friends, privacy | Active |

## D-26 Accuracy (2026-11-12)
Per-player accuracy uses Lichess's win-chance formula on the built-in engine, run on the player's device after the game. Online values are saved once per game via `chess_set_game_accuracy` (first values stay); computer games keep it in the device game log.

## D-27 2D black-piece accents (2026-11-12)
Refines D-07 for 2D only: black pieces keep a black body, but their outline and carving lines use the player's colour (practice: yours; online: the Black player's). 3D black pieces are unchanged.

## D-28 Switch sides before the first move (2026-11-12)
The challenger still starts as White, but either player can swap seats until a move or clock action exists (`chess_swap_sides`, server-checked). Saved-game resumes keep their seats.

## D-29 The computer has no colour (2026-11-12) — SUPERSEDED by D-46
Russell: computer pieces are plain white or black. Vs the computer, only the human's army wears their colour (White pieces in 3D/2D when you're White; 2D black accents when you're Black). Plates rim in each human's colour; the computer's plate is neutral. Supersedes D-07's "White always wears your colour in practice" for games vs the computer (the opening chooser is unchanged).

## D-30 Challenges path (2026-11-12)
Russell: chapters build on each other, all open with a recommended next, personal only (no family progress/races). Chapter progress lives in the training profile (`P.path`), alongside lessons and challenges.

## D-31 Voice chat (2026-11-13) — SUPERSEDED by D-40
WebRTC audio between the two players' apps (encrypted by WebRTC, never recorded or stored). Handshake on a PRIVATE
Supabase realtime channel `chess-voice:<userA>:<userB>` (ids sorted); RLS policies `chess_voice_pair_listen/send` on
`realtime.messages` allow only those two friends and only topics starting `chess-voice:`. Tap-and-accept to start; the
call follows the pair (survives game end, review, Home, new games) and ends when either taps the mic or leaves the app.
Mic is requested only on tap and released on end. STUN only for now (TURN relay if some networks fail).
`vercel.json` allows `microphone=(self)`.

## D-32 Pattern training and plan reads (2026-11-13)
Russell: a beginner gets skilled through quick, intentional repetition, of his own moves AND the ones aimed at him.
Misses enter a spaced review deck (1/3/7 days, three right = learned); review, drills and speed rounds never change
the puzzle rating. Threat/blunder drills reuse Lichess puzzles (the puzzle's first move is the blunder). Game plan reads
are rule-based on the device (`chess-plan.js`), plus the accuracy pass; no outside service. Once 5+ games show one
costly habit in 30%+ of games, its chapter becomes the recommended next. Rook-ending lessons are scripted lines (the
engine cannot judge Lucena/Philidor), shifted/mirrored to other files.


## D-33 Typed clocks, time-out rule, End (2026-11-13)
- Clock modes: `off`, `m<N>` (minutes each, 1–180), `s<N>` (seconds per move, 5–600); legacy 10m/12m/15m/move60 still valid.
- `clock_expiry` per profile and game: `end` | `sec60` | `pawn` (default). Pawn trade only on minutes clocks, at ≤10 s (+1:30); time-out penalty pawn gives +3:00.
- "End" (online) finishes the game with end_reason `ended`, no result; `chess_end_game` deletes such games. Ended/replaced games never count or show in Matches.
- Records live in Challenges → Matches, not in the Play online sheet.

## D-34 Verified drill answers (2026-11-13)
- Blunder check "safe"/"blunder" answers come from an offline Stockfish check shipped as `chess-blunder-check.json`, not the quick in-browser engine.
- Threat and blunder explanations name a skewer/pin/fork only when the puzzle's solution wins the piece named; otherwise they describe the move as it is (check, capture, mate).

## D-35 Chess-clock look (2026-11-13) — SUPERSEDED by D-36
- One skin (`chess-skin.css`): matte felt surfaces, ivory text, key-style buttons with a bottom edge, serif headings (ui-serif / New York), sentence case.
- The only accent is the player's piece colour; primary buttons are ivory. No gradients, glows, glass blur or tracked capitals.

## D-36 Blacked-out iOS look (2026-11-14)
- Russell prefers the iOS look: system font, blue iOS buttons/links, iOS section headers, green switches, slider for difficulty.
- `chess-skin.css` only darkens surfaces (near-black sheets, #1c1c1e cards) and holds two layout fixes. Don't bring back the ivory/serif skin or custom fonts.

## D-37 Pawn rule on per-move clocks (2026-11-14)
- Seconds (s<N>) clocks support the pawn rule: trade window min(10 s, N/2); a trade passes the turn and both clocks reset to N; a timeout with the pawn rule is a pawn penalty, then the victim gets N to move.
- For Seconds the time-out choices are Game ends / Pawn trade ('60s a move' only applies to minute clocks). Minute clocks are unchanged (+1:30, back to 3:00).

## D-38 Stockfish for analysis, built-in engine as opponent (2026-11-17)
- Review grades, accuracy, hints and training checks use Stockfish 18 lite (WASM, on the device, loaded on first use). The five computer levels keep the built-in engine so their personalities don't change; it is also the fallback.

## D-39 Online draw offers and takebacks (2026-11-17)
- Both go through RPCs (`chess_offer`, `chess_answer_offer`). A takeback undoes only the requester's own last move, before the reply, and not across a pawn trade. A draw offer stays open until the other player moves; two offers agree a draw.

## D-40 Walkie-talkie voice (2026-11-17)
- Replaces the tap-and-accept call (D-31). While both players are in the same online game, the apps link up in the background (lower user id makes the offer); no ringing or Join.
- (Superseded by D-58: tap on / tap off.) Hold the mic button to talk: the mic track is attached to the connection only while held (`replaceTrack`), so nothing is sent otherwise. The other player's button lights green with "<name> is talking" (`talk` signal, refreshed every 2 s, clears after 5 s).
- The mic closes when the button is released (Russell, 2026-11-19): 0.15 s tail for the last syllable, 0.06 s of silence so the other speaker fades cleanly, then the track stops. Game change/end, app hidden or an interruption close it at once. Same private channel and friendship rule as D-31; `navigator.audioSession` is set to play-and-record while the mic is open.

## D-41 Names in the app (2026-11-17)
- Asking someone to play is an "invite" everywhere (buttons, messages, notifications). "Challenges" means only the training hub.
- The online sheet is titled "Play online" and opened by the "Online" button; messages tell players to "tap Online".
- Status and error messages use contractions ("Couldn’t…", "isn’t"); lesson text keeps its own wording. End-of-game headings use sentence case.

## D-42 Skewers: the pattern first (2026-11-19)
- Skewer Practice and Speed rounds use puzzles whose first move is the skewer, read from the solution line with the same test Lichess uses to tag skewers; Prove it may need a setup move first. Hints ring the two pieces on the line, and results explain that puzzle's skewer.
- A chapter's Learn step can carry worked examples on the board, one tap per step (`learn(text, look, demo)`); Skewers has two.

## D-43 The 30-day course is the way through training (2026-11-24)
- Learning chess is the point, so training is one locked course: 30 days in six units, each day one topic with a ~2-hour morning session (learn) and a ~2-hour evening session (reinforce). A day opens when the previous day is finished; tests close each unit.
- Chapters, Academy lessons and endgame challenges open on the day the course reaches them (all of them after day 30). Free practice (puzzles, drills, speed rounds, games) stays open. Supersedes "everything is open" on Your path.
- Same course for every account; progress lives in the training profile (`P.course`).
- At launch every profile resets lesson, challenge and chapter progress once (`courseV`), so everyone starts at day 1; puzzle rating, review deck, drills, speed records and game history are kept.

## D-44 The course is 21 days (2026-11-27)
- Supersedes D-43's 30 days: 21 days in five units (Foundations, First tactics, Checkmates and attack, Combinations, Endgames), still a ~2-hour morning and evening session per day. Related chapters share a day (`'a+b'` in `UNITS`): the morning teaches the first (usually the attack), the evening the second (usually the defense) plus mixed review and a drill. Unit tests close units 1–4; day 21 is the final test.
- Order rule: every defense chapter shares a day with the attack it stops (morning attack, evening "how to stop it" ending with Spot the threat): Free pieces/Guard, Attacking f2 and f7/Stopping early attacks, Skewers/Forks and pins coming (after all line tactics), Back-rank mates/danger, Attack the king/Escaping mate threats, Deflection and sacrifice/Defending, King and pawn basics/Stopping a pawn, Winning/Holding rook endings. Opening safety (f2/f7) comes with the first opening day; the common back-rank mate comes before mating technique; endgames finish the course.
- Moving to 21 days restarts the day-by-day ticks once (`courseV` 2); finished chapters, lessons and challenges carry over.
- A chapter's lesson and challenge must match its day's topic, because a lesson or challenge opens on the first day that uses it (2026-11-28): day 16's Defending teaches stopping combinations (its own lesson, proved with defensive puzzles); the king-and-pawn defense lesson and "King and pawn: hold it" belong to day 18's Stopping a pawn, next to the opposition and the square rule.


## D-45 Flat look, your color as the only accent (2026-11-28)
- Surfaces are flat: dark cards with a 1px hairline, no gradients, gloss or colored glows.
- Labels are sentence case; big numbers use weight 600.
- The player's piece color is the app's only accent: one solid-accent primary action per screen; repeated row actions, selected chips and badges are tinted (rgba(accent,.16) with --accent-hi text). Green/red stay only for meaning (online, win/loss, success/error, move grades); name plates keep each player's own color.
- Icons are line icons (no emoji that render in color on iPhone).

## D-46 Vs the computer, White wears your colour (2026-11-28) — computer part superseded by D-50
Russell: against the computer the White pieces are always your colour (3D and 2D), whichever side you play, and the 2D board looks the same as an online game (pieces in the players' colours, 2D black accents when you play Black). Black stays black (D-07). The computer's plate rim stays neutral. Supersedes D-29.

## D-47 The accent is your exact color (2026-11-28)
Russell: the buttons and highlights must match the piece color you picked, faint colors included. The accent is the piece color itself (no brightening); only a color too dark to see on black is lifted. Text on accent buttons turns dark when the color is light; accent-colored text is lightened only as needed to read. The color picker shows the colour being picked on its own button and slider as you choose.

## D-48 Hints against the computer (2026-11-28)
Russell approved a hint button for computer games. Three hints per game; each shows one good move for your side as a green arrow (green = a good move, per D-45) and names it. Showing the same hint again is free. Hints exist only in games against the computer (never online; Training keeps its own hints) and nothing about them is saved or synced.

## D-49 Disagreeing with the engine (2026-12-03)
Russell: on review cards from your games you can tap I disagree, give a reason (and optionally say more), and the built-in engine (Stockfish, no AI service) looks deeper at both moves. If your move holds up (within 0.6 pawns, more slack as it learns; or still clearly winning for "It's safer" / "It wins too"), the card is removed, that move in that position is never flagged again, and the smallest flagged mistake rises (from 15% of winning chances, at most 25%). Otherwise both lines are shown and you can keep the card or remove it anyway. Review → From your games lists the cards and what the engine learned, with a reset.

## D-50 Black is plain black; the computer's White is plain white (2026-12-03)
Russell: no player colour anywhere on Black pieces (the 2D carving lines and outline in the Black player's colour are gone). Only White pieces wear a colour, and only a human's: against the computer, when you play Black the computer's White pieces are plain white. Practice, the side chooser and online games are unchanged. Supersedes the computer part of D-46.

## D-51 Sign-in screen (2026-12-03)
Russell asked for a visual overhaul of sign-in and create account. No tabs and no form on the first screen: real artwork (a render of the app's own red knight and the black army), the name, and two buttons at thumb height ("Sign in with email", "Create account"); the form opens in one sheet that also handles reset and new password. The last email used on this device gets a "Last used" badge. Only email sign-in exists: Google/Apple are off in the shared Supabase Auth settings, which Chess doesn't change. No Privacy/Terms links until those pages exist.

## D-52 Google sign-in (2026-12-03)
Russell asked for Google/Apple sign-in if free. Google is free; the button is built in and appears automatically once the Google provider is switched on in Supabase Auth (checked live via /auth/v1/settings). Switching it on is Russell's step in the dashboard (shared with League Lab). Supabase links a Google sign-in to an existing email account with the same address. Apple needs a paid Apple Developer account, so it's not included. Supersedes the "only email" line of D-51.

## D-53 Email sign-in only (2026-12-03)
Russell: skip Google sign-in; email is fine. The Google button stays in the code but hidden, because the provider is off (D-52). Nothing to set up in Google Cloud or Supabase.

## D-54 Security headers (2026-12-03)
Russell asked for a final security pass. Audit: no third-party trackers or analytics; outside hosts are only cdn.jsdelivr.net (libraries), the Supabase project and tablebase.lichess.ovh (positions only); the mic opens only while holding talk in an online game and is released ~0.2 s after letting go, on app switch/lock and on leaving; camera and location are blocked by Permissions-Policy. Added a Content-Security-Policy allowing just those hosts (plus blob: workers and wasm for Stockfish) and X-Frame-Options DENY. A new outside host must be added to the policy in vercel.json or it will be blocked.

## D-55 All Season visual theme (2026-12-08)
Russell asked for the app to take on the All Season / bugRoots look (charcoal, Geist, graphite cards, glass pills, silver titles, lit red main action) with the board left exactly as it is. The theme lives in `chess-theme.css`, loaded after `chess-skin.css`, with self-hosted Geist fonts in `fonts/`. The 3D board is fitted to the space between the controls, so themed controls keep their exact heights: outlines are inset box-shadow rings, never borders, and line-heights stay as they were. Never set letter-spacing or text-rendering on `body` (the 2D board's coordinate letters inherit them). Done in two phases: phase 1 = sign-in, home, game screen, Settings, colors, Boards, Play online, chat, end card, dialogs; phase 2 = Training, Review, Stats/Matches, Plan and a desktop pass. Both phases shipped 2026-12-08. In phase 2 the drill bar and panel (`.tr-top`, `.tr-panel`) only change colors, radii and shadows, because the board is fitted around them.

## D-56 Spacing scale and two kinds of tabs (2026-12-08)
Russell: spacing is 4 · 8 · 16 · 24 · 32 only (8 between cards, 16 after a title, 24 before a section, 16 inside a card and as the page margin). Tabs come in two kinds and are never mixed: a track (Matches filter, Settings switches) whose chosen tab is drawn with inset lines only, and chips (all other tab rows) with no track behind them. Rules live at the end of `chess-theme.css`.

## D-57 Move sounds mix with other audio (2026-12-09)
Russell wants music from other apps to keep playing while he uses the app. `Sound.ensure()` sets `navigator.audioSession.type = 'ambient'` (was `'playback'`, which stopped other audio). Trade-off accepted: the iPhone ringer switch on silent mutes move sounds. Voice chat still switches to `'play-and-record'` while the mic is open.

## D-58 Tap-to-talk, both mics at once (2026-12-09)
Russell: tap the mic button to turn your mic on and tap again to turn it off (replaces hold-to-talk in D-40), and both players can have their mic on at the same time. The connection was already two-way; the button now shows "Mic on", "<name> is talking" or "Both talking". Leaving the app (page hidden), the game ending or the phone taking the mic (a call, Siri) still turns it off at once. Window blur no longer turns it off, so it stays on while you tap around the game. A one-time toast explains tapping again turns it off.

## D-59 Wooden board look (2026-12-10)
Russell wanted the Wooden board to have more depth, like a real hand-carved set; the Default board stays exactly as it is (checked pixel-identical). Only the Wooden theme turns on the key light (`keyLit` in `THEMES.cats`): warm, low, from the left, casting real shadows; environment and fill light are lower so the shading shows. Dark pieces are ebonised rosewood (near-black brown, in line with D-07), squares golden maple and dark walnut with a bump map (grain, seams, raised frame). Finish is hand-oiled satin on pieces and board (low clearcoat, roughness ~0.6): Russell found lacquer too shiny. The frame keeps only the outer stringing line; nothing runs under the coordinates. The wood shader darkens faces that point down, so the cuts under collars read as carved.
