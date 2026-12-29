const {browserTest}=require('../tools/browser.cjs');
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {execFileSync}=require('node:child_process');
const dst=path.resolve(__dirname,'../.studio/partbook-qa');
fs.mkdirSync(dst,{recursive:true});
const filename=name=>path.join(dst,name);
async function checkSheet(page,selector){
  const failed=await page.locator(selector).evaluateAll(els=>{
    const fails=[];
    for(const el of els){
      if(el.offsetWidth&&el.scrollWidth>el.clientWidth+2)fails.push([el.className,el.innerText.slice(0,60),el.clientWidth,el.scrollWidth]);
      if(el.matches('.folio')&&el.scrollHeight>el.clientHeight+1)fails.push(['height',el.scrollHeight,el.clientHeight]);
    }
    return fails.slice(0,4);
  });
  assert.deepEqual(failed,[]);
}
async function print(page,stem){
  const file=filename(stem+'.pdf');
  await page.pdf({path:file,preferCSSPageSize:true,printBackground:true});
  const info=execFileSync('pdfinfo',[file],{encoding:'utf8'});
  assert.match(info,/Page size:.*A4/);
  const count=Number(info.match(/Pages:\s*(\d+)/)[1]);
  const raw=execFileSync('pdftotext',['-layout','-enc','UTF-8',file,'-'],{encoding:'utf8'});
  const pages=raw.split('\f').filter(s=>s.trim());
  assert.equal(pages.length,count,'Unexpected blank pages');
  return pages;
}
browserTest(process.argv[2]||path.resolve(__dirname,'../index.html'),async (page,ctx)=>{
  const q=s=>page.locator(s),click=s=>q(s).click(),pick=(s,val)=>q(s).selectOption(String(val));
  const shot=async(name,fullPage=false)=>page.screenshot({path:filename(name+'.png'),fullPage});
  async function get(button,file){
    const [dl]=await Promise.all([page.waitForEvent('download'),click(button)]);
    await dl.saveAs(filename(file));return filename(file);
  }
  const layout=async()=>{
    assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),'page overflows');
    await checkSheet(page,'#staff,#staff .nl,#staff .pitch,#staff .word,#parts .speaker');
  };
  const names=async n=>q('#staff [data-line="'+n+'"] .piece:first-of-type .pitch').allTextContents();
  const close=()=>page.keyboard.press('Escape');
  assert.equal(await q('#fault').isVisible(),false,await q('#fault p').textContent());
  assert.deepEqual(await names(2),['D/F#','C/E','A/C#']);
  await layout();await shot('desktop');await shot('full',true);
  for(const width of [390,320,768,845,1140]){
    await page.setViewportSize({width,height:850});
    await page.waitForFunction(w=>innerWidth===w,width);await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>resolve()))));
    await layout();
    if(width===390||width===320)await shot('mobile'+width,true);
  }
  await page.setViewportSize({width:1440,height:950});
  const initial=await q('#lyrics').inputValue();
  await q('#lyrics').fill(initial.replace('[A7]','[Asus4]'));
  assert.deepEqual(await q('#staff [data-line="2"] .piece:last-child .pitch').allTextContents(),['Asus4','Gsus4','Esus4']);
  await click('#issue');
  assert.match(await q('#ready').textContent(),/3 页/);
  const handout=await get('#sheet','parts.html');
  const preview=await ctx.newPage();
  await preview.goto(require('node:url').pathToFileURL(handout).href);
  assert.equal(await preview.locator('script').count(),0);
  await checkSheet(preview,'.folio,.nl,.pitch,.word');
  const pdf=await print(preview,'parts');
  assert.equal(pdf.length,3);
  for(const [i,expected] of ['Asus4','Gsus4','Esus4'].entries()){
    assert.ok(pdf[i].includes(expected),expected+' missing from page '+i);
    assert.ok(!pdf[(i+1)%3].includes(expected));
    assert.match(pdf[i],/末班渡船/);
    assert.ok(pdf[i].includes(['键盘','木吉他','尤克里里'][i]));
  }
  await pick('#mode','all');await get('#sheet','ensemble.html');
  await pick('#mode',1);
  const direct=await print(page,'guitar');
  assert.equal(direct.length,1);
  assert.match(direct[0],/Gsus4/);assert.doesNotMatch(direct[0],/Asus4|尤克里里/);
  await close();
  await pick('#origin',2);await pick('.speaker:nth-child(2) [data-capo]',4);
  await pick('.speaker:nth-child(3) [data-capo]',1);await pick('.speaker:nth-child(3) [data-spell]','flat');
  await q('#lyrics').fill('[Em/G]一句风来');
  assert.deepEqual(await names(1),['F#m/A','Dm/F','Fm/Ab']);
  await pick('#key','-2');await pick('#view',2);assert.deepEqual(await names(1),['Ebm/Gb']);
  const file=await get('#save','mine.json');const project=JSON.parse(fs.readFileSync(file,'utf8'));
  assert.equal(project.origin,2);assert.equal(project.parts[1].capo,4);
  await q('#lyrics').fill('[Em]一句风来\n[H7]漏掉');
  assert.ok(await q('#issue').isDisabled());assert.equal(await q('#staff .pitch').count(),0);
  assert.match(await q('#fault p').innerText(),/第 2 行/);
  await click('#locate');
  assert.equal(await q('#lyrics').evaluate(el=>el.value.slice(el.selectionStart,el.selectionEnd)),'H');
  await click('#file');await q('#upload').setInputFiles(file);await click('#confirm');
  assert.deepEqual(await names(1),['Em/G','Cm/D#','Ebm/Gb']);
  await click('#add');await q('.speaker:last-child input').fill('电吉他');await click('#add');
  assert.ok(await q('#add').isDisabled());await click('[data-remove="4"]');await click('[data-remove="3"]');
  await click('#file');
  await q('#upload').setInputFiles({name:'合奏.txt',mimeType:'text/plain',buffer:Buffer.from('[D6/9]换行')});
  await page.waitForSelector('#inKind:visible');
  assert.ok(await q('#confirm').isDisabled());await pick('#inKind','0');await click('#confirm');
  assert.deepEqual(await names(1),['D6/9','A#6/9','Db6/9']);
  await click('#demo');await click('#confirm');
  const complex='[Cmaj13(b5,#9)/G#]连续[D/F#][C6/9/E] '+('没有空格的长歌词'.repeat(10))+'\n';
  await q('#title').fill('跨页验收');
  await q('#lyrics').fill(Array.from({length:30},(_,i)=>'# 样例 '+(100+i)+'\n'+complex).join('\n'));
  await page.waitForSelector('#issue:enabled');
  await layout();await click('#issue');
  await pick('#mode','all');
  const long=await get('#sheet','long.html');
  await preview.goto(require('node:url').pathToFileURL(long).href);
  await checkSheet(preview,'.folio,.nl,.pitch,.word');
  const longPages=await print(preview,'long');
  assert.ok(longPages.length>2);
  for(const sub of longPages){assert.match(sub,/跨页验收/);assert.match(sub,/木吉他/);}
  const all=longPages.join('').replace(/\s/g,'');
  for(let i=100;i<130;i++)assert.ok(all.includes('样例'+i));
  assert.equal(all.split('没有空格的长歌词').length-1,300);
  await close();
  await click('#add');await click('#add');
  await q('#lyrics').fill('[C]啊啊啊啊啊啊'.repeat(40));
  await click('#issue');await pick('#mode','all');
  const continued=await get('#sheet','continuation.html');
  await preview.goto(require('node:url').pathToFileURL(continued).href);
  assert.ok(await preview.locator('.folio').count()>=2);
  for(const paper of await preview.locator('.folio').all())assert.equal(await paper.locator('.num').first().innerText(),'1');
  await checkSheet(preview,'.folio,.nl,.pitch,.word');
  await close();
  await q('#lyrics').fill('[C][D] / / /');
  await q('.speaker:nth-child(2) input').fill('吉他 · 甲');
  await click('#issue');await pick('#mode',1);
  const [named]=await Promise.all([page.waitForEvent('download'),click('#sheet')]);
  assert.match(named.suggestedFilename(),/2-吉他 · 甲-夹 2 品/);
  await close();await preview.close();
  console.log('Partbook UI, 3-part PDF, single-part PDF, TXT, project round trip, 30 sections across',longPages.length,'pages and mobile widths passed.');
}).catch(err=>{console.error(err.message.slice(0,700),err.stack.split('\n').slice(-4).join('\n'));process.exitCode=1;});
