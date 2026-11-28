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
