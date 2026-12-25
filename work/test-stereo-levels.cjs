const {chromium}=require('playwright-core')
const assert=require('node:assert/strict')
const path=require('node:path')
;(async()=>{
 const browser=await chromium.launch({channel:'chrome'})
 try{
  const p=await browser.newPage()
  p.setDefaultTimeout(5000)
  const errors=[]
  p.on('pageerror',e=>errors.push(e.message))
  await p.route('https://recorder.test/',r=>r.fulfill({contentType:'text/html',body:'<header><button id="rec">Record</button></header>'}))
  await p.addInitScript(()=>localStorage.setItem('praat.recorder.v1',JSON.stringify({route:'stereo',monitor:true})))
  await p.goto('https://recorder.test/')
  await p.addScriptTag({path:path.join(__dirname,'record.js')})
  await p.evaluate(()=>{
   window.saved=[]
   navigator.mediaDevices.enumerateDevices=async()=>[]
   navigator.mediaDevices.getUserMedia=async()=>{
    const track=window.track=new EventTarget()
    track.label='Stereo'
    track.getSettings=()=>({channelCount:2,sampleRate:44100})
    track.stop=()=>track.stopped=true
    return {getTracks:()=>[track],getAudioTracks:()=>[track]}
   }
   window.AudioContext=class{
    sampleRate=16000
    createMediaStreamSource(){return {connect(){},disconnect(){}}}
    createScriptProcessor(){return window.processor={connect(){},disconnect(){}}}
    async resume(){}
    async close(){}
   }
   window.samples=(left,right)=>processor.onaudioprocess({inputBuffer:{getChannelData:c=>new Float32Array(c?right:left)}})
   recordUI({message:text=>window.last=text,hasName:()=>false,
    result:async(title,info,files)=>saved.push({info,files})})
  })
  await p.click('#rec')
  await p.getByText('Start recording',{exact:true}).waitFor()
  async function levels(left,right){
   await p.waitForFunction(([l,r])=>{
    const a=document.querySelector('[data-channel=left]'),b=document.querySelector('[data-channel=right]')
    return a&&b&&Number(a.value)===l&&Number(b.value)===r
   },[left,right])
  }
  await p.evaluate(()=>samples([0.25,-0.125],[0,1]))
  await levels(0.25,1)
  await p.click('[data-reset]')
  await levels(0,0)
  assert.match(await p.textContent('[data-level]'),/0 full-scale/)
  await p.evaluate(()=>samples([0.25],[1]))
  await levels(0.25,1)
  await p.evaluate(()=>{window.monitorNode=processor})
  await p.getByText('Start recording',{exact:true}).click()
  assert(await p.evaluate(()=>monitorNode!==processor&&monitorNode.onaudioprocess===null))
  await levels(0,0)
  await p.evaluate(()=>samples([-0.5,0.25],[0,0]))
  await levels(0.5,0)
  await p.evaluate(()=>track.dispatchEvent(new Event('ended')))
  await p.waitForFunction(()=>saved.length===1)
  const info=await p.evaluate(()=>saved[0].info)
  assert.match(info,/Partial take retained/)
  assert.match(info,/Left peak -6\.0 dBFS/)
  assert.match(info,/Right peak −∞ dBFS/)
  assert(await p.evaluate(()=>track.stopped))
  assert.deepEqual(errors,[])
  console.log('PASS independent stereo meters, start reset and partial take')
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
