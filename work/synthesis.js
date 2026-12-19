/* Praat synthesis and manipulation panel */
(() => {
  'use strict';
  window.synthesisUI = (root, ctx) => {
    const host = document.createElement('div');
    host.className = 'syn';
    root.replaceChildren(host);
    host.innerHTML = `
      <style>
      .syn{color:#203b39;font:15px/1.45 system-ui,sans-serif}
      .syn *{box-sizing:border-box}
      .syn .syn-tabs,.syn .syn-row{display:flex;align-items:center;flex-wrap:wrap;gap:9px}
      .syn .syn-tabs{margin:0 0 18px;border-bottom:1px solid #d2ddd5;padding-bottom:12px}
      .syn button,.syn input,.syn select,.syn textarea{font:inherit}
      .syn button{border:1px solid #afc4b9;border-radius:7px;background:#fffef8;color:#185b51;padding:8px 13px;cursor:pointer}
      .syn button[aria-pressed=true],.syn button.syn-primary{background:#006b5d;color:white;border-color:#006b5d}
      .syn button:disabled{opacity:.5;cursor:default}
      .syn input,.syn select,.syn textarea{border:1px solid #afc4b9;border-radius:6px;background:#fffef9;color:#203b39;padding:7px 9px;min-width:0}
      .syn input[type=number]{width:104px}
      .syn label{display:flex;flex-direction:column;gap:4px;font-size:13px;font-weight:600}
      .syn h3{font:normal 25px Georgia,serif;margin:0 0 6px}
      .syn p{margin:4px 0 14px}
      .syn .syn-muted{color:#536b64;font-size:13px}
      .syn .syn-fields{display:flex;align-items:end;gap:12px;flex-wrap:wrap;margin:14px 0}
      .syn .syn-box{border:1px solid #d0dbd2;background:#f9f9f1;border-radius:10px;padding:14px;margin:12px 0}
      .syn .syn-plot{width:100%;height:auto;display:block;touch-action:none;cursor:crosshair;background:#fffef9;border:1px solid #ccd9cf;border-radius:8px;margin:10px 0}
      .syn .syn-plot:focus{outline:2px solid #008978;outline-offset:2px}
      .syn textarea{width:100%;min-height:76px;font:13px/1.5 Consolas,monospace}
      .syn .syn-status{min-height:1.5em;overflow-wrap:anywhere}
      .syn .syn-hide{display:none!important}
      </style>
      <div class="syn-tabs" role="group" aria-label="Synthesis tools">
        <button data-tab="tiers" aria-pressed="true">Pitch &amp; duration</button>
        <button data-tab="voice" aria-pressed="false">Voice change</button>
        <button data-tab="filter" aria-pressed="false">Filter</button>
        <button data-tab="generate" aria-pressed="false">Generate</button>
      </div>
      <div data-pane="tiers">
        <h3>Pitch and duration tiers</h3>
        <p class="syn-muted">Edit a pitch contour or local duration ratios, then resynthesize the full sound with overlap-add.</p>
        <div class="syn-row">
          <button data-action="load">Load pitch track</button>
          <button data-tier="pitch" aria-pressed="true">Pitch (Hz)</button>
          <button data-tier="duration" aria-pressed="false">Duration (×)</button>
        </div>
        <details>
          <summary>Pitch analysis settings</summary>
          <div class="syn-fields">
            <label>Floor (Hz)<input data-id="tierFloor" type="number" value="75" min="40" max="500" step="1"></label>
            <label>Ceiling (Hz)<input data-id="tierCeil" type="number" value="600" min="100" max="1500" step="1"></label>
            <label>Time step (s)<input data-id="tierStep" type="number" value="0.01" min="0.005" max="0.05" step="0.005"></label>
          </div>
          <p class="syn-muted">Load the pitch track again to apply changed settings. Reloading discards current tier edits.</p>
        </details>
        <div class="syn-box">
          <div class="syn-muted" data-id="hint">Load the pitch track to edit its points.</div>
          <svg class="syn-plot" data-id="plot" viewBox="0 0 720 246" preserveAspectRatio="none" tabindex="0" role="img" aria-label="Editable tier plot"></svg>
          <div class="syn-fields">
            <label>Time (s)<input data-id="time" type="number" step="0.01"></label>
            <label data-id="valueLabel">Pitch (Hz)<input data-id="value" type="number" step="0.1"></label>
            <button data-action="apply">Apply point</button>
            <button data-action="add">Add point</button>
            <button data-action="remove">Remove</button>
            <button data-action="reset">Reset tiers</button>
          </div>
          <div class="syn-muted">Select or drag a point. Double-click the plot to add one.</div>
        </div>
        <div class="syn-fields">
          <label>Transpose (semitones)<input data-id="semitones" type="number" value="0" step="1" min="-24" max="24"></label>
          <button data-action="transpose">Apply transpose</button>
          <button class="syn-primary" data-action="resynth">Resynthesize WAV</button><button data-action="keep">Keep Manipulation &amp; tiers</button>
        </div>
      </div>
      <div data-pane="voice" class="syn-hide">
        <h3>Change voice</h3>
        <p class="syn-muted">Use Praat’s Change gender operation to adjust formants, pitch and duration.</p>
        <div class="syn-fields">
          <label>Formant shift (×)<input data-id="formant" type="number" value="1.1" min="0.5" max="2" step="0.05"></label>
          <label>Pitch median (Hz)<input data-id="median" type="number" value="0" min="0" max="1200" step="1"></label>
          <label>Pitch range (×)<input data-id="range" type="number" value="1" min="0" max="3" step="0.1"></label>
          <label>Duration (×)<input data-id="stretch" type="number" value="1" min="0.25" max="3" step="0.05"></label>
          <label>Pitch floor (Hz)<input data-id="floor" type="number" value="75" min="40" max="500" step="1"></label>
          <label>Pitch ceiling (Hz)<input data-id="ceiling" type="number" value="600" min="100" max="1500" step="1"></label>
        </div>
        <p class="syn-muted">A pitch median of 0 preserves the original median.</p>
        <button class="syn-primary" data-action="voice">Create changed voice</button>
      </div>
      <div data-pane="filter" class="syn-hide">
        <h3>Filter sound</h3>
        <p class="syn-muted">Apply a Hann-band frequency filter to the full sound.</p>
        <div class="syn-fields">
          <label>Filter type<select data-id="filterType"><option value="pass">Pass band</option><option value="stop">Stop band</option></select></label>
          <label>Low edge (Hz)<input data-id="low" type="number" value="300" min="0" step="10"></label>
          <label>High edge (Hz)<input data-id="high" type="number" value="3400" min="1" step="10"></label>
          <label>Smoothing (Hz)<input data-id="smooth" type="number" value="100" min="1" step="10"></label>
        </div>
        <button class="syn-primary" data-action="filter">Create filtered sound</button>
      </div>
      <div data-pane="generate" class="syn-hide">
        <h3>Generate a sound</h3>
        <p class="syn-muted">Create a new sound directly in Praat.</p>
        <div class="syn-fields">
          <label>Sound type<select data-id="genType"><option value="tone">Pure tone</option><option value="sweep">Frequency sweep</option><option value="noise">White noise</option><option value="vowel">Vowel</option><option value="formula">Formula</option></select></label>
          <label>Duration (s)<input data-id="genDur" type="number" value="1" min="0.05" max="60" step="0.05"></label>
          <label>Sample rate (Hz)<select data-id="rate"><option>22050</option><option selected>44100</option><option>48000</option></select></label>
          <label data-gen="tone sweep vowel">Frequency / F0 (Hz)<input data-id="freq" type="number" value="220" min="40" max="3000" step="1"></label>
          <label data-gen="sweep" class="syn-hide">End frequency (Hz)<input data-id="endFreq" type="number" value="880" min="40" max="10000" step="1"></label>
          <label data-gen="vowel" class="syn-hide">Vowel<select data-id="vowel"><option value="a">/a/</option><option value="i">/i/</option><option value="u">/u/</option><option value="e">/e/</option><option value="o">/o/</option></select></label>
          <label>Amplitude (0–1)<input data-id="amp" type="number" value="0.3" min="0.01" max="0.95" step="0.05"></label>
        </div>
        <label data-gen="formula" class="syn-hide">Praat formula in x (seconds)<textarea data-id="formula">0.3 * sin(2*pi*220*x)</textarea></label>
        <p class="syn-muted">Tone, sweep and vowel sounds have a short fade at each end.</p>
        <button class="syn-primary" data-action="generate">Generate WAV</button>
      </div>
      <p class="syn-status syn-muted" data-id="status" aria-live="polite"></p>`;
    const q = id => host.querySelector('[data-id="'+id+'"]');
    const all = s => Array.from(host.querySelectorAll(s));
    const act = s => host.querySelector('[data-action="'+s+'"]');
    const clamp = (v,a,b) => Math.max(a,Math.min(b,v));
    const num = (id,lo,hi) => {
      const v=Number(q(id).value);
      if(!Number.isFinite(v)||v<lo||v>hi||q(id).value.trim()==='') throw Error('Enter a value from '+lo+' to '+hi+' for '+(q(id).previousSibling?.textContent||id)+'.');
      return v;
    };
    let tab='tiers', tier='pitch', pitch=[], duration=[], original=[], pitchTransforms=[], selected=-1, loaded=false, dirtyPitch=false, dirtyDur=false, busy=false, token=0, drag=null, domain=[50,500], soundKey='', manip='';
    const key = () => {const s=ctx.sound(); return s ? String(s.id)+'|'+s.name+'|'+s.duration : '';};
    const length = () => Math.max(0,Number(ctx.sound()?.duration)||0);
    const status = s => {q('status').textContent=s;};
    const setBusy = v => {
      busy=v;
      all('button').forEach(b=>{b.disabled=v;});
      if(!v) updateButtons();
    };
    function updateButtons(){
      const has=!!ctx.sound();
      ['load','resynth','keep','voice','filter'].forEach(a=>{act(a).disabled=!has||((a==='resynth'||a==='keep')&&!loaded);});
      ['apply','add','remove','reset','transpose'].forEach(a=>{act(a).disabled=!loaded||(a==='remove'&&selected<0)||(a==='transpose'&&!pitch.length);});
    }
    function refresh(){
      if(key()!==soundKey){
        soundKey=key(); token++; loaded=false; pitch=[]; duration=[]; original=[]; pitchTransforms=[]; selected=-1; dirtyPitch=false; dirtyDur=false; drag=null;
        status(ctx.sound() ? 'Selected sound: '+ctx.sound().name : 'Select or import a sound to use the editing tools.');
      }
      draw();
      if(!busy) updateButtons();
    }
    function chooseTab(t){
      tab=t;
      all('[data-tab]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.tab===t)));
      all('[data-pane]').forEach(p=>p.classList.toggle('syn-hide',p.dataset.pane!==t));
    }
    function chooseTier(t){
      tier=t; selected=t==='duration'&&duration.length===1?0:-1;
      all('[data-tier]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.tier===t)));
      draw(); updateButtons();
    }
    const pts=()=>tier==='pitch'?pitch:duration;
    const W=720,H=246,L=60,R=18,T=18,B=36,PW=W-L-R,PH=H-T-B;
    const xAt=t=>L+PW*t/(length()||1);
    const yAt=v=>T+PH*(domain[1]-v)/(domain[1]-domain[0]);
    const pointAt=e=>{
      const r=q('plot').getBoundingClientRect();
      const x=(e.clientX-r.left)*W/r.width, y=(e.clientY-r.top)*H/r.height;
      const t=clamp((x-L)/PW,0,1)*length();
      const v=clamp(domain[1]-(y-T)/PH*(domain[1]-domain[0]),tier==='pitch'?35:0.25,tier==='pitch'?1500:3);
      return {t,v};
    };
    function draw(keepDomain=false){
      const svg=q('plot'), a=pts(), dur=length();
      if(!keepDomain){
        if(tier==='duration') domain=[0,3];
        else {
          let lo=100,hi=300;
          for(const p of a){lo=Math.min(lo,p.v*.85);hi=Math.max(hi,p.v*1.15);}
          domain=[Math.max(0,Math.floor(lo/50)*50),Math.min(1500,Math.ceil(hi/50)*50)];
          if(domain[1]<=domain[0])domain=[0,1500];
        }
      }
      let s='';
      for(let i=0;i<=4;i++){
        const v=domain[0]+(domain[1]-domain[0])*i/4,y=yAt(v);
        s+=`<line x1="${L}" y1="${y}" x2="${W-R}" y2="${y}" stroke="#dbe4dc"/><text x="${L-8}" y="${y+4}" text-anchor="end" fill="#536b64" font-size="12">${tier==='pitch'?Math.round(v):v.toFixed(2)}</text>`;
      }
      for(let i=0;i<=5;i++){
        const x=L+PW*i/5;
        s+=`<line x1="${x}" y1="${T}" x2="${x}" y2="${H-B}" stroke="#e5eae3"/><text x="${x}" y="${H-13}" text-anchor="middle" fill="#536b64" font-size="12">${(dur*i/5).toFixed(dur<3?2:1)}</text>`;
      }
      if(a.length){
        const sorted=a.map((p,i)=>({...p,i})).sort((u,v)=>u.t-v.t);
        let d=`M ${L} ${yAt(sorted[0].v)} `+sorted.map(p=>`L ${xAt(p.t)} ${yAt(p.v)}`).join(' ')+` L ${W-R} ${yAt(sorted[sorted.length-1].v)}`;
        s+=`<path d="${d}" fill="none" stroke="#087d6b" stroke-width="2" vector-effect="non-scaling-stroke"/>`;
        for(const p of sorted) s+=`<circle cx="${xAt(p.t)}" cy="${yAt(p.v)}" r="${p.i===selected?6:3.5}" fill="${p.i===selected?'#c77732':'#087d6b'}" stroke="white" stroke-width="1"/>`;
      }
      svg.innerHTML=s;
      q('hint').textContent=loaded ? (tier==='pitch'?'Pitch points · '+a.length+' shown':'Duration ratios · 1.0 preserves the original duration') : 'Load the pitch track to edit its points.';
      q('valueLabel').firstChild.textContent=tier==='pitch'?'Pitch (Hz)':'Duration ratio';
      const p=a[selected];
      q('time').value=(p?.t??dur/2).toFixed(3);
      q('value').value=(p?.v??(tier==='pitch'?150:1)).toFixed(tier==='pitch'?1:2);
    }
    const scriptNum=n=>Number(n).toFixed(6).replace(/0+$/,'').replace(/\.$/,'')||'0';
    async function perform(fn){
      if(busy)return;
      setBusy(true);
      try{await fn();}catch(e){status('Could not complete: '+(e?.message||String(e)));ctx.message?.('Synthesis: '+(e?.message||String(e)));}
      finally{setBusy(false);}
    }
    async function load(){
      if(!ctx.sound())return;
      const lo=num('tierFloor',40,500), hi=num('tierCeil',100,1500), step=num('tierStep',.005,.05);
      if(hi<=lo)throw Error('Pitch ceiling must exceed the floor.');
      const analysis='To Manipulation: '+[step,lo,hi].map(scriptNum).join(', ')+'\n';
      const my=++token, current=key();
      status('Extracting the pitch tier…');
      const script=analysis+`Extract pitch tier
n = Get number of points
writeInfoLine: "SYNCOUNT ", n
if n > 0
  stride = max(1, ceiling(n / 240))
  for i from 1 to n
    if (i - 1) mod stride = 0 or i = n
      t = Get time from index: i
      v = Get value at index: i
      appendInfoLine: "SYNPT ", i, " ", t, " ", v
    endif
  endfor
endif
`;
      const r=await ctx.run(script);
      if(my!==token||current!==key())return;
      const lines=String(r.info||'').split(/\r?\n/);
      if(!lines.some(l=>l.startsWith('SYNCOUNT ')))throw Error(r.info||'No pitch track returned.');
      pitch=lines.filter(l=>l.startsWith('SYNPT ')).map(l=>{const [,i,t,v]=l.trim().split(/\s+/);return {i:+i,t:+t,v:+v};}).filter(p=>Number.isFinite(p.t)&&Number.isFinite(p.v)&&p.v>0);
      original=pitch.map(p=>({...p}));
      pitchTransforms=[];
      manip=analysis;
      duration=[{t:length()/2,v:1}]; selected=tier==='duration'?0:-1;loaded=true;dirtyPitch=false;dirtyDur=false;
      status(pitch.length?'Pitch track loaded.':'No voiced pitch points were found. Duration can still be edited.');
      draw();
    }
    function mark(){if(tier==='pitch')dirtyPitch=true;else dirtyDur=true;}
    function edit(mode){
      if(!loaded)return;
      const a=pts();
      if(mode==='remove'){
        if(selected>=0){a.splice(selected,1);selected=-1;mark();}
      }else{
        const t=num('time',0,length()),v=num('value',tier==='pitch'?35:0.25,tier==='pitch'?1500:3);
        const collision=a.findIndex((p,i)=>i!==(mode==='apply'?selected:-1)&&Math.abs(p.t-t)<0.0000005);
        if(mode==='apply'&&selected<0&&collision>=0)selected=collision;
        else if(collision>=0)throw Error('A point already exists at this time. Select it to edit.');
        if(mode==='apply'&&selected>=0)a[selected]={...a[selected],t,v};
        else {a.push({t,v});selected=a.length-1;}
        mark();
      }
      draw();updateButtons();
    }
    function near(e){
      const p=pointAt(e),r=q('plot').getBoundingClientRect();
      let best=-1,dist=15;
      pts().forEach((v,i)=>{
        const dx=(xAt(v.t)-xAt(p.t))*r.width/W,dy=(yAt(v.v)-yAt(p.v))*r.height/H;
        const d=Math.hypot(dx,dy);
        if(d<dist){best=i;dist=d;}
      });return best;
    }
    q('plot').addEventListener('pointerdown',e=>{
      if(!loaded||busy)return;
      selected=near(e); drag=selected<0?null:{i:selected,id:e.pointerId};
      if(drag)q('plot').setPointerCapture(e.pointerId);
      draw(true);updateButtons();
    });
    q('plot').addEventListener('pointermove',e=>{
      if(!drag||drag.id!==e.pointerId)return;
      pts()[drag.i]={...pts()[drag.i],...pointAt(e)};mark();draw(true);
    });
    const endDrag=()=>{if(drag){drag=null;draw();}};
    q('plot').addEventListener('pointerup',endDrag);
    q('plot').addEventListener('pointercancel',endDrag);
    q('plot').addEventListener('dblclick',e=>{
      if(!loaded||busy)return;
      pts().push(pointAt(e));selected=pts().length-1;mark();draw();updateButtons();
    });
    q('plot').addEventListener('keydown',e=>{
      if(loaded&&!busy&&selected>=0&&(e.key==='Delete'||e.key==='Backspace')){e.preventDefault();edit('remove');}
    });
    async function output(title,script,blank=false){
      status('Running Praat…');
      const r=await ctx.run(script,blank);
      if(!r.files?.length)throw Error(r.info||'Praat did not return a WAV file.');
      status('Created '+title+'.');
      await ctx.result(title,r.info||'',r.files);
    }
    async function resynth(keep=false){
      if(!loaded)return;
      let s=manip+'m = selected("Manipulation")\n';
      if(dirtyPitch){
        if(!pitch.length)throw Error('Keep at least one pitch point.');
        s+='Extract pitch tier\np = selected("PitchTier")\n';
        for(const factor of pitchTransforms)s+='Formula: "min(1500,max(35,self * '+scriptNum(factor)+'))"\n';
        const transformed=v=>pitchTransforms.reduce((n,f)=>clamp(n*f,35,1500),v);
        const live=new Map(pitch.filter(p=>p.i).map(p=>[p.i,p]));
        const changed=new Set();
        for(const p of original){
          const now=live.get(p.i);
          if(!now||Math.abs(now.t-p.t)>1e-8||Math.abs(now.v-transformed(p.v))>1e-5)changed.add(p.i);
        }
        for(const i of [...changed].sort((a,b)=>b-a))s+='Remove point: '+i+'\n';
        for(const p of [...pitch].filter(p=>!p.i||changed.has(p.i)).sort((a,b)=>a.t-b.t))s+='Add point: '+scriptNum(p.t)+', '+scriptNum(p.v)+'\n';
        s+='selectObject: m\nplusObject: p\nReplace pitch tier\nselectObject: m\n';
      }
      if(dirtyDur){
        if(!duration.length)throw Error('Keep at least one duration point.');
        s+='Extract duration tier\nd = selected("DurationTier")\nRemove points between: 0, '+scriptNum(length())+'\n';
        for(const p of [...duration].sort((a,b)=>a.t-b.t))s+='Add point: '+scriptNum(p.t)+', '+scriptNum(p.v)+'\n';
        s+='selectObject: m\nplusObject: d\nReplace duration tier\nselectObject: m\n';
      }
      if(keep){
        s+='Save as binary file: "/out/edited.Manipulation"\nExtract pitch tier\nSave as text file: "/out/edited.PitchTier"\nselectObject: m\nExtract duration tier\nSave as text file: "/out/edited.DurationTier"\n'
        return output('Manipulation and tiers',s)
      }
      s+='Get resynthesis (overlap-add)\nSave as WAV file: "/out/resynthesized.wav"\nwriteInfoLine: "Overlap-add resynthesis complete."\n';
      await output('Resynthesized sound',s);
    }
    function generation(){
      const type=q('genType').value,d=num('genDur',.05,60),sr=Number(q('rate').value),amp=num('amp',.01,.95);
      let f='',env='min(1,min(x/0.01,('+scriptNum(d)+'-x)/0.01))';
      if(type==='tone'){
        const hz=num('freq',40,Math.min(3000,sr/2-1));
        f=scriptNum(amp)+'*sin(2*pi*'+scriptNum(hz)+'*x)*'+env;
      }else if(type==='sweep'){
        const hz=num('freq',40,Math.min(3000,sr/2-1)),end=num('endFreq',40,Math.min(10000,sr/2-1));
        f=scriptNum(amp)+'*sin(2*pi*('+scriptNum(hz)+'*x+('+scriptNum(end-hz)+')*x^2/(2*'+scriptNum(d)+')))*'+env;
      }else if(type==='noise'){
        f='max(-0.99,min(0.99,'+scriptNum(amp/2.5)+'*randomGauss(0,1)))';
      }else if(type==='vowel'){
        const hz=num('freq',40,500),fs={a:[800,1200,2600],i:[300,2300,3000],u:[350,850,2200],e:[500,1900,2600],o:[500,900,2500]}[q('vowel').value];
        const bw=[90,130,180],h=[];
        for(let n=1;n<=Math.min(48,Math.floor((sr/2-1)/hz));n++){
          const fr=n*hz;
          let w=1/n;
          for(let j=0;j<3;j++)w*=1/Math.sqrt(1+((fr-fs[j])/bw[j])**2);
          h.push(w);
        }
        const sum=h.reduce((a,b)=>a+b,0);
        f='('+h.map((w,i)=>scriptNum(amp*w/sum)+'*sin(2*pi*'+scriptNum(hz*(i+1))+'*x)').join('+')+')*'+env;
      }else f=q('formula').value.trim();
      if(!f)throw Error('Enter a Praat formula.');
      const escaped=f.replace(/"/g,'""');
      return 'Create Sound from formula: "generated", 1, 0, '+scriptNum(d)+', '+sr+', "'+escaped+'"\nSave as WAV file: "/out/generated.wav"\nwriteInfoLine: "Generated sound."\n';
    }
    function genFields(){
      const type=q('genType').value;
      all('[data-gen]').forEach(el=>el.classList.toggle('syn-hide',!el.dataset.gen.split(' ').includes(type)));
    }
    all('[data-tab]').forEach(b=>b.onclick=()=>chooseTab(b.dataset.tab));
    all('[data-tier]').forEach(b=>b.onclick=()=>chooseTier(b.dataset.tier));
    q('genType').onchange=genFields;
    const actions={
      load:()=>perform(load), apply:()=>edit('apply'),add:()=>edit('add'),remove:()=>edit('remove'),
      reset:()=>{pitch=original.map(p=>({...p}));pitchTransforms=[];duration=[{t:length()/2,v:1}];dirtyPitch=false;dirtyDur=false;selected=tier==='duration'?0:-1;draw();updateButtons();status('Original tiers restored.');},
      transpose:()=>{
        try{const n=num('semitones',-24,24),factor=2**(n/12);pitch=pitch.map(p=>({...p,v:clamp(p.v*factor,35,1500)}));pitchTransforms.push(factor);dirtyPitch=true;selected=-1;draw();status('Pitch transposed by '+n+' semitones.');}catch(e){status(e.message);}
      },
      resynth:()=>perform(resynth),keep:()=>perform(()=>resynth(true)),
      voice:()=>perform(async()=>{
        const f=num('formant',.5,2),m=num('median',0,1200),r=num('range',0,3),d=num('stretch',.25,3),lo=num('floor',40,500),hi=num('ceiling',100,1500);
        if(hi<=lo)throw Error('Pitch ceiling must exceed the floor.');
        await output('Changed voice','Change gender: '+[lo,hi,f,m,r,d].map(scriptNum).join(', ')+'\nSave as WAV file: "/out/voice.wav"\nwriteInfoLine: "Voice change complete."\n');
      }),
      filter:()=>perform(async()=>{
        const lo=num('low',0,22000),hi=num('high',1,24000),sm=num('smooth',1,10000);
        if(hi<=lo)throw Error('High edge must exceed low edge.');
        const typ=q('filterType').value==='pass'?'pass':'stop';
        await output('Filtered sound','Filter ('+typ+' Hann band): '+[lo,hi,sm].map(scriptNum).join(', ')+'\nSave as WAV file: "/out/filtered.wav"\nwriteInfoLine: "Hann-band filter complete."\n');
      }),
      generate:()=>perform(()=>output('Generated sound',generation(),true))
    };
    Object.entries(actions).forEach(([a,f])=>{act(a).onclick=()=>{if(busy)return;try{f();}catch(e){status(e.message);}};});
    refresh();
    return refresh;
  };
})();
