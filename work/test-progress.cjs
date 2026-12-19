const assert=require('node:assert/strict')
const fs=require('node:fs')
const vm=require('node:vm')
const workers=[],notices=[]
let now=0,tick
class FakeWorker{
 constructor(){workers.push(this);this.messages=[]}
 postMessage(data){this.messages.push(data)}
 terminate(){this.terminated=true}
 reply(data){this.onmessage?.({data})}
 fail(message){this.onerror?.({message})}
}
const context=vm.createContext({Worker:FakeWorker,Blob:class{},URL:{createObjectURL:()=> 'blob:worker',revokeObjectURL:()=>{}},Date:{now:()=>now},setInterval:fn=>{tick=fn}})
vm.runInContext(fs.readFileSync(__dirname+'/progress.js','utf8'),context)
const make=vm.runInContext('createWorkerController',context)
const text=vm.runInContext('workerJobText',context)
const status={},button={},controller=make({source:()=>'',status,cancelButton:button,notify:(...args)=>notices.push(args)})
let state;controller.subscribe(s=>state=s)
async function test(){
 controller.start();assert.match(status.textContent,/Starting engine/);assert.equal(button.hidden,false)
 const first=controller.run('To Pitch: 0, 75, 600\nTo Intensity: 75, 0, "yes"')
 const firstError=assert.rejects(first,/cancelled/)
 const second=controller.run('To Formant (burg): 0, 5, 5500, 0.025, 50')
 const third=controller.run('writeInfoLine: "test"')
 const thirdError=assert.rejects(third,/cancelled/)
 assert.match(text(state,second.jobId),/Queue position 2/)
 workers[0].reply({ready:true});assert.match(status.textContent,/Calculating sound overlays/)
 assert.match(status.textContent,/2 queued/)
 now=16000;tick();assert.match(status.textContent,/0:16 elapsed.*progress unavailable/)
 third.cancel();await thirdError;assert.equal(state.queue.length,1)
 button.onclick();await firstError;assert.equal(workers[0].terminated,true)
 assert.match(status.textContent,/Starting engine/)
 workers[1].reply({ready:true});assert.match(status.textContent,/Calculating formants/)
 workers[1].reply({info:'done'});assert.equal((await second).info,'done');assert.equal(button.hidden,true)
 const failing=controller.run('bad script');const failure=assert.rejects(failing,/bad command/)
 workers[1].reply({error:'bad command'});await failure;assert.match(status.textContent,/WASM ready/)
 const crash=controller.run('crash');const crashed=assert.rejects(crash,/crashed/)
 const retained=controller.run('retained');workers[1].fail('crashed');await crashed
 workers[2].reply({ready:true});workers[2].reply({info:'retained'});assert.equal((await retained).info,'retained')
 workers[2].fail('idle crash');workers[3].reply({fatal:'initialization failed'})
 assert.match(status.textContent,/Engine stopped/);assert.equal(button.textContent,'Retry engine')
 button.onclick();workers[4].reply({ready:true});assert.match(status.textContent,/WASM ready/)
 assert(notices.some(([message,error])=>error&&message==='bad command'))
 console.log('PASS worker timing, queue, cancellation, recovery and failures')
}
test().catch(e=>{console.error(e);process.exitCode=1})
