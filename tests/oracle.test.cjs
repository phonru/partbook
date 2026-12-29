'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { shift } = require('../pitch.js');

test('排练底稿夹 2，键盘读实音，两把吉他分别夹 4 和夹 1', () => {
  const parts = song => [
    shift('Em/G', 2 + song, 'sharp'),
    shift('Em/G', 2 + song - 4, 'sharp'),
    shift('Em/G', 2 + song - 1, 'flat'),
  ];
  assert.deepEqual(parts(0), ['F#m/A', 'Dm/F', 'Fm/Ab']);
  // 主唱要求降半音，夹 1 的乐手此时恰好能直接照底稿弹。
  assert.deepEqual(parts(-1), ['Fm/G#', 'C#m/E', 'Em/G']);
});

test('实音底稿从 A7 改到 Asus4，实音、夹 2 和夹 5 保留各自的和弦性质', () => {
  const parts = chord => [0, 2, 5].map(capo => shift(chord, -capo, 'sharp'));
  assert.deepEqual(parts('A7'), ['A7', 'G7', 'E7']);
  assert.deepEqual(parts('Asus4'), ['Asus4', 'Gsus4', 'Esus4']);
});

test('6/9 中的数字不作低音，另写的斜线低音随根音一起移动', () => {
  assert.equal(shift('C6/9', 1, 'flat'), 'Db6/9');
  assert.equal(shift('C6/9/E', -2, 'flat'), 'Bb6/9/D');
  assert.equal(shift('N.C.', 11, 'sharp'), 'N.C.');
});

// 表的下标是以 C 为 0 的实际音级，兼作规范拼写白名单。
const names = {
  sharp: 'C C# D D# E F F# G G# A A# B'.split(' '),
  flat: 'C Db D Eb E F Gb G Ab A Bb B'.split(' '),
};

test('零移调也要按偏好规范拼写，包括跨越自然半音的写法', () => {
  assert.equal(shift('Dbm7/Bb', 0, 'sharp'), 'C#m7/A#');
  assert.equal(shift('G#m7/C#', 0, 'flat'), 'Abm7/Db');
  assert.equal(shift('B#m7/Fb', 0, 'sharp'), 'Cm7/E');
  assert.equal(shift('Cbm7/E#', 0, 'flat'), 'Bm7/F');
});

// 只查输出的实音，不调用 shift 还原。相差整数个八度的音属于同一音级。
function checkSound(note, spelling, targetCapo, expected, context) {
  const pitch = names[spelling].indexOf(note);
  assert.ok(pitch >= 0, `${context} 的 ${note} 不符合 ${spelling} 拼写`);
  const difference = pitch + targetCapo - expected;
  assert.ok(Number.isInteger(difference / 12), `${context} 的 ${note} 实音相差 ${difference} 半音`);
}

test('十二音级反算，源夹位与目标夹位从 0 到 12，覆盖 -24 到 +24 半音', () => {
  for (const spelling of ['sharp', 'flat']) {
    for (let source = 0; source <= 12; source++) {
      for (let target = 0; target <= 12; target++) {
        // 根音与低音分别遍历十二音级，避免只检验固定的根音与低音间隔。
        const root = target % 12;
        const bass = source % 12;
        const symbol = `${names.flat[root]}m7/${names.sharp[bass]}`;
        for (const song of [-12, 0, 12]) {
          const result = shift(symbol, source + song - target, spelling);
          const context = `${symbol} 源夹 ${source}，全曲移 ${song}，目标夹 ${target} → ${result}`;
          const match = /^([A-G][#b]?)m7\/([A-G][#b]?)$/.exec(result);
          assert.ok(match, context);
          checkSound(match[1], spelling, target, root + source + song, context);
          checkSound(match[2], spelling, target, bass + source + song, context);
        }
      }
    }
  }
});

test('不识别的记号、越界或非整数移调、未知拼写均报错', () => {
  for (const symbol of ['H7', 'C##', 'C/Ebb', 'C//G', 'Am7/H', 'C6/9/', 'Gunknown']) {
    assert.throws(() => shift(symbol, 0, 'sharp'), symbol);
  }
  for (const delta of [-25, 25, 1.5, NaN]) {
    assert.throws(() => shift('C', delta, 'flat'), String(delta));
  }
  assert.throws(() => shift('C', 0, 'unknown'));
});
