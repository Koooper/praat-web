function heat(data,rate,start,end,top,ms,range){
 const canvas=document.createElement('canvas'),w=canvas.width=1350,h=canvas.height=350,c=canvas.getContext('2d'),im=c.createImageData(w,h)
 const len=Math.max(8,Math.round(ms*rate/1000)),N=2**Math.ceil(Math.log2(Math.max(512,len))),re=new Float64Array(N),imag=new Float64Array(N),rev=new Uint32Array(N),win=new Float32Array(len),sin=new Float64Array(N),cos=new Float64Array(N)
 for(let i=0;i<N;i++){
  rev[i]=(rev[i>>1]>>1)|((i&1)?N>>1:0)
  sin[i]=Math.sin(-2*Math.PI*i/N);cos[i]=Math.cos(-2*Math.PI*i/N)
  if(i<len)win[i]=.5-.5*Math.cos(2*Math.PI*i/(len-1))
 }
 const values=new Float32Array(w*h)
 let max=-Infinity
 for(let j=0;j<w;j++){
  const center=Math.round(rate*(start+j/(w-1)*(end-start)))-Math.floor(len/2)
  re.fill(0);imag.fill(0)
  for(let i=0;i<len;i++)re[rev[i]]=((data[center+i]||0)-.97*(data[center+i-1]||0))*win[i]
  for(let width=2;width<=N;width*=2){
   const half=width/2
   for(let base=0;base<N;base+=width)for(let k=0;k<half;k++){
    const a=base+k,b=a+half,idx=k*N/width
    const r=re[b]*cos[idx]-imag[b]*sin[idx],u=imag[b]*cos[idx]+re[b]*sin[idx]
    re[b]=re[a]-r;imag[b]=imag[a]-u;re[a]+=r;imag[a]+=u
   }
  }
  for(let i=0;i<h;i++){
   const bin=(h-1-i)/(h-1)*top*N/rate,k=Math.floor(bin),q=bin-k
   const pow=(1-q)*(re[k]**2+imag[k]**2)+q*(re[k+1]**2+imag[k+1]**2)
   const val=10*Math.log10(1e-24+pow);max=Math.max(max,val);values[i*w+j]=val
  }
 }
 for(let i=0;i<values.length;i++){
  const v=Math.min(1,(Math.max(-120,max)-values[i])/range)
  im.data.set([20+230*v,41+211*v,48+202*v,255],i*4)
 }
 c.putImageData(im,0,0);return canvas.toDataURL()
}
function graphUI(ctx){
 function currentTracks(s){
  if(!s.fastTrack?.active)return s.tracks
  return {pitch:[],intensity:[],pulses:[],...s.tracks,formants:s.fastTrack.rows}
 }
 const $=id=>document.getElementById(id),on=id=>$(id).checked,clamp=(x,a,b)=>Math.max(a,Math.min(b,x)),num=(id,a,b)=>clamp(+$(id).value,a,b)
 let timer,native=false,key='',url='',anchor=null,top=5000
 const x=t=>65+911*(t-ctx.view().start)/(ctx.view().end-ctx.view().start)
 const svg=(s)=>'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1000 350" preserveAspectRatio="none" font-family="Arial,sans-serif" font-size="13" fill="#354e4c">'+s+'</svg>'
 function draw(){
  const s=ctx.sound(),v=ctx.view(),{start,end}=v
  if(!s){$('surface').innerHTML='<p style="padding:60px;text-align:center">Open a sound, record, or synthesize audio to begin.</p>';return}
  const rate=s.buffer.sampleRate,data=s.buffer.getChannelData(0),tr=currentTracks(s)
  top=num('topHz',100,rate/2)
  if(!on('spect'))$('source').textContent='';const y0=on('wave')?126:10,y1=316,Y=f=>y1-f/top*(y1-y0)
  let out='<rect width="1000" height="350" fill="white"/>'
  if(on('wave')){
   const mid=64,scale=51
   out+='<rect x="65" y="10" width="911" height="108" fill="#f0f7f4"/><path stroke="#b7cec7" d="M65 64h911"/>'
   let d='',step=(end-start)*rate/1800
   for(let i=0;i<1800;i++){
    let a=Math.floor(start*rate+i*step),b=Math.min(data.length,Math.floor(start*rate+(i+1)*step)),lo=data[a]||0,hi=lo
    for(let j=a+1;j<b;j++){lo=Math.min(lo,data[j]);hi=Math.max(hi,data[j])}
    d+=(i?'L':'M')+(65+i*911/1800).toFixed(2)+' '+(mid-hi*scale).toFixed(2)+(hi!==lo?'V'+(mid-lo*scale).toFixed(2):'')
   }
   out+='<path fill="none" stroke="#075950" stroke-width="1.2" d="'+d+'"/><text x="56" y="20" text-anchor="end">+1</text><text x="56" y="69" text-anchor="end">0</text><text x="56" y="116" text-anchor="end">−1</text>'
   if(on('pulses')&&tr)out+='<path stroke="#7848ac" opacity=".68" d="'+tr.pulses.filter(t=>t>=start&&t<=end).map(t=>'M'+x(t)+' 10v108').join('')+'"/>'
  }
  if(on('spect')){
   const args=[start,end,top,num('win',1,100),num('db',10,140)],k=[s.id,...args].join()
   if(k!==key){
    clearTimeout(timer);native=false;url=heat(data,rate,...args);key=k
    $('source').textContent='FFT preview'
    const span=end-start,ms=args[3]
    if(span>ms*.002)timer=setTimeout(async()=>{
     if(ctx.sound()!==s||k!==key)return
     try{
      const lo=Math.max(0,start-ms*.002),hi=Math.min(s.duration,end+ms*.002)
      // Match the waveform and immediate FFT. Praat otherwise averages
      // power across microphones. Slice first to limit the extra copy.
      const channel=s.buffer.numberOfChannels>1?'Extract one channel: 1\n':''
      const script='Extract part: '+lo+', '+hi+', "rectangular", 1, "yes"\n'+channel+'To Spectrogram: '+ms/1000+', '+args[2]+', '+Math.max(.0001,span/1400)+', '+Math.max(10,args[2]/400)+', "Gaussian"\nSave as binary file: "/out/view.Spectrogram"'
      const r=await ctx.run(script)
      if(ctx.sound()!==s||k!==key)return
      url=spectrogramImage(r.files[0][1],...args.slice(0,3),args[4]);native=true;draw()
      if(!$('picture').hidden)figure()
     }catch(e){if(k===key){$('source').textContent='FFT preview';$('source').title=e.message}}
    },140)
   }
   $('source').textContent=native?'Praat · Gaussian':'FFT preview'
   out+='<image x="65" y="'+y0+'" width="911" height="'+(y1-y0)+'" preserveAspectRatio="none" href="'+url+'"/>'
  }
  for(let i=0;i<=5;i++){
   let f=top*i/5,y=Y(f)
   out+='<path stroke="#839d98" stroke-opacity=".33" d="M65 '+y+'h911"/><text x="56" y="'+(y+4)+'" text-anchor="end">'+Math.round(f)+(i===5?' Hz':'')+'</text>'
   let t=start+i/5*(end-start)
   out+='<text x="'+x(t)+'" y="340" text-anchor="middle">'+t.toFixed(end-start<.1?4:3)+'</text>'
  }
  out+='<text x="10" y="340">sec</text>'
  if(tr){
   if(on('pitch'))for(let [v,y] of [[$('pmax').value,y0+13],[$('pmin').value,y1-5]])out+='<text x="970" y="'+y+'" text-anchor="end" fill="#144cce" stroke="white" stroke-width="3" paint-order="stroke">'+v+' Hz</text>'
   for(const [id,low,high,color] of [['pitch',num('pmin',0,5000),num('pmax',1,8000),'#1454dd'],['intensity',30,100,'#008630']]){
    if(!on(id))continue
    let last=-Infinity,d=''
    for(let [t,val] of tr[id]){
     if(t<start||t>end||val<low||val>high||high<=low)continue
     d+=(t-last>Math.max(.017,s.duration/199)?'M':'L')+x(t).toFixed(2)+' '+(y1-(val-low)/(high-low)*(y1-y0)).toFixed(2)
     last=t
    }
    out+='<path d="'+d+'" stroke="white" stroke-width="4" opacity=".5" fill="none"/><path d="'+d+'" stroke="'+color+'" stroke-width="2.3" fill="none"/>'
   }
   if(on('formants'))for(const [t,...fs] of tr.formants)if(t>=start&&t<=end)for(let f of fs)if(f>0&&f<=top)out+='<circle cx="'+x(t).toFixed(2)+'" cy="'+Y(f).toFixed(2)+'" r="2.1" fill="#db3822"/>'
  }
  out+='<g id="mark"></g><path id="needle" stroke="#e04010" stroke-width="2"/>'
  $('surface').innerHTML=svg(out);mark()
 }
 function mark(){
  const v=ctx.view(),l=clamp(x(v.a),65,976),r=clamp(x(v.b),65,976)
  if($('mark'))$('mark').innerHTML=v.b<v.start||v.a>v.end?'':'<rect x="'+l+'" y="8" width="'+(r-l)+'" height="309" fill="#f5ab39" opacity=".26"/><path stroke="#ba5226" d="M'+l+' 8v309M'+r+' 8v309"/>'
  $('time').textContent=v.a===v.b?'Cursor '+v.a.toFixed(4)+' s':'Interval '+v.a.toFixed(4)+' – '+v.b.toFixed(4)+' s   ·   Δ '+(v.b-v.a).toFixed(4)+' s'
 }
 const surface=$('surface')
 fitEditorAxes(surface)
 function mouse(e){
  const box=surface.getBoundingClientRect(),v=ctx.view()
  return v.start+clamp(((e.clientX-box.left)*1000/box.width-65)/911,0,1)*(v.end-v.start)
 }
 surface.onpointerdown=e=>{
  if(e.button!==0||anchor||!ctx.sound())return
  surface.setPointerCapture(e.pointerId)
  anchor={id:e.pointerId,x:e.clientX,time:mouse(e),drag:e.shiftKey}
  ctx.select(anchor.time,anchor.time)
 }
 surface.onpointermove=e=>{
  const s=ctx.sound();if(!s)return
  const t=mouse(e)
  if(anchor?.id===e.pointerId){
   // Ignore click jitter until a horizontal drag starts. Shift allows fine selections.
   anchor.drag ||= e.shiftKey||Math.abs(e.clientX-anchor.x)>=4
   if(anchor.drag)ctx.select(Math.min(anchor.time,t),Math.max(anchor.time,t))
  }
  let parts=[t.toFixed(4)+' s']
  const tracks=currentTracks(s)
  if(tracks)for(const [kind,label] of [['pitch','F0'],['intensity','dB'],['formants',s.fastTrack?.active?'FastTrack F1–'+s.fastTrack.options.count:'F1–3']]){
   const vals=tracks[kind],point=vals.reduce((a,b)=>!a||Math.abs(b[0]-t)<Math.abs(a[0]-t)?b:a,null)
   if(point&&Math.abs(point[0]-t)<(kind==='formants'&&s.fastTrack?.active?s.fastTrack.options.step/1000:Math.max(.015,s.duration/198)))parts.push(label+' '+point.slice(1).map(f=>f?Math.round(f):'–').join('/'))
  }
  $('cursor').textContent=parts.join(' · ')
 }
 surface.onpointerup=surface.onpointercancel=surface.onlostpointercapture=e=>{
  if(anchor?.id===e.pointerId)anchor=null
 }
 for(let id of ['wave','spect','pitch','formants','pulses','intensity','win','db','topHz','pmin','pmax'])$(id).onchange=draw
 function figure(){
  if(!ctx.sound())throw Error('Choose a sound first.')
  const plot=surface.firstElementChild.cloneNode(true)
  plot.querySelector('#needle')?.remove();if(!on('includeSelection'))plot.querySelector('#mark')?.remove()
  const root=document.createElementNS('http://www.w3.org/2000/svg','svg')
  root.setAttribute('xmlns','http://www.w3.org/2000/svg');root.setAttribute('width',1000)
  const grid=$('grid').hidden?null:$('grid').querySelector('svg')?.cloneNode(true)
  const gh=grid?grid.viewBox.baseVal.height:0,h=465+gh
  root.setAttribute('height',h);root.setAttribute('viewBox','0 0 1000 '+h)
  root.innerHTML='<rect width="100%" height="100%" fill="white"/>'
  function text(t,y,size){let el=document.createElementNS(root.namespaceURI,'text');el.setAttribute('x',65);el.setAttribute('y',y);el.setAttribute('font-family','Arial,sans-serif');el.setAttribute('font-size',size);el.textContent=t;root.append(el)}
  text($('title').value||ctx.sound().name,29,21)
  plot.setAttribute('y',42);plot.setAttribute('height',350);plot.setAttribute('width',1000);root.append(plot)
  if(grid){grid.setAttribute('y',396);grid.setAttribute('height',gh);grid.setAttribute('width',1000);root.append(grid)}
  text([on('pitch')?'Blue: F0 ('+$('pmin').value+'–'+$('pmax').value+' Hz)':'',on('formants')?(ctx.sound()?.fastTrack?.active?'Red: FastTrack '+ctx.sound().fastTrack.cutoff+' Hz':'Red: F1–F3 (Hz)'):'',on('intensity')?'Green: intensity (30–100 dB)':'',on('pulses')?'Purple: pulses':''].filter(Boolean).join('     ·     '),h-39,14)
  text([$('caption').value,on('spect')?$('source').textContent+' · '+$('win').value+' ms · '+$('db').value+' dB':''].filter(Boolean).join('   |   '),h-14,14);$('preview').replaceChildren(root)
  return new Blob([new XMLSerializer().serializeToString(root)],{type:'image/svg+xml;charset=utf-8'})
 }
 $('redraw').onclick=()=>figure()
 $('svg').onclick=()=>ctx.download('Figure.svg',figure())
 $('png').onclick=async()=>{
  const image=new Image(),link=URL.createObjectURL(figure())
  try{image.src=link;await image.decode();const canvas=document.createElement('canvas');canvas.width=image.width*3;canvas.height=image.height*3;canvas.getContext('2d').drawImage(image,0,0,canvas.width,canvas.height);canvas.toBlob(b=>ctx.download('Figure.png',b))}finally{URL.revokeObjectURL(link)}
 }
 $('print').onclick=()=>{figure();window.print()}
 return {draw,mark,figure,needle:t=>$('needle')?.setAttribute('d',t==null||x(t)<65||x(t)>976?'':'M'+x(t)+' 8v309')}
}
