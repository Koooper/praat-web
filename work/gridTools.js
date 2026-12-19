(function(){
window.gridTools=function(root,ctx){
 root.innerHTML=`<style>.gt{font:14px system-ui;color:#29453f;margin-top:16px}.gt .controls{display:flex;flex-wrap:wrap;gap:7px;align-items:center}.gt input,.gt select,.gt button{font:inherit;padding:6px;border:1px solid #abc8bd;border-radius:5px;background:white;color:#244b41}.gt button{cursor:pointer}.gt .scroll{max-height:320px;overflow:auto;margin:9px 0;border:1px solid #d2e3d9}.gt table{width:100%;border-collapse:collapse;background:#fffdf8}.gt th,.gt td{padding:5px;text-align:left;border-bottom:1px solid #e1eae4}.gt th{position:sticky;top:0;background:#edf6ef}.gt td input{width:100%;box-sizing:border-box}.gt tr.selected{background:#d8f1e6}.gt small{color:#607970}</style><div class="gt"><h3>Annotation table</h3><div class="controls"><label>Search <input data-search placeholder="Find labels"></label><label>Tier <select data-tier><option value="all">All tiers</option></select></label><button data-csv>Export CSV</button><button data-extract>Extract labeled intervals</button></div><small>Click a row to select its time. Edit a label and press Enter or leave the field to save.</small><div class="scroll"><table><thead><tr><th>Tier</th><th>Type</th><th>Start (s)</th><th>End (s)</th><th>Label</th></tr></thead><tbody></tbody></table></div><div data-status></div></div>`;
 const body=root.querySelector('tbody'),search=root.querySelector('[data-search]'),tier=root.querySelector('[data-tier]'),status=root.querySelector('[data-status]');let obj=null,g=null,selected='';
 const csv=s=>'"'+String(s??'').replace(/"/g,'""')+'"';
 function rows(){let query=search.value.toLocaleLowerCase();return g?g.tiers.flatMap((t,k)=>t.items.map((x,j)=>({t,x,k,j,a:t.type==='TextTier'?x.time:x.a,b:t.type==='TextTier'?x.time:x.b}))).filter(r=>(tier.value==='all'||+tier.value===r.k)&&r.x.text.toLocaleLowerCase().includes(query)):[]}
 function render(){body.innerHTML='';for(const r of rows()){let tr=document.createElement('tr');if(selected===r.k+':'+r.j)tr.className='selected';for(const val of [r.t.name,r.t.type==='TextTier'?'Point':'Interval',r.a,r.b]){let td=document.createElement('td');td.textContent=val;tr.append(td)}let td=document.createElement('td'),input=document.createElement('input');input.value=r.x.text;input.setAttribute('aria-label','Label for '+r.t.name+' at '+r.a);input.addEventListener('change',()=>{window.gridSetLabel(r.k,r.j,input.value);});input.addEventListener('keydown',e=>{if(e.key==='Enter')input.blur()});td.append(input);tr.append(td);tr.addEventListener('click',()=>{selected=r.k+':'+r.j;window.gridChoose(r.k,r.j);for(const row of body.children)row.classList.remove('selected');tr.classList.add('selected')});body.append(tr)}status.textContent=g?`${rows().length} matching annotations`:'Select a TextGrid to view annotations.'}
 search.oninput=render;tier.onchange=render;
 root.querySelector('[data-csv]').onclick=()=>{if(!g)return;let lines=['tier,type,start,end,label',...rows().map(r=>[r.t.name,r.t.type,r.a,r.b,r.x.text].map(csv).join(','))];ctx.download((obj.name||'annotations').replace(/\.TextGrid$/i,'')+'.csv',new Blob(['\uFEFF'+lines.join('\r\n')],{type:'text/csv;charset=utf-8'}))};
 // Keep arbitrary labels out of the Praat script. Match the worker's numeric
 // filenames first, then build readable names in filtered table order.
 function filenamePart(text){
  const safe=text.normalize('NFC').replace(/[^\p{L}\p{M}\p{N}_.-]+/gu,'_').replace(/^[_.]+|[_.]+$/g,'')
  const encoder=new TextEncoder()
  let part=''
  for(const ch of safe){
   if(encoder.encode(part+ch).length>68)break
   part+=ch
  }
  return part||'untitled'
 }
 root.querySelector('[data-extract]').onclick=async()=>{
  const sound=ctx.sound()
  if(!g||!sound){ctx.message('Select a sound and TextGrid first.');return}
  const list=rows().filter(r=>r.t.type==='IntervalTier'&&r.x.text.trim()&&r.b>r.a)
  if(!list.length){ctx.message('No labeled intervals match the current filter.');return}
  const source=filenamePart(sound.name.replace(/\.[^.]+$/,''))
  const width=Math.max(3,String(list.length).length)
  let script='s = selected("Sound")\n'
  const names=list.map((r,i)=>{
   const id='interval_'+String(i+1).padStart(width,'0')
   script+='selectObject: s\nExtract part: '+r.a+', '+r.b+', "rectangular", 1, "no"\nSave as WAV file: "/out/'+id+'.wav"\nRemove\n'
   return [id+'.wav',[source,id,filenamePart(r.t.name),filenamePart(r.x.text),r.a.toFixed(6)+'s.wav'].join('_')]
  })
  const btn=root.querySelector('[data-extract]')
  btn.disabled=true
  try{
   const output=new Map((await ctx.run(script)).files)
   const files=names.map(([id,name])=>{
    if(!output.has(id))throw Error('Missing extracted file '+id)
    return [name,output.get(id)]
   })
   await ctx.result('Labeled intervals','Extracted '+list.length+' labeled intervals. Files follow the table order.',files)
   ctx.message('Extracted '+list.length+' intervals.')
  }catch(e){ctx.message('Extraction failed: '+e.message)}
  finally{btn.disabled=false}
 };
 return function refresh(){let old=tier.value;obj=ctx.grid();if(!obj){g=null;tier.innerHTML='<option value="all">All tiers</option>';render();return}try{g=window.readTextGrid(obj.text);tier.innerHTML='<option value="all">All tiers</option>';g.tiers.forEach((t,i)=>{let option=document.createElement('option');option.value=i;option.textContent=t.name;tier.append(option)});tier.value=[...tier.options].some(o=>o.value===old)?old:'all';render()}catch(e){g=null;render();ctx.message('Could not read TextGrid: '+e.message)}};
};
})();
