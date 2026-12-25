function waveformSvg(data,rate,start,end){
 const bins=1800,step=(end-start)*rate/bins,extrema=new Float32Array(2*bins)
 // Keep the visible envelope so scaling needs only one pass over the audio.
 let peak=0
 for(let i=0;i<bins;i++){
  const a=Math.floor(start*rate+i*step),b=Math.min(data.length,Math.floor(start*rate+(i+1)*step))
  let lo=data[a]||0,hi=lo
  for(let j=a+1;j<b;j++){lo=Math.min(lo,data[j]);hi=Math.max(hi,data[j])}
  extrema[2*i]=hi
  extrema[2*i+1]=lo
  peak=Math.max(peak,hi,-lo)
 }
 const limit=peak||1,scale=51/limit,label=Number(limit.toPrecision(3))
 let d=''
 for(let i=0;i<bins;i++){
  const hi=extrema[2*i],lo=extrema[2*i+1]
  d+=(i?'L':'M')+(65+i*911/bins).toFixed(2)+' '+(64-hi*scale).toFixed(2)+(hi!==lo?'V'+(64-lo*scale).toFixed(2):'')
 }
 return `<rect x="65" y="10" width="911" height="108" fill="#f0f7f4"/><path stroke="#b7cec7" d="M65 64h911"/>
  <path fill="none" stroke="#075950" stroke-width="1.2" d="${d}"/><text x="56" y="20" text-anchor="end">+${label}</text><text x="56" y="69" text-anchor="end">0</text><text x="56" y="116" text-anchor="end">−${label}</text>`
}

// Only style the live plot. Figures clone its SVG at the original 1000 x 350 scale.
function fitEditorAxes(surface){
 const css=document.createElement('style')
 surface.before(css)
 new ResizeObserver(([{contentRect:{width,height}}])=>{
  if(!width||!height)return
  const font=width<540?11:12
  const sx=font*1000/(13*width),sy=font*350/(13*height)
  const plot='#surface>svg>text'
  css.textContent=`
   ${plot}{transform-box:fill-box;transform-origin:right center;transform:scale(${sx},${sy});pointer-events:none}
   ${plot}[y="340"]{transform-origin:center center}
   ${plot}[x="10"]{transform-origin:left center}
   ${plot}[x="56"]{paint-order:stroke;stroke:white;stroke-width:2px}
   ${plot}[y="116"]{display:${height<285?'none':'inline'}}
   ${plot}[y="320"]{display:${height<230?'none':'inline'}}
   ${plot}[y="340"][text-anchor="middle"]:has(+text[x="10"]){transform-origin:right center}
   ${width<760?`
    ${plot}[x="56"]{transform-origin:left center;transform:translateX(-4px) scale(${sx},${sy})}
    ${plot}[x="10"]{display:none}
    ${plot}[y="340"][x="65"]{transform-origin:left center}
   `:''}
  `
 }).observe(surface)
}
