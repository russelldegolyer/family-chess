import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const read = (f) => readFileSync(new URL('../' + f, import.meta.url), 'utf8');

test('Play online lobby: no polling while the app is hidden; the friends list is rebuilt only when it changes', () => {
  const s = read('chess-social.js');
  assert.match(s, /poll=setInterval\(\(\)=>\{if\(document\.visibilityState!=='hidden'\)void refreshData\(\)\},3000\);/);
  assert.match(s, /else \{await presence\.track\(\{uid:user\.id\}\);await refreshData\(\);\}/);   /* coming back refreshes at once */
  assert.match(s, /if\(key===playersKey\)return;\s*playersKey=key;\s*list\.replaceChildren\(\);/);
});

test('online match sync reads the game, moves and clock actions in one round trip', () => {
  const s = read('chess-online.js');
  const sync = s.slice(s.indexOf('async function syncMatch'), s.indexOf('async function startMatch'));
  assert.match(sync, /await Promise\.all\(\[\s*api\.from\('chess_games'\)/);
  assert.match(sync, /api\.from\('chess_moves'\)\.select\('ply,move_uci'\)/);
  assert.match(sync, /api\.from\('chess_clock_actions'\)/);
  assert.equal((sync.match(/await api\.from\('chess_(moves|clock_actions)'\)/g) || []).length, 0);
});

test('reopening Your game, read closes the previous sheet with its Escape listener', () => {
  const s = read('chess-plan.js');
  assert.match(s, /closeOpen\?\.\(\); document\.querySelector\('\.pl-ov'\)\?\.remove\(\);/);
  assert.match(s, /document\.removeEventListener\('keydown', esc\)/);
});

test('opening or closing the phone chat re-checks the side picker (it hides while the chat is open)', () => {
  const html = read('index.html');
  assert.match(html, /document\.body\.classList\.toggle\('chat2d', open && compact\);\n  renderSidePick\(\);/);
  assert.match(html, /!review && !document\.body\.classList\.contains\('chat2d'\);/);
});

test('Review rows swipe left to remove their cards, with Undo', () => {
  const t = read('chess-training.js');
  assert.match(t, /swipeRow\(row, r, \{ canSend: false, onDelete: \(\) => reviewRemove\(row, k, label, tot\) \}\);/);
  assert.match(t, /P\.review = \(P\.review \|\| \[\]\)\.filter\(\(x\) => x\.kind !== kind\); save\(\);/);
});

test('UI pass: Training home lists every tool (no More practice fold), course steps and days are joined by a line', () => {
  const t = read('chess-training.js'), css = read('chess-training.css');
  assert.match(t, /courseCard\(\), you,\s*el\('div', 'tr-section', 'Sharpen'\), sharp, el\('div', 'tr-section', 'Practice'\), cards\);/);
  assert.doesNotMatch(t, /More practice/);
  assert.match(css, /\.tr-course-row \+ \.tr-course-row::before \{/);
  assert.match(css, /\.tr-course-day \{ position: relative; flex: 0 0 calc\(\(100% - 16px\) \/ 2\.4\)/);
  assert.match(css, /\.tr-th-steps::before \{/);
});

test('walkthrough fixes: swipe opens on a short drag, day 16/18 lessons, By phase tie, course card, About', () => {
  const t = read('chess-training.js');
  assert.match(t, /if \(x < -56\) \{ open = true; row\.classList\.add\('open'\); set\(-REVEAL, true\); return; \}/);
  assert.match(t, /const x = was\.dx, flick = was\.vx < -0\.6 && x < -40;/);
  assert.match(t, /practice: \{ theme: 'defensiveMove', lo: 900, hi: 1700, count: 6 \}, prove: \{ theme: 'defensiveMove', lo: 1200, hi: 1900, count: 3 \} \},/);
  assert.match(t, /learn: \{ lesson: 'p2' \}, practice: \{ drill: 'threat', theme: \['advancedPawn', 'promotion'\], count: 5 \}, prove: \{ challenge: 'hold' \} \},/);
  assert.equal((t.match(/lesson: 'p2'/g) || []).length, 1);
  assert.match(t, / tie at ' \+ Math\.round\(\(1 - W\.rate\) \* 100\) \+ '%, but ' \+ lo\(W\.key\) \+ ' cost you more accuracy\. '/);
  assert.match(t, /\(morning \? 'Morning: ' : 'Evening: '\) \+ \(two \? two\[morning \? 0 : 1\] : pl\.title\)/);
  assert.match(t, /sec\(COURSE_LEN \+ '-day course', \[/);
  assert.doesNotMatch(t, /Every chapter is open/);
});

test('friend avatars wear the color the friend picked, light gray when none', () => {
  const s = read('chess-social.js'), css = read('chess-social.css');
  assert.match(s, /function paintAv\(el,p\)/);
  assert.match(s, /paintAv\(node\('span','cgSocialAvatar',avatar\(p\.display_name\)\),p\)/);
  assert.match(css, /\.cgSocialAvatar\{background:#8e8e93;color:#fff;font-weight:600\}/);
});
