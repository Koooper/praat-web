const assert=require('node:assert/strict')
const path=require('node:path')
const {pathToFileURL}=require('node:url')
const {chromium}=require('playwright-core')

// Channel one is identical in both files. A louder second microphone
// makes any inadvertent channel averaging visible in the rendered image.
function tone(channels){
 const rate=16000,frames=rate/2,size=frames*2*channels
 const b=Buffer.alloc(44+size)
 b.write('RIFF');b.write('WAVEfmt ',8);b.write('data',36)
 for(const [p,v] of [[4,size+36],[16,16],[24,rate],[28,2*channels*rate],[40,size]])b.writeUInt32LE(v,p)
 for(const [p,v] of [[20,1],[22,channels],[32,2*channels],[34,16]])b.writeUInt16LE(v,p)
 for(let i=0;i<frames;i++)for(let c=0;c<channels;c++)
  b.writeInt16LE(Math.round((c?24000:8000)*Math.sin(2*Math.PI*(c?3000:440)*i/rate)),44+2*(channels*i+c))
 return {name:'take'+channels+'.wav',mimeType:'audio/wav',buffer:b}
}

async function check(browser,layout){
 const page=await browser.newPage({viewport:{width:1400,height:960}})
 page.setDefaultTimeout(15000)
 const errors=[]
 page.on('pageerror',e=>errors.push(e.message))
 await page.goto(pathToFileURL(path.resolve(__dirname,'..',layout,'outputs/Praat.html')).href)
 async function image(channels){
  const take=tone(channels)
  await page.setInputFiles('#upload',take)
  await page.waitForFunction(name=>document.querySelector('#name').textContent.includes(name)
   && document.querySelector('#source').textContent.includes('Gaussian'),take.name)
  return page.locator('#surface image').getAttribute('href')
 }
 const mono=await image(1),stereo=await image(2)
 assert(mono?.startsWith('data:image/png') && mono===stereo,'Gaussian must display channel one')
 if(!layout)await page.click('#list button:last-child')
 const surface=page.locator('#surface'),time=page.locator('#time')
 await surface.scrollIntoViewIfNeeded()
 const box=await surface.boundingBox(),x=box.x+200,y=box.y+60
 async function drag(dx){
  await page.mouse.move(x,y);await page.mouse.down()
  const initial=await time.textContent()
  await page.mouse.move(x+dx,y);await page.mouse.up()
  return initial
 }
 const initial=await drag(3)
 assert.match(initial,/Cursor/)
 assert.equal(await time.textContent(),initial)
 await drag(-10)
 assert.match(await time.textContent(),/Interval/)
 await page.keyboard.down('Shift');await drag(2);await page.keyboard.up('Shift')
 assert.match(await time.textContent(),/Interval/)
 assert.deepEqual(errors,[])
 await page.close()
 console.log('PASS',layout||'desktop','stereo channel consistency, cursor tolerance and fine drag')
}

;(async()=>{
 const browser=await chromium.launch({channel:'chrome'})
 try{for(const layout of ['','studio'])await check(browser,layout)}
 finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
