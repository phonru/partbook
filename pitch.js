(function (root) {
  "use strict";

  const natural = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
  const accidental = { "#": 1, "♯": 1, b: -1, "♭": -1 };
  const names = {
    sharp: "C C# D D# E F F# G G# A A# B".split(" "),
    flat: "C Db D Eb E F Gb G Ab A Bb B".split(" "),
  };

  // 完整的普通后缀表。空后缀为大三和弦。6/9 是后缀的一部分。
  const plain = new Set([
    "", "5", "6", "6/9", "7", "9", "11", "13",
    "maj", "maj7", "maj9", "maj11", "maj13", "M", "M7", "M9", "M11", "M13",
    "m", "m6", "m6/9", "m7", "m9", "m11", "m13", "mMaj7", "mM7", "mmaj7",
    "min", "min6", "min7", "min9", "min11", "min13",
    "dim", "dim7", "°", "°7", "ø", "ø7", "aug", "aug7", "+", "+7",
    "sus", "sus2", "sus4", "7sus", "7sus2", "7sus4", "9sus4", "13sus4",
    "add2", "add4", "add9", "add11", "add13",
    "madd2", "madd4", "madd9", "madd11", "madd13",
  ]);

  function validSuffix(suffix) {
    if (plain.has(suffix)) return true;
    // 指定的七和弦及延伸和弦允许一至两个不同级数的变化音。
    // 两种记法如 7b5#9、7(b5,#9)。变化音是相对音程，不随移调改写。
    const base = /^(?:maj|M|min|m)?(?:7|9|11|13)/.exec(suffix);
    if (!base) return false;
    const tail = suffix.slice(base[0].length);
    const changes = tail.match(/[#b♯♭](?:5|9|11|13)/g);
    if (!changes || changes.length > 2) return false;
    if (tail !== changes.join("") && tail !== "(" + changes.join(",") + ")") return false;
    return changes.length === 1 || changes[0].slice(1) !== changes[1].slice(1);
  }

  function transposeNote(note, delta, spelling) {
    const pitch = natural[note[0]] + (accidental[note[1]] || 0) + delta;
    return names[spelling][((pitch % 12) + 12) % 12];
  }

  // 输入单个无方括号的和弦：N.C. 或 根音 + 后缀 + 可选的 /低音。
  // 两个音名均为 A–G 加可选的单个 # b ♯ ♭。输出音名使用 ASCII，
  // 即便 delta 为 0 也按 spelling 规范化，后缀逐字保留。
  function shift(symbol, delta, spelling) {
    if (!Number.isInteger(delta) || delta < -24 || delta > 24) {
      throw new RangeError("移调量须为 -24 到 24 之间的整数半音。");
    }
    if (spelling !== "sharp" && spelling !== "flat") {
      throw new RangeError("音名偏好须为 sharp（升号）或 flat（降号）。");
    }
    if (symbol === "N.C.") return symbol;
    if (typeof symbol !== "string" || !symbol || symbol.length > 32 || /\s/.test(symbol)) {
      throw new Error("请填写一个不含空白、最多 32 个字符的和弦，如 Em/G 或 N.C.。");
    }
    const tonic = /^[A-G][#b♯♭]?/.exec(symbol);
    if (!tonic) throw new Error("根音请用大写 A–G，可带一个升降号，如 F#m 或 Bb。");
    // 只有结尾的“斜线 + 完整音名”才是低音，C6/9/E 与 C6/9 都合法。
    const bass = /\/([A-G][#b♯♭]?)$/.exec(symbol);
    const suffix = symbol.slice(tonic[0].length, bass ? bass.index : symbol.length);
    if (!validSuffix(suffix)) {
      if (suffix.includes("/")) {
        throw new Error("斜线低音只写一个音名，如 Em/G。六九和弦可写 C6/9 或 C6/9/E。");
      }
      throw new Error("不支持此和弦后缀。请检查升降号和音程，如 Dm7、G7(b9) 或 Asus4。");
    }
    return transposeNote(tonic[0], delta, spelling) + suffix +
      (bass ? "/" + transposeNote(bass[1], delta, spelling) : "");
  }

  const api = Object.freeze({ shift });
  if (typeof module === "object" && module.exports) module.exports = api;
  else root.PartPitch = api;
})(globalThis);
