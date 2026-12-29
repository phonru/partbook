(function (root) {
  'use strict';

  function fail(line, column, message) {
    const error = new SyntaxError('第 ' + line + ' 行，第 ' + column + ' 列：' + message);
    error.line = line;
    error.column = column;
    throw error;
  }

  // 只在整行看起来都是和弦时提醒。不要把歌词「Am I」的首词当成和弦。
  // 此处仅识别疑似漏写括号的内容，和弦是否合法仍由调用方校验。
  const looseChord = /^(?:N\.C\.|[A-G][#b♯♭]?(?:maj|Maj|min|aug|dim|sus|add|omit|no|m|M|Δ|ø|°|[0-9+#b♯♭(),-]|\/9)*(?:\/[A-G][#b♯♭]?)?)$/u;
  function checkLooseChords(source, stop) {
    let first;
    // G7(b5,#9) 括号内的逗号不分词。
    for (const token of source.matchAll(/(?:\([^()]*\)|[^\s|｜‖:：,，、;；%·()])+/gu)) {
      let word = token[0].replace(/(?:\(?[xX×]\d{1,3}\)?|\(?\d{1,3}[xX×]\)?|[/／]{2,})$/u,'');
      if (!word) continue;
      if (/^(?:\[[^\]]+\])+$/.test(word)) continue;
      if (/^(?:[/—–-]+|[xX×]\d{1,3}|[𝄆𝄇]+)$/u.test(word)) continue;
      if (word.startsWith('(') && word.endsWith(')')) word = word.slice(1,-1);
      if (!looseChord.test(word)) return;
      if (!first) first = {index:token.index,word};
    }
    if (first) stop(first.index, '和弦需要方括号，请写成 [' + first.word + ']。');
  }

  function parse(text, validate) {
    if (typeof text !== 'string') throw new TypeError('底稿需要是文本。');
    if (typeof validate !== 'function') throw new TypeError('请提供和弦校验函数。');
    const rows = text.split(/\r\n?|\n/, 401);
    if (rows.length > 400) fail(401, 1, '底稿最多 400 行，请拆分成多份。');
    let total = 0;
    const result = rows.map((source, index) => {
      const line = index + 1;
      // 扫描下标以 UTF-16 为单位。对外用从 1 开始的 Unicode 码点列号。
      const stop = (offset, message) => fail(line, Array.from(source.slice(0, offset)).length + 1, message);
      if (source.length > 720 || (source.length > 360 && Array.from(source).length > 360)) {
        fail(line, 361, '每行最多 360 字，请换行。');
      }
      const control = source.search(/[\p{Cc}\p{Cf}\p{Zl}\p{Zp}]/u);
      if (control >= 0) stop(control, '请移除控制字符，制表符可用空格代替。');
      const directive = source.search(/[{}｛｝]/);
      if (directive >= 0) stop(directive, '不支持花括号或指令，段名请写成「# 主歌」。');
      const wide = source.search(/[［］【】]/);
      if (wide >= 0) stop(wide, '和弦请使用半角方括号，例如 [Am]。');
      if (!source.trim()) return { line, type: 'blank' };
      if (source.startsWith('# ')) {
        const bracket = source.search(/[\[\]]/);
        if (bracket >= 0) stop(bracket, '段名不能包含方括号，请将和弦移至下一行。');
        const text = source.slice(2).trim();
        if (!text) stop(2, '请在 # 后填写段名，例如「# 主歌」。');
        return { line, type: 'section', text };
      }

      const cells = [];
      let start = 0;
      let symbol = '';
      let count = 0;
      for (let i = 0; i < source.length; i++) {
        if (source[i] === ']') stop(i, '多余的 ]，请检查方括号是否成对。');
        if (source[i] !== '[') continue;
        if (i > start || symbol) cells.push({ symbol, text: source.slice(start, i) });
        let end = i + 1;
        while (end < source.length && source[end] !== ']') {
          if (source[end] === '[') stop(end, '方括号不能嵌套，请写成 [C][G]。');
          end++;
        }
        if (end === source.length) stop(i, '缺少配对的 ]，请补全和弦。');
        symbol = source.slice(i + 1, end);
        if (!symbol) stop(i + 1, '方括号内请填写和弦，例如 [C]。');
        const space = symbol.search(/\s/u);
        if (space >= 0) stop(i + 1 + space, '和弦内不能有空格，多个和弦请分写成 [C][G]。');
        if (++count > 40) stop(i, '每行最多 40 个和弦，请换行。');
        if (++total > 1500) stop(i, '底稿最多 1500 个和弦，请拆分成多份。');
        try {
          validate(symbol);
        } catch (error) {
          const hint = error && error.message ? error.message : '请检查和弦拼写。';
          stop(i + 1, '无法识别和弦 [' + symbol + ']。' + hint);
        }
        const looseBass = /^\s*[/／]\s*[A-G][#b♯♭]?(?![A-Za-z])/u.exec(source.slice(end + 1));
        if (looseBass) stop(end + 1, '低音也要写在方括号内，例如 [C/E]。');
        start = end + 1;
        i = end;
      }
      cells.push({ symbol, text: source.slice(start) });
      checkLooseChords(source, stop);
      return { line, type: 'lyric', cells };
    });
    if (!total) fail(1, 1, '请在底稿中至少添加一个和弦，例如 [C]。');
    return result;
  }

  const api = Object.freeze({ parse });
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.PartScore = api;
})(globalThis);
