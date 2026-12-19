// Exercise the shipped, self-contained Praat.html in Chrome.
const { chromium } = require('playwright-core');
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const path = require('node:path');
const { pathToFileURL } = require('node:url');

function wavInfo(b) {
  assert.equal(b.toString('ascii',0,4),'RIFF');
  assert.equal(b.toString('ascii',8,12),'WAVE');
  let fmt, data;
  for(let pos=12;pos+8<=b.length;){
    const tag=b.toString('ascii',pos,pos+4), n=b.readUInt32LE(pos+4), off=pos+8;
    if(tag==='fmt ')fmt={format:b.readUInt16LE(off),channels:b.readUInt16LE(off+2),rate:b.readUInt32LE(off+4),bits:b.readUInt16LE(off+14)};
    if(tag==='data')data=b.subarray(off,off+n);
    pos=off+n+(n%2);
  }
  assert.ok(fmt&&data,'WAV contains format and data');
  assert.equal(fmt.format,1);assert.equal(fmt.bits,16);
  const samples=new Float32Array(Math.floor(data.length/(2*fmt.channels)));
  for(let i=0;i<samples.length;i++)samples[i]=data.readInt16LE(i*2*fmt.channels)/32768;
  return {...fmt,samples,duration:samples.length/fmt.rate};
}
function rms(w,from=0.15,to=0.85){
  const a=Math.floor(from*w.samples.length),b=Math.floor(to*w.samples.length);
  let sum=0;for(let i=a;i<b;i++)sum+=w.samples[i]**2;
  return Math.sqrt(sum/(b-a));
}
function frequency(w,from=0.2,to=0.8){
  // A windowed spectrum tolerates the small discontinuities at PSOLA joins.
  const a=Math.floor(from*w.samples.length),b=Math.floor(to*w.samples.length),stride=4;
  const x=[];
  for(let i=a;i<b;i+=stride)x.push(w.samples[i]*Math.sin(Math.PI*(i-a)/(b-a))**2);
  let best=0,peak=-Infinity;
  for(let f=50;f<=1200;f++){
    const c=2*Math.cos(2*Math.PI*f/(w.rate/stride));
    let z1=0,z2=0;
    for(const v of x){const z=v+c*z1-z2;z2=z1;z1=z;}
    const p=z1*z1+z2*z2-c*z1*z2;
    if(p>peak){peak=p;best=f;}
  }
  return best;
}
function near(actual,expected,tolerance,label){
  assert.ok(Math.abs(actual-expected)<=tolerance,label+': expected '+expected+' ± '+tolerance+', got '+actual);
}
(async()=>{
  const browser=await chromium.launch({channel:'chrome'});
  try{
    const page=await browser.newPage({viewport:{width:1400,height:1000}});
    page.setDefaultTimeout(90000);
    const errors=[];page.on('pageerror',e=>errors.push(e.message));
    const loc=s=>page.locator(s), click=s=>loc(s).click();
    await page.goto(pathToFileURL(path.resolve(__dirname,'../outputs/Praat.html')).href);
    await page.waitForFunction(()=>document.querySelector('#status').textContent==='WASM ready'&&document.querySelector('#name').textContent!=='Sound editor');
    await click('[data-tab="synthesis"]');
    const action=a=>click('#synthesis [data-action="'+a+'"]');
    const tab=t=>click('#synthesis [data-tab="'+t+'"]');
    const field=(id,v)=>loc('#synthesis [data-id="'+id+'"]').fill(String(v));
    const choose=(id,v)=>loc('#synthesis [data-id="'+id+'"]').selectOption(v);
    async function create(a,allowSilence=false){
      const n=await loc('#list button').count();
      await action(a);
      await page.waitForFunction(n=>document.querySelectorAll('#list button').length>n,n);
      const name=await loc('#name').innerText();
      const pending=page.waitForEvent('download');
      await click('#save');const d=await pending;
      const bytes=await fs.readFile(await d.path());
      const w=wavInfo(bytes);
      console.log(a,name,'duration',w.duration.toFixed(3),'RMS',rms(w).toFixed(4));
      assert.ok(w.samples.length>0&&(allowSilence||rms(w)>0.00001),'nonempty audio');
      return w;
    }
    await tab('generate');
    await choose('genType','tone');await field('freq',220);await field('genDur',1);
    let tone=await create('generate');
    near(tone.duration,1,.002,'tone duration');near(frequency(tone),220,1,'tone pitch');
    await click('#play');assert.match(await loc('#play').innerText(),/Stop/);
    await click('#play');assert.match(await loc('#play').innerText(),/Play/);
    await tab('tiers');await action('load');
    await page.waitForFunction(()=>document.querySelector('#synthesis [data-id="status"]').textContent.includes('Pitch track loaded'));
    assert.ok(await loc('#synthesis [data-id="plot"] circle').count()>5);
    // Modify a point and remove another, then transpose the whole tier.
    await loc('#synthesis [data-id="plot"] circle').nth(10).click();
    await field('value',230);await action('apply');
    await loc('#synthesis [data-id="plot"] circle').nth(25).click();await action('remove');
    await field('time',.505);await field('value',220);await action('add');
    await action('reset');
    await loc('#synthesis [data-id="plot"] circle').nth(10).click();
    await field('value',230);await action('apply');
    await loc('#synthesis [data-id="plot"] circle').nth(25).click();await action('remove');
    await field('time',.505);await field('value',220);await action('add');
    await field('semitones',12);await action('transpose');
    await click('#synthesis [data-tier="duration"]');
    await field('value',1.5);await action('apply');
    await action('keep');await page.waitForFunction(()=>document.querySelector('#list').innerText.includes('edited.Manipulation'));assert.match(await loc('#list').innerText(),/edited.PitchTier/);assert.match(await loc('#list').innerText(),/edited.DurationTier/);let shifted=await create('resynth');
    near(shifted.duration,1.5,.06,'stretched duration');
    near(frequency(shifted),440,4,'octave shift');
    // Voice change starts from the shifted result.
    await tab('voice');await field('formant',1);await field('median',330);await field('stretch',1.2);
    let voice=await create('voice');
    near(voice.duration,1.8,.1,'voice duration');near(frequency(voice),330,5,'voice median');
    await tab('filter');await field('low',100);await field('high',600);await field('smooth',50);
    await loc('#list button').filter({hasText:'generated.wav'}).first().click();
    await choose('filterType','pass');let pass=await create('filter');
    near(frequency(pass),220,5,'pass-band pitch');
    // Compare both filters using the same clean tone.
    await loc('#list button').filter({hasText:'generated.wav'}).first().click();
    await choose('filterType','stop');let stop=await create('filter',true);
    assert.ok(rms(stop)<rms(pass)*.25,'stop band attenuates the tone');
    await tab('generate');await choose('genType','sweep');await field('freq',220);await field('endFreq',880);await field('genDur',.5);
    let sweep=await create('generate');
    assert.ok(frequency(sweep,.65,.85)>frequency(sweep,.15,.35)*1.5,'sweep rises');
    await choose('genType','noise');let noise=await create('generate');
    assert.ok(rms(noise)>.02,'white noise has energy');
    await choose('genType','vowel');await field('freq',120);
    for(const v of ['a','i','u','e','o']){await choose('vowel',v);let vowel=await create('generate');near(vowel.duration,.5,.002,'vowel duration');}
    await choose('genType','formula');await field('formula','0.2*sin(2*pi*330*x)');
    let formula=await create('generate');near(frequency(formula),330,1,'formula pitch');
    assert.deepEqual(errors,[],'no browser exceptions');
    console.log('PASS: bundled synthesis integration');
  }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});

