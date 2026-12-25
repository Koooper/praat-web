(function(){
const q=s=>'"'+String(s).replace(/"/g,'""')+'"';
function parse(text){
 let toks=[...text.matchAll(/"(?:[^"]|"")*"|<[^>]*>|[-+]?(?:\d+\.?\d*|\.\d+)(?:[eE][-+]?\d+)?/g)].map(m=>m[0]);
 const un=s=>s&&s[0]=='"'?s.slice(1,-1).replace(/""/g,'"'):s;
 if(/item\s*\[\d+\]\s*:/.test(text)){
  let head=text.split(/item\s*\[\d+\]\s*:/)[0], xmin=+(head.match(/xmin\s*=\s*([^\s]+)/)||[])[1], xmax=+(head.match(/xmax\s*=\s*([^\s]+)/)||[])[1];
  let tiers=text.split(/item\s*\[\d+\]\s*:/).slice(1).map(block=>{let type=un((block.match(/class\s*=\s*("(?:[^"]|"")*")/)||[])[1]), name=un((block.match(/name\s*=\s*("(?:[^"]|"")*")/)||[])[1])||''; let parts=block.split(/(?:intervals|points)\s*\[\d+\]\s*:/).slice(1);return {type:type==='TextTier'?'TextTier':'IntervalTier',name,items:parts.map(p=>{let get=k=>{let m=p.match(new RegExp('(?:^|\\n)\\s*'+k+'\\s*=\\s*("(?:[^"]|"")*"|[^\\s]+)'));return m?un(m[1]):''};return type==='TextTier'?{time:+get('number'),text:get('mark')}:{a:+get('xmin'),b:+get('xmax'),text:get('text')}})}});return {xmin,xmax,tiers};
 }
 // Short text format: skip the two header strings and read positional fields.
 let i=0; while(i<toks.length && un(toks[i])!=='TextGrid')i++; if(i===toks.length)throw Error('Not a TextGrid'); i++; let xmin=+toks[i++], xmax=+toks[i++]; if(toks[i]&&toks[i][0]==='<')i++; let n=+toks[i++],tiers=[]; if(!Number.isFinite(xmax)||!Number.isInteger(n)||n<0||n>10000)throw Error('Invalid TextGrid header');
 for(let k=0;k<n;k++){let type=un(toks[i++]),name=un(toks[i++]);i+=2;let count=+toks[i++],items=[];if(!['TextTier','IntervalTier'].includes(type)||!Number.isInteger(count)||count<0||count>100000)throw Error('Invalid tier');for(let j=0;j<count;j++)items.push(type==='TextTier'?{time:+toks[i++],text:un(toks[i++])}:{a:+toks[i++],b:+toks[i++],text:un(toks[i++])});tiers.push({type,name,items})}return {xmin,xmax,tiers};
}
function serialize(g,short=false){let out=short?['File type = "ooTextFile"','Object class = "TextGrid"','',g.xmin||0,g.xmax,'<exists>',g.tiers.length]:['File type = "ooTextFile"','Object class = "TextGrid"','','xmin = '+(g.xmin||0),'xmax = '+g.xmax,'tiers? <exists>','size = '+g.tiers.length,'item []:'];g.tiers.forEach((t,i)=>{if(short){out.push(q(t.type),q(t.name),g.xmin||0,g.xmax,t.items.length);t.items.forEach(x=>out.push(...(t.type==='TextTier'?[x.time,q(x.text)]:[x.a,x.b,q(x.text)])))}else{out.push('    item ['+(i+1)+']:','        class = '+q(t.type),'        name = '+q(t.name),'        xmin = '+(g.xmin||0),'        xmax = '+g.xmax,'        '+(t.type==='TextTier'?'points':'intervals')+': size = '+t.items.length);t.items.forEach((x,j)=>{out.push('        '+(t.type==='TextTier'?'points':'intervals')+' ['+(j+1)+']:');if(t.type==='TextTier')out.push('            number = '+x.time,'            mark = '+q(x.text));else out.push('            xmin = '+x.a,'            xmax = '+x.b,'            text = '+q(x.text))})}});return out.join('\n')+'\n'}
window.readTextGrid=parse; window.writeTextGrid=serialize;
window.emptyGrid=d=>serialize({xmax:Math.max(0.001,+d||1),tiers:[{type:'IntervalTier',name:'intervals',items:[{a:0,b:Math.max(0.001,+d||1),text:''}]}]});
window.gridUI=function(root,ctx){
 root.innerHTML=`<style>.tg{font:13px system-ui;color:#243c3a}.tg button,.tg select,.tg input{font:inherit;color:inherit;border:1px solid #b6c9c2;border-radius:5px;background:#fff;padding:5px}.tg button{cursor:pointer}.tg button:hover{background:#e2f3ed}.tg .bar{display:flex;gap:5px;flex-wrap:wrap;margin:7px 0}.tg svg{width:100%;height:var(--grid-height,65px);display:block;background:#fffdf5;border:1px solid #d7e3dc;touch-action:none}.tg svg .export-label{display:none}.tg svg .grid-label{display:inline;font-size:var(--grid-font,15px);transform-box:fill-box;transform-origin:center;transform:scaleY(var(--grid-text-y,1))}.tg .edit{display:flex;align-items:center;gap:6px;margin-top:7px}.tg .which{max-width:25%;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.tg button:disabled{opacity:.55;cursor:default}.tg .edit button{min-height:30px}.tg .edit{flex-wrap:wrap}.tg .edit input.label{flex-basis:140px}.tg .edit [data-act=prev],.tg .edit [data-act=next]{min-width:32px}.tg .edit input{flex:1;min-width:0}.tg .muted{color:#607b74}.tg label.upload{border:1px solid #b6c9c2;border-radius:5px;padding:5px;cursor:pointer;background:white}
 #editor{container-type:inline-size}
 @container (max-width:680px){
  #editor .tg>.edit{display:grid;grid-template-columns:34px 34px minmax(0,1fr) auto;gap:4px}
  #editor .tg>.edit .which{grid-column:1/4;max-width:100%}
  #editor .tg>.edit [data-act=add]{grid-column:4;grid-row:1}
  #editor .tg>.edit input.label{width:100%;box-sizing:border-box}
  #editor .tg>.edit button{min-height:34px}
 }
 </style><div class="tg"><div class="bar"><button data-act="new">New grid</button><label class="upload">Import<input type="file" accept=".TextGrid,.textgrid,.txt" hidden></label><button data-act="long">Export long</button><button data-act="short">Export short</button><button data-act="undo">Undo</button><button data-act="redo">Redo</button></div><div class="bar"><button data-act="interval">+ Interval tier</button><button data-act="point">+ Point tier</button><button data-act="rename">Rename tier</button><button data-act="removeTier">Remove tier</button><button data-act="delete">Delete left boundary / point</button><button data-act="zero" title="Move left boundary or point to the nearest zero crossing on channel 1">Snap to zero crossing</button></div><div class="muted status">Select an interval or point. Drag a boundary or point to move it.</div><svg role="img" aria-label="TextGrid tiers"></svg><div class="edit"><span class="which">Label</span><button data-act="prev" aria-label="Previous label" title="Previous label">‹</button><button data-act="next" aria-label="Next label" title="Next label">›</button><input class="label" aria-label="Selected interval or point label" title="Ctrl+Enter for next label, Ctrl+Shift+Enter for previous" placeholder="Select an interval or point"><button data-act="apply">Apply label</button><button data-act="add">Add boundary</button></div></div>`;
 const svg=root.querySelector('svg'), input=root.querySelector('.label'), status=root.querySelector('.status');let g=null,id=null,raw=null,ti=0,ii=0,undo=[],redo=[],drag=null;
 svg.setAttribute('preserveAspectRatio','none');
 const clone=x=>JSON.parse(JSON.stringify(x));const current=()=>g&&g.tiers[ti];const item=()=>current()&&current().items[ii];
 function save(){if(!g)return;let obj=ctx.grid();if(!obj)return;raw=serialize(g);ctx.addGrid(obj.name,raw)}
 function snapshot(){
  const {a,b}=ctx.view()
  return {g:clone(g),ti,ii,a,b}
 }
 function remember(before=snapshot()){
  undo.push(before)
  if(undo.length>100)undo.shift()
  redo=[]
 }
 function restore(from,to){
  if(!from.length)return
  typing=false
  to.push(snapshot())
  const state=from.pop()
  g=state.g;ti=state.ti;ii=state.ii
  save();selectTime(state.a,state.b);draw()
 }
 function change(fn){
  if(!g)return
  typing=false
  remember();fn();save();draw()
 }
 function selectTime(a,b,reveal=true){
  ctx.select(a,b,true)
  if(reveal)ctx.reveal?.(a,b)
 }
 function selectItem(reveal=true){
  const it=item()
  if(it)selectTime(it.time??it.a,it.time??it.b,reveal)
 }
 const measure=document.createElement('canvas').getContext('2d')
 const actionButton=action=>root.querySelector('[data-act='+action+']')
 let snapping=false
 function updateControls(){
  const t=current(),selected=item(),point=t?.type==='TextTier'
  const hasMark=!!selected&&(point||ii>0)
  input.disabled=!selected
  input.placeholder=selected?'Type a label':point?'Select or add a point':'Select one interval'
  actionButton('delete').disabled=!hasMark
  actionButton('zero').disabled=snapping||!hasMark||!ctx.sound()
  actionButton('apply').disabled=!selected
  actionButton('undo').disabled=!undo.length
  actionButton('redo').disabled=!redo.length
  actionButton('add').disabled=!t
  actionButton('add').textContent=point?'Add point':'Add boundary'
  actionButton('prev').disabled=!selected||ii===0
  actionButton('next').disabled=!selected||ii===t.items.length-1
  const which=root.querySelector('.which')
  which.textContent=t?t.name+(selected?' · '+(ii+1)+'/'+t.items.length:''):'Label'
  which.title=which.textContent
 }
 function draw(){
  if(g){
   ti=Math.max(0,Math.min(ti,g.tiers.length-1))
   ii=Math.min(ii,(current()?.items.length||0)-1)
  }
  updateControls()
  svg.replaceChildren()
  input.value=item()?.text||''
  if(!g){
   svg.setAttribute('viewBox','0 0 1000 65')
   status.textContent='Create or select a TextGrid to edit.'
   return
  }
  status.textContent='Drag a boundary or point to move it. In a label, Ctrl+Enter advances and Ctrl+Shift+Enter goes back.'
  const v=ctx.view(),x=s=>65+(s-v.start)/(v.end-v.start||1)*911
  const h=Math.max(65,g.tiers.length*64),width=svg.clientWidth||1000,sx=width/1000
  const height=Math.max(h*sx,Math.max(1,g.tiers.length)*46),sy=height/h
  svg.setAttribute('viewBox','0 0 1000 '+h)
  root.style.setProperty('--grid-height',height+'px')
  root.style.setProperty('--grid-font',14/sx+'px')
  root.style.setProperty('--grid-text-y',sx/sy)
  measure.font='14px system-ui'
  function fit(text,w){
   const available=w*sx-4
   if(measure.measureText(text).width<=available)return text
   if(measure.measureText('…').width>available)return ''
   const chars=Array.from(text)
   let lo=0,hi=chars.length
   while(lo+1<hi){
    const mid=Math.floor((lo+hi)/2)
    if(measure.measureText(chars.slice(0,mid).join('')+'…').width<=available)lo=mid
    else hi=mid
   }
   return chars.slice(0,lo).join('')+'…'
  }
  function el(tag,attrs,txt){
   const n=document.createElementNS(svg.namespaceURI,tag)
   for(const k in attrs)n.setAttribute(k,attrs[k])
   if(txt!==undefined)n.textContent=txt
   svg.appendChild(n)
   return n
  }
  function label(attrs,text,w,limit){
   // Exported SVGs have no editor stylesheet and use the original plot font.
   el('text',{...attrs,class:'export-label'},Array.from(text).slice(0,limit).join(''))
   const n=el('text',{...attrs,class:'grid-label',display:'none','aria-label':text,'dominant-baseline':'central'},fit(text,w))
   const title=document.createElementNS(svg.namespaceURI,'title')
   title.textContent=text
   n.append(title)
   return n
  }
  g.tiers.forEach((tier,k)=>{
   const y=k*64,point=tier.type==='TextTier'
   el('rect',{x:0,y,width:1000,height:64,fill:k===ti?'#ffffff':'#fffdf7',stroke:'#d6e6df'})
   const title=label({x:6,y:y+30,fill:'#345d53','font-size':14},tier.name,55,8)
   title.addEventListener('click',()=>chooseTier(k))
   const marks=[]
   tier.items.forEach((it,j)=>{
    const xx=x(point?it.time:it.a),active=k===ti&&j===ii
    if(!point){
     const left=Math.max(65,xx),right=Math.min(976,x(it.b))
     if(right>left){
      const rect=el('rect',{x:left,y:y+5,width:right-left,height:52,fill:active?'#ffff80':'transparent',stroke:'#777777'})
      rect.addEventListener('click',()=>choose(k,j,false))
      label({x:(left+right)/2,y:y+34,'text-anchor':'middle','font-size':15,fill:'#254a40','pointer-events':'none'},it.text,right-left,40)
     }
    }
    if((!point&&!j)||xx<65||xx>976)return
    if(point){
     const right=Math.min(976,x(tier.items[j+1]?.time??v.end))
     label({x:xx+4,y:y+25,'font-size':14,fill:'#254a40','pointer-events':'none'},it.text,right-xx-4,25)
    }
    marks.push({xx,j,active})
   })
   // Keep the middle of short intervals clickable even when marks are dense.
   marks.forEach(({xx,j,active},i)=>{
    const gap=Math.min(xx-(marks[i-1]?.xx??65),(marks[i+1]?.xx??976)-xx)
    const hit=Math.max(4,Math.min(44/sx,gap*.65))
    const coords={x1:xx,x2:xx,y1:y+3,y2:y+61}
    el('line',{...coords,stroke:'transparent','stroke-width':hit,cursor:'ew-resize'})
     .addEventListener('pointerdown',e=>startDrag(e,k,j))
    el('line',{...coords,stroke:point&&active?'#b96931':'#124abd','stroke-width':4,'pointer-events':'none'})
   })
  })
 }
 let lastWidth=0
 new ResizeObserver(()=>{
  if(svg.clientWidth!==lastWidth){lastWidth=svg.clientWidth;draw()}
 }).observe(svg)
 function startDrag(e,k,j){
  if(e.button!==0||drag)return
  e.preventDefault()
  choose(k,j,false)
  drag={before:snapshot(),pointer:e.pointerId}
  svg.setPointerCapture(e.pointerId)
 }
 svg.addEventListener('pointermove',e=>{
  if(drag?.pointer!==e.pointerId)return
  const v=ctx.view(), box=svg.getBoundingClientRect()
  const p=(e.clientX-box.left)/box.width*1000-65
  const time=v.start+p/911*(v.end-v.start)
  const t=current(),it=item()
  if(t.type==='TextTier'){
   const lo=ii?t.items[ii-1].time+0.000001:(g.xmin||0)
   const hi=ii<t.items.length-1?t.items[ii+1].time-0.000001:g.xmax
   it.time=Math.max(lo,Math.min(hi,time))
  }else{
   const prev=t.items[ii-1]
   prev.b=it.a=Math.max(prev.a+0.000001,Math.min(it.b-0.000001,time))
  }
  selectItem(false)
  draw()
 })
 function finishDrag(e){
  if(drag?.pointer!==e.pointerId)return
  const {before}=drag
  drag=null
  const old=before.g.tiers[ti].items[ii]
  if(old.time!==item().time||old.a!==item().a){
   remember(before);save();draw()
  }
 }
 for(const event of ['pointerup','pointercancel','lostpointercapture'])svg.addEventListener(event,finishDrag)

 function targetIndex(t){
  const {a,b}=ctx.view()
  if(a===b){
   const j=t.items.findIndex(x=>(x.time??x.a)===a)
   if(j>=0)return j
  }
  return ii
 }
 function removeMark(t){
  const j=targetIndex(t)
  if(t.type==='TextTier')change(()=>{t.items.splice(j,1);ii=Math.max(0,j-1)})
  else if(j>0)change(()=>{
   const left=t.items[j-1],right=t.items[j]
   left.b=right.b
   left.text+=right.text
   t.items.splice(j,1);ii=j-1
  })
  else return ctx.message('Select the interval to the right of the boundary to remove.')
  selectItem()
 }
 async function snap(t){
  const sound=ctx.sound(), revision=sound?.revision, text=raw
  if(!sound)return ctx.message('Open this TextGrid with a Sound first.')
  const j=targetIndex(t),point=t.type==='TextTier',mark=t.items[j]
  if(!point&&!j)return ctx.message('Select the interval to the right of the boundary to move.')
  snapping=true;updateControls()
  try{
   const r=await ctx.query(sound,'Get nearest zero crossing: 1, '+(mark.time??mark.a))
   if(sound!==ctx.sound()||revision!==sound.revision||t!==current()||raw!==text||drag||j!==targetIndex(t))return
   const at=parseFloat(r.info)
   const min=point?(t.items[j-1]?.time??g.xmin):t.items[j-1].a
   const max=point?(t.items[j+1]?.time??g.xmax):mark.b
   if(!(at>min&&at<max))return ctx.message('No usable zero crossing between adjacent marks.')
   if(at!==(mark.time??mark.a))change(()=>{
    ii=j
    if(point)mark.time=at
    else t.items[j-1].b=mark.a=at
   })
   ii=j;selectItem();draw()
  }catch(e){ctx.message(e.message,true)}
  finally{snapping=false;updateControls()}
 }
 root.addEventListener('click',e=>{let action=e.target.dataset.act;if(!action)return;if(action==='next'||action==='prev'){choose(ti,ii+(action==='next'?1:-1));input.select();return}if(action==='new'){let s=ctx.sound();if(!s){ctx.message('Select a sound first.');return}ctx.addGrid((s.name||'Sound')+' '+Date.now()+'.TextGrid',window.emptyGrid(s.duration));return}if(!g){ctx.message('Select a TextGrid first.');return}let t=current(),it=item(),v=ctx.view(),at=Math.max(g.xmin||0,Math.min(g.xmax,(v.a+v.b)/2));if(action==='undo')restore(undo,redo);else if(action==='redo')restore(redo,undo);else if(action==='long'||action==='short')ctx.download((ctx.grid()?.name||'grid').replace(/\.TextGrid$/i,'')+'.TextGrid',new Blob([serialize(g,action==='short')],{type:'text/plain;charset=utf-8'}));else if(action==='interval'||action==='point'){let name=prompt('Tier name',action==='point'?'points':'intervals');if(name!==null)change(()=>{g.tiers.push({name,type:action==='point'?'TextTier':'IntervalTier',items:action==='point'?[]:[{a:g.xmin||0,b:g.xmax,text:''}]});ti=g.tiers.length-1;ii=0})}else if(action==='rename'&&t){let n=prompt('Tier name',t.name);if(n!==null)change(()=>t.name=n)}else if(action==='removeTier'&&t){change(()=>{g.tiers.splice(ti,1);ti=Math.max(0,ti-1);ii=0})}else if(action==='apply'&&it){if(it.text!==input.value)change(()=>it.text=input.value);typing=false}else if(action==='add'&&t){if(t.type==='TextTier'){if(t.items.some(x=>Math.abs(x.time-at)<1e-6)){ctx.message('A point already exists here.');return}change(()=>{t.items.push({time:at,text:''});t.items.sort((a,b)=>a.time-b.time);ii=t.items.findIndex(x=>x.time===at)})}else{let j=t.items.findIndex(x=>at>x.a+1e-6&&at<x.b-1e-6);if(j<0){ctx.message('Place the cursor inside an interval.');return}change(()=>{let x=t.items[j];t.items.splice(j,1,{a:x.a,b:at,text:x.text},{a:at,b:x.b,text:''});ii=j+1})}if(e.isTrusted){input.focus({preventScroll:true});input.scrollIntoView({block:'nearest'})}}else if(action==='delete'&&t&&it)removeMark(t);else if(action==='zero'&&t&&it)snap(t)});
 input.addEventListener('keydown',e=>{
  if(e.isComposing||e.altKey)return
  if(e.ctrlKey||e.metaKey){
   if(e.key==='Enter'){
    e.preventDefault()
    const j=ii+(e.shiftKey?-1:1)
    if(current()?.items[j]){choose(ti,j);input.select()}
    else ctx.message(e.shiftKey?'First label on this tier.':'Last label on this tier.')
   }else if(['z','y'].includes(e.key.toLowerCase())){
    e.preventDefault()
    if(e.key.toLowerCase()==='y'||e.shiftKey)restore(redo,undo)
    else restore(undo,redo)
   }
  }else if(e.key==='Enter')input.parentElement.querySelector('[data-act=apply]').click()
 })
 root.querySelector('input[type=file]').addEventListener('change',async e=>{
  const f=e.target.files[0]
  if(!f)return
  try{
   const text=await f.text()
   parse(text)
   await ctx.importGrid(f.name,text)
  }catch(err){ctx.message('Could not import TextGrid: '+err.message)}
  e.target.value=''
 })
 const groups=[
  ['Plosives','p b t d ʈ ɖ c ɟ k ɡ q ɢ ʔ'],
  ['Nasals','m ɱ n ɳ ɲ ŋ ɴ'],
  ['Trills and taps','ʙ r ʀ ⱱ ɾ ɽ'],
  ['Fricatives','ɸ β f v θ ð s z ʃ ʒ ʂ ʐ ç ʝ x ɣ χ ʁ ħ ʕ h ɦ'],
  ['Laterals and approximants','ʋ ɹ ɻ j ɰ l ɭ ʎ ʟ ɬ ɮ w ɥ'],
  ['Other consonants','ɓ ɗ ʄ ɠ ʛ ʘ ǀ ǃ ǂ ǁ ɕ ʑ ɺ ɧ'],
  ['Close vowels','i y ɨ ʉ ɯ u'],
  ['Near-close vowels','ɪ ʏ ʊ'],
  ['Mid vowels','e ø ɘ ɵ ɤ o ə ɛ œ ɜ ɞ ʌ ɔ'],
  ['Open vowels','æ ɐ a ɶ ɑ ɒ'],
  ['Diacritics','̥ ̬ ʰ ̹ ̜ ̟ ̠ ̈ ̽ ̩ ̯ ˞ ̤ ̰ ̼ ʷ ʲ ˠ ˤ ̴ ̝ ̞ ̘ ̙ ̪ ̺ ̻ ̃ ⁿ ˡ ̚ ʼ'],
  ['Stress and tone','ˈ ˌ ː ˑ ̆ | ‖ . ‿ ˥ ˦ ˧ ˨ ˩ ˩˥ ˥˩ ꜛ ꜜ ́ ̀ ̂ ̌ ̄']
 ];
 const codes={"a`": "à", "a^": "â", "a~": "ã", "ao": "å", "a;": "ą", "c<": "č", "d<": "ď", "d-": "đ", "e`": "è", "e^": "ê", "e<": "ě", "e;": "ę", "g<": "ǧ", "i`": "ì", "i^": "î", "l/": "ł", "n~": "ñ", "n<": "ň", "o`": "ò", "o^": "ô", "o~": "õ", "o:": "ő", "r<": "ř", "s<": "š", "t<": "ť", "u`": "ù", "u^": "û", "u:": "ű", "uo": "ů", "z<": "ž", "z!": "ż", "A`": "À", "A^": "Â", "A~": "Ã", "Ao": "Å", "A;": "Ą", "C<": "Č", "D<": "Ď", "D-": "Đ", "E`": "È", "E^": "Ê", "E<": "Ě", "E;": "Ę", "G<": "Ǧ", "I`": "Ì", "I^": "Î", "L/": "Ł", "N~": "Ñ", "N<": "Ň", "O`": "Ò", "O^": "Ô", "O~": "Õ", "O:": "Ő", "R<": "Ř", "S<": "Š", "T<": "Ť", "U`": "Ù", "U^": "Û", "U:": "Ű", "Uo": "Ů", "Z<": "Ž", "Z!": "Ż", "ss": "ß", "ae": "æ", "o/": "ø", "c,": "ç", "s,": "ş", "t,": "ţ", "th": "þ", "Ae": "Æ", "O/": "Ø", "C,": "Ç", "S,": "Ş", "T,": "Ţ", "Th": "Þ", "al": "α", "be": "β", "ga": "γ", "de": "δ", "ep": "ε", "ze": "ζ", "et": "η", "te": "θ", "t2": "ϑ", "io": "ι", "ka": "κ", "la": "λ", "mu": "μ", "nu": "ν", "xi": "ξ", "on": "ο", "pi": "π", "ro": "ρ", "si": "σ", "s2": "ς", "ta": "τ", "up": "υ", "fi": "φ", "f2": "ϕ", "ci": "χ", "ps": "ψ", "om": "ω", "o2": "ϖ", "Al": "Α", "Be": "Β", "Ga": "Γ", "De": "Δ", "Ep": "Ε", "Ze": "Ζ", "Et": "Η", "Te": "Θ", "Io": "Ι", "Ka": "Κ", "La": "Λ", "Mu": "Μ", "Nu": "Ν", "Xi": "Ξ", "On": "Ο", "Pi": "Π", "Ro": "Ρ", "Si": "Σ", "Ta": "Τ", "Up": "Υ", "Fi": "Φ", "Ci": "Χ", "Ps": "Ψ", "Om": "Ω", "xx": "×", ":-": "÷", "fd": "ƒ", "dh": "ð", "h-": "ħ", "oe": "œ", "at": "ɐ", "as": "ɑ", "ay": "ɒ", "ab": "ɒ", "b^": "ɓ", "bc": "ʙ", "ct": "ɔ", "cc": "ɕ", "d.": "ɖ", "d^": "ɗ", "e-": "ɘ", "sw": "ə", "sr": "ɚ", "ef": "ɛ", "er": "ɜ", "kb": "ɞ", "j-": "ɟ", "g^": "ɠ", "gs": "ɡ", "gc": "ɢ", "gf": "ɣ", "rh": "ɤ", "G^": "ʛ", "ht": "ɥ", "h^": "ɦ", "hj": "ɧ", "hc": "ʜ", "i-": "ɨ", "ic": "ɪ", "l~": "ɫ", "l-": "ɬ", "l.": "ɭ", "lz": "ɮ", "lc": "ʟ", "mt": "ɯ", "ml": "ɰ", "mj": "ɱ", "ng": "ŋ", "nj": "ɲ", "n.": "ɳ", "nc": "ɴ", "o-": "ɵ", "Oe": "ɶ", "|1": "ǀ", "|2": "ǁ", "|-": "ǂ", "ff": "ɸ", "rt": "ɹ", "rl": "ɺ", "r.": "ɻ", "f.": "ɽ", "fh": "ɾ", "rc": "ʀ", "ri": "ʁ", "s.": "ʂ", "sh": "ʃ", "j^": "ʄ", "t.": "ʈ", "u-": "ʉ", "hs": "ʊ", "vs": "ʋ", "vt": "ʌ", "wt": "ʍ", "yt": "ʎ", "yc": "ʏ", "z.": "ʐ", "zc": "ʑ", "zh": "ʒ", "?g": "ʔ", "9e": "ʕ", "O.": "ʘ", "?-": "ʡ", "9-": "ʢ", ":f": "ː", ".f": "ˑ", "hr": "˞", "`^": "̀", "``": "̏", "^^": "̂", "~^": "̃", "//": "̸", "-/": "̶", "~/": "̴", "-^": "̄", ":^": "̈", "0^": "̊", "v^": "̌", "N^": "̆", "cn": "̚", "cv": "̜", "T^": "̝", "Tv": "̞", "T(": "̘", "T)": "̙", "+v": "̟", ":v": "̤", "0v": "̥", "vv": "̬", "|v": "̩", "Nv": "̪", "Uv": "̺", "Dv": "̻", "nv": "̯", "~v": "̰", "-v": "̠", ".v": "̣", "~<": "̴", "3v": "̹", "li": "͡", "LI": "͜", "mv": "̼", "wv": "̫", "bf": "β", "tf": "θ", "cf": "χ", "^h": "ʰ", "^H": "ʱ", "^j": "ʲ", "^w": "ʷ", "^Y": "ᶣ", "^y": "ʸ", "^?": "ˀ", "^9": "ˁ", "^l": "ˡ", "^s": "ˢ", "^g": "ˠ", "^M": "ᵚ", "^G": "ᶭ", "^x": "ˣ", "^f": "ᶠ", "^m": "ᵐ", "^N": "ᵑ", "id": "ɿ", "ir": "ʅ", "-4": "˦", "-3": "˧", "-2": "˨", "ts": "ʦ", "tS": "ʧ", "dz": "ʣ", "dZ": "ʤ", "ap": "ʼ", "x^": "̽"};
 const symbolNames={}; Object.assign(symbolNames,{"ɕ": "latin small letter c with curl", "̂": "combining circumflex accent", "ɦ": "latin small letter h with hook", "̺": "combining inverted bridge below", "χ": "greek small letter chi", "ʼ": "modifier letter apostrophe", "ʈ": "latin small letter t with retroflex hook", "ʄ": "latin small letter dotless j with stroke and hook", "̞": "combining down tack below", "ħ": "latin small letter h with stroke", "ˌ": "modifier letter low vertical line", "̌": "combining caron", "ɶ": "latin letter small capital oe", "ʔ": "latin letter glottal stop", "ʰ": "modifier letter small h", "̘": "combining left tack below", "‖": "double vertical line", "ˤ": "modifier letter small reversed glottal stop", "ː": "modifier letter triangular colon", "̈": "combining diaeresis", "̴": "combining tilde overlay", "ɟ": "latin small letter dotless j with stroke", "ʃ": "latin small letter esh", "ʋ": "latin small letter v with hook", "̬": "combining caron below", "ꜛ": "modifier letter raised up arrow", "ə": "latin small letter schwa", "ɵ": "latin small letter barred o", "ɨ": "latin small letter i with stroke", "˦": "modifier letter high tone bar", "˧": "modifier letter mid tone bar", "ʟ": "latin letter small capital l", "̻": "combining square below", "̤": "combining diaeresis below", "ǁ": "latin letter lateral click", "ʙ": "latin letter small capital b", "ð": "latin small letter eth", "ɑ": "latin small letter alpha", "ɘ": "latin small letter reversed e", "ɭ": "latin small letter l with retroflex hook", "ⱱ": "latin small letter v with right hook", "œ": "latin small ligature oe", "̜": "combining left half ring below", "ɪ": "latin letter small capital i", "ɔ": "latin small letter open o", "ɹ": "latin small letter turned r", "ʛ": "latin letter small capital g with hook", "ɾ": "latin small letter r with fishhook", "β": "greek small letter beta", "ɐ": "latin small letter turned a", "ɳ": "latin small letter n with retroflex hook", "ʷ": "modifier letter small w", "ʐ": "latin small letter z with retroflex hook", "ɴ": "latin letter small capital n", "ʎ": "latin small letter turned y", "ˡ": "modifier letter small l", "ɛ": "latin small letter open e", "ʊ": "latin small letter upsilon", "ʉ": "latin small letter u bar", "ⁿ": "superscript latin small letter n", "̟": "combining plus sign below", "ǂ": "latin letter alveolar click", "ʘ": "latin letter bilabial click", "ʏ": "latin letter small capital y", "æ": "latin small letter ae", "ɲ": "latin small letter n with left hook", "˨": "modifier letter low tone bar", "ɞ": "latin small letter closed reversed open e", "̥": "combining ring below", "ɸ": "latin small letter phi", "ɺ": "latin small letter turned r with long leg", "̼": "combining seagull below", "ʲ": "modifier letter small j", "ʁ": "latin letter small capital inverted r", "̙": "combining right tack below", "ʀ": "latin letter small capital r", "‿": "undertie", "ɒ": "latin small letter turned alpha", "ɡ": "latin small letter script g", "̄": "combining macron", "ɖ": "latin small letter d with tail", "́": "combining acute accent", "ɠ": "latin small letter g with hook", "ʂ": "latin small letter s with hook", "ɤ": "latin small letter rams horn", "ɬ": "latin small letter l with belt", "ꜜ": "modifier letter raised down arrow", "˞": "modifier letter rhotic hook", "ʒ": "latin small letter ezh", "ɢ": "latin letter small capital g", "ǀ": "latin letter dental click", "ɮ": "latin small letter lezh", "ˑ": "modifier letter half triangular colon", "ŋ": "latin small letter eng", "ǃ": "latin letter retroflex click", "̚": "combining left angle above", "ç": "latin small letter c with cedilla", "ɣ": "latin small letter gamma", "ʝ": "latin small letter j with crossed-tail", "̩": "combining vertical line below", "ɱ": "latin small letter m with hook", "̝": "combining up tack below", "ˈ": "modifier letter vertical line", "̯": "combining inverted breve below", "˩": "modifier letter extra-low tone bar", "̆": "combining breve", "̰": "combining tilde below", "ɜ": "latin small letter reversed open e", "θ": "greek small letter theta", "ɧ": "latin small letter heng with hook", "ʑ": "latin small letter z with curl", "ɥ": "latin small letter turned h", "̪": "combining bridge below", "ʌ": "latin small letter turned v", "̠": "combining minus sign below", "ˠ": "modifier letter small gamma", "̀": "combining grave accent", "ɽ": "latin small letter r with tail", "̃": "combining tilde", "ɯ": "latin small letter turned m", "̽": "combining x above", "˥": "modifier letter extra-high tone bar", "ɓ": "latin small letter b with hook", "ø": "latin small letter o with stroke", "ʕ": "latin letter pharyngeal voiced fricative", "ɻ": "latin small letter turned r with hook", "ɗ": "latin small letter d with hook", "̹": "combining right half ring below", "ɰ": "latin small letter turned m with long leg"});
 const palette=document.createElement('details');
 palette.className='ipa-palette';
 palette.innerHTML='<summary>IPA keyboard <small>Ctrl + Space</small></summary><div class="ipa-tools"><input class="ipa-search" placeholder="Search symbols or names" aria-label="Search IPA symbols"><button type="button" class="ipa-close">Close</button></div><div class="ipa-groups"></div><small>Type a backslash and two characters for a Praat symbol.</small>';
 root.querySelector('.tg').appendChild(palette);
 const style=document.createElement('style');
 style.textContent='.tg .ipa-palette{margin-top:10px;border:1px solid #b6c9c2;border-radius:7px;padding:8px;background:#f8fcfa}.tg .ipa-palette summary{cursor:pointer;font-weight:600}.tg .ipa-palette small{color:#607b74;font-weight:400}.tg .ipa-tools{display:flex;gap:6px;margin:8px 0}.tg .ipa-search{flex:1}.tg .ipa-row{display:flex;align-items:baseline;flex-wrap:wrap;gap:4px;margin:5px 0}.tg .ipa-name{min-width:145px;color:#42665a;font-size:12px}.tg .ipa-key{min-width:32px;font-size:19px;line-height:1.3}.tg .ipa-key:focus-visible{outline:2px solid #124abd}';
 root.appendChild(style);
 const search=palette.querySelector('.ipa-search'), holder=palette.querySelector('.ipa-groups');
 let recent=[];
 function insert(s,start=input.selectionStart,end=input.selectionEnd){
  if(input.disabled)return
  input.focus();input.setRangeText(s,start,end,'end');
  input.dispatchEvent(new Event('input',{bubbles:true}));
  recent=[s,...recent.filter(x=>x!==s)].slice(0,12);renderPalette();
 }
 function renderPalette(){
  holder.replaceChildren();
  const query=search.value.trim().toLowerCase();
  for(const [name,syms] of [...(recent.length?[['Recent',recent.join(' ')]]:[]),...groups]){
   let keys=syms.split(' ').filter(s=>!query||name.toLowerCase().includes(query)||symbolNames[s]?.includes(query)||s.includes(query)||Object.entries(codes).some(([k,v])=>v===s&&k.includes(query))||('u+'+s.codePointAt(0).toString(16)).includes(query));
   if(!keys.length)continue;
   const row=document.createElement('div');row.className='ipa-row';
   const label=document.createElement('span');label.className='ipa-name';label.textContent=name;row.appendChild(label);
   for(const s of keys){let b=document.createElement('button');b.type='button';b.className='ipa-key';b.textContent=/^\p{M}/u.test(s)?'◌'+s:s;let code=Object.entries(codes).find(([,v])=>v===s)?.[0];b.title=(symbolNames[s]||s)+' · U+'+s.codePointAt(0).toString(16).toUpperCase()+(code?' · \\'+code:'');b.setAttribute('aria-label',s);b.addEventListener('mousedown',e=>e.preventDefault());b.addEventListener('click',()=>insert(s));row.appendChild(b)}
   holder.appendChild(row);
  }
 }
 search.addEventListener('input',renderPalette);
 palette.querySelector('.ipa-close').onclick=()=>{palette.open=false;input.focus()};
 renderPalette();
 input.addEventListener('input',()=>{
  if(input.selectionStart!==input.selectionEnd)return;
  let pos=input.selectionStart, prefix=input.value.slice(0,pos);
  let m=prefix.match(/\\([^\s\\]{2})$/);
  if(m&&Object.hasOwn(codes,m[1])){
   let s=codes[m[1]];input.setRangeText(s,pos-3,pos,'end');
   recent=[s,...recent.filter(x=>x!==s)].slice(0,12);renderPalette();
  }
 });
 let typing=false;
 input.addEventListener('input',()=>{
  const it=item();if(!it||it.text===input.value)return;
  if(!typing){remember();typing=true}
  const a=input.selectionStart,b=input.selectionEnd;
  it.text=input.value;save();draw();input.setSelectionRange(a,b);
 });
 input.addEventListener('blur',()=>{typing=false});
 function togglePalette(){palette.open=!palette.open;if(palette.open){input.focus();palette.scrollIntoView({block:'nearest'})}else if(document.activeElement===search)input.focus()}
 function choose(k,j,reveal=true){
  if(!g?.tiers[k])return false
  typing=false
  ti=k;ii=Math.max(0,Math.min(j,(current().items.length||1)-1))
  selectItem(reveal)
  draw();return true
 }
 function chooseTier(k){
  const t=g?.tiers[k]
  if(!t)return false
  const time=ctx.view().a
  let j=0
  if(t.type==='TextTier'){
   for(let n=1;n<t.items.length;n++)
    if(Math.abs(t.items[n].time-time)<Math.abs(t.items[j].time-time))j=n
  }else{
   j=t.items.findIndex(it=>it.b>time)
   if(j<0)j=t.items.length-1
  }
  return choose(k,j)
 }
 window.gridChoose=choose
 window.gridContext=(a,b=a)=>{
  const tier=current(),empty={tier:'',label:''}
  if(!tier||!Number.isFinite(a)||!Number.isFinite(b)||b<a)return empty
  // At shared boundaries the cursor belongs to the interval on the right.
  const match=tier.items[matchingIndex(tier,a,b)]
  return match?{tier:tier.name,label:match.text}:empty
 }
 window.gridSetLabel=(k,j,text)=>{
  if(!g?.tiers[k]?.items[j])return
  choose(k,j,false)
  if(item().text!==text)change(()=>{item().text=text})
 }
 window.gridKey=function(action){
  if(action==='ipa'){togglePalette();return true}
  if(!g)return false;
  if(action==='add'||action==='enter'||action==='boundary'){root.querySelector('[data-act=add]').click();return true}
  if(action==='delete'){root.querySelector('[data-act=delete]').click();return true}
  if(action==='previous'||action==='prev')return choose(ti,ii-1);
  if(action==='next')return choose(ti,ii+1);
  if(action==='up')return chooseTier(ti-1);
  if(action==='down')return chooseTier(ti+1);
  if(action==='apply'){input.parentElement.querySelector('[data-act=apply]').click();return true}
  return false;
 };
 // A waveform selection changes the edit target without selecting an entire tier item.
 function matchingIndex(t,a,b){
  if(!t)return -1
  return t.type==='TextTier'
   ? t.items.findIndex(x=>a===b&&a===x.time)
   : t.items.findIndex(x=>a>=x.a&&b<=x.b&&(a<x.b||a===g.xmax))
 }
 refresh.followSelection=()=>{
  if(!g||drag)return
  const {a,b}=ctx.view(),next=matchingIndex(current(),a,b)
  if(next===ii)return
  typing=false
  ii=next
  draw()
 }
 return refresh
 function refresh(){let obj=ctx.grid();if(!obj){g=null;id=null;raw=null;drag=null;typing=false;undo=[];redo=[];draw();return}if(obj.id!==id||obj.text!==raw){try{g=parse(obj.text);id=obj.id;raw=obj.text;ti=0;ii=matchingIndex(current(),ctx.view().a,ctx.view().b);drag=null;typing=false;undo=[];redo=[]}catch(e){g=null;ctx.message('Could not read TextGrid: '+e.message)}}draw()};
};
})();




