'use strict';
const assert=require('node:assert/strict');
const test=require('node:test');
const {data,arrange}=require('../book.js');
const {layout,paginate}=require('../layout.js');
const measure=(s,type)=>Array.from(s).length*(type==='chord'?9:16);
test('窄谱所有声部共用歌词锚点，长句分行不遗漏字符',()=>{
  const source=data();
  const original='整条海岸线 🌊 '.repeat(18);
  source.text='[C6/9/E]'+original+'[G][G7]岸';
  const rows=layout(arrange(source),[0,1,2],260,measure);
  const cells=rows.flatMap(r=>r.pieces);
  assert.equal(cells.map(c=>c.text).join(''),original+'岸');
  assert.deepEqual(cells.filter(c=>c.notes.length).map(c=>c.notes[0]),['C6/9/E','G','G7']);
  assert.ok(rows.every(row=>row.pieces.reduce((n,c)=>c.width+n,0)<=218));
  assert.ok(rows.some(row=>row.continued));
});
test('300 行混合合奏分页，所有非空行都出现且未拆乐句块',()=>{
  const source=data();source.text=Array.from({length:100},(_,i)=>'# 段落'+i+'\n[Em7]一段[Am]歌词\n').join('\n');
  const rows=layout(arrange(source),[0,1,2],694,measure);
  const pages=paginate(rows,800);
  assert.deepEqual(pages.flat().filter(r=>r.type!=='blank'),rows.filter(r=>r.type!=='blank'));
  assert.ok(pages.length>3);
  for(const page of pages){
    assert.equal(page.at(-1).type,'lyric');
    assert.notEqual(page[0].type,'blank');
    assert.ok(page.reduce((n,r)=>n+r.height,0)<=800);
  }
});
test('选择单人只生成该声部，保持底稿行号',()=>{
  const rows=layout(arrange(data()),[2],694,measure);
  assert.deepEqual(rows[1].pieces[0].notes,['A/C#']);
  assert.equal(rows[1].line,2);
  assert.throws(()=>layout(arrange(data()),[2],70,measure));
  assert.throws(()=>paginate(rows,90));
});
