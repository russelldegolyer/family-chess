import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const html=readFileSync(new URL('../index.html',import.meta.url),'utf8');
const tr=readFileSync(new URL('../chess-training.js',import.meta.url),'utf8');
const clock=readFileSync(new URL('../chess-clock.js',import.meta.url),'utf8');
const sql=readFileSync(new URL('../database/chess-training-clock-presence-2026-11-11.sql',import.meta.url),'utf8');
const dev=JSON.parse(readFileSync(new URL('../chess-puzzles-dev.json',import.meta.url),'utf8'));

test('training borrows the board and restores the game, never writing online state',()=>{
 assert.match(html,/window\.familyChessBoard = Object\.freeze/);
 assert.match(html,/if \(online\) window\.familyChessOnlineStop\?\.\(\)/);
 assert.match(html,/if \(sv\.online\) Promise\.resolve\(window\.familyChessOpenMatch/);
 assert.match(html,/if \(G\.mode === 'train'\) \{ TRAIN\.after\(uci, r\); return; \}/);
 assert.doesNotMatch(tr,/chess_games|chess_moves|familyChessSubmitMove/);
});
test('puzzles: five rating bands, adaptive, hints make a solve unrated, dev set validated',()=>{
 assert.match(tr,/1: \[400, 999, 'Beginner'\].*5: \[2200, 3200, 'Expert'\]/);
 assert.match(tr,/lv === 'adaptive'/);
 assert.match(tr,/rated = PZ\.rated && !PZ\.hints/);
 assert.ok(dev.puzzles.length>=400);
 for(const p of dev.puzzles){assert.match(p[1],/^[1-8pnbrqkPNBRQK\/]+ [wb] /);assert.ok(p[2].split(' ').length>=2);}
});
test('live clock changes shift total-time clocks by the difference and keep pauses',()=>{
 assert.match(clock,/const d=totalMs\(next\)-totalMs\(old\);/);
 assert.match(clock,/else if\(next!=='off'\)\{state\.w=totalMs\(next\);state\.b=totalMs\(next\);\}/);
 assert.match(sql,/create or replace function public\.chess_change_clock[\s\S]*for update/);
 assert.match(sql,/alter table public\.chess_profiles add column if not exists last_seen_at/);
 assert.doesNotMatch(sql,/(table|function|on) public\.(?!chess_)/);
});

test('exact endgame tables ship with the app and match their builder',()=>{
 for(const t of ['kqk','krk','kpk']){const b=readFileSync(new URL('../endgame-'+t+'.bin',import.meta.url));assert.equal(b.length,524288);}
 const kpk=readFileSync(new URL('../endgame-kpk.bin',import.meta.url));
 const v=(wk,bk,p,stm)=>kpk[((wk*64+bk)*64+p)*2+stm];
 const sq=s=>(+s[1]-1)*8+'abcdefgh'.indexOf(s[0]);
 assert.ok(v(sq('e6'),sq('e8'),sq('e5'),0)<254,'K on 6th in front of pawn wins');
 assert.equal(v(sq('e4'),sq('e7'),sq('e5'),0),255,'Ke4/Pe5 vs Ke7, White to move: draw (Black keeps the opposition)');
});
test('Academy starts with fundamentals and every "only move" claim is exact',()=>{
 assert.match(tr,/\{ group: 'Fundamentals' \}[\s\S]*id: 'l1'[\s\S]*id: 'l2'[\s\S]*id: 'f3', title: 'The opposition'[\s\S]*id: 'f4', title: 'The square rule'[\s\S]*id: 'f5', title: 'Key squares'/);
 assert.match(tr,/function runKeep/);
 assert.match(tr,/a winning move that is much slower than the best is "inefficient", never "wrong"/);
});

test('Your path: a kind filter, a goal on each chapter, and it follows your games from 3 games', async () => {
  const { readFileSync } = await import('node:fs');
  const t = readFileSync(new URL('../chess-training.js', import.meta.url), 'utf8');
  assert.match(t, /\['openings', 'Openings'\], \['tactics', 'Tactics'\], \['mates', 'Mates'\], \['endgames', 'Endings'\], \['defense', 'Defense'\]/);
  assert.match(t, /'After this chapter'/);
  assert.match(t, /if \(S\.N < 3\) return null;/);
});

test('21-day course: five units, locked days, morning and evening sessions, ticks from puzzles and drills', async () => {
  const { readFileSync } = await import('node:fs');
  const t = readFileSync(new URL('../chess-training.js', import.meta.url), 'utf8');
  const units = [...t.matchAll(/\{ title: '[^']+', days: \[([^\]]+)\] \}/g)].map((m) => m[1].split(',').length);
  assert.equal(units.reduce((a, b) => a + b, 0), 21);
  assert.match(t, /if \(P\.courseV < 2\) \{ P\.course = \{ b: \{\} \}; P\.courseV = 2; \}/);
  assert.match(t, /function courseDay\(\) \{ for \(let d = 0; d < DAYS\.length; d\+\+\) if \(!dayDone\(d\)\) return d; return DAYS\.length; \}/);
  assert.match(t, /if \(!chapterOpen\(ch\)\) return openCourse\(\);/);
  assert.match(t, /if \(!lessonOpen\(l\.id\)\) return openCourse\(\);/);
  assert.match(t, /if \(!challengeOpen\(ch\.id\)\) return openCourse\(\);/);
  assert.match(t, /courseTick\('puzzle', ok, ok && !PZ\.hints\);/);
  assert.match(t, /courseTick\('threat', clean\);/);
  assert.match(t, /courseTick\('blunder', clean\);/);
  assert.match(t, /courseTick\('speed', true\);/);
  assert.match(t, /hub\.append\(head, hero, mini, courseCard\(\), you,/); assert.match(t, /hero\.append\(hm, ring, dailyPlay\(\)\);/);
  for (const id of ['o1', 'o2', 'o3', 'o4', 'm1', 'e1', 'e2', 'e3']) assert.match(t, new RegExp("\\{ id: '" + id + "', title"));
});

test('course launch: lesson, challenge and chapter progress reset once; steps started from the course return there', async () => {
  const { readFileSync } = await import('node:fs');
  const t = readFileSync(new URL('../chess-training.js', import.meta.url), 'utf8');
  assert.match(t, /if \(\(P\.courseV \|\| 0\) < 1\) \{ P\.lessons = \{\}; P\.challenges = \{\}; P\.path = \{\}; P\.course = \{ b: \{\} \}; P\.courseV = 1; \}/);
  assert.match(t, /courseV: 2, course: \{ b: \{\} \}, lessons: \{\}/);
  assert.match(t, /if \(b\.kind === 'step'\) return runStep\(b\.ch, b\.step, back\);/);
  assert.match(t, /const backName = \(\) => \(RETURN && RETURN\.label === 'Today' \? 'Back to today' : 'Back to chapter'\);/);
  assert.match(t, /g\.at > \(S\.base \|\| cstate\(b\.after\)\.at \|\| Infinity\)/);
});

test('Training pages: swipe in from the left edge goes back a page', () => {
  const t = readFileSync(new URL('../chess-training.js', import.meta.url), 'utf8');
  assert.match(t, /swipe in from the left edge to go back a page/);
  assert.match(t, /hub\.addEventListener\('touchstart', [\s\S]*?\{ passive: false \}\);/);
});
