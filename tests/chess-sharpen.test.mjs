import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const read=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8');
const tr=read('chess-training.js'),plan=read('chess-plan.js'),page=read('index.html'),stats=read('chess-stats.js');

test('mistakes come back: 1, 3, 7 days, three right = learned, never rated',()=>{
 assert.match(tr,/const GAPS = \[1, 3, 7\];/);
  assert.match(tr,/if \(!ok && !\(PATH && \(PATH\.review \|\| PATH\.speedFix\)\)\) reviewAdd\('puzzle', PZ\.p\);/);
 assert.match(tr,/const casual = !!\(PATH && \(PATH\.review \|\| PATH\.speed \|\| PATH\.speedFix\)\);/);
 assert.match(tr,/rated: !retry && !casual/);
 assert.match(tr,/review: \[\], drills: \{/);
});

test('threat and blunder drills use the board tap hook; speed rounds are five puzzles',()=>{
 assert.match(page,/if \(G\.mode === 'train' && TRAIN\.onTap\) \{ if \(sq\) TRAIN\.onTap\(sq\); return; \}/);
 assert.match(page,/onTap\(fn\) \{ TRAIN\.onTap = fn \|\| null;/);
 assert.match(tr,/async function startThreat\(/);
 assert.match(tr,/async function startBlunder\(/);
 assert.match(tr,/const SPEED_N = 5, PACE = 15000;/);
 assert.match(tr,/parts\[1\] = other\(attacker\); parts\[3\] = '-';/);
});

test('defense chapters and new Academy lessons, scripted lines can move to another file',()=>{
 for (const id of ['d1','d2','d3','d4']) assert.match(tr,new RegExp("\\{ id: '"+id+"', title: '[^']+', blurb: '[^']+', defend: true"));
 for (const id of ['q1','r1','r2','s1','s2','s3','s4','dq','dr']) assert.match(tr,new RegExp("\\{ id: '"+id+"', title:"));
 assert.match(tr,/function transform\(fen, moves\)/);
 assert.match(tr,/if \(m\.survive\) return void playSurvive/);
 assert.match(tr,/if \(m\.series\) return void runSeries/);
 assert.match(tr,/const lessonSide = \(l\) => l\.side \|\|/);
});

test('your plan on the end card feeds the style profile',()=>{
 assert.match(plan,/window\.familyChessPlan = Object\.freeze\(\{ read, open, headline, FIX, PLAN_NAME, ORDER \}\)/);
 assert.match(plan,/hung:\s+\{ chapter: 'd1'/);
 assert.match(page,/<script defer src="\.\/chess-plan\.js\?v=\d+"><\/script>/);
 assert.match(page,/<link rel="stylesheet" href="\.\/chess-plan\.css\?v=\d+">/);
 assert.match(page,/function fillEndPlan\(me, acc\)/);
 assert.match(page,/window\.familyChessTraining\?\.recordGame\?\.\(/);
 assert.match(tr,/function recordGame\(g\)/);
 assert.match(tr,/function styleFocus\(S = styleStats\(\)\)/);
 assert.match(stats,/drops\[i\] = Math\.max\(0, Math\.round\(drop\)\);/);
});

test('practice and drills never write game state; the plan read stays on the device',()=>{
 assert.doesNotMatch(plan,/fetch\(|chessSupabase|XMLHttpRequest/);
 assert.doesNotMatch(tr,/from\('chess_games'\)\.(insert|update|upsert)/);
});

test('threat text names the tactic from the board, not the puzzle tag (a plain check is not a skewer)',()=>{
 const tr=readFileSync(new URL('../chess-training.js',import.meta.url),'utf8');
 assert.match(tr,/function moveIdea\(fen, uci, themes, line = null\)/);
 assert.match(tr,/TD\.idea = moveIdea\(TD\.before, TD\.threat, [^;]*TD\.p\.moves\.slice\(1\)\)/);
 assert.match(tr,/BD\.idea = moveIdea\(punFen, pun, [^;]*p\.moves\.slice\(1\)\)/);
 assert.match(tr,/&& wins\(\[bq\]\)\)/);   // a skewer is only named when the solution wins the piece behind
 assert.match(tr,/return 'a skewer — your ' \+ PNAME\[front\.type\]/);
});

test('Blunder check uses Stockfish-verified answers, re-checks old review cards, falls back to the engine only if unchecked',()=>{
 const tr=readFileSync(new URL('../chess-training.js',import.meta.url),'utf8');
 assert.match(tr,/async function blunderFacts\(p\)/);
 assert.match(tr,/fetch\('chess-blunder-check\.json\?v=\d+'\)/);
 assert.match(tr,/if \(v && v\.bad === false\) continue;/);
 assert.match(tr,/cand: unsafe \? p\.moves\[0\] : v\.safe\[0\]/);
 assert.match(tr,/const e = BD\.reply \? \{ move: BD\.reply \} : await engine/);
 const V=JSON.parse(readFileSync(new URL('../chess-blunder-check.json',import.meta.url),'utf8'));
 assert.ok(Object.keys(V.safe).length>4000&&V.lost.length&&V.notBad.length);
 for(const m of Object.values(V.safe))assert.match(m,/^[a-h][1-8][a-h][1-8][qrbn]? [a-h][1-8][a-h][1-8][qrbn]?$/);
 const dev=JSON.parse(readFileSync(new URL('../chess-puzzles-dev.json',import.meta.url),'utf8'));
 const TH=/\b(hangingPiece|fork|pin|skewer|mateIn1|mateIn2|backRankMate|discoveredAttack|trappedPiece)\b/;
 const ids=new Set([...Object.keys(V.safe),...V.lost,...V.notBad]);
 for(const p of dev.puzzles)if(TH.test(p[4]))assert.ok(ids.has(p[0]),'built-in drill puzzle '+p[0]+' has a verdict');
});

test('speed rounds keep going on a miss and review misses at the end; disagree learns',()=>{
 assert.match(tr,/if \(!ok\) PATH\.missed\.push\(PZ\.p\);/);
 assert.match(tr,/function startSpeedFix\(list, th, label\)/);
 assert.match(tr,/btn\('I disagree', 'quiet', \(\) => disagree\(item/);
 assert.match(tr,/!tunedAway\(m\)\) reviewAdd\('game', m/);
 assert.match(tr,/T\.minDrop = Math\.min\(25,/);
});
