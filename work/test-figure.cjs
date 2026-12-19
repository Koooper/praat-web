const { chromium }=require('playwright-core');
const assert=require('node:assert/strict');
const {pathToFileURL}=require('node:url');
const path=require('node:path');
(async()=>{
 const browser=await chromium.launch({channel:'chrome'});
 try{
  const p=await browser.newPage({viewport:{width:1390,height:940}});
  p.setDefaultTimeout(9000);
  const errors=[];
  p.on('pageerror',e=>{errors.push(e.message);console.error(e.message)});
  await p.goto(pathToFileURL(path.resolve(__dirname,'../outputs/Praat.html')).href);
  await p.click('#example');
  await p.click('#list button');
  const box=await p.locator('#surface').boundingBox();
  await p.mouse.move(box.x+200,box.y+50);
  await p.mouse.down();
  await p.mouse.move(box.x+400,box.y+50);
  await p.mouse.up();
  await p.click('#editorWin .menus button');
  await p.click('.pop button:has-text("Create figure")');
  assert.equal(await p.inputValue('#figRange'),'Editor selection');
  await p.fill('#figTitle','Test <A> & B');
  await p.selectOption('#figType',{index:1});
  await p.waitForSelector('#figPaper image');
  await p.selectOption('#figRes',{index:1});
  await p.selectOption('#figWidth',{index:0});
  assert.match(await p.innerText('#figStatus'),/2100/);
  for(const ext of ['SVG','PNG']){
    const download=p.waitForEvent('download');
    await p.click('#fig'+ext);
    const bytes=require('node:fs').readFileSync(await (await download).path());
    if(ext==='SVG')assert.match(bytes.toString(),/Test &lt;A&gt; &amp; B/);
    else {assert.equal(bytes.readUInt32BE(16),2100);assert.equal(bytes.readUInt32BE(bytes.indexOf('pHYs')+4),23622);}
  }
  await p.click('#picClassic');
  await p.click('#picdraw');
  await p.click('#picFigure');
  await p.click('#picClassic');
  await p.waitForSelector('#picsheet svg svg');
  await p.click('header button:has-text("Objects")');
  await p.click('#actions button:has-text("Analyse periodicity")');
  await p.click('.pop button');
  await p.click('#analysis button');
  await p.waitForFunction(()=>document.querySelector('#list').innerText.includes('Pitch'));
  await p.click('header button:has-text("Objects")');
  await p.click('#actions button:has-text("Create figure")');
  await p.waitForSelector('#figPaper svg');
  assert.match(await p.innerText('#figPaper'),/F0/);
  await p.click('header button:has-text("Objects")');
  await p.click('#list button:first-child');
  await p.click('#newGrid');
  await p.click('header button:has-text("Objects")');
  await p.click('#list button:first-child',{modifiers:['Control']});
  await p.click('#actions button:has-text("Create figure")');
  await p.waitForSelector('#figPaper image');
  assert.match(await p.innerText('#figPaper'),/TextGrid/);
  assert.deepEqual(errors,[]);
  console.log('PASS figure selection, labels, spectrogram, PNG, SVG, classic drawing and Pitch');
 }finally{await browser.close()}
})()
