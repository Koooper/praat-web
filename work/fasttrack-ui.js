function fastTrackMenu(){
 const ft=sound?.fastTrack
 return [...layer('formants','formant')(),[],['FastTrack…',()=>openFastTrack(sound)],
  ...(ft?[[ft.active?'Use standard Burg overlay':'Use FastTrack overlay',()=>{
   ft.active=!ft.active;$('formants').checked=true;graph.draw();sync()
  }],['FastTrack results…',()=>openFastTrack(sound,true)]]:[])]
}
function openFastTrack(o,results=false){
 if(!o)return message('Choose a Sound first.',true)
 const settingsKey='praatWeb.fastTrack.settings.v1'
 const doc=detached.get(front)?.document||document
 const d=doc.createElement('dialog')
 d.id='ftDialog'
 d.innerHTML=`<style>
 #ftDialog{width:min(475px,88vw);max-height:86vh;background:#f7f7f7;color:#171717;padding:18px;border:1px solid #777;box-shadow:0 8px 30px #0003;font:14px/1.4 system-ui}
 #ftDialog::backdrop{background:#15212c36}
 #ftDialog h2{font-size:19px;margin:0}#ftDialog p{margin:6px 0 12px}
 #ftDialog label{display:flex;flex-direction:column;gap:3px;min-width:0}
 #ftDialog :is(input,select){min-width:0;height:28px}
 #ftDialog .ftGrid{display:grid;grid-template-columns:1fr 1fr;gap:10px 14px}
 #ftDialog .ftActions{display:flex;justify-content:flex-end;gap:8px;margin-top:15px;flex-wrap:wrap}
 #ftDialog button{padding:5px 12px}#ftDialog .primary{background:#15518b;color:white}
 #ftDialog table{width:100%;border-collapse:collapse;text-align:right;font-variant-numeric:tabular-nums}
 #ftDialog th,#ftDialog td{padding:3px 8px;border-bottom:1px solid #ddd}
 #ftDialog tr.best{background:#dceee8;font-weight:bold}
 #ftDialog .ftError{color:#962018;white-space:pre-wrap}
 </style><h2>FastTrack</h2><p></p><div class="ftPanel"></div>`
 const panel=d.querySelector('.ftPanel')
 let pending=null
 d.querySelector('p').textContent=o.name
 doc.body.append(d)
 d.onclose=()=>{pending?.cancel();d.remove()}
 const range=o===sound&&view.b>view.a?[view.a,view.b]:null
 const revision=o.revision
 function show(ft){
  d.querySelector('p').textContent=ft.sourceName||o.name
  const {low,high,start,end,method,steps,step,count,coeff,heuristics}=ft.options
  panel.innerHTML=`<h2>${ft.cutoff} Hz · Best of ${steps}</h2>
   <p>${start.toFixed(4)}–${end.toFixed(4)} s · ${method} · F1–F${count} · ${step} ms · ${coeff} DCT coefficients · heuristics ${heuristics?'on':'off'}</p>
   <svg role="img" aria-label="Measured formants by time" viewBox="0 0 440 150" style="width:100%;background:white"></svg>
   <p>Measured frequencies in Hz. The Table and CSV also include predictions and bandwidths.</p>
   <details><summary>Compare ceilings · summed mean absolute error with penalties</summary><table><thead><tr><th>Candidate</th><th>Ceiling (Hz)</th><th>Score</th></tr></thead><tbody>${ft.scores.map(([hz,score],i)=>`<tr class="${hz===ft.cutoff?'best':''}"><td>${hz===ft.cutoff?'Winner · ':''}${i+1}</td><td>${hz}</td><td>${score}</td></tr>`).join('')}</tbody></table></details>
   <div class="ftActions"><button id="ftCsv">Save CSV</button><button id="ftAgain">Settings…</button><button id="ftView" class="primary">View in editor</button><button id="ftDone">Close</button></div>`
  const scale=Math.ceil(ft.rows.reduce((m,r)=>Math.max(m,...r.slice(1)),3000)/1000)*1000
  let svg=''
  for(let hz=0;hz<=scale;hz+=1000){
   const y=134-120*hz/scale
   svg+='<path d="M40 '+y+'h395" stroke="#ddd"/><text x="34" y="'+(y+4)+'" text-anchor="end" font-size="10">'+hz+'</text>'
  }
  for(const [t,...fs] of ft.rows)fs.forEach((f,i)=>{svg+='<circle cx="'+(40+395*(t-start)/(end-start)).toFixed(2)+'" cy="'+(134-120*f/scale).toFixed(2)+'" r="1.4" fill="'+['#a43018','#005baa','#0b7756','#8533a4'][i]+'"/>'})
  panel.querySelector('svg').innerHTML=svg
  panel.querySelector('#ftCsv').onclick=()=>download(ft.name+'.csv',new Blob([ft.csv],{type:'text/csv'}))
  panel.querySelector('#ftDone').onclick=()=>d.close()
  panel.querySelector('#ftAgain').onclick=()=>{d.close();openFastTrack(o)}
  panel.querySelector('#ftView').onclick=()=>{
   d.close();ft.active=true
   if(sound!==o)activate(o)
   $('formants').checked=true;view.start=start;view.end=end;select(start,end);updateView();bring('editor')
  }
 }
 if(results){show(o.fastTrack);d.showModal();return}
 const number=(label,key,value,min,max,step=1)=>`<label>${label}<input name="${key}" type="number" min="${min}" max="${max}" step="${step}" value="${value}" required></label>`
 panel.innerHTML=`<form><label>Analyse<select name="scope">${range?'<option value="selection">Selection · '+(range[1]-range[0]).toFixed(3)+' s</option>':''}<option value="all">Whole Sound · ${o.duration.toFixed(3)} s</option></select></label>
 <p>For best results, select one vowel. FastTrack fits each candidate separately and chooses the lowest score.</p>
 <div class="ftGrid">${number('Lowest ceiling (Hz)','low',4700,1000,30000)}${number('Highest ceiling (Hz)','high',7550,1000,30000)}
 ${number('Candidates','steps',20,2,48)}${number('DCT coefficients','coeff',5,1,12)}
 <label>Score<select name="count"><option value="3">F1–F3</option><option value="4">F1–F4</option></select></label>
 <label>Tracking method<select name="method"><option value="burg">Burg</option><option value="robust">Robust</option></select></label>
 ${number('Time step (ms)','step',2,0.5,20,0.5)}
 <label>Heuristics<select name="heuristics"><option value="1">FastTrack defaults</option><option value="0">Off</option></select></label></div>
  <p class="ftError" role="alert"></p>
 <div class="ftProgress" hidden><p class="ftStatus" aria-live="off"></p><button type="button" class="ftStop">Stop analysis</button></div>
 <small>FastTrack by Santiago Barreda · 2021</small>
 <div class="ftActions"><button type="button" id="ftDefaults">Reset defaults</button><button type="button" id="ftClose">Close</button><button class="primary" id="ftRun">Analyse</button></div></form>`
 const form=panel.querySelector('form'),runButton=form.querySelector('#ftRun')
 form.querySelector('#ftClose').onclick=()=>d.close()
 const defaults=form.querySelector('#ftDefaults')
 defaults.onclick=()=>{
  const scope=form.elements.scope.value
  form.reset()
  form.elements.scope.value=scope
  form.querySelector('.ftError').textContent=''
  try{localStorage.removeItem(settingsKey)}catch{}
 }
 let saved=o.fastTrack?.options
 if(!saved)try{saved=JSON.parse(localStorage.getItem(settingsKey))}catch{}
 for(const field of form.querySelectorAll('.ftGrid [name]')){
  const value=saved?.[field.name]
  if(value==null)continue
  const initial=field.value
  field.value=field.name==='heuristics'?+value:value
  if(!field.value||!field.validity.valid)field.value=initial
 }
 form.onsubmit=async e=>{
  e.preventDefault()
  const opts=Object.fromEntries(new FormData(form))
  const [start,end]=opts.scope==='selection'?range:[0,o.duration]
  delete opts.scope
  for(const key in opts)if(key!=='method')opts[key]=Number(opts[key])
  const {low,high,steps,step,count,coeff}=opts
  const error=form.querySelector('.ftError')
  if(high-low<steps-1)return error.textContent='Increase the upper ceiling so every candidate has a distinct frequency.'
  if(end-start<.05+(coeff+2)*step/1000)return error.textContent='Select a longer vowel or reduce the time step or coefficient count.'
  if((end-start)*1000/step*steps>300000)return error.textContent='For browser memory, select a shorter interval or reduce the candidate count.'
  const preferences=JSON.stringify(opts)
  Object.assign(opts,{start,end})
  defaults.disabled=true
  runButton.disabled=true;runButton.textContent='Analysing…';error.textContent=''
  const progress=form.querySelector('.ftProgress'),status=form.querySelector('.ftStatus')
  pending=runJob(fastTrackScript(opts),[o],undefined,false,'FastTrack formant analysis · '+steps+' candidates')
  progress.hidden=false
  form.querySelector('.ftStop').onclick=()=>pending?.cancel()
  const unsubscribe=engine.subscribe(state=>{status.textContent=workerJobText(state,pending?.jobId)||'Finishing analysis…'})
  try{
   const {info,files}=await pending
   if(!objects.includes(o)||o.revision!==revision)throw Error('Sound changed. Please analyse the new selection.')
   const [[cutoff],...scores]=info.trim().split(/\r?\n/).map(line=>line.trim().split(/\s+/).map(Number))
   const csv=new Map(files).get('tracks.csv')
   const [header,...data]=decode(csv).trim().split(/\r?\n/),columns=header.split(',')
   const indices=['time',...Array.from({length:count},(_,i)=>'f'+(i+1))].map(k=>columns.indexOf(k))
   const rows=data.map(line=>{const values=line.split(',');return indices.map(i=>Number(values[i]))}).filter(row=>row.every(Number.isFinite))
   if(!rows.length||!cutoff||scores.length!==steps)throw Error('No usable tracks. Check the selected interval and ceiling range.')
   const name=stem(o.name)+'_FastTrack_'+start.toFixed(4)+'-'+end.toFixed(4)+'s_'+opts.method+'_'+cutoff+'Hz'
   for(const [path,bytes] of files)if(path.startsWith('winner.'))await make(name+path.slice(6),bytes)
   o.fastTrack={binary:new Map(files).get('winner.Formant'),rows,csv,cutoff,scores,name,sourceName:o.name,options:opts,active:true}
   try{localStorage.setItem(settingsKey,preferences)}catch{}
   list();if(sound===o){$('formants').checked=true;graph.draw()}
   message('FastTrack · '+cutoff+' Hz · Formant and Table added.')
   show(o.fastTrack)
  }catch(err){error.textContent=err.message;defaults.disabled=false;runButton.disabled=false;runButton.textContent='Analyse'}
  finally{unsubscribe();pending=null;progress.hidden=true}
 }
 d.showModal()
}
