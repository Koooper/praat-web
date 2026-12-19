const {chromium}=require('playwright-core'),assert=require('node:assert/strict'),path=require('path'),url=require('url')
;(async()=>{
 const browser=await chromium.launch({channel:'chrome'})
 try{
  for(const variant of ['desktop','studio']){
   const p=await browser.newPage({viewport:{width:1400,height:950}}),errors=[]
   p.on('pageerror',e=>errors.push(e.message))
   await p.goto(url.pathToFileURL(path.resolve(variant==='desktop'?'outputs/Praat.html':'studio/outputs/Praat.html')).href)
   const loc=s=>p.locator(s),row=loc('.shortcut-list tr').filter({hasText:'Zoom in'}).first()
   if(variant==='desktop')await p.locator('header button').filter({hasText:'Keys'}).click()
   else await p.getByRole('button',{name:'Shortcuts',exact:true}).click()
   await row.getByRole('button',{name:'Assign'}).click()
   await p.keyboard.press('Control+Shift+K')
   assert.match(await row.innerText(),/Ctrl\+Shift\+K/)
   await row.getByRole('button',{name:'Assign'}).click()
   await p.keyboard.press('Control+Z')
   assert.match(await loc('.shortcut-list').locator('..').innerText(),/already assigned/)
   await row.getByRole('button',{name:'Assign'}).click()
   await loc('.shortcut-capture').click({button:'middle'})
   assert.match(await row.innerText(),/Mouse 2/)
   await p.reload()
   if(variant==='desktop'){
    await p.locator('header button').filter({hasText:'Keys'}).click()
   }else await p.getByRole('button',{name:'Shortcuts',exact:true}).click()
   assert.match(await row.innerText(),/Mouse 2/)
   if(variant==='desktop')await p.locator('header button').filter({hasText:'Editor'}).click()
   else await p.locator('#shortcutDialog').getByRole('button',{name:'Close',exact:true}).click()
   if(variant==='desktop'){
    await p.click('header button:has-text("Objects")')
    await p.click('#example')
    await p.click('#list button')
    await p.locator('#surface').click({button:'middle'})
    assert(await p.locator('#pan').isEnabled(),'middle mouse should zoom the editor')
    await p.keyboard.press('Control+a')
    assert(await p.locator('#pan').isDisabled(),'Ctrl+A restores the full time range')
   }
   assert.deepEqual(errors,[])
   await p.close();console.log('PASS shortcuts',variant)
  }
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
