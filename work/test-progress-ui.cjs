const {chromium}=require('playwright-core')
const assert=require('node:assert/strict')
const {pathToFileURL}=require('node:url')
const path=require('node:path')
;(async()=>{
 const browser=await chromium.launch({channel:'chrome'})
 try{
  for(const desktop of [true,false]){
   const page=await browser.newPage({viewport:{width:1350,height:900}})
   const errors=[];page.on('pageerror',e=>errors.push(e.message))
   // Hold dispatch to simulate a synchronous WASM call that cannot emit progress.
   await page.addInitScript(()=>{
    const NativeWorker=window.Worker
    window.Worker=class extends NativeWorker{
     postMessage(...args){if(window.holdJobs)return;return super.postMessage(...args)}
    }
   })
   const file=path.resolve(__dirname,desktop?'../outputs/Praat.html':'../studio/outputs/Praat.html')
   await page.goto(pathToFileURL(file).href)
   await page.waitForFunction(()=>document.querySelector('#status').textContent==='WASM ready',{},{timeout:60000})
   if(desktop){
    await page.click('#example')
    await page.click('#list button')
    await page.waitForFunction(()=>document.querySelector('#status').textContent==='WASM ready',{},{timeout:60000})
    await page.click('#editorWin .menus button:text-is("Formant")')
    await page.click('.pop button:has-text("FastTrack")')
   }else await page.click('[data-tab=script]')
   await page.evaluate(()=>{window.holdJobs=true})
   if(desktop)await page.click('#ftRun')
   else{await page.fill('#code','writeInfoLine: "done"');await page.click('#run')}
   await page.waitForFunction(()=>document.querySelector('#status').textContent.includes('elapsed'))
   await page.waitForFunction(()=>/0:0[1-9] elapsed/.test(document.querySelector('#status').textContent),{},{timeout:12000})
   await page.setViewportSize({width:375,height:700})
   for(const selector of ['#status','#cancel']){
    const box=await page.locator(selector).boundingBox();assert(box&&box.x>=0&&box.x+box.width<=376&&box.y>=0&&box.y+box.height<=701,selector+' outside viewport')
   }
   await page.evaluate(()=>{window.holdJobs=false})
   if(desktop){
    assert.match(await page.textContent('.ftStatus'),/FastTrack.*elapsed/)
    await page.click('.ftStop')
    await page.waitForFunction(()=>document.querySelector('.ftError').textContent.includes('cancelled'))
    await page.click('#ftDialog button[type=button]:not(.ftStop)')
   }else await page.click('#cancel')
   await page.waitForFunction(()=>document.querySelector('#status').textContent==='WASM ready',{},{timeout:60000})
   assert.deepEqual(errors,[])
   await page.close()
   console.log('PASS '+(desktop?'desktop FastTrack':'studio')+' timer, narrow status and stop/restart')
  }
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
