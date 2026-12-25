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
  ;(overrides[p]??={})[id]=key;notice=key?'Shortcut assigned.':'Shortcut cleared.';save();return true
 }
 function clearEvent(e){e.preventDefault();e.stopImmediatePropagation()}
 function isText(t){return !!t?.closest?.('input,textarea,select,[contenteditable]:not([contenteditable="false"])')}
 function handle(e,mouse){
  if(e.isComposing||e.key==='Process'||e.key==='Dead')return
  if(e.target.closest?.('dialog')&&!e.target.closest?.('#shortcutDialog'))return
  if(e.target.closest?.('.pop')&&['Escape','ArrowDown','ArrowUp','Home','End','Tab'].includes(e.key))return
  if(mouse&&e.pointerType&&e.pointerType!=='mouse')return
  const k=chord(e,mouse)
  if(capture){
   if(mouse&&!e.target.closest?.('.shortcut-capture'))return
   if(!mouse&&e.key==='Tab'){capture=null;container.querySelector('.shortcut-status').textContent='Assignment cancelled.';container.querySelector('.shortcut-capture-area').dataset.active='false';container.querySelector('.shortcut-capture-area button').disabled=true;return}
   if(!mouse&&e.key==='Escape'){clearEvent(e);const id=capture;capture=null;notice='Assignment cancelled.';render();focusKey(id);return}
   if(!k)return
   clearEvent(e)
   if(mouse)consumed.set(e.currentTarget,true)
   const id=capture;capture=null
   if(!assign(id,k))render()
   focusKey(id)
   return
  }
  if(!k||e.defaultPrevented)return
  if(!mouse&&e.target.closest?.('button,a,summary,[role="button"]')&&['Space','Enter'].includes(k))return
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
  d.addEventListener('pointerdown',e=>{consumed.delete(d);handle(e,true)},true)
  for(const type of ['click','auxclick','contextmenu'])d.addEventListener(type,e=>{
   if(e.isTrusted&&consumed.get(d)&&(type==='contextmenu'||e.detail>0)){clearEvent(e);if(type!=='contextmenu')consumed.delete(d)}
  },true)
  d.addEventListener('pointerup',()=>{if(consumed.get(d))setTimeout(()=>consumed.delete(d),100)},true)
 }
 function node(tag,txt){const n=document.createElement(tag);if(txt!==undefined)n.textContent=txt;return n}
 function btn(text,fn){const b=node('button',text);b.type='button';b.onclick=fn;return b}
 function focusKey(id){container?.querySelector('[data-shortcut-key="'+id+'"]')?.focus({preventScroll:true})}
 function begin(id){
  capture=id;notice=''
  const status=container.querySelector('.shortcut-status'),area=container.querySelector('.shortcut-capture-area')
  status.textContent='Press a key or mouse button for '+commands.find(c=>c.id===id)?.label+'.'
  area.dataset.active='true'
  area.querySelector('button').disabled=false
 }
 function reset(id){
  capture=null;const p=activeProfile(),old=overrides[p]?.[id];if(overrides[p])delete overrides[p][id]
  const c=commands.find(x=>x.id===id),k=binding(id,p),other=commands.find(x=>x.id!==id&&overlap(x.scope,c.scope)&&binding(x.id,p)===k)
  if(k&&other){if(old!==undefined)(overrides[p]??={})[id]=old;notice='Default is assigned to '+other.label+'. Clear that shortcut first.'}
  else notice='Shortcut restored.'
  save();focusKey(id)
 }
 function render(){
  if(!container)return
  container.replaceChildren()
  container.append(node('p','Select a shortcut to change it. Double-click it to clear it, or use Clear. Press Escape or Tab to cancel assignment. Browser and system shortcuts may remain reserved.'))
  const status=node('p',capture?'Press a key or mouse button for '+commands.find(c=>c.id===capture)?.label+'.':notice)
  status.className='shortcut-status';status.setAttribute('role','status');status.style.cssText='height:1.5em;line-height:1.5em;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;margin:4px 0'
  const controls=node('div');controls.style.cssText='position:sticky;top:0;z-index:3;background:Canvas;color:CanvasText;border:1px solid #aaa;padding:4px 8px';container.append(controls);controls.append(status)
  const area=node('div');area.className='shortcut-capture-area';area.dataset.active=String(!!capture)
  const target=node('div','Click here with the mouse button to assign');target.className='shortcut-capture';target.style.cssText='padding:16px;border:1px dashed currentColor;margin:6px 0'
  const cancel=btn('Cancel',()=>{const id=capture;capture=null;notice='Assignment cancelled.';render();focusKey(id)});cancel.disabled=!capture;area.append(target,cancel);controls.append(area)
  const table=node('table');table.className='shortcut-list'
  const head=node('tr');for(const t of ['Command','Shortcut','Actions'])head.append(node('th',t));table.append(head)
  let group=''
  for(const c of commands){
   if(c.scope!==group){group=c.scope;const row=node('tr'),cell=node('th',group[0].toUpperCase()+group.slice(1));cell.colSpan=3;row.append(cell);table.append(row)}
   const row=node('tr'),label=node('td',c.label),key=node('td'),actions=node('td')
   const change=btn(binding(c.id)||'Unassigned',()=>begin(c.id))
   change.dataset.shortcutKey=c.id;change.setAttribute('aria-label','Change shortcut for '+c.label+' ('+(binding(c.id)||'Unassigned')+')')
   change.title='Click to change. Double-click to clear.'
   change.ondblclick=e=>{e.preventDefault();capture=null;assign(c.id,'');focusKey(c.id)}
   key.append(change)
   actions.append(btn('Clear',()=>{capture=null;assign(c.id,'');focusKey(c.id)}),btn('Reset',()=>reset(c.id)))
   row.append(label,key,actions);table.append(row)
  }
  const resetProfile=btn('Reset profile',()=>{delete overrides[activeProfile()];capture=null;notice='Profile restored.';save();container.querySelector('[data-reset-profile]')?.focus({preventScroll:true})});resetProfile.dataset.resetProfile='true';container.append(table,resetProfile)
 }
 attach(document)
 return {binding,attach,render,show:n=>{container=n;capture=null;notice='';render()},cancel:()=>{capture=null;notice='';render()}}
}
