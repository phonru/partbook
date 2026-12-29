"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const { readFileSync } = require("node:fs");
const vm = require("node:vm");
const { shift } = require("../pitch.js");

test("同一实音转成不同夹位指法，换和弦时同步更新", () => {
  const concert = shift("Em/G", 2, "sharp");
  assert.equal(concert, "F#m/A");
  assert.equal(shift(concert, -4, "sharp"), "Dm/F");
  assert.equal(shift(concert, -1, "flat"), "Fm/Ab");
  for (const [chord, expected] of [
    ["A7", ["A7", "G7", "E7"]],
    ["Asus4", ["Asus4", "Gsus4", "Esus4"]],
  ]) {
    assert.deepEqual([0, 2, 5].map(capo => shift(chord, -capo, "sharp")), expected);
  }
});

test("区分六九后缀与斜线低音，变化音和休止标记逐字保留", () => {
  assert.equal(shift("C6/9", 1, "flat"), "Db6/9");
  assert.equal(shift("C6/9/E", -1, "sharp"), "B6/9/D#");
  assert.equal(shift("B♭m6/9/D♭", 0, "sharp"), "A#m6/9/C#");
  assert.equal(shift("F♯7(♭9,♯11)/A♯", 0, "flat"), "Gb7(♭9,♯11)/Bb");
  assert.equal(shift("Cbmaj7/B#", -24, "sharp"), "Bmaj7/C");
  assert.equal(shift("E#ø7/Fb", 24, "flat"), "Fø7/E");
  assert.equal(shift("N.C.", -9, "flat"), "N.C.");
});

test("常用后缀不会被当成音名重新拼写", () => {
  for (const suffix of [
    "", "5", "6", "7", "9", "11", "13", "maj", "maj7", "M9", "m", "m7", "mMaj7",
    "mM7", "min", "min7", "dim", "dim7", "°7", "aug", "aug7", "+", "sus", "sus2",
    "sus4", "7sus4", "add2", "add9", "madd9", "m7b5", "7#9", "7b5#9", "maj7#11",
    "13(b9)", "7(b5,#9)", "9♭13",
  ]) {
    assert.equal(shift("G" + suffix + "/D", 3, "flat"), "Bb" + suffix + "/F");
  }
});

// 按钢琴白键之间的半音距离反算。独立于被测模块的音级表和拼写表。
function noteNumber(note) {
  const whiteKeys = "C D EF G A B";
  const offset = { "#": 1, "♯": 1, b: -1, "♭": -1, "": 0 }[note.slice(1)];
  return whiteKeys.indexOf(note[0]) + offset;
}

test("35 种音名 × 49 个移调量 × 两种拼写，逐个反算根音和低音", () => {
  const notes = [..."CDEFGAB"].flatMap(letter =>
    ["", "b", "♭", "#", "♯"].map(mark => letter + mark));
  const canonical = {
    sharp: /^(?:[A-G]|[ACDFG]#)$/,
    flat: /^(?:[A-G]|[ABDEG]b)$/,
  };
  for (const [index, tonic] of notes.entries()) {
    const bass = notes[(index + 11) % notes.length];
    for (let delta = -24; delta <= 24; delta++) {
      for (const spelling of ["sharp", "flat"]) {
        const result = shift(tonic + "m7b5/" + bass, delta, spelling);
        const pair = result.split("m7b5/");
        assert.equal(pair.length, 2, result);
        for (const [note, input] of [[pair[0], tonic], [pair[1], bass]]) {
          assert.match(note, canonical[spelling], result);
          assert.equal((noteNumber(note) - noteNumber(input) - delta + 48) % 12, 0,
            input + " 移调 " + delta + " 后得到 " + note);
        }
      }
    }
  }
});

test("拒绝模糊后缀、重复变化音、无效低音和混入的其他标记", () => {
  for (const symbol of [
    "", null, undefined, false, 3, ["Am"], {}, " Am", "D7 ", "A\n", "C\t/G", "C G",
    "[C]", "am", "H7", "Do", "N.C", "N.C./G", "C##", "C♭♭7", "C#b9", "Cmajmin",
    "C0", "C14", "A7b3", "A7#9b9", "A7(b9,b9)", "A7(b9,#11,b13)", "A7b5#9b13",
    "A7()", "A7(b9", "A7b9)", "A7b9,#11", "A7(b9#11)", "A7(,b9)", "A7foo#9",
    "G/", "/E", "Em//G", "G/B7", "C/e", "C/E/G", "C/E##", "C/9", "C6/9/9",
    "C6/E/9", "C6/9/Em", "C<script>", "C" + "m".repeat(1000),
  ]) {
    assert.throws(() => shift(symbol, 0, "sharp"), /[\u4e00-\u9fff]/u, String(symbol));
  }
});

test("参数严格校验，不做隐式转换，N.C. 也需合法参数", () => {
  for (const delta of [-25, 25, 0.5, NaN, Infinity, "2", null, undefined, true]) {
    assert.throws(() => shift("C", delta, "flat"), /整数半音/);
    assert.throws(() => shift("N.C.", delta, "sharp"), /整数半音/);
  }
  for (const spelling of ["auto", "#", "♭", "Flat", "constructor", null, undefined, ["flat"]]) {
    assert.throws(() => shift("C", 0, spelling), /音名偏好/);
  }
});

test("无 CommonJS 的经典脚本在全局注册同一接口", () => {
  const context = {};
  vm.runInNewContext(readFileSync(require.resolve("../pitch.js"), "utf8"), context);
  assert.deepEqual(Object.keys(context), ["PartPitch"]);
  assert.equal(context.PartPitch.shift("B♭7/D", 2, "sharp"), "C7/E");
});
