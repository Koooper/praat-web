(()=>{
const $=id=>document.getElementById(id),encode=s=>new TextEncoder().encode(s),decode=b=>new TextDecoder(b[0]===255&&b[1]===254?'utf-16le':b[0]===254&&b[1]===255?'utf-16be':'utf-8').decode(b)
const message=(s,error=false)=>{$('msg').textContent=s;$('msg').classList.toggle('error',error)}
const fail=e=>message(e?.message||String(e),true)
const jobFailure=e=>{if(e?.message!=='Task cancelled.')fail(e)}
window.addEventListener('unhandledrejection',e=>{e.preventDefault();if(e.reason?.message!=='Task cancelled.')fail(e.reason)})
const download=(name,blob)=>{const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),30000)}
const objects=[]
let sound=null,grid=null,focus=null,selected=new Set(),seq=0,view={start:0,end:1,a:0,b:0}
const engine=createWorkerController({source:()=>$('engine').textContent,status:$('status'),cancelButton:$('cancel'),notify:message})
function boot(){engine.start()}
function runJob(script,load=[],inputs=load,collect=false,label){return engine.run(script,load,inputs,collect,label)}
function run(script,blank=false){if(!blank&&!sound)throw Error('Select a sound first.');return runJob(script,blank?[]:[sound])}
function clean(name){return String(name).replace(/[\/\\:"\r\n\0]/g,'_').replace(/^\.+/,'_').trim()||'untitled'}
function unique(name,except){
 name=clean(name);let i=1,n=name
 while(objects.some(o=>o!==except&&o.name.toLowerCase()===n.toLowerCase()))n=name.replace(/(\.[^.]+)?$/,m=>'_'+(++i)+m)
 return n
}
function tab(id){
 for(let b of $('tabs').children){b.classList.toggle('active',b.dataset.tab===id);$(b.dataset.tab).hidden=b.dataset.tab!==id}
 if(id==='picture'&&sound)graph.figure()
 if(id==='inspect')inspect()
 if(id==='annotation'&&grid)refreshGrid()
}
$('tabs').onclick=e=>{if(e.target.dataset.tab)tab(e.target.dataset.tab)}
function showInfo(title,info){$('infoTitle').textContent=title;$('info').textContent=info||'Done.'}
function addGrid(name,text){
 let o=grid?.name===name?grid:null
 if(!o){o={id:++seq,type:'TextGrid',soundId:sound?.id,name:unique(name)};objects.push(o)}
 o.text=text;o.bytes=encode(text);grid=o;focus=o;selected=new Set([o.id]);list();refreshGrid()
}
function select(a,b){
 let max=sound?.duration||view.end
 view.a=Math.max(0,Math.min(a,max));view.b=Math.max(view.a,Math.min(b,max));graph.mark();measureMode()
}
const ctx={sound:()=>sound,grid:()=>grid,view:()=>({...view}),select,reveal,importGrid,hasName,download,run,result,message,addGrid,query:(o,cmd)=>runJob(cmd,[o])}
const graph=graphUI(ctx),gridRefresh=gridUI($('grid'),ctx),synthRefresh=synthesisUI($('synthesis'),ctx),toolsRefresh=gridTools($('tools'),ctx),plotRefresh=objectPlot($('plot'),ctx)
analysisUI($('analysis'),ctx);recordUI(ctx);spectrumUI($('spectrum'),ctx)
function refreshGrid(){
 $('grid').hidden=!grid;$('detach').disabled=!grid;gridRefresh();toolsRefresh?.()
}
const pairButton=document.createElement('button')
pairButton.textContent='Pair & edit'
pairButton.onclick=()=>{
 const pair=objects.filter(o=>selected.has(o.id)),g=pair.find(o=>o.type==='TextGrid'),s=pair.find(o=>o.buffer)
 if(g&&s){g.soundId=s.id;activate(g,s);tab('annotation')}
}
$('newGrid').after(pairButton)
function list(){
 const chosen=objects.filter(o=>selected.has(o.id))
 pairButton.hidden=chosen.length!==2||!chosen.some(o=>o.buffer)||!chosen.some(o=>o.type==='TextGrid')
 $('count').textContent=objects.length;$('list').replaceChildren()
 for(const o of objects){
  const btn=document.createElement('button'),label=document.createElement('small')
  label.textContent=o.id+'  ·  '+o.type
  btn.title=o.name;btn.append(label,document.createTextNode(o.name));btn.className=selected.has(o.id)?'on':''
  btn.onclick=e=>{
   if(e.ctrlKey||e.metaKey||e.shiftKey){
    if(selected.has(o.id))selected.delete(o.id);else selected.add(o.id)
    focus=selected.has(o.id)?o:objects.findLast(x=>selected.has(x.id));list();return
   }
   activate(o)
   if(o.type==='TextGrid')tab('annotation')
   else if(o.type!=='Sound'&&$('script').hidden)tab('inspect')
  }
  $('list').append(btn)
 }
 for(let k of ['save','copy','rename','remove'])$(k).disabled=!focus
 $('paths').textContent=objects.map(o=>'/in/'+o.name).join('\n')
 if(!$('inspect').hidden)inspect()
}
function inspect(){
 $('objTitle').textContent=focus?.name||'Object data'
 $('objMeta').textContent=focus?focus.type+'  ·  '+focus.bytes.length.toLocaleString()+' bytes':'Select an object.'
 $('objText').value=focus?.text||''
 $('objText').hidden=!focus?.text;plotRefresh(focus)
}
/* OBJECT TOOLS */
function refreshSound(){
 $('name').textContent=sound?.name||'Sound editor'
 $('meta').textContent=sound?sound.duration.toFixed(3)+' s  ·  '+sound.buffer.sampleRate+' Hz  ·  '+sound.buffer.numberOfChannels+' ch'+(sound.buffer.numberOfChannels>1?' (channel 1 displayed)':''):''
 $('cursor').textContent='';updateView();synthRefresh?.()
 if(sound&&!sound.tracks&&sound.duration>=.08&&sound.duration<=90)tracks()
 else if(sound?.duration>90)message('For long recordings, use Recalculate to load overlays.')
}
async function tracks(){
 const o=sound;if(!o)return
 const request=o.request=(o.request||0)+1
 try{
  const tr=await getTracks(ctx)
  if(request===o.request){o.tracks=tr;if(sound===o)graph.draw()}
 }catch(e){if(sound===o)message(e.message==='Task cancelled.'?'Overlay calculation cancelled. Use Recalculate to retry.':'Overlay calculation failed. '+e.message,e.message!=='Task cancelled.')}
}
$('tracks').onclick=tracks
$('measure').onclick=async()=>{
 if(!sound)return message('Select a sound first.')
 const {a,b}=view,point=a===b,t=point?a:(a+b)/2
 const param=k=>Number(document.querySelector('#analysis [data-k='+k+']').value)
 const r=await run(`s = selected("Sound")
rms = Get root-mean-square: ${a}, ${b}
To Pitch: ${param('step')}, ${param('floor')}, ${param('ceiling')}
p = ${point?'Get value at time: '+t+', "Hertz", "Linear"':'Get mean: '+a+', '+b+', "Hertz"'}
selectObject: s
To Intensity: ${param('floor')}, 0, "yes"
i = ${point?'Get value at time: '+t+', "Cubic"':'Get mean: '+a+', '+b+', "energy"'}
selectObject: s
To Formant (burg): 0, ${param('nform')}, ${param('maxform')}, ${param('window')}, 50
writeInfoLine: "${point?'Cursor':'Interval'} · ${a.toFixed(4)}–${b.toFixed(4)} s"
appendInfoLine: "F0 (Hz)  ", fixed$ (p, 2)
appendInfoLine: "Intensity (dB)  ", fixed$ (i, 2)
if ${point?0:1}
 appendInfoLine: "RMS (Pa)  ", fixed$ (rms, 5)
endif
for n from 1 to 3
 f = ${point?'Get value at time: n, '+t+', "Hertz", "Linear"':'Get mean: n, '+a+', '+b+', "Hertz"'}
 appendInfoLine: "F", n, " (Hz)  ", fixed$ (f, 2)
endfor`)
 showInfo(point?'Cursor':'Interval means',r.info)
}
function updateView(){
 $('pan').disabled=!sound||view.end-view.start>=sound.duration-1e-8
 $('pan').value=10000*view.start/(sound?.duration-(view.end-view.start)||1)
 graph.draw();if(!sound)graph.mark();measureMode();refreshGrid()
}
function viewport(start,size){
 if(!sound)return
 previousView={...view}
 const d=sound.duration;size=Math.min(d,Math.max(.0005,size))
 view.start=Math.max(0,Math.min(d-size,start));view.end=view.start+size;updateView()
}
$('pan').oninput=()=>{let size=view.end-view.start;viewport((sound.duration-size)*$('pan').value/10000,size)}
$('all').onclick=()=>viewport(0,sound?.duration)
$('zoom').onclick=()=>view.b>view.a?viewport(view.a,view.b-view.a):message('Drag to select an interval first.')
for(const [id,k] of [['plus',.5],['minus',2]])$(id).onclick=()=>{
 let center=view.a===view.b?(view.start+view.end)/2:(view.a+view.b)/2,size=(view.end-view.start)*k
 viewport(center-size/2,size)
}
let audio,source
function stop(){if(source){source.onended=null;source.stop();source.disconnect();source=null}graph.needle(null);$('play').textContent='▶ Play'}
async function play(visible=false){
 if(source){stop();return}if(!sound)return
 audio??=new AudioContext();await audio.resume()
 const a=visible?view.start:view.a>=sound.duration?0:view.a,b=visible?view.end:view.b>view.a?view.b:sound.duration
 const node=source=audio.createBufferSource();node.buffer=sound.buffer;node.connect(audio.destination)
 const when=audio.currentTime;node.onended=stop;node.start(when,a,b-a);$('play').textContent='■ Stop'
 function tick(){if(source!==node)return;graph.needle(a+audio.currentTime-when);requestAnimationFrame(tick)}tick()
}
$('play').onclick=()=>play();$('visible').onclick=()=>play(true)

function wav(channels,rate){
 const count=channels.length,len=channels[0].length,size=len*count*2,b=new Uint8Array(44+size),v=new DataView(b.buffer)
 b.set(encode('RIFF'));b.set(encode('WAVEfmt '),8);b.set(encode('data'),36)
 for(const [i,n] of [[4,size+36],[16,16],[24,rate],[28,rate*count*2],[40,size]])v.setUint32(i,n,true)
 for(const [i,n] of [[20,1],[22,count],[32,count*2],[34,16]])v.setUint16(i,n,true)
 for(let i=0;i<len;i++)for(let c=0;c<count;c++)v.setInt16(44+2*(i*count+c),Math.round(Math.max(-1,Math.min(1,channels[c][i]))*32767),true)
 return b
}
async function make(name,bytes){
 let ext=name.split('.').pop(),type=ext,text,buffer
 const head=decode(bytes.slice(0,160))
 if(/^RIFF....WAVE/s.test(head)||/\.(wav|aiff?|mp3|flac|ogg|opus|m4a|webm|aac|au|aifc)$/i.test(name)){
  type='Sound'
  let pcm=bytes
  if(!head.startsWith('RIFF')){
   try{pcm=(await runJob('Save as WAV file: "/out/decoded.wav"',[{name:clean(name),bytes}])).files[0][1]}catch{}
  }
  let rate=pcm.length>=44&&decode(pcm.slice(0,4))==='RIFF'?new DataView(pcm.buffer,pcm.byteOffset).getUint32(24,true):48000
  if(rate<8000||rate>96000)rate=48000
  buffer=await new OfflineAudioContext(1,1,rate).decodeAudioData(pcm.slice().buffer)
  if(pcm===bytes&&!head.startsWith('RIFF')){
   bytes=wav(Array.from({length:buffer.numberOfChannels},(_,i)=>buffer.getChannelData(i)),buffer.sampleRate);name=stem(name)+'.wav'
  }
 }else if(/ooBinaryFile/.test(head)){
  type=head.match(/ooBinaryFile.[A-Za-z0-9]+/s)?.[0].slice(13).replace(/\d+$/,'')||ext
  if(type==='Sound'){
   const r=await runJob('Save as WAV file: "/out/import.wav"',[{name:clean(name),bytes}])
   return make(stem(name)+'.wav',r.files[0][1])
  }
  if(type==='TextGrid'){
   const r=await runJob('Save as text file: "/out/grid.TextGrid"',[{name:clean(name),bytes}]);text=decode(r.files[0][1]);bytes=encode(text)
  }
 }else if(/\.textgrid$/i.test(name)||/Object class = "TextGrid"/.test(head)){
  type='TextGrid';text=decode(bytes);readTextGrid(text);bytes=encode(text)
 }else if(!head.includes('\0')){
  text=decode(bytes);type=head.match(/Object class = "(\w+)/)?.[1]||ext
 }
 const o={id:++seq,name:unique(name),bytes,type,text,buffer,duration:buffer?.duration}
 objects.push(o);return o
}
async function result(title,info,files){
 let added=[]
 for(const [name,b] of files)added.push(await make(name,b))
 const o=added.find(o=>o.type==='Sound')||added.at(-1)
 if(o)activate(o)
 showInfo(title,String(info||'').replaceAll('\\n','\n')||added.map(o=>o.name).join('\n'))
 message(title+' · '+added.length+' object'+(added.length===1?'':'s')+' added.')
}
$('run').onclick=()=>execute(false).catch(jobFailure)
$('runPart').onclick=()=>execute(true).catch(jobFailure)
async function execute(part){
 const code=$('code'),script=part?code.value.slice(code.selectionStart,code.selectionEnd):code.value
 if(!script.trim())return message('Highlight script lines first.')
 const r=await runJob(script,$('preload').checked?objects.filter(o=>selected.has(o.id)):[],objects,$('copies').checked?'all':$('collect').checked)
 await result('Script',r.info||r.objects,r.files)
}
for(const id of ['objInfo','objExport','objBinary'])$(id).onclick=async()=>{
 const o=focus;if(!o)return message('Choose an object first.')
 if(id==='objInfo'){
  const r=await ctx.query(o,'info$ = Info\nwriteInfoLine: info$')
  showInfo(o.type,r.info);return
 }
 const binary=id==='objBinary',r=await ctx.query(o,'Save as '+(binary?'binary':'text')+' file: "/out/object"')
 download(stem(o.name)+'.'+o.type+(binary?'.bin':'.txt'),new Blob([r.files[0][1]]))
}
$('saveInfo').onclick=()=>download('Info.txt',new Blob([$('info').textContent]))
$('saveScript').onclick=()=>download('Script.praat',new Blob([$('code').value]))
$('save').onclick=()=>{for(let o of objects)if(selected.has(o.id))download(o.name,new Blob([o.bytes]))}
$('copy').onclick=async()=>activate(await make(focus.name,focus.bytes.slice()))
$('addGrid').onclick=$('newGrid').onclick=()=>{
 if(!sound)return message('Open a sound first.')
 addGrid(unique(stem(sound.name)+'.TextGrid'),emptyGrid(sound.duration));tab('annotation')
}
$('detach').onclick=()=>{grid=null;refreshGrid()}
for(const id of ['extract','cut','silence','reverse','combine'])$(id).onclick=async()=>{
 if(!sound)return
 const buf=sound.buffer,rate=buf.sampleRate,a=Math.round(view.a*rate),b=Math.round(view.b*rate)
 if(a===b&&!['reverse','combine'].includes(id))return message('Select a time interval first.')
 let sources=objects.filter(o=>o.buffer&&selected.has(o.id))
 if(id==='combine'&&(sources.length<2||sources.some(o=>o.buffer.sampleRate!==rate||o.buffer.numberOfChannels!==buf.numberOfChannels)))return message('Select at least two sounds with the same sample rate and channel count.')
 let channels=Array.from({length:buf.numberOfChannels},(_,ch)=>{
  const x=buf.getChannelData(ch).slice()
  if(id==='extract')return x.slice(a,b)
  if(id==='reverse')(a===b?x:x.subarray(a,b)).reverse()
  if(id==='silence')x.fill(0,a,b)
  if(id==='combine'||id==='cut'){
   const parts=id==='cut'?[x.slice(0,a),x.slice(b)]:sources.map(o=>o.buffer.getChannelData(ch))
   const y=new Float32Array(parts.reduce((n,p)=>n+p.length,0));let i=0
   for(let p of parts){y.set(p,i);i+=p.length}return y
  }
  return x
 })
 if(!channels[0].length)return message('This would leave an empty sound.')
 await result('Edit',id,[[stem(sound.name)+'_'+id+'.wav',wav(channels,rate)]])
}

$('project').onclick=()=>{
 const header=encode(JSON.stringify({format:'Praat Studio 1',pairs:objectPairs("name"),items:objects.map(o=>[o.name,o.bytes.length]),code:$('code').value,sound:sound?.name,grid:grid?.name,focus:focus?.name,view}))
 const size=new Uint8Array(4);new DataView(size.buffer).setUint32(0,header.length,true)
 download('Session.praatweb',new Blob([size,header,...objects.map(o=>o.bytes)]))
}
async function restore(bytes){
 let i=4+new DataView(bytes.buffer).getUint32(0,true)
 let h=JSON.parse(decode(bytes.slice(4,i)));if(h.format!=='Praat Studio 1')throw Error('Unknown session format.')
 const map=new Map()
 for(const [name,n] of h.items){
  if(!Number.isSafeInteger(n)||n<0||n>bytes.length-i)throw Error('Invalid session data.')
  map.set(name,await make(name,bytes.slice(i,i+n)));i+=n
 }
 $('code').value=h.code
 for(const [gridName,soundName] of h.pairs||[])if(map.has(gridName)&&map.get(soundName)?.buffer)map.get(gridName).soundId=map.get(soundName).id
 if(map.get(h.sound)?.buffer)activate(map.get(h.sound))
 if(map.get(h.grid)?.type==='TextGrid')activate(map.get(h.grid))
 if(h.view&&Number.isFinite(h.view.start)&&Number.isFinite(h.view.end)&&h.view.end>h.view.start){
  view=h.view;updateView()
 }
 focus=map.get(h.focus)||sound||grid;selected=new Set(focus?[focus.id]:[]);list();message('Session opened. Existing objects were kept.')
}
async function open(files){
 let errors=[],added=[]
 for(let f of files)try{
  const b=new Uint8Array(await f.arrayBuffer())
  if(/\.praatweb$/i.test(f.name)){await restore(b);continue}
  if(/\.praat$/i.test(f.name)&&!decode(b.slice(0,30)).includes('ooBinaryFile')){$('code').value=decode(b);tab('script');continue}
  added.push(await make(f.name,b))
 }catch(e){errors.push(f.name+' · '+e.message)}
 const o=added.find(o=>o.buffer)||added[0]
 if(o)activate(o)
 const g=added.find(o=>o.type==='TextGrid')
 if(g){activate(g);tab('annotation')}
 if(errors.length)message(errors.join(' / '),true)
 else if(g&&!sound)message('TextGrid opened without a matching Sound. Select both objects to pair them.')
 else if(added.length)message('Opened '+added.length+' file(s).')
}
$('open').onclick=()=>$('upload').click()
$('upload').onchange=e=>{open([...e.target.files]);e.target.value=''}
document.ondragover=e=>e.preventDefault()
document.ondrop=e=>{e.preventDefault();open([...e.dataTransfer.files])}
function demo(){
 const rate=22050,x=new Float32Array(rate*2),bands=[[730,1120,2450],[270,2290,3010],[330,870,2240]]
 let phase=0
 for(let i=0;i<x.length;i++){
  const t=i/rate,j=Math.floor(t*1.5),u=t*1.5-j,f=156+40*Math.sin(2.3*t)+9*Math.sin(9*t)
  phase+=2*Math.PI*f/rate
  const env=Math.min(1,u*13,(1-u)*8)*(.64+.32*Math.sin(Math.PI*u))
  for(let k=1;k<=32;k++){
   const gain=bands[j].reduce((s,b)=>s+Math.exp(-.5*((k*f-b)/95)**2),0)
   x[i]+=env*Math.sin(phase*k)*(.22/k+.22*gain/Math.sqrt(k))
  }
 }
 return make('Vowels.wav',wav([x],rate)).then(o=>activate(o))
}
let clipboard=null
function soundEdit(cmd){
 const o=sound;if(!o)return message('Select a sound first.')
 const rate=o.buffer.sampleRate,channels=o.buffer.numberOfChannels,a=Math.round(view.a*rate),b=Math.round(view.b*rate)
 const x=Array.from({length:channels},(_,i)=>o.buffer.getChannelData(i))
 if(['copy','cut','silence'].includes(cmd)&&b<=a)return message('First select part of the sound.')
 if(cmd==='copy'||cmd==='cut'){
  clipboard={rate,channels:x.map(c=>c.slice(a,b))}
  if(cmd==='copy')return message('Copied '+(b-a)+' samples per channel.')
  if(b-a===x[0].length)return message('A sound cannot be empty.')
 }
 if(cmd==='paste'&&(!clipboard||clipboard.rate!==rate||clipboard.channels.length!==channels))return message('Copy audio with the same channel count and sampling frequency first.')
 if(grid&&['cut','paste'].includes(cmd))return message('Open the Sound alone before changing its duration. The TextGrid would lose alignment.')
 const snapshot=()=>({name:o.name,bytes:o.bytes,buffer:o.buffer,duration:o.duration,view:{...view}})
 const past=o.past??=[],future=o.future??=[]
 if(cmd==='undo'||cmd==='redo'){
  const stack=cmd==='undo'?past:future
  if(!stack.length)return message('Nothing to '+cmd+'.')
  ;(cmd==='undo'?future:past).push(snapshot())
  const {view:v,...state}=stack.pop();Object.assign(o,state);view=v
 }else{
  const data=x.map((c,i)=>{
   if(cmd==='silence'||cmd==='reverse'){
    let d=c.slice(),part=b>a?d.subarray(a,b):d
    if(cmd==='silence')part.fill(0);else part.reverse()
    return d
   }
   let inserted=cmd==='paste'?clipboard.channels[i]:new Float32Array(0)
   let d=new Float32Array(c.length+inserted.length-(b-a));d.set(c.subarray(0,a));d.set(inserted,a);d.set(c.subarray(b),a+inserted.length);return d
  })
  past.push(snapshot());if(past.length>12)past.shift();future.length=0
  const buf=new AudioBuffer({numberOfChannels:channels,length:data[0].length,sampleRate:rate})
  data.forEach((c,i)=>buf.copyToChannel(c,i))
  o.buffer=buf;o.bytes=wav(data,rate);o.duration=buf.duration
  if(!/\.wav$/i.test(o.name))o.name=unique(stem(o.name)+'.wav',o)
  if(cmd==='cut'||cmd==='paste')view={start:0,end:o.duration,a:a/rate,b:(a+(cmd==='paste'?clipboard.channels[0].length:0))/rate}
 }
 stop();o.revision=(o.revision||0)+1;o.fastTrack=null;o.tracks=null;o.request=(o.request||0)+1
 refreshSound();list();message('Sound updated in memory. Use Save to export a 16-bit WAV.')
}

let previousView=null,shortcutProfile='Modern'
try{shortcutProfile=localStorage.praatStudioKeys||shortcutProfile}catch{}
function scrollShortcut(k){const span=view.end-view.start;viewport(view.start+k*span*.8,span)}
function backShortcut(){if(previousView){const v=previousView;viewport(v.start,v.end-v.start)}}
const shortcutCommands=[]
function addShortcut(id,label,scope,praat,modern,run,inText=false,when){shortcutCommands.push({id,label,scope,defaults:{Praat:praat,Modern:modern},run,inText,when})}
for(const [id,label,praat,modern,run,when] of [
 ['play','Play or stop','Ctrl+Alt+Space','Space',()=>play()],
 ['playWindow','Play window','Ctrl+Alt+Shift+Space','Shift+Space',()=>play(true)],
 ['all','Show all','Ctrl+Alt+A','Home',()=>$('all').click()],
 ['zoomIn','Zoom in','Ctrl+Alt+I','Ctrl+Alt+=',()=>$('plus').click()],
 ['zoomOut','Zoom out','Ctrl+Alt+O','Ctrl+Alt+-',()=>$('minus').click()],
 ['zoomSelection','Zoom to selection','Ctrl+Alt+N','Z',()=>$('zoom').click()],
 ['zoomBack','Zoom back','Ctrl+Alt+B','Shift+Z',backShortcut],
 ['cursor','Get cursor','Ctrl+Alt+C','C',()=>showInfo('Cursor',String((view.a+view.b)/2))],
 ['pageBack','Scroll page back','PageUp','PageUp',()=>scrollShortcut(-1)],
 ['pageForward','Scroll page forward','PageDown','PageDown',()=>scrollShortcut(1)],
 ['gridAdd','Add boundary or point','Enter','Enter',()=>window.gridKey('add'),()=>!!grid],
 ['gridDelete','Remove boundary or point','Shift+Enter','Delete',()=>window.gridKey('delete'),()=>!!grid],
 ['measure','Measure selection','Ctrl+Alt+M','M',()=>$('measure').click()],
 ['draw','Draw visible sound','Ctrl+Alt+P','Ctrl+Alt+P',()=>tab('picture')]
])addShortcut(id,label,'editor',praat,modern,run,false,when)
for(const [id,label,key,run,inText,when] of [
 ...['undo','redo','cut','copy','paste'].map((c,i)=>[c,c[0].toUpperCase()+c.slice(1),['Ctrl+Z','Ctrl+Y','Ctrl+X','Ctrl+C','Ctrl+V'][i],()=>{if(grid&&['undo','redo'].includes(c))$('grid').querySelector('[data-act='+c+']').click();else soundEdit(c)}]),
 ['redoShift','Redo (alternate)','Ctrl+Shift+Z',()=>{if(grid)$('grid').querySelector('[data-act=redo]').click();else soundEdit('redo')}],
 ['gridPrevious','Previous interval','Shift+ArrowLeft',()=>window.gridKey('previous'),false,()=>!!grid],
 ['gridNext','Next interval','Shift+ArrowRight',()=>window.gridKey('next'),false,()=>!!grid],
 ['gridUp','Previous tier','Shift+ArrowUp',()=>window.gridKey('up'),false,()=>!!grid],
 ['gridDown','Next tier','Shift+ArrowDown',()=>window.gridKey('down'),false,()=>!!grid],
 ['ipa','IPA keyboard','Ctrl+Alt+K',()=>window.gridKey('ipa'),true,()=>!!grid]
])addShortcut(id,label,'editor',key,key,run,inText,when)
addShortcut('open','Open files','objects','Ctrl+Alt+O','Ctrl+Alt+O',()=>$('open').click())
addShortcut('selectAll','Select all objects','objects','Ctrl+Alt+A','Ctrl+Alt+A',()=>{selected=new Set(objects.map(o=>o.id));focus=focus||objects[0];list()})
addShortcut('removeObject','Remove objects','objects','Delete','Delete',()=>$('remove').click())
addShortcut('runScript','Run script','script','Ctrl+Alt+R','Ctrl+Alt+R',()=>execute(false),true)
addShortcut('saveScript','Save script','script','Ctrl+Alt+S','Ctrl+Alt+S',()=>$('saveScript').click(),true)
addShortcut('saveSession','Save session','global','Ctrl+Alt+Shift+S','Ctrl+Alt+Shift+S',()=>$('project').click())
addShortcut('stop','Stop audio','global','Escape','Escape',stop,true)
addShortcut('openEditor','Open files','editor','','Ctrl+Alt+O',()=>$('open').click())
const shortcutManager=createShortcutManager(shortcutCommands,{
 profile:()=>shortcutProfile,
 scopes:(target,mouse)=>{
  if(target.closest?.('dialog'))return []
  if(target.closest?.('aside'))return ['global','objects']
  if(target.closest?.('#script'))return ['global','script']
  return ['global','editor']
 },
 onChange:()=>updateShortcutHint()
})
function updateShortcutHint(){
 $('time').parentElement.querySelector('small').textContent='Click for cursor · Shift-drag for fine intervals · '+(shortcutManager.binding('play')||'Unassigned')+' to play'
}
const shortcutDialog=document.createElement('dialog'),shortcutBody=document.createElement('div'),shortcutProfileSelect=document.createElement('select')
shortcutDialog.id='shortcutDialog';shortcutDialog.style.cssText='max-width:min(850px,95vw);max-height:85vh;overflow:auto;color:inherit;background:white'
const shortcutTitle=document.createElement('h2');shortcutTitle.textContent='Keyboard and mouse shortcuts'
const shortcutClose=document.createElement('button');shortcutClose.textContent='Close';shortcutClose.onclick=()=>{shortcutManager.cancel();shortcutDialog.close()}
for(const p of ['Praat','Modern'])shortcutProfileSelect.add(new Option(p,p))
shortcutProfileSelect.value=shortcutProfile
shortcutProfileSelect.onchange=()=>{shortcutProfile=shortcutProfileSelect.value;try{localStorage.praatStudioKeys=shortcutProfile}catch{};shortcutManager.cancel();updateShortcutHint()}
shortcutDialog.append(shortcutTitle,shortcutProfileSelect,shortcutBody,shortcutClose);document.body.append(shortcutDialog)
shortcutDialog.addEventListener('cancel',()=>shortcutManager.cancel())
const shortcutButton=document.createElement('button');shortcutButton.textContent='Shortcuts';shortcutButton.onclick=()=>{shortcutManager.show(shortcutBody);shortcutDialog.showModal()}
document.querySelector('header .row:last-child').append(shortcutButton)
shortcutManager.show(shortcutBody);updateShortcutHint()

$('example').onclick=demo
boot();list()
const recoveryInitialCode=$('code').value
localRecovery('studio',{
 empty:()=>{if(!objects.length)demo()},
 snapshot:()=>({
  pairs:objectPairs("id"),items:objects.map(({id,name,type,bytes})=>({id,name,type,bytes})),
  code:$('code').value,sound:sound?.id,grid:grid?.id,focus:focus?.id,
  selected:[...selected],view:{...view}
 }),
 restore:async state=>{
  const restored=new Map(),find=id=>restored.get(id)
  const current=$('code').value
  if(current!==recoveryInitialCode&&current!==state.code&&!confirm('Replace the current script with the recovered script?'))throw Error('Current script kept. Save it before retrying.')
  const count=objects.length
  try {
   for(const item of state.items)restored.set(item.id,await make(item.name,item.bytes))
  }catch(error){objects.splice(count);throw error}
  $('code').value=state.code||''
  for(const [g,s] of state.pairs||[])if(find(g)&&find(s)?.buffer)find(g).soundId=find(s).id
  if(find(state.sound))activate(find(state.sound))
  if(find(state.grid))activate(find(state.grid))
  focus=find(state.focus)||focus
  selected=new Set((state.selected||[]).map(id=>find(id)?.id).filter(Boolean))
  if(!selected.size&&focus)selected.add(focus.id)
  if(state.view)view={...state.view}
  list();updateView()
 }
})
})()
