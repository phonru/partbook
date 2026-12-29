(()=>{
  'use strict';
  const $=id=>document.getElementById(id);
  const F=PartSheet,{e}=F,B=PartBook,L=PartLayout;
  const shared=document.createElement('style');
  shared.textContent=F.css;document.head.append(shared);
  const options=(items,value)=>items.map(([v,label])=>`<option value="${v}" ${String(v)===String(value)?'selected':''}>${e(label)}</option>`).join('');
  const range=n=>Array.from({length:n},(_,i)=>i);
  const capos=range(12).map(i=>[i,i?'夹 '+i+' 品':'不夹']);
  $('origin').innerHTML=options(range(12).map(i=>[i,i?'夹 '+i+' 品的指法':'实音和弦']),0);
  $('key').innerHTML=options(range(13).map(i=>[i-6,i===6?'原调':(i>6?'+':'')+(i-6)+' 半音']),0);
  let ready=null,problem=null,dirty=false,view='all',prepared=false,timer,sourceLabel='';
  function dialog(title,body,buttons=''){
    $('dtitle').textContent=title;
    $('body').innerHTML=body;$('body').scrollTop=0;
    $('error').textContent='';$('buttons').innerHTML=buttons;
    $('buttons').hidden=!buttons;
    if(!$('dialog').open)$('dialog').showModal();
  }
  const close=()=>$('dialog').close();
  $('close').onclick=close;
  function read(){
    return {
      format:'partbook/1',title:$('title').value,origin:Number($('origin').value),
      key:Number($('key').value),text:$('lyrics').value,
      parts:[...$('parts').children].map(row=>({
        name:row.querySelector('input').value,
        capo:Number(row.querySelector('[data-capo]').value),
        spelling:row.querySelector('[data-spell]').value
      }))
    };
  }
  function renderParts(parts){
    $('parts').innerHTML=parts.map((p,i)=>`<div class="speaker">
      <b style="color:${F.colors[i]}">${i+1}</b>
      <input aria-label="乐手 ${i+1} 名称" maxlength="32" value="${e(p.name)}" autocomplete="off">
      <select data-capo aria-label="乐手 ${i+1} 夹位" ${i?'':'disabled'}>${options(i?capos:[[0,'实音']],p.capo)}</select>
      <select data-spell aria-label="乐手 ${i+1} 音名偏好">${options([['sharp','♯ 升'],['flat','♭ 降']],p.spelling)}</select>
      <button aria-label="移除乐手 ${i+1}" data-remove="${i}" ${i?'':'disabled'}>×</button></div>`).join('');
    $('add').disabled=parts.length>=5;
  }
  function fill(project,label){
    $('title').value=project.title;$('origin').value=project.origin;$('key').value=project.key;
    $('lyrics').value=project.text;$('lyrics').scrollTop=0;
    renderParts(project.parts);dirty=false;view='all';sourceLabel=label;render();
  }
  function choices(p){
    return [['all','合奏对照'],...p.parts.map((part,i)=>[i,part.name+' · '+F.role(part,i)])];
  }
  function preview(){
    if(!ready)return;
    const staff=$('staff');
    const active=view==='all'?range(ready.project.parts.length):[Number(view)];
    const width=Math.floor($('note').parentElement.clientWidth-
      parseFloat(getComputedStyle(staff).marginLeft)-parseFloat(getComputedStyle(staff).marginRight));
    $('note').innerHTML=F.legend(ready,active);
    const rows=L.layout(ready,active,Math.max(180,width));
    staff.innerHTML=F.notation(rows,active);
  }
  function invalidate(){
    prepared=false;ready=null;problem=null;
    $('issue').disabled=$('save').disabled=$('view').disabled=true;
    $('print').replaceChildren();$('staff').replaceChildren();$('note').replaceChildren();
    $('fault').hidden=true;
  }
  function redraw(){
    try{preview();}catch(err){showError(err);}
  }
  function showError(err){
    invalidate();problem=err;
    $('fault').hidden=false;$('fault').querySelector('p').textContent=err.message;
    $('locate').hidden=!err.line;
    $('stats').textContent='待修正';
  }
  function render(){
    clearTimeout(timer);
    const p=read();
    $('state').textContent=dirty?'有未保存修改':sourceLabel;
    $('title').style.setProperty('--w',Math.max(4,Math.min(19,[...p.title].reduce((w,x)=>w+(x.charCodeAt(0)<128?.61:1),1)))+'em');
    prepared=false;$('print').replaceChildren();
    try{
      ready=B.arrange(p);problem=null;
      $('fault').hidden=true;
      $('issue').disabled=$('save').disabled=$('view').disabled=false;
      $('view').innerHTML=options(choices(ready.project),view);
      $('stats').textContent=ready.lines.length+' 行 · '+ready.count+' 处和弦';
      preview();
    }catch(err){showError(err);}
  }
  function update(){
    dirty=true;
    if($('lyrics').value.length>5000){
      invalidate();$('stats').textContent='正在分行…';
      $('state').textContent='有未保存修改';
      clearTimeout(timer);timer=setTimeout(render,160);
    }else render();
  }
  $('parts').oninput=$('title').oninput=$('origin').onchange=$('key').onchange=$('lyrics').oninput=update;
  $('add').onclick=()=>{
    const p=read();if(p.parts.length>=5)return;
    const next=p.parts.length;
    let name='乐手 '+(next+1);
    while(p.parts.some(v=>v.name===name))name+='A';
    renderParts([...p.parts,{name,capo:0,spelling:'sharp'}]);update();
    const el=$('parts').lastElementChild.querySelector('input');el.focus();el.select();
  };
  $('parts').onclick=event=>{
    const button=event.target.closest('[data-remove]');
    if(!button||button.disabled)return;
    const p=read();p.parts.splice(Number(button.dataset.remove),1);
    view='all';renderParts(p.parts);update();$('add').focus();
  };
  $('view').onchange=()=>{view=$('view').value;redraw();};
  $('locate').onclick=()=>{
    if(!problem?.line)return;
    const area=$('lyrics'),lines=area.value.split('\n');
    const before=lines.slice(0,problem.line-1).join('\n');
    const col=Array.from(lines[problem.line-1]||'').slice(0,problem.column-1).join('').length;
    const pos=before.length+(problem.line>1?1:0)+col;
    area.focus();area.setSelectionRange(pos,pos+1);
    area.scrollTop=Math.max(0,area.scrollHeight*((problem.line-1)/lines.length)-area.clientHeight/2);
  };
  function download(name,body,mime){
    const a=document.createElement('a'),url=URL.createObjectURL(new Blob([body],{type:mime+';charset=utf-8'}));
    a.href=url;a.download='并谱-'+name.replace(/[<>:"/\\|?*]/g,'_');
    document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),30000);
  }
  $('save').onclick=()=>{
    if(!ready)return;
    const p=ready.project;
    download(p.title+'.json',JSON.stringify(p,null,2),'application/json');
    // Browser download completion or cancellation is not observable.
    $('state').textContent='已请求下载';
  };
  function demo(){
    dialog('还原示例','<p>当前底稿及乐手设置将被替换。需要保留修改时，请先下载底稿。</p>',
      '<button id="cancel">取消</button><button id="confirm" class="accent">载入末班渡船</button>');
    $('confirm').onclick=()=>{fill(B.data(),'原创示例');close();};
    $('cancel').onclick=close;
  }
  $('demo').onclick=demo;
  $('file').onclick=()=>{
    dialog('打开本地底稿',`<p>选择并谱工程 JSON 或 UTF-8 的 TXT 文件。文本格式支持方括号和弦和「# 段名」。每次打开替换当前稿，请先保存修改。</p>
      <input id="upload" type="file" accept=".json,.txt" aria-label="底稿文件">
      <label id="sourceChoice" hidden>文本写法<select id="inKind"><option value="">请选择实音或指法</option>${$('origin').innerHTML}</select></label>
      <div id="ready"></div>`,
      '<button id="cancel">取消</button><button class="accent" id="confirm" disabled>替换当前稿</button>');
    let payload=null,seq=0;
    $('cancel').onclick=close;
    function describe(){
      const isText=payload?.plain;
      $('sourceChoice').hidden=!isText;
      $('confirm').disabled=!payload||(isText&&$('inKind').value==='');
      $('ready').textContent=payload?payload.project.title+' · '+payload.count+' 处和弦。'+
        (isText?'沿用当前乐手，恢复原调。请选择底稿写法。':'同时导入乐手及移调设置。'):'';
    }
    $('inKind').onchange=describe;
    $('upload').onchange=async ev=>{
      const field=ev.currentTarget,f=field.files[0],task=++seq;
      payload=null;describe();$('error').textContent='';$('inKind').value='';
      if(!f)return;
      const current=()=>task===seq&&field.isConnected&&$('dialog').open;
      try{
        if(f.size>1024*1024)throw Error('只支持 1 MB 内的底稿。');
        const text=new TextDecoder('utf-8',{fatal:true}).decode(await f.arrayBuffer());
        if(!current())return;
        const plain=/\.txt$/i.test(f.name);
        if(!plain&&!/\.json$/i.test(f.name))throw Error('请使用 TXT 或 JSON 文件。');
        const project=plain?{...read(),title:f.name.slice(0,-4),text,key:0,origin:0}:JSON.parse(text);
        payload={...B.arrange(project),plain};describe();
      }catch(err){
        if(current())$('error').textContent=err instanceof TypeError?'请另存为 UTF-8 文件。':err.message;
      }
    };
    $('confirm').onclick=()=>{
      if(!payload||$('confirm').disabled)return;
      if(payload.plain)payload.project.origin=Number($('inKind').value);
      fill(payload.project,payload.plain?'文本底稿':'本地底稿');close();
    };
  };
  function prepare(mode){
    if(!ready)return false;
    $('print').innerHTML=F.pages(ready,mode);prepared=true;
    return true;
  }
  $('issue').onclick=()=>{
    if(!ready)return;
    dialog('发谱与打印',`<p>一位乐手一份，或打印所有声部上下对照的合奏谱。每页都有乐手、夹位、曲名及底稿行号。</p>
      <label>选择范围<select id="mode">${options([['each','整套分谱 · 每人另起一页'],...choices(ready.project)],view==='all'?'each':view)}</select></label>
      <div id="ready"></div><p>离线谱是只读 HTML，专供 A4 纵向。保存 PDF 请用打印对话框，建议关闭额外页眉页脚。发出前请核对歌词和夹位。</p>`,
      '<button id="sheet">下载离线谱</button><button id="paper" class="accent">打印或存为 PDF</button>');
    const change=()=>{
      $('error').textContent='';$('sheet').disabled=$('paper').disabled=true;
      $('ready').textContent='';
      try{
        if(!prepare($('mode').value))return;
        $('ready').textContent=F.context(ready.project)+'　·　共 '+$('print').children.length+' 页';
        $('sheet').disabled=$('paper').disabled=false;
      }catch(err){$('error').textContent=err.message;}
    };
    $('mode').onchange=change;change();
    $('sheet').onclick=()=>{
      const title=ready.project.title;
      const mode=$('mode').value,i=Number(mode),p=ready.project.parts[i];
      const label=mode==='each'?'整套分谱':mode==='all'?'合奏对照':(i+1)+'-'+p.name+'-'+F.role(p,i);
      download(title+'-'+label+'.html',F.html(title,$('print').innerHTML),'text/html');
    };
    $('paper').onclick=()=>window.print();
  };
  $('dialog').onclose=()=>{prepared=false;$('print').replaceChildren();};
  window.addEventListener('beforeprint',()=>{
    if(!prepared&&ready)prepare(view);
  });
  window.addEventListener('afterprint',()=>{
    if(!$('dialog').open){prepared=false;$('print').replaceChildren();}
  });
  function guide(){
    dialog('底稿怎么写',`<h3>让和弦紧靠对应的第一个字</h3><pre># 过门\n[D/F#]风来 [G]叶落\n[Em7][A7] | [D6/9] | [N.C.]</pre>
      <p>每个和弦单独写在半角方括号里。行首用井号和空格标记段落。其余文字按歌词显示，裸写的和弦不会换调。花括号指令、六线谱和完整 ChordPro 请先转换。</p>
      <h3>先选底稿写法，再看乐手夹位</h3>
      <p>如果底稿夹 2 品写 [Em/G]，实音是 F#m/A。吉他夹 4 品读 Dm/F。改变「全曲移调」会同时改变每人的实音，改变单独乐手的夹位只调整该行指法。只支持全弦夹。</p>
      <h3>和弦记号</h3>
      <p>大写 A–G，加一个可选的升降号。支持大、小、七、九、六九、挂留、减、增、add 等常用和弦，低音写在斜线后。示例有 Bbmaj7、F#m7、C6/9/E、G7(b9) 和 N.C.。每人可偏好升号或降号，同音异名由此统一。</p>
      <h3>文件与限额</h3>
      <p>每行最多 360 字和 40 个和弦，共 400 行、1,500 个和弦。JSON 保存可编辑底稿和乐手设置，TXT 仅载入方括号文本。关闭后页面不会保留修改。</p>`);
  }
  $('guide').onclick=$('notation').onclick=guide;
  let width=0;
  new ResizeObserver(([entry])=>{
    const next=Math.floor(entry.contentRect.width);
    if(next&&next!==width){width=next;redraw();}
  }).observe(document.querySelector('.paper'));
  fill(B.data(),'原创示例');
})();
