const fs=require('fs'),read=p=>fs.readFileSync(p,'utf8')
const glue=read('package/dist/praat.mjs').replaceAll('import.meta.url','self.location.href').replace('export default PraatModule;','')
const worker=glue+'; (async()=>{'+read('runner.js').replace('BINARY',fs.readFileSync('package/dist/praat.wasm').toString('base64'))+'})()'
const app=read('desktop-app.js').replace('/* MEASUREMENTS */',()=>read('measurements.js')).replace('/* OBJECT TOOLS */',()=>read('object-tools.js')).replace('/* DESKTOP */',()=>['editing','desktop','fasttrack-ui','menus'].map(n=>read(n+'.js')).join('\n'))
const lookup='function byId(id){return document.getElementById(id)||window.findDetached?.(id)}\n'
const scripts=lookup+['grid','gridTools','analyses','objectPlot','spectrum','synthesis','record','native','editor-axes','graphics','picture','fields','renderers','shortcuts','autosave','progress','registry','native-form'].map(x=>read(x+'.js')).concat(require('./fasttrack/bundle.cjs')(),app).join('\n;\n').replaceAll('id=>document.getElementById(id)','id=>byId(id)').replace('k=[s.id,...args]','k=[s.id,s.revision,...args]').replaceAll('#075950','#111111').replaceAll('#f0f7f4','#ffffff')
new Function(scripts);new Function(worker)
const html=read('studio.html').replace('</head>',()=>'<style>'+read('desktop.css')+read('registry.css')+read('native-form.css')+'</style></head>').replace('<div id="plot">','<div id="extra"></div><div id="plot">').replace('MODULES',()=>scripts.replaceAll('</script','<\\/script')).replace('ENGINE',()=>worker)
fs.writeFileSync('../outputs/Praat.html',html)
