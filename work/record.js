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
 let prefs={template:'Recording_{take}',speaker:'speaker',session:'session',take:1,device:'',threshold:-3,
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
   if(k in processing)fields[k].checked=prefs[k]
   else fields[k].value=prefs[k]
  }
  function read(){
   const data=Object.fromEntries(new FormData(form))
   for(const k of Object.keys(processing))data[k]=fields[k].checked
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
 function wav(samples,rate){let buf=new ArrayBuffer(44+samples.length*2),v=new DataView(buf);function str(p,s){for(let i=0;i<s.length;i++)v.setUint8(p+i,s.charCodeAt(i))}str(0,'RIFF');v.setUint32(4,36+samples.length*2,true);str(8,'WAVE');str(12,'fmt ');v.setUint32(16,16,true);v.setUint16(20,1,true);v.setUint16(22,1,true);v.setUint32(24,rate,true);v.setUint32(28,rate*2,true);v.setUint16(32,2,true);v.setUint16(34,16,true);str(36,'data');v.setUint32(40,samples.length*2,true);for(let i=0;i<samples.length;i++){let x=Math.max(-1,Math.min(1,samples[i]));v.setInt16(44+i*2,x<0?x*32768:x*32767,true)}return new Uint8Array(buf)}
 function db(value){return value? (20*Math.log10(value)).toFixed(1)+' dBFS':'−∞ dBFS'}
 let active=null
 button.onclick=async()=>{
  if(active){active.finish('stop');return}
  settings.disabled=button.disabled=true
  let stream,audio,node,timer,d
  const chunks=[]
  let count=0,level=0,peak=0,clips=0,closed=false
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
   if(prefs.device)constraints.deviceId={exact:prefs.device}
   stream=await navigator.mediaDevices.getUserMedia({audio:constraints})
   const track=stream.getAudioTracks()[0],actual=track.getSettings()
   audio=new AudioContext()
   const rate=audio.sampleRate,{name,take}=nextTake(prefs)
   const details=(track.label||'Microphone')+' · mono · '+rate+' Hz WAV\n'+Object.entries(processing)
     .map(([k,label])=>label+' '+(actual[k]==null?'unknown':actual[k]?'on':'off')).join(' · ')
   const warning=10**(prefs.threshold/20)
   function stats(){
    return 'Peak '+db(peak)+(peak>=warning?' · reached '+prefs.threshold+' dBFS warning':'')+
      ' · '+clips+' full-scale samples'
   }
   async function finish(reason){
    if(closed)return
    close()
    if(reason==='cancel'){ctx.message('Recording cancelled.');return}
    const lost=reason==='disconnect'
    if(!count){ctx.message((lost?'Microphone disconnected. ':'')+'No audio was captured.',true);return}
    const all=new Float32Array(count)
    let offset=0
    for(const chunk of chunks){all.set(chunk,offset);offset+=chunk.length}
    chunks.length=0
    const summary=(lost?'Microphone disconnected. Partial take retained.\n':'')+
      name+' · '+(count/rate).toFixed(2)+' s · '+stats()
    prefs.take=take+1
    persist()
    history.unshift(summary)
    history.length=Math.min(history.length,12)
    const bytes=wav(all,rate)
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
   node=audio.createScriptProcessor(4096,1,1)
   node.onaudioprocess=e=>{
    const part=e.inputBuffer.getChannelData(0).slice()
    chunks.push(part);count+=part.length
    level=0
    for(const x of part){const a=Math.abs(x);level=Math.max(level,a);if(a>=1)clips++}
    peak=Math.max(peak,level)
   }
   source.connect(node)
   node.connect(audio.destination)
   await audio.resume()
   if(closed)return
   active={finish}
   button.disabled=false
   d=panel('Recording controls')
   d.innerHTML='<h2></h2><p style="white-space:pre-line"></p><meter style="width:100%"></meter>'+
     '<p data-level></p><div class="row"><button data-stop>Stop and add to Objects</button><button data-cancel>Discard</button></div>'
   d.querySelector('p').textContent=details
   const meter=d.querySelector('meter'),status=d.querySelector('[data-level]')
   meter.high=warning
   d.querySelector('[data-stop]').onclick=()=>finish('stop')
   d.querySelector('[data-cancel]').onclick=()=>finish('cancel')
   d.oncancel=e=>{e.preventDefault();finish('stop')}
   function update(){
    const s=Math.floor(count/rate)
    d.querySelector('h2').textContent='● '+name+' · '+Math.floor(s/60)+':'+String(s%60).padStart(2,'0')
    meter.value=level
    status.textContent=stats()
    status.style.color=peak>=warning?'#a11':'#222'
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
