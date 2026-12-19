const encoded='BINARY',binary=Uint8Array.fromBase64?Uint8Array.fromBase64(encoded):Uint8Array.from(atob(encoded),c=>c.charCodeAt(0))
async function init(){
 const p=await PraatModule({print:line=>{
  const match=/^FT_CANDIDATE (\d+) (\d+) (\d+)$/.exec(line)
  if(match)postMessage({candidate:match.slice(1).map(Number)})
 },wasmBinary:binary,locateFile:()=>'/praat.wasm'})
 p.praatInit()
 p.FS.mkdir('/in');p.FS.mkdir('/out')
 return p
}
let first
try{first=await init()}catch(e){postMessage({fatal:String(e)});return}
self.onmessage=async ({data:{script,inputs,load,collect}})=>{
 try{
 const p=first||await init();first=null
 for(const [path,bytes] of inputs)p.FS.writeFile('/in/'+path,bytes)
 const ids=[]
 for(const path of load){
  p.executeScript('Read from file: "/in/'+path.replaceAll('"','""')+'"\n')
  ids.push(+p.listObjects().trim().split('\n').pop().split(' ')[0])
 }
 if(ids.length>1)p.executeScript(ids.map((id,i)=>(i?'plusObject: ':'selectObject: ')+id).join('\n')+'\n')
 const info=p.executeScript(script+'\n'),objects=p.listObjects()
 const files=p.FS.readdir('/out').filter(n=>!n.startsWith('.')&&p.FS.isFile(p.FS.stat('/out/'+n).mode)).map(n=>[n,p.FS.readFile('/out/'+n)])
 let warnings=[]
 if(collect)for(const line of objects.trim().split('\n')){
  const [id,type,...parts]=line.split(' ')
  if(!id||(collect!=='all'&&!collect.includeInputs&&ids.includes(+id)))continue
  const name=(parts.slice(1).join(' ')||type).replace(/[^\p{L}\p{N}_.-]/gu,'_')
  const wav=type==='Sound'&&!collect.native
  const ext=wav?'wav':type
  try{
   p.selectObject(+id)
   p.executeScript((wav?'Save as WAV file':type==='TextGrid'?'Save as text file':'Save as binary file')+': "/tmp/keep"\n')
   files.push([name+'.'+ext,p.FS.readFile('/tmp/keep')])
  }catch(e){warnings.push('Could not keep '+line+': '+String(e))}
 }
 postMessage({info:info+(warnings.length?'\n'+warnings.join('\n'):''),objects,files})
 }catch(e){postMessage({error:String(e)})}
}
// Read once per worker. Subsequent jobs use fresh modules and need no metadata.
let registry
try{registry=JSON.parse(first.commandRegistry())}
catch(e){console.warn('Native command registry unavailable',e)}
postMessage({ready:true,registry})
