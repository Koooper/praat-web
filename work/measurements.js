// Keep measurement metadata together with the exact input selection, even if the
// user advances to the next interval while the worker is still processing it.
const measurements=[]
let logRevision=0
const logColumns={
 sound:'Sound',grid:'TextGrid',tier:'Tier',label:'Label',mode:'Mode',start_s:'Start (s)',end_s:'End (s)',
 f0_Hz:'F0 (Hz)',intensity_dB:'Intensity (dB)',rms_Pa:'RMS (Pa)',f1_Hz:'F1 (Hz)',f2_Hz:'F2 (Hz)',f3_Hz:'F3 (Hz)',f4_Hz:'F4 (Hz)',
 method:'Formant method',ceiling_Hz:'Ceiling (Hz)',formants:'Formants',window_s:'Burg window (s)',
 pitch_floor_Hz:'Pitch floor (Hz)',pitch_ceiling_Hz:'Pitch ceiling (Hz)',pitch_step_s:'Pitch step (s)',
 ft_start_s:'FT start (s)',ft_end_s:'FT end (s)',ft_step_ms:'FT step (ms)',ft_coeff:'FT coefficients',
 ft_low_Hz:'FT low (Hz)',ft_high_Hz:'FT high (Hz)',ft_steps:'FT candidates',ft_heuristics:'FT heuristics'
}
const logKeys=Object.keys(logColumns)
function measurementButton(id,text,fn){
 const b=document.createElement('button')
 b.id=id;b.textContent=text;b.onclick=fn
 return b
}
const logOnly=measurementButton('logOnly','Log only',()=>measure(true))
logOnly.title='Add a measurement without opening Info'
const logReview=measurementButton('logReview','Measurements (0)',reviewMeasurements)
function audition(time){
 if(!sound)return
 stop()
 return play(false,[Math.max(0,time-.1),Math.min(sound.duration,time+.1)])
}
const listenStart=measurementButton('listenStart','Hear start',()=>audition(view.a))
const listenEnd=measurementButton('listenEnd','Hear end',()=>audition(view.b))
listenStart.title=listenEnd.title='Play 100 ms on either side without moving the selection'
const tools=document.createElement('div')
tools.className='row'
tools.append(logOnly,logReview,listenStart,listenEnd)
midpoint.after(tools)
measureMode()
function updateLog(){
 logRevision++
 logReview.textContent='Measurements ('+measurements.length+')'
 document.dispatchEvent(new Event('measurementschanged'))
}
function restoreLog(rows){
 if(!Array.isArray(rows))return
 for(const row of rows){
  if(!row||typeof row.sound!=='string'||!Number.isFinite(row.start_s)||!Number.isFinite(row.end_s))continue
  measurements.push(Object.fromEntries(logKeys.map(k=>[k,typeof row[k]==='string'||Number.isFinite(row[k])?row[k]:null])))
 }
 updateLog()
}
function exportLog(){
 function cell(value){
  if(value==null)return ''
  if(typeof value==='number')return String(value)
  const text=/^\s*[=+\-@]/.test(value)?"'"+value:value
  return '"'+text.replaceAll('"','""')+'"'
 }
 const csv=[logKeys.join(','),...measurements.map(row=>logKeys.map(k=>cell(row[k])).join(','))]
 download('Measurements.csv',new Blob(['\uFEFF',csv.join('\r\n')],{type:'text/csv;charset=utf-8'}))
}
function reviewMeasurements(){
 const doc=logReview.ownerDocument
 const node=(tag,text='')=>{const n=doc.createElement(tag);n.textContent=text;return n}
 const d=node('dialog')
 d.id='measurementLog';d.setAttribute('aria-label','Measurements')
 d.innerHTML='<style>#measurementLog{width:min(94vw,1120px);color:#161616;background:#f6f6f6;border:1px solid #425b77;padding:14px}#measurementLog .rows{max-height:58vh;overflow:auto;background:white;border:1px solid #bbb;margin:12px 0}#measurementLog table{border-collapse:collapse;font-variant-numeric:tabular-nums;white-space:nowrap;font-size:13px}#measurementLog :is(th,td){padding:6px;text-align:left;border-bottom:1px solid #ddd}#measurementLog th{position:sticky;top:0;background:#e7edf4}#measurementLog td.num{text-align:right}#measurementLog .row{justify-content:flex-end}</style>'
 d.append(node('h2','Measurements'),node('p','Newest first. CSV keeps full precision in measurement order. A blank cell means undefined or unavailable.'))
 const scroll=node('div'),table=node('table'),head=node('tr')
 scroll.className='rows';scroll.append(table)
 head.append(node('th','#'),...Object.values(logColumns).map(title=>node('th',title)))
 table.append(head)
 const bar=node('div'),undo=node('button','Remove last'),save=node('button','Export CSV'),close=node('button','Close')
 bar.className='row';bar.append(undo,save,close)
 function render(){
  table.replaceChildren(head)
  for(let i=measurements.length-1;i>=0;i--){
   const tr=node('tr');tr.append(node('td',i+1))
   for(const k of logKeys){
    const value=measurements[i][k],numeric=typeof value==='number'
    const td=node('td',numeric?String(+value.toPrecision(8)):value??'')
    if(numeric)td.className='num'
    tr.append(td)
   }
   table.append(tr)
  }
  if(!measurements.length)table.append(node('caption','Use Measure or Log only to add a row.'))
  undo.disabled=save.disabled=!measurements.length
 }
 undo.onclick=()=>{if(measurements.length&&confirm('Remove the most recent measurement?')){measurements.pop();updateLog()}}
 save.onclick=exportLog;close.onclick=()=>d.close()
 d.onclose=()=>{document.removeEventListener('measurementschanged',render);d.remove()}
 document.addEventListener('measurementschanged',render)
 render();d.append(scroll,bar);doc.body.append(d);d.showModal()
}
$('measure').onclick=()=>measure(false)
async function measure(quiet){
 if(!sound)return message('Select a sound first.')
 const {a,b}=view,point=a===b
 let ft=sound.fastTrack?.active?sound.fastTrack:null
 if(ft&&(a<ft.options.start||b>ft.options.end)){
  if(!confirm('Outside the FastTrack interval. Use standard Burg for this measurement only?'))return
  ft=null
 }
 const inputs=[sound]
 if(ft)inputs.push({name:'.fasttrack.Formant',bytes:ft.binary})
 const param=k=>Number($('analysis').querySelector('[data-k='+k+']').value)
 const floor=param('floor'),ceiling=param('ceiling'),step=param('step')
 const options=ft?.options,count=options?.count||3
 const row={sound:sound.name,grid:grid?.name,...(grid?window.gridContext(a,b):{}),
  mode:point?'Cursor':'Interval',start_s:a,end_s:b,pitch_floor_Hz:floor,pitch_ceiling_Hz:ceiling,pitch_step_s:step,
  method:ft?'FastTrack '+options.method:'Burg',ceiling_Hz:ft?.cutoff??param('maxform'),formants:options?.count??param('nform'),
  window_s:ft?null:param('window'),ft_start_s:options?.start,ft_end_s:options?.end,ft_step_ms:options?.step,
  ft_coeff:options?.coeff,ft_low_Hz:options?.low,ft_high_Hz:options?.high,ft_steps:options?.steps,
  ft_heuristics:options?Number(options.heuristics):null}
 const lines=['s = selected("Sound")']
 if(!point)lines.push('rms = Get root-mean-square: '+a+', '+b)
 lines.push('To Pitch: '+[step,floor,ceiling].join(', '),
  point?'p = Get value at time: '+a+', "Hertz", "Linear"':'p = Get mean: '+a+', '+b+', "Hertz"',
  'selectObject: s','To Intensity: '+floor+', 0, "yes"',
  point?'i = Get value at time: '+a+', "Cubic"':'i = Get mean: '+a+', '+b+', "energy"',
  'selectObject: s',ft?'Read from file: "/in/.fasttrack.Formant"':'To Formant (burg): 0, '+[row.formants,row.ceiling_Hz,row.window_s,50].join(', '),
  'writeInfoLine: p','appendInfoLine: i')
 if(!point)lines.push('appendInfoLine: rms')
 lines.push('for n from 1 to '+count,
  point?' f = Get value at time: n, '+a+', "Hertz", "Linear"':' f = Get mean: n, '+a+', '+b+', "Hertz"',
  ' appendInfoLine: f','endfor')
 const {info}=await runJob(lines.join('\n'),[sound],inputs,false,'Measuring '+row.sound)
 const values=info.trim().split(/\r?\n/).map(Number)
 const keys=['f0_Hz','intensity_dB',...(point?[]:['rms_Pa']),...['f1_Hz','f2_Hz','f3_Hz','f4_Hz'].slice(0,count)]
 if(values.length!==keys.length)throw Error('Incomplete measurement. Nothing logged.')
 const summary=[row.sound+' · '+row.mode+' · '+a.toFixed(4)+(point?'':'–'+b.toFixed(4))+' s',
  row.method+' · '+row.ceiling_Hz+' Hz',row.tier?row.tier+' · '+row.label:''].filter(Boolean)
 keys.forEach((k,i)=>{
  row[k]=Number.isFinite(values[i])?values[i]:null
  summary.push(logColumns[k]+'  '+(row[k]==null?'undefined':row[k].toFixed(k==='rms_Pa'?5:2)))
 })
 measurements.push(row);updateLog()
 message('Logged #'+measurements.length+' · '+summary[0]+' · '+row.method)
 if(!quiet)showInfo(point?'Cursor':'Interval means',summary.join('\n'))
}
