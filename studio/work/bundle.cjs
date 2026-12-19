const fs=require('fs'),read=p=>fs.readFileSync(p,'utf8')
const glue=read('package/dist/praat.mjs').replaceAll('import.meta.url','self.location.href').replace('export default PraatModule;','')
const worker=glue+'; (async()=>{'+read('runner.js').replace('BINARY',fs.readFileSync('package/dist/praat.wasm').toString('base64'))+'})()'
const scripts=['grid','gridTools','analyses','../../work/objectPlot','spectrum','synthesis','record','native','graphics','../../work/shortcuts','../../work/autosave','../../work/progress','app'].map(x=>read(x+'.js')).join('\n;\n')
new Function(scripts);new Function(worker)
const html=read('studio.html').replace('MODULES',()=>scripts.replaceAll('</script','<\\/script')).replace('ENGINE',()=>worker)
fs.writeFileSync('../outputs/Praat.html',html)

