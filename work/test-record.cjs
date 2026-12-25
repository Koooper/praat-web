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
     createMediaStreamSource(){return {connect(){},disconnect(){}}}
     createScriptProcessor(size,inputs){return window.processor={inputs,connect(){},disconnect(){}}}
     async resume(){}
     async close(){}
    }
    window.samples=()=>processor.onaudioprocess({inputBuffer:{getChannelData:()=>new Float32Array([0,0.25,1,-1])}})
    recordUI({
     message:text=>window.last=text,hasName:name=>name==='P1_visit_004.wav',
     result:async(title,info,[[name,bytes]])=>saved.push({name,info,length:bytes.length,rate:new DataView(bytes.buffer).getUint32(24,true),bytes:[...bytes]})
    })
   })
  }
  await setup(false)
  await p.click('#recordSettings')
  await p.selectOption('[name=device]','mic2')
  assert(await p.getByText('Apply',{exact:true}).evaluate(b=>b.getBoundingClientRect().bottom<=innerHeight))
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
  assert.equal(await p.locator('[data-input]').isVisible(),false)
  await p.click('summary')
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
  await p.evaluate(()=>samples())
  await p.click('[data-cancel]')
  assert(await p.evaluate(()=>!track.stopped))
  await p.keyboard.press('Escape')
  assert(await p.locator('[data-stop]').isVisible())
  await p.click('[data-cancel]')
  await p.click('[data-discard]')
  assert.equal(await p.evaluate(()=>saved.length),0)
  await tap('rec')
  await p.evaluate(()=>samples())
  await p.click('[data-cancel]')
  await p.evaluate(()=>samples())
  await p.click('[data-keep]')
  await p.click('[data-stop]')
  assert.equal(await p.evaluate(()=>saved[0].length),60)
  assert.equal(await p.evaluate(()=>saved[0].name),'P1_visit_006.wav')
  async function configure(route){
   await tap('recordSettings')
   await p.selectOption('[name=route]',route)
   await p.selectOption('[name=rate]','48000')
   await p.selectOption('[name=bits]','24')
   await p.check('[name=monitor]')
   await p.getByText('Apply',{exact:true}).click()
   await tap('rec')
  }
  await configure('stereo')
  await p.waitForFunction(()=>last.includes('verified stereo'))
  assert(await p.evaluate(()=>track.stopped))
  await p.evaluate(()=>{
   const open=navigator.mediaDevices.getUserMedia
   navigator.mediaDevices.getUserMedia=async options=>{
    const stream=await open(options)
    track.getSettings=()=>({channelCount:2,sampleRate:44100})
    return stream
   }
  })
  await configure('stereo')
  await p.evaluate(()=>samples())
  await p.click('[data-cancel]')
  assert(await p.evaluate(()=>track.stopped&&saved.length===1))
  for(const route of ['stereo','left','right']){
   await configure(route)
   await p.waitForSelector('[data-stop]')
   assert.equal(await p.evaluate(()=>processor.inputs),2)
   assert.deepEqual(await p.evaluate(()=>constraints.channelCount),{exact:2})
   assert.deepEqual(await p.evaluate(()=>constraints.sampleRate),{ideal:48000})
   await p.click('summary')
   const details=await p.innerText('dialog[open]')
   assert.match(details,/Requested .*48000 Hz/)
   assert.match(details,/Reported .*44100 Hz/)
   assert.match(details,/WAV .*16000 Hz .*24-bit/)
   await p.evaluate(()=>{window.monitorNode=processor;samples()})
   await p.getByText('Start recording',{exact:true}).click()
   assert(await p.evaluate(()=>monitorNode!==processor&&monitorNode.onaudioprocess===null))
   await p.evaluate(stereo=>processor.onaudioprocess({inputBuffer:{
    getChannelData:c=>new Float32Array(stereo?(c?[-0.5,0.5]:[0.5,0]):(c?[-0.5]:[0.5]))
   }}),route==='stereo')
   await p.click('[data-stop]')
   const {bytes,info}=await p.evaluate(()=>saved.at(-1))
   assert.match(info,/0 full-scale/)
   assert.equal(bytes[22],route==='stereo'?2:1)
   assert.equal(bytes[34],24)
   assert.equal(bytes[40],route==='stereo'?12:3)
   assert.deepEqual(bytes.slice(44),route==='stereo'?[255,255,63,0,0,192,0,0,0,255,255,63]:route==='left'?[255,255,63,0]:[0,0,192,0])
  }
  await p.evaluate(()=>{
   const open=navigator.mediaDevices.getUserMedia
   navigator.mediaDevices.getUserMedia=async options=>{
    const stream=await open(options)
    window.gainValue=0.4
    window.gainCalls=[]
    window.rejectGain=false
    track.getCapabilities=()=>({volume:{min:0,max:1,step:0.1}})
    track.getSettings=()=>({channelCount:2,sampleRate:44100,autoGainControl:window.gainMode==='automatic',volume:gainValue})
    track.getConstraints=()=>({noiseSuppression:false,channelCount:{exact:2}})
    track.applyConstraints=async c=>{
     gainCalls.push(c)
     if(rejectGain)throw new Error('Device refused volume')
     gainValue=c.volume.exact
    }
    return stream
   }
  })
  await configure('stereo')
  await p.waitForSelector('[data-gain]')
  assert.equal(await p.inputValue('[data-gain]'),'0.4')
  await p.locator('[data-gain]').evaluate(el=>{el.value='0.7';el.dispatchEvent(new Event('change',{bubbles:true}))})
  await p.waitForFunction(()=>gainValue===0.7)
  assert.deepEqual(await p.evaluate(()=>gainCalls[0]),{noiseSuppression:false,channelCount:{exact:2},volume:{exact:0.7}})
  await p.waitForFunction(()=>document.querySelector('[data-gain-status]').textContent.includes('0.7'))
  await p.evaluate(()=>{rejectGain=true})
  await p.locator('[data-gain]').evaluate(el=>{el.value='0.9';el.dispatchEvent(new Event('change',{bubbles:true}))})
  await p.waitForFunction(()=>gainCalls.length===2)
  await p.waitForFunction(()=>document.querySelector('[data-gain]').value==='0.7')
  await p.getByText('Start recording',{exact:true}).click()
  assert.equal(await p.locator('[data-gain]').count(),0)
  await p.evaluate(()=>samples())
  await p.click('[data-stop]')
  assert.match(await p.evaluate(()=>saved.at(-1).info),/0\.7/)
  for(const mode of ['automatic','fixed']){
   await p.evaluate(mode=>{
    window.gainMode=mode
   },mode)
   if(mode==='fixed'){
    await p.evaluate(()=>{
     const open=navigator.mediaDevices.getUserMedia
     navigator.mediaDevices.getUserMedia=async options=>{
      const stream=await open(options)
      track.getCapabilities=()=>({volume:{min:0.5,max:0.5}})
      return stream
     }
    })
   }
   await configure('stereo')
   await p.waitForSelector('[data-gain-status]')
   assert.equal(await p.locator('[data-gain]').count(),0)
   assert.match(await p.textContent('[data-gain-status]'),/device|system|OS/i)
   await p.click('[data-cancel]')
  }
  assert.deepEqual(errors,[])
  console.log('PASS recorder settings, take names, peaks, disconnect, discard, monitor, routing and PCM encoding')
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
