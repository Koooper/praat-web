// A worker runs one Praat script at a time. Terminating it is the only way to
// interrupt synchronous WASM execution, so preserve the remaining queue.
function workerTaskLabel(script){
 const commands=script.split('\n').map(s=>s.trim()).filter(Boolean)
 if(commands.some(s=>/To Pitch/i.test(s))&&commands.some(s=>/To Intensity/i.test(s)))return 'Calculating sound overlays'
 if(commands.some(s=>/To Formant \(burg\)|To Formant \(robust\)/i.test(s)))return 'Calculating formants'
 if(commands.some(s=>/To Pitch|To Intensity/i.test(s)))return 'Calculating sound overlays'
 if(commands.some(s=>/Save as WAV file/i.test(s)))return 'Converting sound'
 if(commands.some(s=>/Save as text file/i.test(s)))return 'Converting object'
 if(commands.some(s=>/Save as binary file/i.test(s)))return 'Exporting object'
 if(commands.some(s=>/\bInfo\b|Get value at time|Get mean/i.test(s)))return 'Reading object measurements'
 return 'Running Praat script'
}
function workerElapsed(ms){
 const seconds=Math.max(0,Math.floor(ms/1000)),minutes=Math.floor(seconds/60)
 return minutes+':'+String(seconds%60).padStart(2,'0')
}
function workerJobText(state,id){
 if(state.active?.id===id){
  const elapsed=state.active.elapsed
  if(state.active.candidate){
   const [done,total,hz]=state.active.candidate
   return 'FastTrack · '+done+'/'+total+' scored · '+(done===total?'Preparing results':hz+' Hz')+' · '+workerElapsed(elapsed)+' elapsed'
  }
  return state.active.label+' · '+workerElapsed(elapsed)+' elapsed'+(elapsed>=15000?' · Still running, progress unavailable':'')
 }
 const index=state.queue.findIndex(job=>job.id===id)
 return index<0?'':('Waiting for engine · Queue position '+(index+1))
}
function createWorkerController({source,status,cancelButton,notify=()=>{},onRegistry=()=>{}}){
 let worker=null,phase='stopped',task=null,queue=[],sequence=0,started=0,sourceUrl=null
 const listeners=new Set()
 const snapshot=()=>({phase,active:task?{id:task.id,label:task.label,candidate:task.candidate,elapsed:Date.now()-started}:null,queue:queue.map(({id,label})=>({id,label})),startingElapsed:phase==='starting'?Date.now()-started:0})
 function update(){
  const state=snapshot()
  status.textContent=phase==='starting'?'Starting engine · '+workerElapsed(state.startingElapsed)+(queue.length?' · '+queue.length+' queued':''):phase==='stopped'?'Engine stopped':task?workerJobText(state,task.id)+(queue.length?' · '+queue.length+' queued':''):'WASM ready'
  status.title=queue.length?'Queued: '+queue.map(job=>job.label).join(', '):''
  cancelButton.hidden=phase==='ready'&&!task
  cancelButton.textContent=phase==='stopped'?'Retry engine':phase==='starting'?'Restart engine':'Stop task'
  for(const listener of listeners)listener(state)
 }
 function dispose(){
  if(worker){worker.onmessage=null;worker.onerror=null;worker.terminate();worker=null}
  if(sourceUrl){URL.revokeObjectURL(sourceUrl);sourceUrl=null}
 }
 function pump(){
  if(phase!=='ready'||task||!queue.length){update();return}
  task=queue.shift();started=Date.now()
  try{worker.postMessage(task.data)}catch(e){const failed=task;task=null;failed.reject(e);notify(e.message||String(e),true);pump();return}
  update()
 }
 function boot(){
  dispose();phase='starting';started=Date.now();update()
  try{
   sourceUrl=URL.createObjectURL(new Blob([source()],{type:'text/javascript'}))
   const current=worker=new Worker(sourceUrl)
   current.onmessage=({data})=>{
    if(worker!==current)return
    if(data.fatal){current.onerror({message:data.fatal});return}
    if(data.ready){
     if(sourceUrl){URL.revokeObjectURL(sourceUrl);sourceUrl=null}
     phase='ready';pump();onRegistry(data.registry);return
    }
    if(!task)return
    if(data.candidate){task.candidate=data.candidate;update();return}
    const completed=task;task=null
    if(data.error){const error=Error(data.error);completed.reject(error);notify(error.message,true)}
    else completed.resolve(data)
    pump()
   }
   current.onerror=e=>{
    if(worker!==current)return
    const error=Error(e.message||'The Praat engine stopped unexpectedly.')
    const wasStarting=phase==='starting';dispose();phase='stopped'
    if(task){task.reject(error);task=null}
    notify(error.message,true)
    if(wasStarting){for(const job of queue)job.reject(error);queue=[];update()}
    else boot()
   }
  }catch(e){
   dispose();phase='stopped';for(const job of queue)job.reject(e);queue=[];notify(e.message||String(e),true);update()
  }
 }
 function stopJob(id){
  if(task?.id===id){
   const stopped=task;task=null;dispose();stopped.reject(Error('Task cancelled.'))
   notify('Task cancelled. Restarting the Praat engine.');boot();return
  }
  const index=queue.findIndex(job=>job.id===id)
  if(index>=0){const [stopped]=queue.splice(index,1);stopped.reject(Error('Task cancelled.'));notify('Queued task cancelled.');update()}
 }
 cancelButton.onclick=()=>{if(task)stopJob(task.id);else if(phase!=='ready')boot()}
 // The timer only redraws while work is pending. WASM supplies no percentage.
 setInterval(()=>{if(phase==='starting'||task)update()},1000)
 return {
  start:boot,
  subscribe(listener){listeners.add(listener);listener(snapshot());return ()=>listeners.delete(listener)},
  run(script,load=[],inputs=load,collect=false,label=workerTaskLabel(script)){
   const id=++sequence
   const promise=new Promise((resolve,reject)=>{
    queue.push({id,label,resolve,reject,data:{script,load:load.map(o=>o.name),inputs:inputs.map(o=>[o.name,o.bytes]),collect}})
   })
   promise.jobId=id;promise.cancel=()=>stopJob(id)
   if(phase==='stopped')boot();else pump()
   return promise
  }
 }
}
