(function(){
  'use strict';
  const L=PartLayout;
  const e=value=>String(value).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[c]);
  const colors=['#28233a','#bb4734','#0d706c','#6849ab','#8b5906'];
  const sign=n=>n>0?'+'+n:String(n);
  const role=(p,i)=>i===0?'实音':p.capo?'夹 '+p.capo+' 品':'不夹';
  const css=`
    .notation{font:16px/1.5 "Microsoft YaHei","Segoe UI",sans-serif;color:#28233a;text-align:left;font-variant-numeric:tabular-nums}
    .notation *{box-sizing:border-box}
    .nl{display:flex;width:100%;align-items:flex-start;position:relative;padding-block:6px}
    .num{flex:0 0 29px;font:12px/21px Consolas,monospace;color:#827979;text-align:right;padding-right:8px;user-select:none}
    .rank{flex:0 0 13px;display:grid;align-content:start}
    .rank>i{font:600 10px/21px Consolas,monospace}
    .pitch,.word{display:block;white-space:pre}
    .piece{flex:none;min-width:0;position:relative}
    .piece.bar:after{content:"";display:block;width:0;border-right:1px solid #8c8084;position:absolute;top:1px;bottom:1px;right:14px}
    .pitch{font:${L.fonts.chord};height:21px;line-height:21px}
    .word{font:${L.fonts.lyric};line-height:24px}
    .sectionRow{align-items:center;padding:0;color:#614852}
    .sectionRow strong{font:${L.fonts.section};line-height:28px;padding-left:9px;border-left:3px solid #ee8057;white-space:pre}
    .legend{display:flex;flex-wrap:wrap;align-items:baseline;gap:4px 16px}
    .legend span{font-size:13px;line-height:22px;font-weight:600;overflow-wrap:anywhere}
    .legend em{margin-right:6px;font:700 12px Consolas,monospace;border:1px solid;border-radius:4px;padding:0 3px}
    .legend small{font:inherit;font-weight:400;margin-left:6px}
    .folio{margin:0 auto;width:700px;height:1000px;display:flex;flex-direction:column;background:white;break-after:page;break-inside:avoid}
    .folio:last-child{break-after:auto}
    .folio-head{margin-bottom:8px;padding-bottom:7px;border-bottom:2px solid #292535}
    .folio-head .stamp,.folio-foot{display:flex;justify-content:space-between;gap:10px;font-size:12px;color:#675b60;line-height:20px}
    .folio-head h1{margin:3px 0 5px;font:bold 22px/29px "Microsoft YaHei","Segoe UI",sans-serif;overflow-wrap:anywhere;max-width:100%}
    .folio-foot{margin-top:auto;border-top:1px solid #c5bfc1;padding-top:6px}
    @page{size:A4 portrait;margin:12mm}
    @media print{html,body{background:#fff!important;margin:0!important;padding:0!important;width:auto!important;display:block!important} .notation{print-color-adjust:exact;-webkit-print-color-adjust:exact}}
  `;
  function legend(book,indices){
    return '<div class="legend">'+indices.map(i=>{
      const p=book.project.parts[i];
      return `<span style="color:${colors[i]}"><em>${i+1}</em>${e(p.name)}<small>${role(p,i)}</small></span>`;
    }).join('')+'</div>';
  }
  function notation(rows,indices){
    return rows.map((row,index)=>{
      const attr=`data-line="${row.line}" style="height:${row.height}px"`;
      const num=`<span class="num">${row.continued&&index?'↳':row.line}</span>`;
      if(row.type==='blank')return `<div ${attr}></div>`;
      if(row.type==='section')return `<div class="nl sectionRow" ${attr}>${num}<span class="rank"></span><strong>${e(row.text)}</strong></div>`;
      const ranks=indices.length>1&&row.chords?indices.map(i=>`<i style="color:${colors[i]}">${i+1}</i>`).join(''):'';
      const pieces=row.pieces.map(p=>{
        const notes=row.chords?indices.map((i,k)=>`<b class="pitch" data-part="${i}" style="font-size:${p.px}px;color:${colors[i]}">${e(p.notes[k]||'')}</b>`).join(''):'';
        return `<div class="piece${p.bar?' bar':''}" style="width:${p.width}px">${notes}${row.lyrics?'<span class="word">'+e(p.text)+'</span>':''}</div>`;
      }).join('');
      return `<div class="nl" ${attr}>${num}<span class="rank">${ranks}</span>${pieces}</div>`;
    }).join('');
  }
  function context(p){
    return (p.origin?'底稿夹 '+p.origin+' 品':'实音底稿')+'　/　'+(p.key?'全曲 '+sign(p.key)+' 半音':'原调');
  }
  function pages(book,mode){
    const p=book.project;
    const all=p.parts.map((_,i)=>i);
    const sets=mode==='each'?all.map(i=>[i]):mode==='all'?[all]:[[Number(mode)]];
    const measure=L.browserMeasure();
    return sets.map(indices=>{
      const sheets=L.paginate(L.layout(book,indices,700,measure),775);
      const series=indices.length>1?'合奏对照':'独立分谱';
      const head=legend(book,indices);
      return sheets.map((rows,j)=>`<section class="folio notation" data-parts="${indices.join(',')}">
        <div class="folio-head"><div class="stamp"><span>并谱　·　${series}</span><span>${context(p)}</span></div>
        <h1>${e(p.title)}</h1>${head}</div>
        <div class="staff">${notation(rows,indices)}</div>
        <div class="folio-foot"><span>左侧数字对应底稿原行　　↳ 续行</span><span>${j+1} / ${sheets.length}</span></div>
      </section>`).join('');
    }).join('');
  }
  function html(title,folios){
    return `<!doctype html><html lang="zh-CN"><head><meta charset="utf-8">
      <meta name="viewport" content="width=774">
      <meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; base-uri 'none'; form-action 'none'">
      <title>${e(title)} · 并谱</title><style>${css}
      @media screen{body{margin:0;padding:22px;background:#e8e5e3}.folio{padding:26px;width:752px;height:1052px;box-sizing:border-box;box-shadow:0 3px 15px #0001;margin:0 auto 20px}}
      </style></head><body>${folios}</body></html>`;
  }
  globalThis.PartSheet=Object.freeze({e,colors,role,css,legend,notation,context,pages,html});
})();
