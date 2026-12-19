const fs=require('node:fs')
module.exports=function bundle(){
 const read=file=>fs.readFileSync(__dirname+'/'+file,'utf8')
 const scripts=['trackAutoselectProcedure','findError','predictFormants','addAcousticInfoToTable']
 const source=scripts.map(name=>read(name+'.praat').replace(/^include utils\/importFunctions\.praat/,'')).join('\n')
 return '/*\n'+read('LICENSE')+'\n*/\n'+read('../fasttrack.js').replace('/*FASTTRACK_SOURCE*/""',()=>JSON.stringify(source))
}
