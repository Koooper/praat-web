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
