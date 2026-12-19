function createShortcutManager(commands,{profile=()=> 'Praat',scopes=()=>['global'],onChange=()=>{}}={}){
 const storage='praatWebShortcuts.v1',attached=new WeakSet(),consumed=new WeakMap()
 let overrides={},capture=null,container=null,notice=''
 try{overrides=JSON.parse(localStorage.getItem(storage)||'{}')||{}}catch{}
 const names={ ' ':'Space',Esc:'Escape',Left:'ArrowLeft',Right:'ArrowRight',Up:'ArrowUp',Down:'ArrowDown' }
 const keyName=k=>names[k]||((k||'').length===1?k.toUpperCase():k)
 function chord(e,mouse=false){
  let key=mouse?['Mouse 1','Mouse 2','Mouse 3','Mouse 4','Mouse 5'][e.button]:keyName(e.key)
  if(!key||['Control','Meta','Alt','Shift','AltGraph','Unidentified'].includes(key))return ''
  let shift=e.shiftKey
  if(key==='+'){key='=';shift=false}
  return (e.ctrlKey||e.metaKey?'Ctrl+':'')+(e.altKey?'Alt+':'')+(shift?'Shift+':'')+key
 }
 const activeProfile=()=>profile()
 function binding(id,p=activeProfile()){
  const c=commands.find(x=>x.id===id)
  return overrides[p]&&Object.hasOwn(overrides[p],id)?overrides[p][id]:c?.defaults?.[p]||''
 }
 function save(){try{localStorage.setItem(storage,JSON.stringify(overrides))}catch{notice='Browser storage is unavailable. These settings apply until reload.'};onChange();render()}
 function overlap(a,b){return a===b||a==='global'||b==='global'}
 function assign(id,key){
  const c=commands.find(x=>x.id===id),p=activeProfile()
  const conflict=key&&commands.find(x=>x.id!==id&&overlap(x.scope,c.scope)&&binding(x.id,p)===key)
  if(conflict){notice=key+' is already assigned to '+conflict.label+'. Clear that shortcut first.';return false}
  ;(overrides[p]??={})[id]=key;notice='';save();return true
 }
 function clearEvent(e){e.preventDefault();e.stopImmediatePropagation()}
 function isText(t){return !!t?.closest?.('input,textarea,select,[contenteditable]:not([contenteditable="false"])')}
 function handle(e,mouse){
  if(e.isComposing||e.key==='Process'||e.key==='Dead')return
  if(e.target.closest?.('dialog')&&!e.target.closest?.('#shortcutDialog'))return
  if(mouse&&e.pointerType&&e.pointerType!=='mouse')return
  const k=chord(e,mouse)
  if(capture){
   if(mouse&&!e.target.closest?.('.shortcut-capture'))return
   if(!mouse&&e.key==='Escape'){clearEvent(e);capture=null;notice='Assignment cancelled.';render();return}
   if(!k)return
   clearEvent(e)
   if(mouse)consumed.set(e.currentTarget,true)
   const id=capture;capture=null
   if(!assign(id,k))render()
   return
  }
  if(!k||e.defaultPrevented)return
  const available=scopes(e.target,mouse)||[]
  const c=commands.find(c=>binding(c.id)===k&&available.includes(c.scope)&&(!isText(e.target)||c.inText)&&(!c.when||c.when()))
  if(!c)return
  if(mouse&&e.button===0&&e.target.closest?.('button,a,input,textarea,select,label,summary,[role=button]'))return
  clearEvent(e)
  if(mouse)consumed.set(e.currentTarget,true)
  if(!e.repeat||c.repeat)c.run(e)
 }
 function attach(d){
  if(attached.has(d))return;attached.add(d)
  d.addEventListener('keydown',e=>handle(e,false),true)
  d.addEventListener('pointerdown',e=>handle(e,true),true)
  for(const type of ['click','auxclick','contextmenu'])d.addEventListener(type,e=>{
   if(e.isTrusted&&consumed.get(d)){clearEvent(e);if(type!=='contextmenu')consumed.delete(d)}
  },true)
  d.addEventListener('pointerup',()=>{if(consumed.get(d))setTimeout(()=>consumed.delete(d),100)},true)
 }
 function node(tag,txt){const n=document.createElement(tag);if(txt!==undefined)n.textContent=txt;return n}
 function btn(text,fn){const b=node('button',text);b.type='button';b.onclick=fn;return b}
 function render(){
  if(!container)return
  container.replaceChildren()
  const intro=node('p','Choose Assign, then press a key combination or mouse button. Escape cancels. Browser and operating system shortcuts may remain reserved.')
  container.append(intro)
  const status=node('p',capture?'Press a key or mouse button for '+commands.find(c=>c.id===capture)?.label+'.':notice)
  status.setAttribute('role','status');container.append(status)
  if(capture){const area=node('div','Click here to assign a mouse button');area.className='shortcut-capture';area.style.cssText='padding:16px;border:1px dashed currentColor;margin:6px 0';container.append(area,btn('Cancel',()=>{capture=null;notice='Assignment cancelled.';render()}))}
  const table=node('table');table.className='shortcut-list'
  const head=node('tr');for(const t of ['Command','Shortcut','Actions'])head.append(node('th',t));table.append(head)
  let group=''
  for(const c of commands){
   if(c.scope!==group){group=c.scope;const row=node('tr'),cell=node('th',group[0].toUpperCase()+group.slice(1));cell.colSpan=3;row.append(cell);table.append(row)}
   const row=node('tr'),label=node('td',c.label),key=node('td',binding(c.id)||'Unassigned'),actions=node('td')
   actions.append(btn('Assign',()=>{capture=c.id;notice='';render()}),btn('Clear',()=>{capture=null;assign(c.id,'')}),btn('Reset',()=>{
    capture=null;const p=activeProfile(),old=overrides[p]?.[c.id];if(overrides[p])delete overrides[p][c.id]
    const k=binding(c.id,p),other=commands.find(x=>x.id!==c.id&&overlap(x.scope,c.scope)&&binding(x.id,p)===k)
    if(k&&other){if(old!==undefined)(overrides[p]??={})[c.id]=old;notice='Default is assigned to '+other.label+'. Clear that shortcut first.'}else notice=''
    save()
   }))
   row.append(label,key,actions);table.append(row)
  }
  container.append(table,btn('Reset profile',()=>{delete overrides[activeProfile()];capture=null;notice='Profile restored.';save()}))
  if(capture)container.querySelector('.shortcut-capture')?.scrollIntoView({block:'nearest'})
  else if(notice)status.scrollIntoView({block:'nearest'})
 }
 attach(document)
 return {binding,attach,render,show:n=>{container=n;capture=null;notice='';render()},cancel:()=>{capture=null;notice='';render()}}
}
