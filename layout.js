(function(){
  'use strict';
  const lyricFont='16px "Microsoft YaHei", "Segoe UI", sans-serif';
  const chordFont='bold 16px Consolas, "Courier New", monospace';
  const headingFont='bold 16px "Microsoft YaHei", "Segoe UI", sans-serif';
  const fonts={lyric:lyricFont,chord:chordFont,section:headingFont};
  function browserMeasure(){
    const ctx=document.createElement('canvas').getContext('2d');
    const cache=new Map();
    return (text,type)=>{
      const k=type+'/'+text;
      if(cache.has(k))return cache.get(k);
      ctx.font=fonts[type];
      const width=Math.ceil(ctx.measureText(text).width);
      if(cache.size<6000)cache.set(k,width);
      return width;
    };
  }
  const segments=typeof Intl.Segmenter==='function'?new Intl.Segmenter('zh-CN',{granularity:'grapheme'}):null;
  const split=text=>segments?Array.from(segments.segment(text),s=>s.segment):Array.from(text);
  // Divide only runs wider than the entire staff. A chord stays above the first
  // lyric grapheme and the remainder becomes a plain lyric continuation.
  function chop(text,width,type,measure){
    if(measure(text,type)<=width)return [text];
    const parts=[],chars=split(text);
    let start=0;
    while(start<chars.length){
      let end=start,high=chars.length;
      while(end<high){
        const mid=Math.ceil((end+high)/2);
        if(measure(chars.slice(start,mid).join(''),type)<=width)end=mid;
        else high=mid-1;
      }
      if(end===start)throw new Error('有一个字符组合超出谱面宽度，请简化歌词。');
      if(end<chars.length){
        for(let i=end;i>start+Math.floor((end-start)*0.65);i--){
          if(/\s|[，。！、,.:!?]/u.test(chars[i-1])){end=i;break;}
        }
      }
      parts.push(chars.slice(start,end).join(''));
      start=end;
    }
    return parts;
  }
  function layout(book,indices,width,measure=browserMeasure()){
    if(!Number.isFinite(width)||width<180)throw new Error('谱面过窄，请加宽窗口。');
    const rows=[];
    const content=Math.floor(width)-42; // line number gutter
    const number=indices.length;
    for(const line of book.lines){
      const base={line:line.line,type:line.type};
      if(line.type==='blank'){rows.push({...base,height:13});continue;}
      if(line.type==='section'){
        for(const text of chop(line.text,content-12,'section',measure))rows.push({...base,text,height:36});
        continue;
      }
      let pieces=[],used=0,continued=false;
      const instrumental=line.cells.every(c=>c.symbol&&/^\s*[|｜]?\s*$/.test(c.text));
      function flush(){
        if(!pieces.length)return;
        const chords=pieces.some(c=>c.notes.length);
        const lyrics=!instrumental&&pieces.some(c=>c.text.trim());
        const height=12+(chords?number*21:0)+(lyrics?24:0);
        rows.push({...base,pieces,continued,chords,lyrics,height});
        pieces=[];used=0;continued=true;
      }
      for(const cell of line.cells){
        const texts=instrumental?['']:chop(cell.text,content-12,'lyric',measure);
        const bar=instrumental&&!!cell.text.trim();
        const gap=bar?30:12;
        for(const [i,text] of texts.entries()){
          const notes=i||!cell.symbol?[]:indices.map(index=>cell.voices[index]);
          const widest=Math.max(0,...notes.map(s=>Math.max(measure(s,'chord'),s.length*10)));
          // With a very narrow viewport allow a single long chord to use
          // a reduced text size. Never wrap a slash bass onto the lyric line.
          const px=widest>content-gap?Math.floor(16*(content-gap)/widest):16;
          if(px<10)throw new Error('第 '+line.line+' 行和弦过宽，请加宽谱面。');
          const w=Math.max(measure(text,'lyric')+2,Math.ceil(widest*px/16)+(notes.length?gap:0),instrumental?75:0);
          if(used+w>content)flush();
          pieces.push({width:w,px,notes,text,bar});used+=w;
        }
      }
      flush();
    }
    return rows;
  }
  function paginate(rows,limit){
    if(!Number.isFinite(limit)||limit<150)throw new Error('页面高度不足。');
    const pages=[];
    let items=[],height=0;
    function finish(){
      while(items.at(-1)?.type==='blank')items.pop();
      if(items.length)pages.push(items);
      items=[];height=0;
    }
    rows.forEach((row,i)=>{
      if(row.height>limit)throw new Error('谱行高于页面。');
      let need=row.height;
      if(row.type==='section'){
        let j=i+1;
        while(j<rows.length&&rows[j].type==='blank'&&need+rows[j].height<=limit)need+=rows[j++].height;
        if(rows[j]?.type==='lyric')need+=rows[j].height;
      }
      if(height+need>limit)finish();
      if(!items.length&&row.type==='blank')return;
      items.push(row);height+=row.height;
    });
    finish();
    return pages;
  }
  const api=Object.freeze({layout,paginate,browserMeasure,fonts});
  if(typeof module==='object'&&module.exports)module.exports=api;else globalThis.PartLayout=api;
})();
