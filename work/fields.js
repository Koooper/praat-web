async function fieldsView(root,ctx,obj){
 const plot=root.querySelector('.object-plot')
 if(!plot||plot.querySelector('svg'))return
 let text=obj.text
 if(!text)try{
  const r=await ctx.query(obj,'Save as text file: "/out/fields.txt"')
  const b=r.files[0][1]
  text=new TextDecoder(b[0]===255?'utf-16le':b[0]===254?'utf-16be':'utf-8').decode(b)
 }catch{
  if(!obj.bytes)return
  text=Array.from({length:Math.min(1024,Math.ceil(obj.bytes.length/16))},(_,i)=>(i*16).toString(16).padStart(8,'0')+'    '+Array.from(obj.bytes.slice(i*16,i*16+16),v=>v.toString(16).padStart(2,'0')).join(' ')).join('\n')
 }
 const lines=text.split(/\r?\n/).filter(s=>s.trim()),ns='http://www.w3.org/2000/svg'
 const search=document.createElement('input'),prev=document.createElement('button'),next=document.createElement('button'),status=document.createElement('span'),svg=document.createElementNS(ns,'svg')
 search.placeholder='Find fields or values';prev.textContent='Previous';next.textContent='Next'
 plot.replaceChildren(search,prev,next,status,svg)
 let page=0,rows=lines
 function draw(){
  svg.replaceChildren();svg.setAttribute('viewBox','0 0 950 420');svg.setAttribute('width','100%')
  const add=(tag,attrs,value)=>{const n=document.createElementNS(ns,tag);for(let k in attrs)n.setAttribute(k,attrs[k]);if(value)n.textContent=value;svg.append(n)}
  const label=(x,y,s)=>add('text',{x,y,'font-family':'Consolas, monospace','font-size':14,fill:'#111','xml:space':'preserve'},s)
  add('rect',{width:950,height:420,fill:'white'});label(10,21,obj.type+'   '+obj.name)
  rows.slice(page*16,page*16+16).forEach((s,i)=>{
   const y=32+i*24
   add('rect',{x:0,y,width:950,height:24,fill:i%2?'white':'#edf2fb'});label(8,y+17,s.slice(0,110))
  })
  status.textContent='  '+rows.length+' lines · page '+(page+1)+' / '+Math.max(1,Math.ceil(rows.length/16))
  prev.disabled=page===0;next.disabled=(page+1)*16>=rows.length
 }
 search.oninput=()=>{page=0;rows=lines.filter(s=>s.toLowerCase().includes(search.value.toLowerCase()));draw()}
 prev.onclick=()=>{page--;draw()};next.onclick=()=>{page++;draw()};draw()
}
