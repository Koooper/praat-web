const {chromium}=require('playwright-core')
const assert=require('node:assert/strict')
const path=require('node:path')

async function test(){
 const browser=await chromium.launch({channel:'chrome'})
 try{
  const p=await browser.newPage()
  p.setDefaultTimeout(4000)
  await p.setContent('<div id="grid"></div><div id="tools"></div>')
  for(const script of ['grid.js','gridTools.js'])await p.addScriptTag({path:path.join(__dirname,script)})
  await p.evaluate(()=>{
   const tiers=[
    {name:'Detailed phones',type:'IntervalTier',items:[
     {a:0,b:.5,text:'s'},{a:.5,b:1,text:'æ: / "vowel"'},{a:1,b:2,text:'æ*'}]},
    {name:'marks',type:'TextTier',items:[{time:.3,text:'peak'}]}
   ]
   const obj={name:'speaker.TextGrid',id:1,text:writeTextGrid({xmin:0,xmax:2,tiers})}
   const ctx={
    grid:()=>obj,sound:()=>({name:'speaker 01.wav'}),view:()=>({start:0,end:2,a:0,b:0}),
    select(){},message(){},
    async run(script){
     window.script=script
     return {files:[['interval_002.wav',2],['interval_001.wav',1]]}
    },
    async result(title,info,files){window.files=files}
   }
   gridUI(document.querySelector('#grid'),ctx)()
   gridTools(document.querySelector('#tools'),ctx)()
  })
  const empty={tier:'',label:''}
  assert.equal(await p.locator('#grid svg title').first().textContent(),'Detailed phones')
  assert.match(await p.locator('.which').textContent(),/Detailed phones/)
  assert.deepEqual(await p.evaluate(()=>gridContext(0,.5)),{tier:'Detailed phones',label:'s'})
  assert.deepEqual(await p.evaluate(()=>gridContext(.5)),{tier:'Detailed phones',label:'æ: / "vowel"'})
  assert.deepEqual(await p.evaluate(()=>gridContext(.4,.6)),empty)
  assert.deepEqual(await p.evaluate(()=>gridContext(2)),{tier:'Detailed phones',label:'æ*'})
  await p.evaluate(()=>gridChoose(1,0))
  assert.deepEqual(await p.evaluate(()=>gridContext(.3)),{tier:'marks',label:'peak'})
  assert.deepEqual(await p.evaluate(()=>gridContext(.3,.4)),empty)
  await p.selectOption('[data-tier]','0')
  await p.fill('[data-search]','æ')
  await p.locator('tbody tr').last().click()
  await p.click('[data-extract]')
  assert.doesNotMatch(await p.evaluate(()=>window.script),/æ|vowel|Detailed|speaker/)
  assert.deepEqual(await p.evaluate(()=>window.files),[
   ['speaker_01_interval_001_Detailed_phones_æ_vowel_0.500000s.wav',1],
   ['speaker_01_interval_002_Detailed_phones_æ_1.000000s.wav',2]])
  assert.equal(await p.inputValue('[data-search]'),'æ')
  assert.equal(await p.locator('tr.selected input').inputValue(),'æ*')
  console.log('PASS annotation context, tier names and filtered interval filenames')
 }finally{await browser.close()}
}
test().catch(e=>{console.error(e);process.exitCode=1})
