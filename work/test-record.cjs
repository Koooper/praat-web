const {chromium}=require('playwright-core')
const assert=require('node:assert/strict')
const path=require('node:path')
;(async()=>{
 const browser=await chromium.launch({channel:'chrome'})
 try{
  const p=await browser.newPage({viewport:{width:345,height:490}})
  p.setDefaultTimeout(5000)
  const errors=[]
  p.on('pageerror',e=>errors.push(e.message))
  await p.route('https://recorder.test/',r=>r.fulfill({contentType:'text/html',body:'<header><button id="rec">Record</button></header>'}))
  async function setup(desktop){
   await p.goto('https://recorder.test/')
   if(desktop)await p.addStyleTag({path:path.join(__dirname,'desktop.css')})
   await p.addScriptTag({path:path.join(__dirname,'record.js')})
   await p.evaluate(()=>{
    window.saved=[]
    navigator.mediaDevices.enumerateDevices=async()=>[{kind:'audioinput',deviceId:'mic2',label:'Lapel'}]
    navigator.mediaDevices.getUserMedia=async options=>{
     window.constraints=options.audio
     const track=window.track=new EventTarget()
     track.label='Lapel'
     track.getSettings=()=>({echoCancellation:false,noiseSuppression:false,autoGainControl:false})
     track.stop=()=>track.stopped=true
     return {getTracks:()=>[track],getAudioTracks:()=>[track]}
    }
    window.AudioContext=class{
     sampleRate=16000
     createMediaStreamSource(){return {connect(){}}}
     createScriptProcessor(){return window.processor={connect(){},disconnect(){}}}
     async resume(){}
     async close(){}
    }
    window.samples=()=>processor.onaudioprocess({inputBuffer:{getChannelData:()=>new Float32Array([0,0.25,1,-1])}})
    recordUI({
     message:text=>window.last=text,hasName:name=>name==='P1_visit_004.wav',
     result:async(title,info,[[name,bytes]])=>saved.push({name,info,length:bytes.length,rate:new DataView(bytes.buffer).getUint32(24,true)})
    })
   })
  }
  await setup(false)
  await p.click('#recordSettings')
  await p.selectOption('[name=device]','mic2')
  await p.fill('[name=template]','{speaker}_{session}_{take}')
  await p.fill('[name=speaker]','P1')
  await p.fill('[name=session]','visit')
  await p.fill('[name=take]','4')
  await p.fill('[name=threshold]','-9')
  await p.check('[name=noiseSuppression]')
  assert.equal(await p.textContent('[data-preview]'),'P1_visit_005.wav')
  await p.getByText('Apply',{exact:true}).click()
  await p.click('#rec')
  await p.waitForSelector('[data-stop]')
  assert.deepEqual(await p.evaluate(()=>constraints),{deviceId:{exact:'mic2'},echoCancellation:false,noiseSuppression:true,autoGainControl:false})
  assert.match(await p.innerText('dialog[open]'),/Noise suppression off/)
  await p.evaluate(()=>samples())
  await p.waitForFunction(()=>document.querySelector('[data-level]').textContent.includes('2 full-scale'))
  await p.evaluate(()=>track.dispatchEvent(new Event('ended')))
  const result=await p.evaluate(()=>saved[0])
  assert.equal(result.name,'P1_visit_005.wav')
  assert.equal(result.length,52)
  assert.equal(result.rate,16000)
  assert.match(result.info,/Partial take retained/)
  assert.match(result.info,/-9 dBFS warning/)
  assert(await p.evaluate(()=>track.stopped))
  await p.click('#recordSettings')
  assert.match(await p.textContent('details'),/P1_visit_005/)
  await setup(true)
  assert.equal(await p.locator('#recordSettings').isVisible(),false)
  const tap=id=>p.evaluate(id=>document.getElementById(id).click(),id)
  await tap('recordSettings')
  assert.equal(await p.textContent('[data-preview]'),'P1_visit_006.wav')
  assert(await p.locator('dialog').evaluate(d=>d.scrollWidth<=d.clientWidth))
  await p.click('[data-cancel]')
  await tap('rec')
  await p.click('[data-cancel]')
  assert.equal(await p.evaluate(()=>saved.length),0)
  await tap('rec')
  await p.evaluate(()=>samples())
  await p.click('[data-stop]')
  assert.equal(await p.evaluate(()=>saved[0].name),'P1_visit_006.wav')
  assert.deepEqual(errors,[])
  console.log('PASS recorder settings, take names, peaks, microphone disconnect, discard and stop')
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
