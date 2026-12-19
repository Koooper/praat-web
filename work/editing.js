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
 stop();o.revision=(o.revision||0)+1;o.tracks=null;o.request=(o.request||0)+1
 refreshSound();list();message('Sound updated in memory. Use Save to export a 16-bit WAV.')
}
function shortcuts(e){
 if(front!=='editor')return false
 if(grid&&e.ctrlKey&&e.code==='Space'){window.gridKey('ipa');return true}
 if(e.target.matches('input,textarea,select,[contenteditable]'))return false
 if(e.ctrlKey||e.metaKey){
  const key=e.key.toLowerCase(),cmd={x:'cut',c:'copy',v:'paste',z:e.shiftKey?'redo':'undo',y:'redo'}[key]
  if(cmd){if(grid&&['undo','redo'].includes(cmd))$('grid').querySelector('[data-act='+cmd+']').click();else soundEdit(cmd);return true}
 }
 if(grid&&e.altKey&&e.key.startsWith('Arrow'))return gridKey({ArrowLeft:'previous',ArrowRight:'next',ArrowUp:'up',ArrowDown:'down'}[e.key])
 return false
}
function addGridTier(type){
 const name=prompt('Tier name','words');if(!name)return
 const g=readTextGrid(emptyGrid(sound.duration));g.tiers[0].name=name
 addGrid(unique(stem(sound.name)+'.TextGrid'),writeTextGrid(g));bring('editor')
}
function saveEditor(){let o=grid||sound;if(o)download(o.name,new Blob([o.bytes]))}
function showDetails(){
 if(!focus)return
 const o=focus
 ctx.query(o,'Save as text file: "/out/data.txt"').then(r=>{
 if(focus!==o)return
 $('objText').hidden=false;$('objText').value=decode(r.files[0][1])
 }).catch(fail)
}
