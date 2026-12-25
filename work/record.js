// The desktop New menu clicks #rec and #recordSettings (hidden header controls).
window.recordUI = function(ctx) {
 const button=document.querySelector('#rec')
 const settings=document.createElement('button')
 settings.id='recordSettings'
 settings.textContent='Recording settings…'
 if(getComputedStyle(button).display==='none')settings.style.display='none'
 button.after(settings)
 const key='praat.recorder.v1'
 const processing={echoCancellation:'Echo cancellation',noiseSuppression:'Noise suppression',autoGainControl:'Automatic gain'}
 let prefs={template:'Recording_{take}',speaker:'speaker',session:'session',take:1,device:'',threshold:-3,route:'mix',rate:'',bits:'16',monitor:false,
            echoCancellation:false,noiseSuppression:false,autoGainControl:false}
 try {Object.assign(prefs,JSON.parse(localStorage.getItem(key)))} catch {}
 function persist(){
  try {localStorage.setItem(key,JSON.stringify(prefs));return true} catch {return false}
 }
 function filename(p,date=new Date()){
  const two=v=>String(v).padStart(2,'0')
  const tokens={speaker:p.speaker,session:p.session,take:String(p.take).padStart(3,'0'),
    date:[date.getFullYear(),two(date.getMonth()+1),two(date.getDate())].join('-'),
    time:[date.getHours(),date.getMinutes(),date.getSeconds()].map(two).join('-')}
  const stem=p.template.replace(/\{(\w+)\}/g,(s,k)=>Object.hasOwn(tokens,k)?tokens[k]:s)
   .trim().replace(/\.wav$/i,'').replace(/[<>:"/\\|?*\x00-\x1f]/g,'_').replace(/^\.+/,'_')
  return (stem||'Recording')+'.wav'
 }
 function nextTake(p){
  const date=new Date(),copy={...p}
  const first=filename(copy,date)
  let name=first,i=1
  while(ctx.hasName?.(name)){
   if(p.template.includes('{take}')&&Number.isSafeInteger(copy.take)) {
    copy.take++
    name=filename(copy,date)
   } else name=first.slice(0,-4)+'_'+(++i)+'.wav'
  }
  return {name,take:copy.take}
 }
 const history=[]
 function panel(label){
  const d=document.createElement('dialog')
  d.setAttribute('aria-label',label)
  d.style.cssText='background:#f3f3f3;color:#111;padding:15px;width:min(440px,95vw);border:1px solid #425b77;border-radius:5px;overflow-wrap:anywhere;box-shadow:0 6px 20px #0003'
  d.onclose=()=>d.remove()
  document.body.append(d)
  return d
 }
 settings.onclick=()=>{
  const d=panel('Recording settings')
  d.innerHTML='<form style="display:grid;gap:8px"><h2>Recording settings</h2>'+
    '<label>Microphone <select name="device" style="width:100%"></select></label>'+
    '<button type="button" data-refresh>Allow access and refresh inputs</button><small role="status"></small>'+
    '<label>Channels <select name="route"><option value="mix">Mono mix</option><option value="left">Left only</option><option value="right">Right only</option><option value="stereo">Stereo</option></select></label>'+
    '<label>Sample rate <select name="rate"><option value="">Browser default</option>'+[16000,22050,44100,48000,96000].map(n=>'<option value="'+n+'">'+n+' Hz</option>').join('')+'</select></label>'+
    '<label>WAV format <select name="bits"><option value="16">16-bit PCM</option><option value="24">24-bit PCM</option></select></label>'+
    '<label><input type="checkbox" name="monitor"> Check levels before recording</label>'+
    '<small>Check levels to adjust input volume where available. For hardware gain, use your interface or the Windows MicrophoneGain tool.</small>'+
    Object.entries(processing).map(([k,label])=>'<label><input type="checkbox" name="'+k+'"> '+label+'</label>').join('')+
    '<small>Requests depend on your browser and microphone. Check reported settings during recording.</small>'+
    '<label>Warn above (dBFS) <input name="threshold" type="number" min="-60" max="0" required></label>'+
    '<small>This threshold changes the warning only. It does not adjust microphone gain.</small>'+
    '<label>Filename pattern <input name="template" required maxlength="120" style="width:100%"></label>'+
    '<small>Use {speaker}, {session}, {date}, {time} and {take}. Names and settings stay in this browser.</small>'+
    '<label>Speaker <input name="speaker" maxlength="48"></label><label>Session <input name="session" maxlength="48"></label>'+
    '<label>Next take <input name="take" type="number" min="1" max="999999999" required></label>'+
    '<strong data-preview></strong><div class="row"><button>Apply</button><button type="button" data-cancel>Cancel</button></div></form>'+
    '<details><summary>Recent peaks in this tab</summary><div style="white-space:pre-line"></div></details>'
  const form=d.querySelector('form'),fields=form.elements,status=d.querySelector('[role=status]')
  const device=fields.device,refresh=d.querySelector('[data-refresh]')
  d.querySelector('details div').textContent=history.join('\n')||'No recordings yet.'
  for(const k of Object.keys(prefs)){
   if(!fields[k])continue
   if(fields[k].type==='checkbox')fields[k].checked=prefs[k]
   else fields[k].value=prefs[k]
  }
  function read(){
   const data=Object.fromEntries(new FormData(form))
   for(const k of Object.keys(processing))data[k]=fields[k].checked
   data.monitor=fields.monitor.checked
   data.take=Number(data.take)
   data.threshold=Number(data.threshold)
   return data
  }
  form.oninput=()=>d.querySelector('[data-preview]').textContent=nextTake(read()).name
  form.oninput()
  async function inputs(request){
   const chosen=device.value||(!device.options.length?prefs.device:'')
   refresh.disabled=true
   device.replaceChildren(new Option('System default',''))
   if(chosen)device.add(new Option('Saved microphone (unverified)',chosen))
   device.value=chosen
   status.textContent=''
   try{
    if(request){
     const test=await navigator.mediaDevices.getUserMedia({audio:true})
     test.getTracks().forEach(track=>track.stop())
    }
    const list=await navigator.mediaDevices.enumerateDevices()
    const mics=list.filter(t=>t.kind==='audioinput'&&t.deviceId&&t.deviceId!=='default')
    if(chosen&&mics.some(t=>t.deviceId===chosen))device.remove(1)
    mics.forEach((t,i)=>device.add(new Option(t.label||'Microphone '+(i+1),t.deviceId)))
    device.value=chosen
    if(chosen&&!mics.some(t=>t.deviceId===chosen))status.textContent='Saved microphone unavailable or permission needed.'
   }catch(e){status.textContent='Cannot list microphones. '+e.message}
   finally{refresh.disabled=false}
  }
  refresh.onclick=()=>inputs(true)
  inputs(false)
  d.querySelector('[data-cancel]').onclick=()=>d.close()
  form.onsubmit=e=>{
   e.preventDefault()
   prefs=read()
   d.close()
   ctx.message(persist()?'Next recording · '+nextTake(prefs).name:'Recording settings available for this tab only.')
  }
  d.showModal()
 }
 function wav(chunks,frames,rate,channels,bits){
  const width=bits/8,block=channels*width,size=frames*block
  const bytes=new Uint8Array(44+size+(size%2)),v=new DataView(bytes.buffer)
  function str(p,s){for(let i=0;i<s.length;i++)bytes[p+i]=s.charCodeAt(i)}
  str(0,'RIFF');v.setUint32(4,bytes.length-8,true);str(8,'WAVE');str(12,'fmt ')
  v.setUint32(16,16,true);v.setUint16(20,1,true);v.setUint16(22,channels,true)
  v.setUint32(24,rate,true);v.setUint32(28,rate*block,true)
  v.setUint16(32,block,true);v.setUint16(34,bits,true)
  str(36,'data');v.setUint32(40,size,true)
  const scale=2**(bits-1)
  let offset=44
  for(const chunk of chunks)for(const sample of chunk){
   const x=Math.max(-1,Math.min(1,sample))
   const value=Math.trunc(x*(x<0?scale:scale-1))
   v.setInt16(offset,value,true)
   if(width===3)bytes[offset+2]=value>>16
   offset+=width
  }
  return bytes
 }
 function db(value){return value? (20*Math.log10(value)).toFixed(1)+' dBFS':'−∞ dBFS'}
 function setupVolume(panel,track,constraints,start,refresh){
  const status=panel.querySelector('[data-gain-status]')
  const settings=track.getSettings()
  let range
  try{range=track.getCapabilities?.().volume}catch{}
  const guidance='Use your device or system input controls for hardware gain.'
  if(settings.autoGainControl||prefs.autoGainControl){
   status.textContent='Turn off automatic gain for manual adjustment. '+guidance
   return
  }
  if(!Number.isFinite(range?.min)||!Number.isFinite(range.max)||range.min>=range.max||
     !Number.isFinite(settings.volume)||typeof track.applyConstraints!=='function'){
   status.textContent='Browser input volume unavailable. '+guidance
   return
  }
  const label=document.createElement('label'),slider=document.createElement('input')
  slider.type='range'
  slider.dataset.gain=''
  slider.min=range.min
  slider.max=range.max
  slider.step=Number.isFinite(range.step)&&range.step>0?range.step:'any'
  slider.value=settings.volume
  label.append('Input volume ',slider)
  status.before(label)
  const preview=()=>status.textContent='Requested volume '+slider.value+' · hardware control unverified'
  slider.oninput=preview
  status.textContent='Reported volume '+settings.volume+' · hardware control unverified'
  slider.onchange=async()=>{
   const requested=slider.valueAsNumber
   start.disabled=slider.disabled=true
   preview()
   let error
   try{
    await track.applyConstraints({...(track.getConstraints?.()??constraints),volume:{exact:requested}})
   }catch(e){error=e}
   if(!panel.closest('dialog[open]'))return
   const reported=track.getSettings()
   if(Number.isFinite(reported.volume))slider.value=reported.volume
   status.textContent=error?'Could not set input volume. '+error.message:
    'Requested volume '+requested+' · reported '+(reported.volume??'unknown')
   slider.disabled=!Number.isFinite(reported.volume)||!!reported.autoGainControl
   start.disabled=false
   refresh(reported,error?null:requested)
  }
 }
 let active=null
 button.onclick=async()=>{
  if(active){active.finish('stop');return}
  settings.disabled=button.disabled=true
  let stream,audio,node,timer,d
  const chunks=[]
  const inputs=prefs.route==='mix'?1:2,channels=prefs.route==='stereo'?2:1
  const bits=Number(prefs.bits)
  let monitoring=prefs.monitor
  const levels=Array(channels).fill(0),peaks=levels.slice()
  let count=0,clips=0,closed=false
  function resetLevels(){
   levels.fill(0)
   peaks.fill(0)
   clips=0
  }
  function close(){
   closed=true
   clearInterval(timer)
   if(node){node.onaudioprocess=null;node.disconnect()}
   stream?.getTracks().forEach(t=>t.stop())
   audio?.close().catch(()=>{})
   d?.close()
   active=null
   settings.disabled=button.disabled=false
  }
  try{
   if(!navigator.mediaDevices?.getUserMedia)throw Error('Microphone access requires a secure context.')
   const constraints=Object.fromEntries(Object.keys(processing).map(k=>[k,prefs[k]]))
   if(inputs===2)constraints.channelCount={exact:2}
   if(prefs.rate)constraints.sampleRate={ideal:Number(prefs.rate)}
   if(prefs.device)constraints.deviceId={exact:prefs.device}
   stream=await navigator.mediaDevices.getUserMedia({audio:constraints})
   const track=stream.getAudioTracks()[0],actual=track.getSettings()
   if(inputs===2&&actual.channelCount!==2)throw Error('This routing requires a verified stereo input.')
   audio=new AudioContext(prefs.rate?{sampleRate:Number(prefs.rate)}:{})
   const rate=audio.sampleRate,{name,take}=nextTake(prefs)
   function processingInfo(values){
    return Object.entries(processing).map(([k,label])=>label+' '+(values[k]==null?'unknown':values[k]?'on':'off')).join(' · ')
   }
   function describe(actual,volume){
    return 'Requested · '+(prefs.rate?prefs.rate+' Hz':'default rate')+' · '+(inputs===2?'stereo':'default channels')+'\n'+processingInfo(prefs)+
    (volume==null?'':' · volume '+volume)+
    '\nReported · '+(track.label||'Microphone')+' · '+(actual.sampleRate?actual.sampleRate+' Hz':'rate unknown')+' · '+(actual.channelCount??'?')+' ch\n'+processingInfo(actual)+
    (Number.isFinite(actual.volume)?' · volume '+actual.volume:'')+
    '\nWAV · '+({mix:'mono mix',left:'left only',right:'right only',stereo:'stereo'})[prefs.route]+' · '+rate+' Hz · '+bits+'-bit PCM'
   }
   let details=describe(actual)
   const warning=10**(prefs.threshold/20)
   function stats(){
    const summary=channels===2?'Left peak '+db(peaks[0])+' · Right peak '+db(peaks[1]):'Peak '+db(peaks[0])
    return summary+(Math.max(...peaks)>=warning?' · reached '+prefs.threshold+' dBFS warning':'')+
      ' · '+clips+' full-scale samples'
   }
   async function finish(reason){
    if(closed)return
    close()
    if(monitoring){ctx.message(reason==='disconnect'?'Microphone disconnected.':'Level check ended.');return}
    if(reason==='cancel'){ctx.message('Recording cancelled.');return}
    const lost=reason==='disconnect'
    if(!count){ctx.message((lost?'Microphone disconnected. ':'')+'No audio was captured.',true);return}
    const bytes=wav(chunks,count,rate,channels,bits)
    chunks.length=0
    const summary=(lost?'Microphone disconnected. Partial take retained.\n':'')+
      name+' · '+(count/rate).toFixed(2)+' s · '+stats()
    prefs.take=take+1
    persist()
    history.unshift(summary)
    history.length=Math.min(history.length,12)
    try{
     await ctx.result('Recording',summary+'\n'+details,[[name,bytes]])
     ctx.message(lost?'Microphone disconnected. Partial recording added to Objects.':'Recording added to Objects. '+stats(),lost)
    }catch(e){
     const recovery=panel('Recover recording')
     recovery.innerHTML='<h2>Could not add recording</h2><p></p><button>Save WAV</button> <button>Close</button>'
     recovery.querySelector('p').textContent=e.message
     recovery.querySelector('button').onclick=()=>ctx.download(name,new Blob([bytes],{type:'audio/wav'}))
     recovery.lastChild.onclick=()=>recovery.close()
     recovery.showModal()
    }
   }
   track.addEventListener('ended',()=>finish('disconnect'))
   if(track.readyState==='ended'){finish('disconnect');return}
   const source=audio.createMediaStreamSource(stream)
   function processInput(e){
    const first=e.inputBuffer.getChannelData(prefs.route==='right'?1:0)
    const second=channels===2?e.inputBuffer.getChannelData(1):null
    const part=monitoring?null:new Float32Array(first.length*channels)
    levels.fill(0)
    for(let i=0;i<first.length;i++)for(let c=0;c<channels;c++){
     const x=c?second[i]:first[i],a=Math.abs(x)
     levels[c]=Math.max(levels[c],a)
     if(a>=1)clips++
     if(part)part[i*channels+c]=x
    }
    if(part){chunks.push(part);count+=first.length}
    for(let c=0;c<channels;c++)peaks[c]=Math.max(peaks[c],levels[c])
   }
   function connectProcessor(){
    node=audio.createScriptProcessor(4096,inputs,1)
    node.onaudioprocess=processInput
    source.connect(node)
    node.connect(audio.destination)
   }
   connectProcessor()
   await audio.resume()
   if(closed)return
   active={finish}
   button.disabled=false
   d=panel('Recording controls')
   const names=channels===2?['Left','Right']:['Mono']
   d.innerHTML='<h2></h2><p style="white-space:pre-line"></p>'+
     names.map(label=>'<label style="display:block">'+label+' <meter data-channel="'+label.toLowerCase()+'" style="width:78%"></meter></label>').join('')+
     '<div data-monitor><small role="status" data-gain-status></small> <button data-reset>Reset peaks</button></div>'+
     '<p data-level></p><div class="row"><button data-stop>Stop and add to Objects</button><button data-cancel>Discard</button></div>'
   d.querySelector('p').textContent=details
   const meters=d.querySelectorAll('meter'),status=d.querySelector('[data-level]')
   meters.forEach(meter=>meter.high=warning)
   const stop=d.querySelector('[data-stop]')
   const monitor=d.querySelector('[data-monitor]')
   if(monitoring){
    stop.textContent='Start recording'
    d.querySelector('[data-cancel]').textContent='Cancel'
    monitor.querySelector('[data-reset]').onclick=()=>{resetLevels();update()}
    setupVolume(monitor,track,constraints,stop,(reported,requested)=>{
     details=describe(reported,requested)
     d.querySelector('p').textContent=details
     if(inputs===2&&reported.channelCount!==2){
      stop.disabled=true
      monitor.querySelector('small').textContent='Stereo input lost. Cancel and reconnect the microphone.'
     }
     resetLevels()
     update()
    })
   }else monitor.remove()
   stop.onclick=()=>{
    if(!monitoring)return finish('stop')
    // Drop the in-flight input buffer so pre-roll cannot enter the take.
    node.onaudioprocess=null
    source.disconnect(node)
    node.disconnect()
    connectProcessor()
    monitoring=false
    monitor.remove()
    resetLevels()
    stop.textContent='Stop and add to Objects'
    d.querySelector('[data-cancel]').textContent='Discard'
    update()
   }
   d.querySelector('[data-cancel]').onclick=()=>finish('cancel')
   d.oncancel=e=>{e.preventDefault();finish('stop')}
   function update(){
    const s=Math.floor(count/rate)
    d.querySelector('h2').textContent=monitoring?'Checking levels · '+name:'● '+name+' · '+Math.floor(s/60)+':'+String(s%60).padStart(2,'0')
    meters.forEach((meter,i)=>meter.value=levels[i])
    status.textContent=stats()
    status.style.color=Math.max(...peaks)>=warning?'#a11':'#222'
   }
   update()
   timer=setInterval(update,100)
   d.showModal()
  }catch(e){
   if(closed)return
   close()
   ctx.message('Microphone unavailable. '+e.message+' Check Recording settings.',true)
  }
 }
}
