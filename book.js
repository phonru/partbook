(function(){
  'use strict';
  const node=typeof module==='object'&&module.exports;
  const P=node?require('./pitch.js'):PartPitch;
  const S=node?require('./score.js'):PartScore;
  const fail=message=>{throw new Error(message);};
  function lineText(value,label,limit){
    if(typeof value!=='string'||!value.trim()||Array.from(value).length>limit||
      /[\p{Cc}\p{Cf}\p{Zl}\p{Zp}]/u.test(value))fail(label+'须为 1 至 '+limit+' 个可见字符。');
    return value.trim();
  }
  function integer(x,min,max,label){
    if(!Number.isInteger(x)||x<min||x>max)fail(label+'须为 '+min+' 至 '+max+' 的整数。');
    return x;
  }
  function normalize(input){
    if(input?.format!=='partbook/1')fail('请打开并谱 1 的工程文件。');
    const title=lineText(input.title,'曲名',50);
    const origin=integer(input.origin,0,11,'底稿夹位');
    const key=integer(input.key,-6,6,'全曲移调');
    if(!Array.isArray(input.parts)||input.parts.length<1||input.parts.length>5)fail('请保留实音行，最多添加四位乐手。');
    const names=new Set();
    const parts=input.parts.map((v,i)=>{
      const name=lineText(v?.name,'第 '+(i+1)+' 行乐手名',16);
      if(names.has(name))fail('有两位乐手同名，请区分。');
      names.add(name);
      const capo=integer(v.capo,0,i?11:0,i?'乐手夹位':'实音参考夹位');
      const spelling=v.spelling;
      if(spelling!=='sharp'&&spelling!=='flat')fail('请选择升号或降号。');
      return {name,capo,spelling};
    });
    if(typeof input.text!=='string')fail('底稿须为文本。');
    return {format:'partbook/1',title,origin,key,parts,text:input.text};
  }
  function arrange(input){
    const project=normalize(input);
    const {parts,origin,key}=project;
    const lines=S.parse(project.text,chord=>P.shift(chord,0,'sharp'));
    let count=0;
    const seen=new Map();
    for(const line of lines){
      if(line.type!=='lyric')continue;
      for(const cell of line.cells){
        if(!cell.symbol){cell.voices=[];continue;}
        count++;
        if(!seen.has(cell.symbol)){
          const notes=parts.map(part=>P.shift(cell.symbol,origin+key-part.capo,part.spelling));
          seen.set(cell.symbol,notes);
        }
        cell.voices=seen.get(cell.symbol);
      }
    }
    return {project,lines,count};
  }
  const data=()=>({
    format:'partbook/1',title:'末班渡船',origin:0,key:0,
    parts:[
      {name:'键盘',capo:0,spelling:'sharp'},
      {name:'木吉他',capo:2,spelling:'sharp'},
      {name:'尤克里里',capo:5,spelling:'sharp'}
    ],
    text:[
      '# 前奏 · 轻快',
      '[D/F#]    | [Bm7]    | [G]    | [A7]    |',
      '',
      '# 主歌',
      '[D] 晚风掀开 [A/C#] 报纸一角，[Bm7] 码头的钟还 [G] 差一秒',
      '[D/F#] 路灯把人影 [Em7] 抛给浪潮，[G] 你说靠岸时 [A7] 记得把我叫',
      '',
      '# 副歌 · 合唱',
      '[G] 别急着收起 [A] 你的船票，[D] 在背面画下 [Bm7] 这座小岛',
      '[G] 等车站醒来 [A7] 我们就到，[D] 把清晨别在 [D6/9] 外套',
      '',
      '# 尾奏',
      '[G]   [A7]   | [D]   [N.C.]'
    ].join('\n')
  });
  const api=Object.freeze({data,normalize,arrange});
  if(node)module.exports=api;else globalThis.PartBook=api;
})();
