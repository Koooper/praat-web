function control(id,text,fn){const b=button(text,fn);b.id=id;return b}
const zoomBar=el('div'),bars=el('div')
zoomBar.id='zoomBar';bars.id='bars'
mount(bars,control('selectionPlay','',()=>play()),control('windowPlay','',()=>play(true)),control('duration','',()=>sound&&playPart(0,sound.duration)))
function labelTransport(b,label,name){b.textContent=label;b.title=name;b.setAttribute('aria-label',name);return b}
for(const [id,label,name] of [['all','All','Show entire sound'],['plus','Zoom in','Zoom in'],['minus','Zoom out','Zoom out'],['zoom','Zoom selection','Zoom to selection']])zoomBar.append(labelTransport($(id),label,name))
const backButton=labelTransport(control('bak','Back',back),'Back','Previous view')
mount(zoomBar,backButton,$('pan'),$('play'),$('visible'))
$('grid').after(bars,zoomBar)
$('visible').title='Play visible window'
const winMenu=()=>[...Object.keys(wins).map(id=>[wins[id].querySelector('strong').textContent,()=>bring(id)]),[],['Detach this window',()=>popout(front)],['Close',()=>closeWindow(front)]]
const help=[['Keyboard shortcuts...',()=>bring('prefs')],['Praat manual',()=>window.open('https://www.fon.hum.uva.nl/praat/manual/Intro.html','_blank','noopener')],['About Praat',()=>showInfo('About','Praat browser desktop\nPraat by Paul Boersma and David Weenink\nPraat 7.0.04beta1 (WASM) · GPL v3 or later')]]
const files=[['Read from file...',tap('open')],['Open Praat script...',tap('open')],['Open session...',tap('open')]]
const saveMenu=[['Save selected file...',tap('save')],['Save as text file...',tap('objExport')],['Save as binary file...',tap('objBinary')],[],['Save session...',tap('project')]]
const gridAct=a=>()=>window.gridKey(a)
const common={Window:winMenu,Help:help}
function newScript(){if(!$('code').value||confirm('Clear the current script to start a new one?')){$('code').value='';tab('script');$('code').focus()}}
bar('objects',{Praat:[['New Praat script',newScript],['Open Praat script...',tap('open')],['Script editor',()=>tab('script')],[],['Preferences: keyboard shortcuts...',()=>bring('prefs')],['Praat Picture',()=>bring('picture')],['Praat Info',()=>bring('info')]],New:[['Record mono Sound...',tap('rec')],['Recording settings…',tap('recordSettings')],['Create Sound from formula...',()=>synth('generate')],['Create example Sound',tap('example')],['Create TextGrid...',()=>{let d=Number(prompt('End time (s)','1'));if(d>0)importGrid('untitled.TextGrid',emptyGrid(d))}]],Open:files,Save:saveMenu,...common})
function timeMenu(){return [...bindings.slice(2,9).map(b=>[b[0],b[3],shortcutLabel(editorIds[bindings.indexOf(b)])]),[],['Get start of selection',()=>query(view.a)],['Get end of selection',()=>query(view.b)],['Get length of selection',()=>query(view.b-view.a)],['Select...',()=>{let a=prompt('Start time (s)',view.a);if(a==null)return;let b=prompt('End time (s)',view.b);if(b!=null&&Number.isFinite(+a)&&Number.isFinite(+b))select(+a,+b)}],['Move cursor to start of selection',()=>select(view.a,view.a)],['Move cursor to end of selection',()=>select(view.b,view.b)]]}
const settings=()=>{$('editor').querySelector('details').open=true;$('editor').querySelector('details').scrollIntoView({block:'nearest'})}
const audioMenu=()=>[...bindings.slice(0,2).map(b=>[b[0],b[3],shortcutLabel(editorIds[bindings.indexOf(b)])]),['Interrupt playing',stop,shortcutLabel('stop')]]
const layer=(id,kind)=>()=>[[$(id).checked?'✓ Show '+id:'Show '+id,toggle(id)],[id+' settings...',()=>setAnalysis(kind)],['Recalculate',tap('tracks')],['Measure selection',tap('measure')]]
bar('editor',{File:[['Draw visible sound...',()=>drawCurrent('editor')],['Create figure…',()=>{bring('picture');pictureDesk.figure(true)}],['Draw settings...',()=>tab('picture')],['Extract selected sound',tap('extract')],['Save editor object...',saveEditor],['Close',()=>closeWindow('editor')]],Edit:()=>[...['undo','redo','cut','copy','paste','silence','reverse'].map((cmd,i)=>[cmd[0].toUpperCase()+cmd.slice(1),()=>soundEdit(cmd),shortcutLabel(cmd)||'']),[],['Cut to new sound',tap('cut')],['Copy selection to Objects',tap('extract')],['Keyboard shortcuts...',()=>bring('prefs')]],Time:timeMenu,Play:audioMenu,Sound:[['Sound settings...',settings],['View & Edit Manipulation',()=>tab('synthesis')]],Spectrogram:()=>[[($('spect').checked?'✓ ':'')+'Show spectrogram',toggle('spect')],['Spectrogram settings...',settings],['View spectral slice',()=>tab('spectrum')],['To Spectrogram...',()=>setAnalysis('spectrogram')]],Pitch:layer('pitch','pitch'),Intensity:layer('intensity','intensity'),Formant:fastTrackMenu,Pulses:()=>[...layer('pulses','pulses')(),['Voice report',()=>setAnalysis('report')]],Interval:()=>[['Add boundary',gridAct('add'),shortcutLabel('gridAdd')],['Remove boundary',gridAct('delete'),shortcutLabel('gridDelete')],['Previous interval',gridAct('previous'),shortcutLabel('gridPrevious')],['Next interval',gridAct('next'),shortcutLabel('gridNext')],['IPA input',gridAct('ipa'),shortcutLabel('ipa')]],Tier:[['Add interval tier...',()=>$('grid').querySelector('[data-act=interval]').click()],['Add point tier...',()=>$('grid').querySelector('[data-act=point]').click()],['Annotation table...',()=>tab('annotation')]],...common})
bar('script',{File:[['New',newScript],['Open...',tap('open')],['Save as...',tap('saveScript')]],Run:()=>[['Run',tap('run'),shortcutLabel('runScript')],['Run selection',tap('runPart')]],...common})
bar('inspect',{File:saveMenu,Draw:[['Draw...',()=>drawCurrent('inspect')]],Query:[['Info',tap('objInfo')],['Inspect native fields',showDetails]],...common})
bar('spectrum',{Draw:[['Draw...',()=>drawCurrent('spectrum')]],...common})
bar('info',{File:[['Save as text file...',tap('saveInfo')]],Edit:[['Clear',()=>$('info').textContent='']],...common})
const desk=mount(el('div','row'),...['objects','picture','editor','script','info'].map(k=>button(k[0].toUpperCase()+k.slice(1),()=>bring(k))),button('Windows ▾',e=>menu(e.currentTarget,winMenu())),button('Keys',()=>bring('prefs')))
dock.prepend(desk)
$('open').textContent='Open…';$('rec').textContent='● Record';$('project').textContent='Save session…'
$('msg').textContent='Open a file or create a demo sound. Double-click an object to edit. Use ↗ to detach a window.'
$('grid').hidden=true
function arrange(){
 for(const w of Object.values(wins))placeWindow(w,w.offsetLeft,w.offsetTop)
}
new ResizeObserver(()=>{
 document.body.style.setProperty('--message-height',$('msg').offsetHeight+'px')
}).observe($('msg'))
arrange();window.addEventListener('resize',arrange)
bring('picture');bring('objects');boot();list();sync()


$('list').addEventListener('dblclick',e=>{if(e.target.closest('button'))editSelected()})


