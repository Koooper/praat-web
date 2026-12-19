// Shared by the two app closures. A duration match alone cannot identify a take.
function hasName(name){return objects.some(o=>o.name.toLowerCase()===name.toLowerCase())}
const stem=name=>name.replace(/\.[^.]+$/,'')
function objectPairs(key){
 const ids=new Map(objects.map(o=>[o.id,o[key]]))
 return objects.filter(g=>g.type==='TextGrid'&&ids.has(g.soundId)).map(g=>[g[key],ids.get(g.soundId)])
}
function pairedSound(g){
 if(!g)return null
 if(g.soundId!=null)return objects.find(o=>o.id===g.soundId&&o.buffer)||null
 const matches=objects.filter(o=>o.buffer&&stem(o.name).toLowerCase()===stem(g.name).toLowerCase())
 if(matches.length!==1)return null
 const data=readTextGrid(g.text)
 return Math.abs(data.xmin||0)<.001&&Math.abs(data.xmax-matches[0].duration)<.001?matches[0]:null
}
function useGrid(g,partner=pairedSound(g)){
 grid=g
 if(sound!==partner||!partner){
  stop();sound=partner
  const data=readTextGrid(g.text),start=partner?0:data.xmin||0
  view={start,end:partner?.duration??data.xmax,a:start,b:start}
  refreshSound()
 }else refreshGrid()
}
function activate(o,partner){
 focus=o;selected=new Set(o?[o.id]:[])
 if(o?.type==='Sound'&&sound!==o){
  stop();sound=o;grid=objects.find(x=>x.type==='TextGrid'&&pairedSound(x)===o)||null
  view={start:0,end:o.duration,a:0,b:0};refreshSound()
 }else if(o?.type==='TextGrid')useGrid(o,partner)
 list()
}
async function importGrid(name,text){
 const g=await make(stem(name)+'.TextGrid',encode(text))
 activate(g)
 message(sound?'TextGrid opened with '+sound.name:'TextGrid opened without a matching Sound.')
}
function reveal(a,b){
 if(!sound||a>=view.start&&b<=view.end)return
 const span=Math.max(view.end-view.start,(b-a)*1.1)
 viewport((a+b-span)/2,span)
}
const midpoint=document.createElement('button')
midpoint.id='midpoint';midpoint.textContent='Cursor at midpoint'
midpoint.title='Collapse the interval to its midpoint for a single-time measurement'
midpoint.onclick=()=>{const t=(view.a+view.b)/2;select(t,t)}
$('measure').after(midpoint);measureMode()
function measureMode(){
 midpoint.hidden=view.a===view.b
 $('measure').textContent=midpoint.hidden?'Measure cursor':'Measure interval means'
 for(const id of ['logOnly','listenStart','listenEnd'])if($(id))$(id).disabled=!sound
 if($('listenEnd'))$('listenEnd').hidden=midpoint.hidden
 if($('listenStart'))$('listenStart').textContent=midpoint.hidden?'Hear cursor':'Hear start'
 $('measure').disabled=!sound
 if(!sound)$('source').textContent=''
}
const bin=[],restoreButton=document.createElement('button')
restoreButton.id='restoreRemoved'
restoreButton.hidden=true
$('remove').after(restoreButton)
function updateBin(){
 restoreButton.hidden=!bin.length
 restoreButton.textContent='Restore removed ('+bin.reduce((n,b)=>n+b.length,0)+')'
 restoreButton.title='Restore the last removal. Excluded from sessions and recovery. Cleared on reload or close.\n'+
  (bin.at(-1)||[]).map(o=>o.name).join('\n')
}
$('remove').onclick=()=>{
 if(!selected.size)return
 const batch=objects.filter(o=>selected.has(o.id))
 bin.push(batch);updateBin()
 if(selected.has(sound?.id)){stop();sound=null;view={start:0,end:1,a:0,b:0}}
 if(selected.has(grid?.id))grid=null
 for(let i=objects.length-1;i>=0;i--)if(selected.has(objects[i].id))objects.splice(i,1)
 focus=null;selected.clear();list()
 if(grid&&!sound)useGrid(grid,null)
 else refreshSound()
 message('Removed '+batch.length+'. Restore removed is available until reload or close.')
}
restoreButton.onclick=()=>{
 const batch=bin.pop()
 if(!batch)return
 for(const o of batch){o.name=unique(o.name);objects.push(o)}
 objects.sort((a,b)=>a.id-b.id)
 updateBin()
 activate(batch[0])
 selected=new Set(batch.map(o=>o.id));list()
 message('Restored '+batch.map(o=>o.name).join(', '))
}
$('rename').onclick=()=>{
 if(!focus)return
 const ext=focus.name.slice(stem(focus.name).length)
 const input=prompt('Name for this object and future downloads. The original file stays unchanged.'+(ext?' Extension '+ext+' is kept.':''),stem(focus.name))
 if(!input?.trim())return
 const base=clean(input.trim())
 const name=base.toLowerCase().endsWith(ext.toLowerCase())?base:base+ext
 const related=objects.filter(g=>g.type==='TextGrid'&&pairedSound(g)===focus)
 const partner=focus.type==='TextGrid'&&pairedSound(focus)
 focus.name=unique(name,focus)
 if(partner)focus.soundId=partner.id
 for(const g of related)g.soundId=focus.id
 list();$('name').textContent=sound?.name||'Sound editor';refreshGrid()
 message('Save will download '+focus.name+'. The original file is unchanged.')
}
