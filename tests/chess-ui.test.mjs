import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { spawnSync } from 'node:child_process';

const read = path => readFileSync(new URL('../'+path,import.meta.url),'utf8');
const html=read('index.html'), online=read('chess-online.js'),auth=read('auth-gate.js'),css=read('auth.css');
test('every module script comes after the import map (older browsers drop a map that follows a module script)',()=>{
 const map=html.indexOf('<script type="importmap">'), first=html.search(/<script\b[^>]*type="module"/);
 assert.ok(map>0,'import map must exist');
 assert.ok(first>map,'a module script sits above the import map');
});
test('Chess 3D/2D inline module has valid JavaScript syntax',()=>{
 const match=[...html.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/gi)].find(m=>/type="module"/.test(m[1])&&/from 'three'/.test(m[2]));
 assert.ok(match,'Main chess module must exist');
 const dir=mkdtempSync(join(tmpdir(),'chess-inline-'));
 try {
   const file=join(dir,'chess.mjs');writeFileSync(file,match[2]);
   const result=spawnSync(process.execPath,['--check',file],{encoding:'utf8'});
   assert.equal(result.status,0,result.stderr);
 }finally{rmSync(dir,{recursive:true,force:true})}
});
test('profile icon opens Play online directly and Sign out lives in account settings',()=>{
 assert.match(html,/id="authAccountToggle"/);
 assert.match(html,/aria-label="Open Play online"/);
 assert.match(html,/aria-controls="cgLobby"/);
 assert.match(css,/@media\(max-width:899px\)/);
 assert.match(css,/bottom:auto!important/);
 assert.match(auth,/accToggle\.addEventListener\('click'/);
 assert.match(auth,/window\.familyChessOpenLobby\(\)/);
 assert.doesNotMatch(auth,/acc\.classList\.toggle\('is-open'\)/);
 assert.match(online,/id="cgAccountSettings"/);
 assert.match(online,/id="cgSignOutSlot"/);
 assert.match(online,/document\.getElementById\('cgSignOutSlot'\)\.appendChild\(signOut\)/);
 assert.match(online,/profileButton\?\.setAttribute\('aria-expanded','false'\)/);
 assert.match(auth,/\$\('authSignOut'\)\.addEventListener\('click'/);
});
test('chat empty state is readable and does not promise unavailable messaging',()=>{
 assert.match(html,/chat-empty-state/);
 assert.doesNotMatch(html,/This copy is running on its own, so moves stay on this screen/);
 assert.match(html,/\.chat-list>\.chat-empty-state/);
});
test('each authenticated player can publish their own hex color',()=>{
 assert.match(html,/familyChessPieceColorChanged/);
 assert.match(html,/if \(!chromaOk\(hex\)\) return/);
 assert.match(online,/\.update\(\{\[column\]:hex\.toLowerCase\(\)\}\)\.eq\('id',id\)/);
 assert.match(online,/clearTimeout\(colorSaveTimers\[kind\]\)/);
 assert.match(online,/const id=player\?\.id/);
 assert.match(online,/if\(player\?\.id!==id\)return/);
 assert.match(online,/colorPendingKey=\(kind,id\)/);
 assert.match(online,/\.select\('id,display_name,piece_color'\)/);
});
test('live game reads both seated players colors, including changes to their current match',()=>{
 assert.match(online,/const colors=Object\.fromEntries/);
 assert.match(online,/await native\.present\(g,moves\.map\(m=>m\.move_uci\),uid,labels,colors,\s*\{spectating:isWatcher,actions:actions\|\|\[\]\}\)/);
 assert.match(html,/G\.colors=filteredColors/);
 assert.match(html,/if\(colorsChanged\)\{/);
 assert.match(html,/applySideColors\(true\)/);
 assert.match(html,/const shared=playerColors2D\(\) \? sideColors\(\) : null/);
 assert.match(html,/const playerColors2D = \(\) => G\.onlineProvider === 'supabase' \|\| \(G\.mode === 'cpu' && !PG\.on\);/);
 assert.match(html,/setAccountColor\(hex\)/);
});
test('joining and leaving a private match updates the chat empty-state text',()=>{
 assert.match(html,/\/\/ Refresh the empty\/chat state as soon as a private match is displayed\./);
 assert.match(html,/resetLocalGame\('local',1\);\s*openPregame\(\);\s*renderChat\(\);\s*updateChatEnabled\(\);/);
});
test('database field uses player-own RLS and hex constraint',()=>{
 const migration=read('database/chess-profile-colors.sql');
 assert.match(migration,/alter table public\.chess_profiles/);
 assert.match(migration,/piece_color text/);
 assert.match(migration,/chess_profiles_piece_color_hex/);
});

test('signed-in members see active games, saved display names and watch actions',()=>{
 assert.match(online,/\.eq\('status','active'\)\.not\('black_player_id','is',null\)/);
 assert.match(online,/\.select\('id,display_name'\)\.in\('id',ids\)/);
 assert.match(online,/title\.textContent=white\+' vs '\+black/);
 assert.match(online,/button\.textContent=participant\?'Open':'Watch'/);
 assert.match(online,/void refreshLive\(true\)/);
 assert.match(online,/livePoll=setInterval\(/);
 assert.match(online,/id="cgLiveGames"/);
});
test('spectator mode never submits a move, changes seats or joins games',()=>{
 assert.match(online,/matchMode!=='play'\) throw new Error\('Only participating players can submit moves\.'/);
 assert.match(online,/await native\.present\(g,moves\.map\(m=>m\.move_uci\),uid,labels,colors,\s*\{spectating:isWatcher,actions:actions\|\|\[\]\}\)/);
 assert.match(html,/const watching=options\.spectating===true/);
 assert.match(html,/mySeat = watching \? null : white === userId/);
 assert.match(html,/me\.canWrite = !watching/);
 assert.match(html,/Spectating \$\{seatName\('w'\)\} vs \$\{seatName\('b'\)\} · read-only/);
 assert.match(online,/leaveWatch\.addEventListener\('click',leaveSpectating\)/);
 assert.match(online,/else if\(\['active','finished'\]\.includes\(part\.status\)&&part\.black_player_id\)await startMatch\(invite,'watch'\)/);
});
test('RLS permits authenticated spectators to read live games and moves, not to edit or view waiting games',()=>{
 const sql=read('database/chess-spectator-access.sql');
 assert.match(sql,/create policy chess_games_watch_live/);
 assert.match(sql,/create policy chess_moves_watch_live/);
 assert.match(sql,/for select to authenticated/g);
 assert.match(sql,/black_player_id is not null/);
 assert.match(sql,/status='active'/);
 assert.match(sql,/updated_at > now\(\) - interval '1 hour'/);
 assert.doesNotMatch(sql,/for (update|insert|delete)/i);
});

test('the dark skin loads before the theme and only darkens surfaces',()=>{
 const html=readFileSync(new URL('../index.html',import.meta.url),'utf8');
 const skin=readFileSync(new URL('../chess-skin.css',import.meta.url),'utf8');
 assert.match(html,/<link rel="stylesheet" href="\.\/chess-skin\.css\?v=\d+">\n<link rel="stylesheet" href="\.\/chess-theme\.css\?v=\d+">\n<\/head>/);
 assert.doesNotMatch(skin,/font-family|@font-face/);
 assert.match(skin,/html body #status:empty, html body\.reviewing #status \{ display: none !important; \}/);
 assert.match(skin,/\.set-row\.set-row-stack \{ flex-direction: column/);
});

test('theme (D-55) loads last, self-hosts Geist and never shifts the board (no borders on fitted controls, nothing inherited from body)',()=>{
 const theme=readFileSync(new URL('../chess-theme.css',import.meta.url),'utf8');
 assert.match(theme,/@font-face[\s\S]*url\(["']?fonts\/geist\.woff2/);
 assert.doesNotMatch(theme,/html body\s*\{[^}]*(letter-spacing|text-rendering)/);
 assert.doesNotMatch(theme,/fonts\.googleapis|url\(["']?https?:/);
});

test('pop-up rules only react to an OPEN pop-up (hidden overlays always exist in the page)',()=>{
 const skin=readFileSync(new URL('../chess-skin.css',import.meta.url),'utf8');
 assert.doesNotMatch(skin,/:has\(#ui > \.overlay\)/);
 assert.match(skin,/:has\(#ui > \.overlay:not\(\[hidden\]\)\) \.train-top/);
});

test('sign-in screen: no tabs, two buttons, one sheet, last-used email',()=>{
 assert.doesNotMatch(html,/id="authTabs"|id="authSignUpTab"/);
 assert.match(html,/id="authGoogle"[\s\S]*id="authGoSignIn"/);
 assert.match(html,/id="authLastUsed" hidden>Last used</);
 assert.match(html,/apple-touch-startup-image/);
 assert.match(auth,/signInWithOAuth\(\{ provider: 'google'/);
 assert.match(auth,/const LAST = 'chess\.auth\.last';/);
 assert.match(auth,/if \(user\) \{ setMessage\(''\); rememberEmail\(user\.email\); \}/);
 assert.match(css,/url\(auth-hero\.webp\?v=1\)/);
});
