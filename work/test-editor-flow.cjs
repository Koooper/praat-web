const {chromium}=require('playwright-core')
const assert=require('node:assert/strict')
const path=require('node:path')
const {pathToFileURL}=require('node:url')

async function check(browser,studio){
 const p=await browser.newPage({viewport:{width:1400,height:980}})
 p.setDefaultTimeout(15000)
 const errors=[]
 p.on('pageerror',e=>errors.push(e.message))
 try{
  await p.goto(pathToFileURL(path.resolve(__dirname,studio?'../studio/outputs/Praat.html':'../outputs/Praat.html')).href)
  const loc=s=>p.locator(s),click=s=>loc(s).click()
  if(!studio)await click('#example')
  await p.waitForFunction(()=>document.querySelector('#source').textContent.includes('Gaussian'))
  await click('#newGrid')
  const label=loc('#grid .label'),del=loc('[data-act=delete]'),zero=loc('[data-act=zero]')
  await label.waitFor()
  const point=async fraction=>{
   const surface=loc('#surface')
   await surface.scrollIntoViewIfNeeded()
   const box=await surface.boundingBox()
   return {x:box.x+box.width*(65+911*fraction)/1000,y:box.y+box.height*.35}
  }
  const cursor=async fraction=>{
   const {x,y}=await point(fraction)
   await p.mouse.click(x,y)
  }
  await cursor(.5)
  await click('[data-act=add]')
  await label.fill('RIGHT')
  await cursor(.2)
  assert.equal(await label.inputValue(),'')
  assert(await del.isDisabled(),'Left edge cannot be deleted')
  assert(await zero.isDisabled(),'Left edge cannot be snapped')
  await cursor(.75)
  assert.equal(await label.inputValue(),'RIGHT')
  await click('[data-act=prev]')
  assert.equal(await label.inputValue(),'')
  await click('[data-act=next]')
  assert.equal(await label.inputValue(),'RIGHT')
  // Click the right interval away from the boundary hit target.
  await loc('#grid .tg svg').scrollIntoViewIfNeeded()
  const gridBox=await loc('#grid .tg svg').boundingBox()
  await p.mouse.click(gridBox.x+gridBox.width*(65+911*.75)/1000,gridBox.y+gridBox.height*.5)
  assert.equal(await label.inputValue(),'RIGHT')
  assert(await del.isEnabled(),'Right interval boundary can be deleted')
  const start=await point(.2),end=await point(.8)
  await p.mouse.move(start.x,start.y)
  await p.mouse.down()
  await p.mouse.move(end.x,end.y,{steps:8})
  await p.mouse.up()
  assert(await label.isDisabled(),'A selection spanning the boundary has no single label')
  assert(await del.isDisabled(),'A selection spanning the boundary cannot delete a boundary')
  assert(await zero.isDisabled())
  if(!studio){
   await p.setViewportSize({width:390,height:740})
   for(const selector of ['#all','#plus','#minus','#zoom','#bak','#pan','#play','#visible']){
    const control=loc('#zoomBar '+selector)
    await control.scrollIntoViewIfNeeded()
    const bounds=await control.boundingBox()
    assert(bounds&&bounds.x>=0&&bounds.x+bounds.width<=391,selector+' is horizontally reachable')
    assert(await control.isVisible())
   }
   assert(await loc('#zoomBar').evaluate(bar=>{
    const body=bar.closest('.body')
    return bar.scrollWidth<=bar.clientWidth&&body.scrollWidth<=body.clientWidth&&document.documentElement.scrollWidth<=innerWidth
   }),'Desktop transport has no horizontal overflow')
  }
  assert.deepEqual(errors,[])
  console.log('PASS',studio?'Studio':'Desktop','waveform and TextGrid selection')
 }finally{await p.close()}
}

;(async()=>{
 const browser=await chromium.launch({channel:'chrome'})
 try{for(const studio of [false,true])await check(browser,studio)}
 finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
