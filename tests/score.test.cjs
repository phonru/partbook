'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { runInNewContext } = require('node:vm');
const { parse } = require('../score.js');
const { shift } = require('../pitch.js');
const read = text => parse(text, value => shift(value, 0, 'sharp'));

function invalid(text, line, column, message) {
  assert.throws(() => read(text), error => {
    assert.equal(error.name, 'SyntaxError');
    assert.equal(error.line, line);
    assert.equal(error.column, column);
    assert.match(error.message, new RegExp('第 ' + line + ' 行，第 ' + column + ' 列'));
    assert.match(error.message, message);
    return true;
  });
}

test('分段、混合换行、空行、前导歌词和连续和弦均保留源位置', () => {
  assert.deepEqual(read('# 前奏  \r\n  \n开头[C/E]歌[Am]词[G][D]\r  尾声  \n'), [
    { line: 1, type: 'section', text: '前奏' },
    { line: 2, type: 'blank' },
    { line: 3, type: 'lyric', cells: [
      { symbol: '', text: '开头' },
      { symbol: 'C/E', text: '歌' },
      { symbol: 'Am', text: '词' },
      { symbol: 'G', text: '' },
      { symbol: 'D', text: '' },
    ] },
    { line: 4, type: 'lyric', cells: [{ symbol: '', text: '  尾声  ' }] },
    { line: 5, type: 'blank' },
  ]);
});

test('每个括号内的原文只校验一次，无论返回何种拼写', () => {
  const seen = [];
  const source = '[B♭6/9/D]  | [F♯7(b5,#9)] [N.C.]';
  const [row] = parse(source, chord => {
    seen.push(chord);
    return shift(chord, 5, 'flat');
  });
  assert.deepEqual(seen, ['B♭6/9/D', 'F♯7(b5,#9)', 'N.C.']);
  assert.equal(row.cells.map(c => '[' + c.symbol + ']' + c.text).join(''), source);
});

test('错误位置以字符计数，未知和弦保留校验器的建议', () => {
  invalid('# 段落\n🎸风[H]', 2, 4, /根音/);
  invalid('[C]好\n[D7/Q]', 2, 2, /低音/);
  invalid('歌[Am', 1, 2, /缺少/);
  invalid('[G[C]]', 1, 3, /嵌套/);
  invalid('[G]]', 1, 4, /多余/);
  invalid('[]', 1, 2, /请填写/);
  invalid('[ C]', 1, 2, /空格/);
  invalid('[G Am]', 1, 3, /分写/);
});

test('拦截指令、异常段名、控制字符、全角标记与无和弦底稿', () => {
  for (const mark of ['{title: hello}', '}', '｛副歌｝', '\t', '\0', '\u202e', '\u2028', '【Am】', '［C］']) {
    invalid('[C]\n歌' + mark, 2, 2, /控制|指令|半角/);
  }
  invalid('#  \n[C]', 1, 3, /段名/);
  invalid('# 主歌[C]', 1, 5, /下一行/);
  for (const source of ['', '普通歌词', '# 主歌\n\n']) invalid(source, 1, 1, /至少/);
});

test('调用约定异常和无错误详情的校验失败都给出提示', () => {
  assert.throws(() => read(null), /文本/);
  assert.throws(() => parse('[C]'), /校验函数/);
  assert.throws(() => parse('词[X]', () => { throw new Error(); }), /第 1 行，第 3 列.*检查和弦/);
});

test('整行裸和弦会阻止输出，含同形英文单词的歌词仍接受', () => {
  for (const line of ['C', 'D/F# | Bm7 | G | A7', 'F♯6/9/D  E♭7(b5,#9)', 'Am G [C]']) {
    invalid('[C]\n  ' + line, 2, 3, /方括号/);
  }
  invalid('[D] | F#m [A]', 1, 7, /方括号/);
  for (const lyric of ['Am I alone', 'A little love', 'C 大调的风', 'Do re mi', '[C]A']) {
    assert.doesNotThrow(() => read('[C]\n' + lyric));
  }
});

test('节奏提示不掩盖漏写括号的和弦，不能把低音写在和弦外', () => {
  for (const s of ['[C] | G7 | [Am] ×2','[C] | (G7) | [Am]','[C] | G7 / / / | [Am]']){
    assert.throws(()=>read(s),/方括号/);
  }
  for (const s of ['[C]/E夜[G]/B落','[D]/F#','[C] /E','[C]／E夜'])assert.throws(()=>read(s),/低音/);
  for (const suffix of ['(x2)','2x','×2'])assert.throws(()=>read('[D] | G7/// | [Am]'+suffix),/方括号/);
  for (const s of ['[D] / / /','[D]/[E]','[D]/Every night'])assert.doesNotThrow(()=>read(s));
});

test('行数、字符、单行及全文和弦数量均检验临界值', () => {
  assert.equal(read('[C]' + '\n'.repeat(399)).length, 400);
  invalid('[C]' + '\n'.repeat(400), 401, 1, /400/);
  assert.doesNotThrow(() => read('[C]' + '🎸'.repeat(357)));
  invalid('[C]' + '🎸'.repeat(358), 1, 361, /360/);
  const full = '[C]'.repeat(40);
  invalid(full + '[D]', 1, 121, /40/);
  const maximal = (full + '\n').repeat(37) + '[F]'.repeat(20);
  assert.equal(read(maximal).length, 38);
  invalid(maximal + '[G]', 38, 61, /1500/);
});

test('经典脚本只导出 PartScore.parse', () => {
  const context = {};
  runInNewContext(readFileSync(require.resolve('../score.js'), 'utf8'), context);
  assert.deepEqual(Object.keys(context.PartScore), ['parse']);
  assert.equal(context.PartScore.parse('[C]歌', () => {})[0].cells[0].text, '歌');
});
