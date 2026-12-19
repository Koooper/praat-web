// Store object bytes independently to avoid rewriting unchanged audio.
function localRecovery(key, api) {
 const panel = document.createElement('details')
 panel.style.cssText = 'position:fixed;right:8px;bottom:8px;z-index:9999;background:#fff;color:#222;border:1px solid #777;padding:4px;font:13px sans-serif'
 const status = document.createElement('summary'), controls = document.createElement('div')
 const toggle = document.createElement('button'), clear = document.createElement('button')
 panel.append(status, controls); controls.append(toggle, clear); document.body.append(panel)
 let db, enabled = true, pending = false, busy = false, dirty = false, last = '', revision = 0, refs = new Map(), timer
 const initial = api.snapshot()
 panel.id='recovery'
 clear.textContent='Clear recovery'
 panel.style.zIndex='50003'
 panel.style.maxWidth='min(95vw,420px)'
 if(key==='desktop'){
  panel.style.bottom='0';panel.style.right='0'
  status.style.cssText='max-width:194px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;cursor:pointer'
  panel.ontoggle=()=>{status.style.whiteSpace=panel.open?'normal':'nowrap'}
 }
 status.setAttribute('aria-live','polite')
 let ready=false
 function start(){
  if(ready)return
  ready=true
  if(!pending)api.empty?.()
 }
 // A revision is checked in the same transaction as each read or write.
 function guarded(mode,fn){
  return transaction(mode,(store,t)=>{
   const read=store.get('revision')
   read.onsuccess=()=>{
    if((read.result||0)!==revision){t.abort();return}
    fn(store,t)
   }
  })
 }
 async function clearDraft(){
  await guarded('readwrite',s=>{s.clear();s.put(revision+1,'revision')})
  revision++;refs.clear();last='';pending=false;removeActions()
 }
 try { enabled = localStorage.getItem(key + '-off') !== '1' } catch {}
 const say = text => {status.textContent=text;status.title=text}
 function preference() { try { localStorage.setItem(key + '-off', enabled ? '0' : '1') } catch {} }
 function toggleText() { toggle.textContent = enabled ? 'Disable autosave' : 'Enable autosave' }
 toggleText()
 const transaction = (mode, fn) => new Promise((resolve, reject) => {
  const t = db.transaction('data', mode), store = t.objectStore('data')
  let result
  try { result = fn(store, t) } catch (e) { t.abort(); reject(e); return }
  t.oncomplete = () => resolve(result?.result); t.onerror = () => reject(t.error); t.onabort = () => reject(t.error || Error('Recovery changed in another tab'))
 })
 function removeActions() { controls.querySelectorAll('[data-recovery-action]').forEach(x => x.remove()) }
 toggle.onclick = () => { enabled = !enabled; preference(); toggleText(); say(enabled ? 'Autosave enabled' : 'Autosave disabled'); if (enabled && dirty && !pending) schedule() }
 clear.onclick = async () => {
  if (!confirm('Clear the saved recovery draft?')) return
  try { await clearDraft(); dirty = false; enabled = false; preference(); toggleText(); say('Recovery cleared · autosave disabled') }
  catch (e) { say('Recovery error: ' + e.message) }
 }
 function schedule() { clearTimeout(timer); timer = setTimeout(save, 1500) }
 async function save() {
  if (!ready || !db || !enabled || pending || busy || !dirty) return
  const state = api.snapshot(), signature = JSON.stringify([state.code, state.pairs, state.logRevision, state.items.map(o => [o.id, o.name, o.type, o.bytes.length]), state.sound, state.grid, state.focus, state.selected, state.view])
  if (!last && !revision && !state.items.length && !state.measurements?.length && state.code === initial.code) return
  const changed = state.items.filter(o => refs.get(o.id) !== o.bytes)
  if (signature === last && !changed.length) return
  busy = true; say('Saving recovery…')
  try {
   await transaction('readwrite', (store, t) => {
    const read = store.get('revision')
    read.onsuccess = () => {
     if ((read.result || 0) !== revision) { t.abort(); return }
     for (const o of changed) store.put(o.bytes, 'object:' + o.id)
     for (const id of refs.keys()) if (!state.items.some(o => o.id === id)) store.delete('object:' + id)
     store.put({...state, items: state.items.map(({id, name, type}) => ({id, name, type}))}, 'state')
     store.put(revision + 1, 'revision')
    }
   })
   revision++; refs = new Map(state.items.map(o => [o.id, o.bytes])); last = signature; say('Recovery saved locally')
  } catch (e) { enabled = false; toggleText(); say('Recovery paused: ' + e.message) }
  finally { busy = false }
 }
 let request
 try { request = indexedDB.open('praat-recovery-' + key, 1) } catch { say('Recovery unavailable'); start(); return }
 request.onupgradeneeded = () => request.result.createObjectStore('data')
 request.onerror = () => {say('Recovery unavailable');start()}
 request.onsuccess = async () => {
  db = request.result
  try {
   let rev
   const saved = await transaction('readonly', s => {rev=s.get('revision');return s.get('state')})
   revision = rev.result || 0
   if (!saved) { say(enabled ? 'Autosave ready' : 'Autosave disabled'); return }
   pending = true; say('Saved recovery available'); panel.open = true
   const restore = document.createElement('button'), discard = document.createElement('button')
   restore.dataset.recoveryAction = discard.dataset.recoveryAction = '1'; restore.textContent = 'Restore'; discard.textContent = 'Discard'; controls.append(restore, discard)
   restore.onclick = async () => {
    restore.disabled=discard.disabled=clear.disabled=true
    try {
     await guarded('readonly',store=>{
      for(const item of saved.items){
       const read=store.get('object:'+item.id)
       read.onsuccess=()=>{item.bytes=read.result}
      }
     })
     if(saved.items.some(o=>!o.bytes))throw Error('An object is missing')
     await api.restore(saved)
     refs=new Map(saved.items.map(o=>[o.id,null]))
     pending=false;dirty=true;removeActions();say('Recovery restored');schedule()
    } catch (e) { say('Restore failed: ' + e.message) }
    finally {restore.disabled=discard.disabled=clear.disabled=false}
   }
   discard.onclick = async () => { try { await clearDraft();say('Recovery discarded');if (dirty) schedule();else api.empty?.() } catch (e) { say('Recovery error: ' + e.message) } }
  } catch (e) { say('Recovery unavailable: ' + e.message); enabled=false;toggleText() }
  finally {start()}
 }
 const mark = event => { if (panel.contains(event.target)) return; dirty = true; schedule() }
 for(const type of ['measurementschanged','input','change','click','drop','keydown','pointerup'])document.addEventListener(type,mark,true)
 document.addEventListener('visibilitychange',()=>{if(document.hidden)save()})
 window.addEventListener('pagehide',save)
 setInterval(() => { if (dirty && !pending && enabled && !busy) save() }, 3000)
}
