const fs=require('node:fs')
module.exports=function bundle(){
 const read=file=>fs.readFileSync(__dirname+'/'+file,'utf8')
 const scripts=['trackAutoselectProcedure','findError','predictFormants','addAcousticInfoToTable']
 // Report each completed score through Praat's console. The final writeInfoLine
 // in the caller replaces the temporary progress text before returning.
 const marker='    .error#[z] = round (.error#[z] * 10) / 10'
 const source=scripts.map(name=>read(name+'.praat').replace(/^include utils\/importFunctions\.praat/,'')).join('\n')
  .replace(marker,marker+'\n    writeInfoLine: "FT_CANDIDATE ", z, " ", .number_of_steps, " ", .cutoffs#[z]')
 return '/*\n'+read('LICENSE')+'\n*/\n'+read('../fasttrack.js').replace('/*FASTTRACK_SOURCE*/""',()=>JSON.stringify(source))
}
