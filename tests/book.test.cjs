'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const {data,arrange,normalize}=require('../book.js');
test('底稿更新即同步至所有分谱，实音及分谱均含低音',()=>{
  const p=data(),original=structuredClone(p);
  const {lines}=arrange(p);
  assert.deepEqual(lines[1].cells.map(c=>c.voices),[
    ['D/F#','C/E','A/C#'],['Bm7','Am7','F#m7'],['G','F','D'],['A7','G7','E7']
  ]);
  assert.deepEqual(p,original);
  p.text=p.text.replace('[A7]','[Asus4]');
  assert.deepEqual(arrange(p).lines[1].cells.at(-1).voices,['Asus4','Gsus4','Esus4']);
});
test('底稿的指法与移动整曲音高相互独立',()=>{
  const p=data();p.parts[1].capo=4;p.parts[2].capo=1;p.parts[2].spelling='flat';
  p.text='[Em/G]一句歌词';p.origin=2;
  const voices=()=>arrange(p).lines[0].cells[0].voices;
  assert.deepEqual(voices(),['F#m/A','Dm/F','Fm/Ab']);
  p.key=-2;assert.deepEqual(voices(),['Em/G','Cm/D#','Ebm/Gb']);
  p.key=6;p.origin=11;p.parts[2].capo=0;
  assert.deepEqual(voices(),['Am/C','Fm/G#','Am/C']);
});
test('工程外部输入采用白名单，禁止冒充实音或丢失谱面',()=>{
  const p=data();
  for(const x of [{format:2},{title:'\t'},{origin:1.5},{key:-7},{parts:[]},
    {parts:[{...p.parts[0],capo:4}]},{parts:[p.parts[0],p.parts[0]]},
    {parts:[{...p.parts[0],spelling:'x'}]},{text:null}]){
    assert.throws(()=>normalize({...p,...x}));
  }
  assert.deepEqual(normalize({...p,other:22}),p);
  assert.throws(()=>arrange({...p,text:'[H]'}));
});
test('空行、歌词、重复和弦顺序均保留',()=>{
  const p=data();p.text='引子\n\n先唱[D]雨[D]后';
  const {lines,count}=arrange(p);
  assert.equal(count,2);assert.equal(lines[2].line,3);
  assert.deepEqual(lines[2].cells.map(c=>c.text),['先唱','雨','后']);
});
