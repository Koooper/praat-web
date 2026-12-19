// Optional native comparison: node work/test-fasttrack-parity.mjs /path/to/praat_barren
import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import {execFileSync} from 'node:child_process'
import PraatModule from './package/dist/praat.mjs'
import bundle from './fasttrack/bundle.cjs'

const makeScript=new Function(bundle()+';return fastTrackScript')()
const native=process.argv[2] && path.resolve(process.argv[2])
const tmp=fs.mkdtempSync(path.join(os.tmpdir(),'praat-ft-'))
try {
 const progress=[]
 const p=await PraatModule({print:line=>{if(line.startsWith('FT_CANDIDATE '))progress.push(line)}})
 p.praatInit()
 p.FS.mkdir('/out')
 // Generate one PCM file for both engines. Seed the low-level noise for repeatability.
 p.executeScript(`random_initializeWithSeedUnsafelyButPredictably: 9381
Create Sound from formula: "test", 1, 0, 0.5, 22050, "0.1*sin(2*pi*120*x)+0.2*sin(2*pi*620*x)+0.12*sin(2*pi*1600*x)+0.1*sin(2*pi*2700*x)+0.01*randomGauss(0,1)"
Save as WAV file: "/tmp/vowel.wav"
Remove
`)
 fs.writeFileSync(path.join(tmp,'vowel.wav'),p.FS.readFile('/tmp/vowel.wav'))
 const version=p.executeScript('writeInfoLine: praatVersion$\n').trim()
 for(const [method,count,steps] of [['burg',3,20],['robust',4,4]]){
  const script=makeScript({start:0.1,end:0.42,low:4700,high:7550,steps,coeff:5,count,method,step:2,heuristics:true})
  const scores=p.executeScript('Read from file: "/tmp/vowel.wav"\n'+script+'\n').trim()
  assert.equal(progress.length,steps)
  progress.length=0
  const csv=p.FS.readFile('/out/tracks.csv',{encoding:'utf8'}).trim()
  assert.equal(scores.split('\n').length,steps+1)
  assert(csv.split('\n').length>100)
  assert(csv.startsWith('time,f1,b1,f2,b2,f3,b3,'))
  if(native){
   fs.writeFileSync(path.join(tmp,'test.praat'),'Read from file: "vowel.wav"\n'+script.replaceAll('/out/','')+'\n')
   const reference=execFileSync(native,['--FULL-TRUST','--run','test.praat'],{cwd:tmp,encoding:'utf8'})
   assert.equal(scores,reference.trim().replaceAll('\r','').replace(/^FT_CANDIDATE .*\n/gm,''))
   const rows=csv.split('\n'),expected=fs.readFileSync(path.join(tmp,'tracks.csv'),'utf8').trim().split(/\r?\n/)
   assert.equal(rows.length,expected.length)
   rows.forEach((r,i)=>assert.equal(r,expected[i],method+' row '+i))
  }
  console.log('PASS',version,method,steps,'candidates, winner',scores.split(' ')[0]+' Hz,',csv.split('\n').length-1,'frames',native?'matched native':'')
  p.executeScript('select all\nRemove\n')
 }
} finally {fs.rmSync(tmp,{recursive:true,force:true})}
