const wins={},dock=document.querySelector('header'),buttons={},detached=new Map()
window.findDetached=id=>{for(let p of detached.values()){const n=p.document.getElementById(id);if(n)return n}}
let front,z=5,popup,profile='Praat',prevView,plotMode='editor'
try{profile=localStorage.praatKeys||profile}catch{}
document.title='Praat'
function el(tag,cls='',text=''){let n=document.createElement(tag);n.className=cls;n.textContent=text;return n}
function button(text,fn){let n=el('button','',text);n.onclick=fn;return n}
function mount(parent,...kids){parent.append(...kids);return parent}
function dismiss(){popup?.remove();popup=null}
function bring(id){
 let w=wins[id];if(!w)return
 wins[front]?.classList.remove('front');front=id;w.hidden=false;w.classList.add('front');w.style.zIndex=++z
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
 d.body.className='detached';detached.set(id,p);d.body.append(w);d.addEventListener('keydown',keys,true);d.addEventListener('pointerdown',outside,true)
 const back=button('Dock',()=>reattach(id));back.style.cssText='position:fixed;right:0;bottom:0;z-index:9000';d.body.append(back)
 p.onbeforeunload=()=>{detached.delete(id);document.body.append(w);bring(id)}
}
window.onpagehide=()=>{for(let id of detached.keys())reattach(id)}
function frame(id,title,x,y,w,h,...nodes){
 const win=wins[id]=el('div','win'),cap=el('div','cap'),menus=el('div','menus'),body=el('div','body')
 win.hidden=true;win.id=id+'Win';win.style.cssText='left:'+x+'px;top:'+y+'px;width:'+w+'px;height:'+h+'px'
 win.onpointerdown=()=>bring(id)
 const maximize=()=>win.classList.toggle('full')
 mount(cap,el('i','','P'),el('strong','',title),button('↗',()=>popout(id)),button('–',()=>closeWindow(id)),button('□',maximize),button('×',()=>closeWindow(id)))
 cap.querySelector('button').title='Detach into a separate browser window'
 cap.ondblclick=e=>{if(!e.target.closest('button'))maximize()}
 cap.onpointerdown=e=>{
  if(e.target.closest('button')||win.classList.contains('full'))return
  let dx=e.clientX-win.offsetLeft,dy=e.clientY-win.offsetTop;cap.setPointerCapture(e.pointerId)
  cap.onpointermove=e=>{win.style.left=Math.max(0,Math.min(innerWidth-125,e.clientX-dx))+'px';win.style.top=Math.max(34,Math.min(innerHeight-65,e.clientY-dy))+'px'}
  cap.onlostpointercapture=()=>cap.onpointermove=null
 }
 mount(win,cap,menus,mount(body,...nodes));document.body.append(win);return body
}
const left=el('div'),actions=el('div');left.id='objLeft';actions.id='actions'
const tap=id=>()=>$(id).click(),toggle=id=>()=>{$(id).click();bring('editor')}
const objectsWidth=Math.min(555,Math.max(415,innerWidth*.43))
frame('objects','Praat Objects',10,46,objectsWidth,Math.min(630,innerHeight-86),left,actions)
mount(left,mount(el('div','spread'),el('span','','Objects:'),$('count')),$('list'),mount(el('div','row'),$('rename'),$('copy'),button('Info',()=>{$('objInfo').click()}),button('Inspect',()=>tab('inspect')),$('remove')),mount(el('div','row'),$('example'),$('newGrid'),button('View & Edit',()=>editSelected())))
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
const pictureDesk=pictureUI(page,ctx,()=>{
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
 if(s&&sound!==s){stop();sound=s;view={start:0,end:s.duration,a:0,b:0};refreshSound()}
 grid=g||null
 if(g&&!s&&sound&&Math.abs(readTextGrid(g.text).xmax-sound.duration)>.001){sound=null;const m=readTextGrid(g.text);view={start:m.xmin||0,end:m.xmax,a:0,b:0};refreshSound()}
 refreshGrid();sync();bring('editor')
}
function menu(anchor,items){
 dismiss();const d=anchor.ownerDocument,box=anchor.getBoundingClientRect()
 popup=el('div','pop');d.body.append(popup)
 for(let [label,fn,hint] of items){
  if(!label){popup.append(el('hr'));continue}
  const b=button(label,()=>{dismiss();fn()});if(hint)b.append(el('small','',hint));popup.append(b)
 }
 let x=box.left,y=box.bottom
 popup.style.left=Math.max(0,Math.min(x,d.defaultView.innerWidth-popup.offsetWidth-4))+'px'
 popup.style.top=Math.max(0,Math.min(y,d.defaultView.innerHeight-popup.offsetHeight-4))+'px'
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
function updateHints(){$('time').parentElement.querySelector('small').textContent='Drag to select · '+(profile==='Modern'?'Space':'Tab')+' to play'}
updateHints()
const bindings=[
 ['Play or stop','Tab','Space',()=>play()],['Play window','Shift+Tab','Shift+Space',()=>play(true)],['Show all','Ctrl+A','Home',tap('all')],['Zoom in','Ctrl+I','Ctrl+=',tap('plus')],['Zoom out','Ctrl+O','Ctrl+-',tap('minus')],['Zoom to selection','Ctrl+N','Z',tap('zoom')],['Zoom back','Ctrl+B','Shift+Z',back],['Get cursor','F6','C',()=>query((view.a+view.b)/2)],['Scroll page back','PageUp','PageUp',()=>scrollView(-1)],['Scroll page forward','PageDown','PageDown',()=>scrollView(1)],['Add boundary or point','Enter','Enter',()=>{if(grid)$('grid').querySelector('[data-act=add]').click()}],['Remove boundary or point','Alt+Backspace','Delete',()=>{if(grid)$('grid').querySelector('[data-act=delete]').click()}],['Measure selection','F5','M',tap('measure')],['Draw visible sound','Ctrl+P','Ctrl+P',()=>drawCurrent('editor')]]
function back(){if(prevView){const v=prevView;viewport(v.start,v.end-v.start)}}
function scrollView(k){let span=view.end-view.start;viewport(view.start+k*span*.8,span)}
const table=el('table');table.id='shortcutTable'
for(let row of [['Editor command','Praat','Modern'],...bindings,['Cut / copy / paste','Ctrl+X / C / V','Ctrl+X / C / V'],['Undo / redo','Ctrl+Z / Y','Ctrl+Z / Y'],['Navigate tiers and intervals','Alt+arrows','Alt+arrows']])table.append(mount(el('tr'),...row.slice(0,3).map(v=>el('td','',v))))
mount(prefs,el('p','','Shortcut profile'),profileSelect,el('p','','In the editor, use the following shortcuts. Escape stops audio. Ctrl+Space toggles the IPA palette. Ctrl+R runs a script in its window. Some browser shortcuts may be reserved.'),table)
profileSelect.onchange=()=>{profile=profileSelect.value;updateHints();try{localStorage.praatKeys=profile}catch{};message('Keyboard profile: '+profile)}
function keys(e){
 if(e.defaultPrevented)return
 if(shortcuts(e)){e.preventDefault();e.stopImmediatePropagation();return}
 if(e.key==='Escape'){stop();dismiss();return}
 const ctrl=e.ctrlKey||e.metaKey
 if(front==='script'&&ctrl&&e.key.toLowerCase()==='r'){e.preventDefault();execute(false);return}
 if(e.target.matches('input,textarea,select,[contenteditable]'))return
 if(front==='objects'&&ctrl&&e.key.toLowerCase()==='o'){e.preventDefault();$('open').click();return}
 if(front==='objects'&&ctrl&&e.key.toLowerCase()==='a'){e.preventDefault();selected=new Set(objects.map(o=>o.id));focus=focus||objects[0];list();return}
 if(front==='objects'&&e.key==='Enter'){e.preventDefault();editSelected();return}
 if(front==='objects'&&e.key==='Delete'){e.preventDefault();$('remove').click();return}
 if(front==='picture'&&ctrl&&e.key.toLowerCase()==='z'){e.preventDefault();$('picundo').click();return}
 if(front!=='editor')return
 let k=(ctrl?'Ctrl+':'')+(e.altKey?'Alt+':'')+(e.shiftKey?'Shift+':'')+(e.key===' '?'Space':e.key.length===1?e.key.toUpperCase():e.key)
 let match=bindings.find(b=>b[profile==='Modern'?2:1]===k)
 if(k==='Ctrl++'||k==='Ctrl+Shift++')match=bindings[3]
 if(match){e.preventDefault();e.stopImmediatePropagation();match[3]()}
}
document.addEventListener('keydown',keys,true)
function sync(){
 wins.editor.querySelector('strong').textContent=(grid?'TextGrid '+grid.name+'   ':'')+(sound?'Sound '+sound.name:'')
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
 if(chosen.some(o=>o.buffer||o.type==='TextGrid')){
  act('View & Edit',editSelected)
  if(chosen.some(o=>o.buffer)){
   act('Play',()=>play());actions.append(el('hr'))
   sub('Draw',[['Draw...',()=>drawCurrent('editor')],['Draw visible sound...',()=>tab('picture')]])
   sub('Query',[['Get total duration',()=>query(sound.duration)],['Get sampling frequency',()=>query(sound.buffer.sampleRate)],['Get number of samples',()=>query(sound.buffer.length)],['Get number of channels',()=>query(sound.buffer.numberOfChannels)],['Measure selection',tap('measure')]])
   sub('Modify',[['Reverse',tap('reverse')],['Set selection to zero',tap('silence')],['Extract part...',()=>{editSelected();$('editor').querySelector('details').open=true}]])
   actions.append(el('hr'))
   for(let [name,kinds] of [['Analyse periodicity',['pitch','pulses','harmonicity','voice','report']],['Analyse spectrum',['spectrum','spectrogram','ltas','cepstrum','powercepstrogram','cochleagram','mfcc']],['Analyse formants',['formant','lpc']]]){
    sub(name,kinds.map(k=>['To '+$('analysis').querySelector('option[value="'+k+'"]').textContent+'...',()=>setAnalysis(k)]))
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

