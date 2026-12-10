import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const voice = readFileSync(new URL('../chess-voice.js', import.meta.url), 'utf8');
const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');

test('iPhone: the microphone opens in play-and-record, and move sounds never switch the session during a call', () => {
  const mic = voice.slice(voice.indexOf('function mic()'), voice.indexOf('function closeMic()'));
  assert.ok(mic.indexOf("session('play-and-record')") > -1 && mic.indexOf("session('play-and-record')") < mic.indexOf('getUserMedia'));
  assert.match(voice, /if \(s\) session\('auto'\)/);
  assert.match(html, /const vs = window\.familyChessVoice\?\.state\?\.\(\);\s*if \(vs !== 'mic'\)/);
});

test('iPhone: move sounds mix with music already playing (ambient session, never playback)', () => {
  const ensure = html.slice(html.indexOf('const Sound = {'), html.indexOf('sleep() {', html.indexOf('const Sound = {')));
  assert.match(ensure, /navigator\.audioSession\.type = 'ambient'/);
  assert.doesNotMatch(ensure, /'playback'/);
});
