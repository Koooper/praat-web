const fs=require('node:fs')
const wasm=fs.readFileSync('package/dist/praat.wasm')
fs.mkdirSync('../dist/studio',{recursive:true})
fs.writeFileSync('../dist/praat.wasm',wasm)
for(const [source,folder,prefix] of [['../outputs/Praat.html','','./'],['../studio/outputs/Praat.html','studio/','../']]){
  let html=fs.readFileSync(source,'utf8')
  const start=html.indexOf('const encoded='),end=html.indexOf('async function init()',start)
  if(start<0||end-start<32000000||!html.slice(start,end).includes(wasm.toString('base64')))throw Error('Unexpected embedded runtime in '+source)
  html=html.slice(0,start)+'const response=await fetch("WASM_URL");if(!response.ok)throw Error("Engine download failed");const binary=new Uint8Array(await response.arrayBuffer());\n'+html.slice(end)
  const marker="$('engine').textContent"
  if(!html.includes(marker))throw Error('Missing worker loader')
  html=html.replace(marker,()=>marker+".replace('WASM_URL',new URL('"+prefix+"praat.wasm',document.baseURI).href)")
  html=html.replace('</head>','<link rel="license" href="'+prefix+'COPYING.txt"><link rel="author" href="'+prefix+'source.html"></head>')
  fs.writeFileSync('../dist/'+folder+'index.html',html)
}
fs.copyFileSync('../COPYING','../dist/COPYING.txt')
fs.copyFileSync('../source.html','../dist/source.html')
