const wins={},dock=document.querySelector('header'),buttons={},detached=new Map()
window.findDetached=id=>{for(let p of detached.values()){const n=p.document.getElementById(id);if(n)return n}}
let front,z=5,popup,profile='Praat',prevView,plotMode='editor'
try{profile=localStorage.praatKeys||profile}catch{}
document.title='Praat'
function el(tag,cls='',text=''){let n=document.createElement(tag);n.className=cls;n.textContent=text;return n}
function button(text,fn){let n=el('button','',text);n.onclick=fn;return n}
function mount(parent,...kids){parent.append(...kids);return parent}
function dismiss(restore=false){
 if(!popup)return
 const anchor=popup.opener
 popup.remove();popup=null
 anchor.setAttribute('aria-expanded','false')
 if(restore)anchor.focus({preventScroll:true})
}
function placeWindow(win,x,y){
 if(win.hidden||win.classList.contains('full')||win.ownerDocument!==document||innerWidth<800)return
 win.style.left=Math.max(0,Math.min(innerWidth-win.offsetWidth,x))+'px'
 win.style.top=Math.max(34,Math.min(innerHeight-60-win.offsetHeight,y))+'px'
}
function bring(id){
 if(front==='prefs'&&id!=='prefs')shortcutManager.cancel()
 let w=wins[id];if(!w)return
 wins[front]?.classList.remove('front');front=id;w.hidden=false;w.classList.add('front');w.style.zIndex=++z
 placeWindow(w,w.offsetLeft,w.offsetTop)
 detached.get(id)?.focus()
}
function closeWindow(id){if(detached.has(id))reattach(id);wins[id].hidden=true;const top=Object.keys(wins).filter(k=>!wins[k].hidden).sort((a,b)=>wins[b].style.zIndex-wins[a].style.zIndex)[0];if(top)bring(top)}
function reattach(id){
 let p=detached.get(id);if(!p)return
 detached.delete(id);document.body.append(wins[id]);p.onbeforeunload=null;p.close();bring(id)
}
function popout(id){
 let w=wins[id];if(detached.has(id))return reattach(id)
 let p=window.open('','_blank','popup,width='+w.offsetWidth+',height='+w.offsetHeight)
 if(!p)return message('Allow pop-up windows to detach this window.')
 let d=p.document;d.title=w.querySelector('strong').textContent
 for(const style of document.querySelectorAll('style'))d.head.append(style.cloneNode(true))
 d.body.className='detached';detached.set(id,p);d.body.append(w);shortcutManager.attach(d);d.addEventListener('pointerdown',outside,true)
 const back=button('Dock',()=>reattach(id));back.style.cssText='position:fixed;right:0;bottom:0;z-index:9000';d.body.append(back)
 p.onbeforeunload=()=>{detached.delete(id);document.body.append(w);bring(id)}
}
window.onpagehide=()=>{for(let id of detached.keys())reattach(id)}
function frame(id,title,x,y,w,h,...nodes){
 const win=wins[id]=el('div','win'),cap=el('div','cap'),menus=el('div','menus'),body=el('div','body')
 win.hidden=true;win.id=id+'Win';win.style.cssText='left:'+x+'px;top:'+y+'px;width:'+w+'px;height:'+h+'px'
 win.onpointerdown=()=>bring(id)
 const maximize=()=>{win.classList.toggle('full');placeWindow(win,win.offsetLeft,win.offsetTop)}
 mount(cap,el('i','','P'),el('strong','',title),button('↗',()=>popout(id)),button('–',()=>closeWindow(id)),button('□',maximize),button('×',()=>closeWindow(id)))
 cap.querySelector('button').title='Detach into a separate browser window'
 cap.ondblclick=e=>{if(!e.target.closest('button'))maximize()}
 cap.onpointerdown=e=>{
  if(innerWidth<800||e.target.closest('button')||win.classList.contains('full'))return
  let dx=e.clientX-win.offsetLeft,dy=e.clientY-win.offsetTop;cap.setPointerCapture(e.pointerId)
  cap.onpointermove=e=>placeWindow(win,e.clientX-dx,e.clientY-dy)
  cap.onlostpointercapture=()=>cap.onpointermove=null
 }
 mount(win,cap,menus,mount(body,...nodes));document.body.append(win);return body
}
const left=el('div'),actions=el('div');left.id='objLeft';actions.id='actions'
const tap=id=>()=>$(id).click(),toggle=id=>()=>{$(id).click();bring('editor')}
const objectsWidth=Math.min(555,Math.max(415,innerWidth*.43))
frame('objects','Praat Objects',10,46,objectsWidth,Math.min(630,innerHeight-86),left,actions)
mount(left,mount(el('div','spread'),el('span','','Objects:'),$('count')),restoreButton,$('list'),mount(el('div','row'),$('rename'),$('copy'),button('Info',()=>{$('objInfo').click()}),button('Inspect',()=>tab('inspect')),$('remove')),mount(el('div','row'),$('example'),$('newGrid'),button('View & Edit',()=>editSelected())))
const page=el('div')
frame('picture','Praat Picture',innerWidth<850?26:objectsWidth+24,49,Math.min(670,innerWidth-objectsWidth-34<390?650:innerWidth-objectsWidth-34),720,page)
frame('editor','Sound editor',Math.max(4,Math.min(110,innerWidth*.06)),72,Math.min(1160,innerWidth*.89),innerHeight-115,$('editor'))
frame('info','Praat Info',130,130,590,410,$('info').parentElement)
const titles={analysis:'Analyse Sound',inspect:'Object inspector',synthesis:'Manipulation editor',spectrum:'Spectrum editor',annotation:'TextGrid — Annotation table',script:'Praat script',export:'Draw visible sound',prefs:'Keyboard shortcuts'}
for(let [id,title] of Object.entries(titles)){
 const node=id==='prefs'?el('div'):$(id==='export'?'picture':id)
 node.hidden=false;frame(id,title,Math.max(5,Math.min(innerWidth*.15,innerWidth-850)),90,id==='prefs'?530:Math.min(970,innerWidth*.82),id==='analysis'?355:Math.min(720,innerHeight-130),node)
}
function chooseTab(id){
 if(id==='picture')id='export'
 if(id==='inspect')inspect()
 if(id==='export'&&sound)graph.figure()
 if(id==='annotation')refreshGrid()
 bring(id)
}
const pictureDesk=pictureUI(page,{...ctx,selectedObjects:()=>objects.filter(o=>selected.has(o.id))},()=>{
 const root=plotMode==='inspect'?($('extra').hidden?$('plot'):$('extra')):plotMode==='spectrum'?$('spectrum'):null
 if(root)return [...root.querySelectorAll('svg')].find(s=>s.querySelector('path,polyline,image,circle,rect'))||null
 if(!sound&&!grid)return null
 if(!sound)return $('grid').querySelector('svg')
 graph.figure();return $('preview').firstElementChild
})
function drawCurrent(mode){plotMode=mode;bring('picture');pictureDesk.draw()}
function editSelected(){
 const group=objects.filter(o=>selected.has(o.id)),s=group.find(o=>o.buffer),g=group.find(o=>o.type==='TextGrid')
 if(!s&&!g){if(focus)tab('inspect');else message('Select an object first.');return}
 if(g&&s){if(group.length!==2)return message('Select one Sound and one TextGrid to pair.',true);g.soundId=s.id;useGrid(g,s)}
 else if(g)useGrid(g)
 else {if(sound!==s)activate(s);grid=null}
 refreshGrid();sync();bring('editor')
}
function menu(anchor,items){
 dismiss();const d=anchor.ownerDocument,box=anchor.getBoundingClientRect()
 popup=el('div','pop');d.body.append(popup)
 popup.opener=anchor
 anchor.setAttribute('aria-expanded','true')
 for(let [label,fn,hint] of items){
  if(!label){popup.append(el('hr'));continue}
  const b=button(label,()=>{dismiss(true);fn()});if(hint)b.append(el('small','',hint));popup.append(b)
 }
 let x=box.left,y=box.bottom
 popup.style.left=Math.max(0,Math.min(x,d.defaultView.innerWidth-popup.offsetWidth-4))+'px'
 popup.style.top=Math.max(0,Math.min(y,d.defaultView.innerHeight-popup.offsetHeight-4))+'px'
 const entries=[...popup.querySelectorAll('button')]
 popup.onkeydown=e=>{
  if(e.key==='Tab'){dismiss(true);return}
  if(!['Escape','ArrowDown','ArrowUp','Home','End'].includes(e.key))return
  e.preventDefault();e.stopPropagation()
  if(e.key==='Escape')return dismiss(true)
  const next=entries.indexOf(d.activeElement)+(e.key==='ArrowUp'?-1:1)
  entries[e.key==='Home'?0:e.key==='End'?entries.length-1:(next+entries.length)%entries.length]?.focus()
 }
 entries[0]?.focus({preventScroll:true})
}
function outside(e){if(!popup?.contains(e.target))dismiss()}
document.addEventListener('pointerdown',outside,true)
function bar(id,groups){
 let m=wins[id].querySelector('.menus');m.replaceChildren()
 for(let [name,items] of Object.entries(groups))m.append(button(name,e=>menu(e.currentTarget,typeof items==='function'?items():items)))
}
function setAnalysis(kind){let c=$('analysis').querySelector('select');c.value=kind;c.dispatchEvent(new Event('change',{bubbles:true}));tab('analysis')}
function synth(name){tab('synthesis');$('synthesis').querySelector('[data-tab="'+name+'"]')?.click()}
function playPart(a,b){stop();select(a,b);play()}
function query(value){showInfo('Query',String(value))}
const prefs=wins.prefs.querySelector('.body>div')
const profileSelect=el('select');profileSelect.id='keyboardProfile'
for(let v of ['Praat','Modern'])profileSelect.add(new Option(v,v))
profileSelect.value=profile
const bindings=[
 ['Play or stop','Ctrl+Alt+Space','Space',()=>play()],['Play window','Ctrl+Alt+Shift+Space','Shift+Space',()=>play(true)],['Show all','Ctrl+Alt+A','Home',tap('all')],['Zoom in','Ctrl+Alt+I','Ctrl+Alt+=',tap('plus')],['Zoom out','Ctrl+Alt+O','Ctrl+Alt+-',tap('minus')],['Zoom to selection','Ctrl+Alt+N','Z',tap('zoom')],['Zoom back','Ctrl+Alt+B','Shift+Z',back],['Get cursor','Ctrl+Alt+C','C',()=>query((view.a+view.b)/2)],['Scroll page back','PageUp','PageUp',()=>scrollView(-1)],['Scroll page forward','PageDown','PageDown',()=>scrollView(1)],['Add boundary or point','Enter','Enter',()=>{if(grid)$('grid').querySelector('[data-act=add]').click()}],['Remove boundary or point','Shift+Enter','Delete',()=>{if(grid)$('grid').querySelector('[data-act=delete]').click()}],['Measure selection','Ctrl+Alt+M','M',tap('measure')],['Draw visible sound','Ctrl+Alt+P','Ctrl+Alt+P',()=>drawCurrent('editor')]]
function back(){if(prevView){const v=prevView;viewport(v.start,v.end-v.start)}}
function scrollView(k){let span=view.end-view.start;viewport(view.start+k*span*.8,span)}
const editorIds=['play','playWindow','all','zoomIn','zoomOut','zoomSelection','zoomBack','cursor','pageBack','pageForward','gridAdd','gridDelete','measure','draw']
const commands=bindings.map((b,i)=>({id:editorIds[i],label:b[0],scope:'editor',defaults:{Praat:b[1],Modern:b[2]},run:b[3],when:()=>!['gridAdd','gridDelete'].includes(editorIds[i])||!!grid}))
for(const [id,label,key,run,inText] of [
 ...['undo','redo','cut','copy','paste'].map((c,i)=>[c,c[0].toUpperCase()+c.slice(1),['Ctrl+Z','Ctrl+Y','Ctrl+X','Ctrl+C','Ctrl+V'][i],()=>{if(grid&&['undo','redo'].includes(c))$('grid').querySelector('[data-act='+c+']').click();else soundEdit(c)}]),
 ['redoShift','Redo (alternate)','Ctrl+Shift+Z',()=>{if(grid)$('grid').querySelector('[data-act=redo]').click();else soundEdit('redo')}],
 ['logOnly','Log measurement without Info','Ctrl+Alt+L',tap('logOnly'),true],
 ['gridPrevious','Previous interval','Shift+ArrowLeft',()=>gridKey('previous')],['gridNext','Next interval','Shift+ArrowRight',()=>gridKey('next')],
 ['gridUp','Previous tier','Shift+ArrowUp',()=>gridKey('up')],['gridDown','Next tier','Shift+ArrowDown',()=>gridKey('down')],
 ['ipa','IPA keyboard','Ctrl+Alt+K',()=>gridKey('ipa'),true]
])commands.push({id,label,scope:'editor',defaults:{Praat:key,Modern:key},run,inText,when:()=>!id.startsWith('grid')&&id!=='ipa'||!!grid})
for(const [id,label,scope,key,run,inText] of [
 ['open','Open files','objects','Ctrl+Alt+O',tap('open')],['selectAll','Select all objects','objects','Ctrl+Alt+A',()=>{selected=new Set(objects.map(o=>o.id));focus=focus||objects[0];list()}],
 ['editObject','View and edit','objects','Enter',editSelected],['removeObject','Remove objects','objects','Delete',tap('remove')],
 ['runScript','Run script','script','Ctrl+Alt+R',()=>execute(false),true],['pictureUndo','Undo picture edit','picture','Ctrl+Z',tap('picundo')],
 ['stop','Stop audio','global','Escape',()=>{stop();dismiss()},true],
 ['saveSession','Save session','global','Ctrl+Alt+Shift+S',tap('project')],['saveScript','Save script','script','Ctrl+Alt+S',tap('saveScript'),true]
])commands.push({id,label,scope,defaults:{Praat:key,Modern:key},run,inText})
commands.push({id:'openEditor',label:'Open files',scope:'editor',defaults:{Praat:'',Modern:'Ctrl+Alt+O'},run:tap('open')})
commands.push(
 {id:'fastTrack',label:'FastTrack formants',scope:'editor',when:()=>!!sound,run:()=>openFastTrack(sound)},
 {id:'figure',label:'Create figure',scope:'editor',when:()=>!!sound,run:()=>{bring('picture');pictureDesk.figure(true)}}
)
const shortcutManager=createShortcutManager(commands,{
 profile:()=>profile,
 scopes:(target,mouse)=>{
  let scope=front
  if(mouse){const win=target.closest?.('.win');if(!win)return [];scope=win.id.replace(/Win$/,'');if(scope==='prefs')return []}
  return ['global',scope]
 },
 onChange:()=>updateHints()
})
function shortcutLabel(id){return shortcutManager.binding(id)}
function updateHints(){
 $('time').parentElement.querySelector('small').textContent='Click for cursor · Shift-drag for fine intervals · '+(shortcutManager.binding('play')||'Unassigned')+' to play'
}
profileSelect.onchange=()=>{profile=profileSelect.value;try{localStorage.praatKeys=profile}catch{};updateHints();shortcutManager.cancel();message('Shortcut profile: '+profile)}
mount(prefs,el('p','','Shortcut profile'),profileSelect)
const shortcutSettings=el('div');prefs.append(shortcutSettings);shortcutManager.show(shortcutSettings)
updateHints()
function sync(){
 wins.editor.querySelector('strong').textContent=(grid?'TextGrid '+grid.name+'   ':'')+(sound?'Sound '+sound.name:'')+(sound?.fastTrack?.active&&$('formants').checked?'   ·   FastTrack '+sound.fastTrack.cutoff+' Hz':'')
 wins.inspect.querySelector('strong').textContent='Inspect — '+(focus?.type||'')+' '+(focus?.name||'')
 $('duration').textContent='Total duration '+(sound?.duration||view.end).toFixed(6)+' seconds'
 $('windowPlay').textContent='Visible part '+(view.end-view.start).toFixed(6)+' seconds'
 $('selectionPlay').textContent=view.b>view.a?'Selection '+(view.b-view.a).toFixed(6)+' seconds':'Cursor '+view.a.toFixed(6)+' seconds'
 $('selectionPlay').hidden=view.a===view.b
 for(let b of wins.editor.querySelectorAll('.menus button'))if(['Interval','Tier'].includes(b.textContent))b.hidden=!grid
 $('editor').querySelector('.spread small:last-child').title='Keyboard preferences are under Keys'
 actions.replaceChildren()
 const act=(t,f)=>actions.append(button(t,f)),sub=(t,items)=>act(t+'  ▸',e=>menu(e.currentTarget,items))
 if(!focus)return
 const chosen=objects.filter(o=>selected.has(o.id))
 const pair=chosen.length===2&&chosen.some(o=>o.buffer)&&chosen.some(o=>o.type==='TextGrid')
 if(nativeActions.length)act('Native commands…',()=>{
  const doc=actions.ownerDocument
  NativeRegistry.open(nativeActions,chosen,action=>{
   NativeForm.open(action,chosen,async (script,modify)=>{
    const r=await runJob(script,chosen,chosen,{native:true,includeInputs:modify},action.title)
    await result(action.title,r.info,r.files)
   },doc,jobFailure)
  },doc)
 })
 if(chosen.some(o=>pictureDesk.supports(o)))act("Create figure…",()=>{bring("picture");pictureDesk.figure()})
 if(chosen.some(o=>o.buffer||o.type==='TextGrid')){
  act(pair?'Pair & edit':'View & Edit',editSelected)
  if(chosen.some(o=>o.buffer)){
   if(!chosen.includes(sound))return
   act('Play',()=>play());actions.append(el('hr'))
   sub('Draw',[['Draw...',()=>drawCurrent('editor')],['Draw visible sound...',()=>tab('picture')]])
   sub('Query',[['Get total duration',()=>query(sound.duration)],['Get sampling frequency',()=>query(sound.buffer.sampleRate)],['Get number of samples',()=>query(sound.buffer.length)],['Get number of channels',()=>query(sound.buffer.numberOfChannels)],['Measure selection',tap('measure')]])
   sub('Modify',[['Reverse',tap('reverse')],['Set selection to zero',tap('silence')],['Extract part...',()=>{editSelected();$('editor').querySelector('details').open=true}]])
   actions.append(el('hr'))
   for(let [name,kinds] of [['Analyse periodicity',['pitch','pulses','harmonicity','voice','report']],['Analyse spectrum',['spectrum','spectrogram','ltas','cepstrum','powercepstrogram','cochleagram','mfcc']],['Analyse formants',['formant','lpc']]]){
    const choices=kinds.map(k=>['To '+$('analysis').querySelector('option[value="'+k+'"]').textContent+'...',()=>setAnalysis(k)])
    if(kinds.includes('formant'))choices.push(['FastTrack…',()=>{const sounds=chosen.filter(x=>x.buffer);if(sounds.length!==1)return message('Select one Sound for FastTrack.',true);openFastTrack(sounds[0])}])
    sub(name,choices)
   }
   act('To Intensity...',()=>setAnalysis('intensity'));act('To Manipulation...',()=>tab('synthesis'));act('To TextGrid...',()=>addGridTier())
   sub('Filter',[['Filter (pass Hann band)...',()=>synth('filter')],['Change gender...',()=>synth('voice')]])
   if(chosen.filter(o=>o.buffer).length>1)act('Concatenate',tap('combine'))
  }else{act('Annotation table',()=>tab('annotation'));act('Draw...',()=>drawCurrent('editor'))}
 }else{
  act('View & Edit',()=>tab('inspect'));act('Draw...',async()=>{await inspect();drawCurrent('inspect')})
  act('Query info',tap('objInfo'));act('Save as text file...',tap('objExport'))
 }
 act('Run script...',()=>tab('script'))
}

