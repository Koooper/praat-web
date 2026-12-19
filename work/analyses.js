(function () {
  let settings = {floor:75, ceiling:600, step:0, nform:5, maxform:5500, window:0.025};
  const defaults={...settings}, presetKey='praat.analysisPresets.v1'
  function setupPresets(root,ctx,annotate){
    const bar=document.createElement('div')
    bar.className='row'
    bar.innerHTML='<label>Analysis preset<select id="analysisPreset"></select></label><button type="button">Save preset…</button><button type="button">Delete preset</button><small>Includes pitch, formants and time step. Use Recalculate to refresh overlays.</small>'
    root.querySelector('.analysis-panel').append(bar)
    const select=bar.querySelector('select'),[save,remove]=bar.querySelectorAll('button')
    const fields=Array.from(root.querySelectorAll('input[data-k]'))
    function valid(values){
      return values&&Object.keys(defaults).every(k=>Number.isFinite(values[k])&&(k==='step'?values[k]>=0:values[k]>0))&&values.floor<values.ceiling
    }
    const presets=new Map()
    try{
      for(const [name,values] of JSON.parse(localStorage.getItem(presetKey)||'[]'))
        if(typeof name==='string'&&name&&valid(values))presets.set(name,values)
    }catch{}
    function render(name=''){
      select.replaceChildren(new Option('Custom',''),new Option('Defaults','defaults'))
      for(const key of presets.keys())select.add(new Option(key,'saved:'+key))
      select.value=name?'saved:'+name:''
      remove.disabled=!name
    }
    function store(name){
      try{localStorage.setItem(presetKey,JSON.stringify([...presets]))}
      catch{ctx.message('Browser storage unavailable. Preset changes apply in this tab only.',true)}
      render(name)
    }
    select.onchange=()=>{
      const key=select.value
      remove.disabled=!key.startsWith('saved:')
      if(!key)return
      const values=key==='defaults'?defaults:presets.get(key.slice(6))
      for(const field of fields){
        const k=field.dataset.k
        field.value=values[k];settings[k]=values[k]
      }
      annotate()
    }
    for(const field of fields)field.addEventListener('input',()=>{select.value='';remove.disabled=true})
    save.onclick=()=>{
      const values=Object.fromEntries(fields.map(f=>[f.dataset.k,f.valueAsNumber]))
      if(!valid(values))return ctx.message('Check the pitch range, formant values and time step before saving.',true)
      const name=prompt('Preset name (stored in this browser)')?.trim()
      if(!name||presets.has(name)&&!confirm('Replace the saved preset “'+name+'”?'))return
      presets.set(name,values);store(name)
    }
    remove.onclick=()=>{
      const name=select.value.slice(6)
      if(confirm('Delete the saved preset “'+name+'”? Current values will stay in place.')){
        presets.delete(name);store('')
      }
    }
    render()
  }
  const defs = {
    pitch: ['Pitch', 'To Pitch: {step}, {floor}, {ceiling}'],
    intensity: ['Intensity', 'To Intensity: {floor}, {step}, "yes"'],
    formant: ['Formant', 'To Formant (burg): {step}, {nform}, {maxform}, {window}, 50'],
    harmonicity: ['Harmonicity', 'To Harmonicity (cc): 0.01, {floor}, 0.1, 1'],
    spectrum: ['Spectrum', 'To Spectrum: "yes"'],
    spectrogram: ['Spectrogram', 'To Spectrogram: 0.005, {maxform}, 0.002, 20, "Gaussian"'],
    pulses: ['PointProcess', 'To PointProcess (periodic, cc): {floor}, {ceiling}'],
    mfcc: ['MFCC', 'To MFCC: 12, 0.015, 0.005, 100, 100, 0'],
    lpc: ['LPC', 'To LPC (burg): 16, 0.025, 0.005, 50'],
    ltas: ['Ltas', 'To Ltas: 100'],
    cepstrum: ['PowerCepstrum', 'To Spectrum: "yes"\nTo PowerCepstrum'],
    powercepstrogram: ['PowerCepstrogram', 'To PowerCepstrogram: 60, 0.002, 5000, 50'],
    cochleagram: ['Cochleagram', 'To Cochleagram: 0.01, 0.1, 0.03, 0.03']
  };
  window.analysisUI = function(root, ctx) {
    root.innerHTML = `<style>.analysis-panel{display:grid;gap:10px;color:#234c4b;font:14px system-ui}.analysis-panel .grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(130px,1fr));gap:8px}.analysis-panel label{display:grid;gap:3px}.analysis-panel input,.analysis-panel select,.analysis-panel button{font:inherit;border:1px solid #a9c3bd;border-radius:5px;padding:6px;background:#fffef9;color:#173f3e}.analysis-panel button{background:#176f6a;color:white;cursor:pointer}.analysis-panel small{color:#546b68}</style><div class="analysis-panel"><strong>Praat analyses</strong><div class="grid"><label>Analysis<select data-k="kind"><option value="pitch">Pitch</option><option value="intensity">Intensity</option><option value="formant">Formants</option><option value="harmonicity">Harmonicity (HNR)</option><option value="spectrum">Spectrum</option><option value="spectrogram">Spectrogram</option><option value="pulses">Pulses</option><option value="voice">Voice measures</option><option value="mfcc">MFCC</option><option value="lpc">LPC</option><option value="ltas">Long-term average spectrum (LTAS)</option><option value="cepstrum">Power cepstrum</option><option value="powercepstrogram">Power cepstrogram and CPPS</option><option value="autocorrelation">Autocorrelation</option><option value="cochleagram">Cochleagram</option><option value="report">Full voice report</option></select></label><label>Pitch floor (Hz)<input data-k="floor" type="number" value="75" min="1"></label><label>Pitch ceiling (Hz)<input data-k="ceiling" type="number" value="600" min="1"></label><label>Time step (s; 0 = auto)<input data-k="step" type="number" value="0" min="0" step="0.001"></label><label>Max formant / frequency (Hz)<input data-k="maxform" type="number" value="5500" min="1"></label><label>Number of formants<input data-k="nform" type="number" value="5" min="1" step="0.5"></label><label>Formant window (s)<input data-k="window" type="number" value="0.025" min="0.001" step="0.001"></label></div><button type="button">Run analysis</button><small>Analyses use the full selected sound. Voice measures and voice report use the selected time interval when present. Results include native Praat objects.</small></div>`;
    const kind=root.querySelector('[data-k=kind]')
    const note=root.querySelector('small')
    function annotate(){
      const command=defs[kind.value]?.[1]||'{floor} {ceiling}'
      const hints=[]
      for(const field of root.querySelectorAll('input[data-k]')){
        const key=field.dataset.k
        const used=command.includes('{'+key+'}')
        field.parentElement.hidden=!used
        field.parentElement.style.display=used?'grid':'none'
        if(used&&(key==='window'||key==='step')){
          const value=+field.value
          hints.push((key==='step'?'Frame spacing':'Window')+' '+(key==='step'&&value===0?'automatic':+(value*1000).toFixed(4)+' ms'))
        }
      }
      if(kind.value==='spectrogram')hints.push('5 ms Gaussian window, 2 ms frame spacing, 20 Hz frequency step')
      if(kind.value==='formant')hints.push('Half steps are allowed. Each formant adds two LPC coefficients.')
      hints.push(['voice','report'].includes(kind.value)?'Uses the selected interval, or the whole Sound at a cursor.':'Uses the whole Sound, even with an interval selected.')
      note.textContent=hints.join(' · ')
    }
    root.addEventListener('input',annotate)
    kind.addEventListener('change',annotate)
    annotate()
    setupPresets(root,ctx,annotate)
    const button=root.querySelector('button'); root.addEventListener('input', e=>{const k=e.target.dataset.k; const n=+e.target.value; if(k in settings && Number.isFinite(n) && n >= (k==='step'?0:0.000001)) settings[k]=n;});
    button.onclick=async()=>{
      const sound=ctx.sound(); if(!sound){ctx.message('Select a sound first.');return}
      const v={}; for(const e of root.querySelectorAll('[data-k]')) v[e.dataset.k]=e.value;
      for(const k of ['floor','ceiling','step','maxform','nform','window']) if(!Number.isFinite(+v[k]) || +v[k] < (k==='step'?0:0.000001)){ctx.message('Enter valid positive analysis settings.');return}
      if(!root.querySelector('[data-k=ceiling]').parentElement.hidden&&+v.floor>=+v.ceiling){ctx.message('Pitch ceiling must exceed pitch floor.');return}
      settings = Object.fromEntries(['floor','ceiling','step','nform','maxform','window'].map(k=>[k,+v[k]]));
      let script, title;
      if(v.kind==='report'){
        title='Voice report'; const view=ctx.view(); const selected=Number.isFinite(view.a)&&Number.isFinite(view.b)&&view.b>view.a; const a=selected?view.a:0,b=selected?view.b:0;
        script=`s = selected("Sound")\np = To Pitch (raw cross-correlation): 0, ${v.floor}, ${v.ceiling}, 15, "no", 0.03, 0.45, 0.01, 0.35, 0.14\nplusObject: s\nq = To PointProcess (cc)\nplusObject: s, p\nr$ = Voice report: ${a}, ${b}, ${v.floor}, ${v.ceiling}, 1.1, 1.6, 0.03, 0.45\nselectObject: p\nSave as binary file: "/out/ReportPitch.Praat"\nselectObject: q\nSave as binary file: "/out/ReportPulses.Praat"\nwriteInfoLine: r$`;
      } else if(v.kind==='autocorrelation'){
        title='Autocorrelation';script='Autocorrelate: "peak 0.99", "zero"\nSave as WAV file: "/out/Autocorrelation.wav"\nwriteInfoLine: "Autocorrelation computed (peak-normalized)."';
      } else if(v.kind==='voice'){
        title='Voice measures'; const view=ctx.view(); const a=Number.isFinite(view.a)&&Number.isFinite(view.b)&&view.b>view.a?view.a:0, b=Number.isFinite(view.a)&&Number.isFinite(view.b)&&view.b>view.a?view.b:0;
        script=`s = selected("Sound")\nTo PointProcess (periodic, cc): ${v.floor}, ${v.ceiling}\np = selected("PointProcess")\nj = Get jitter (local): ${a}, ${b}, 0.0001, 0.02, 1.3\nja = Get jitter (local, absolute): ${a}, ${b}, 0.0001, 0.02, 1.3\nrap = Get jitter (rap): ${a}, ${b}, 0.0001, 0.02, 1.3\nselectObject: s\nplusObject: p\nsh = Get shimmer (local): ${a}, ${b}, 0.0001, 0.02, 1.3, 1.6\nselectObject: p\nSave as binary file: "/out/Pulses.Praat"\nselectObject: s\nTo Harmonicity (cc): 0.01, ${v.floor}, 0.1, 1\nh = Get mean: ${a}, ${b}\nSave as binary file: "/out/Harmonicity.Praat"\nwriteInfoLine: "Local jitter: ", j, newline$, "Absolute jitter (s): ", ja, newline$, "RAP jitter: ", rap, newline$, "Local shimmer: ", sh, newline$, "Mean HNR (dB): ", h`;
      } else {const d=defs[v.kind];title=d[0];script=d[1].replace(/\{(\w+)\}/g,(_,k)=>v[k])+`\nSave as binary file: "/out/${d[0]}.Praat"`; const summary = {powercepstrogram:'c = Get CPPS: "yes", 0.02, 0.0005, 60, 330, 0.05, "Parabolic", 0.001, 0, "Exponential decay", "Robust"\nwriteInfoLine: "CPPS (dB): ", c',pitch:'mean = Get mean: 0, 0, "Hertz"\nwriteInfoLine: "Mean pitch (Hz): ", mean', intensity:'mean = Get mean: 0, 0, "energy"\nwriteInfoLine: "Mean intensity (dB): ", mean', harmonicity:'mean = Get mean: 0, 0\nwriteInfoLine: "Mean HNR (dB): ", mean', formant:'f1 = Get mean: 1, 0, 0, "Hertz"\nf2 = Get mean: 2, 0, 0, "Hertz"\nf3 = Get mean: 3, 0, 0, "Hertz"\nwriteInfoLine: "Mean F1 (Hz): ", f1, newline$, "Mean F2 (Hz): ", f2, newline$, "Mean F3 (Hz): ", f3'}; script+='\n'+(summary[v.kind]||`writeInfoLine: "${d[0]} analysis complete."`)}
      button.disabled=true; try {const r=await ctx.run(script);ctx.result(title,r.info,r.files)} catch(e){ctx.message('Analysis failed: '+(e.message||e))} finally {button.disabled=false}
    };
  };
  window.getTracks=async function(ctx){
    const s=ctx.sound(); if(!s)return {pitch:[],intensity:[],formants:[],pulses:[]};
    const duration=+s.duration; if(!(duration>0))return {pitch:[],intensity:[],formants:[],pulses:[]};
    const count=Math.max(200,Math.min(10000,Math.ceil(duration*100)));
    const script=`s = selected("Sound")\nTo Pitch: ${settings.step}, ${settings.floor}, ${settings.ceiling}\np = selected("Pitch")\nselectObject: s\nTo Intensity: ${settings.floor}, ${settings.step}, "yes"\ni = selected("Intensity")\nselectObject: s\nTo Formant (burg): ${settings.step}, ${settings.nform}, ${settings.maxform}, ${settings.window}, 50\nf = selected("Formant")\nselectObject: s\nTo PointProcess (periodic, cc): ${settings.floor}, ${settings.ceiling}\nq = selected("PointProcess")\nwriteInfoLine: "TRACKS"\nfor n from 0 to ${count}\n t = ${duration} * n / ${count}\n selectObject: p\n x = Get value at time: t, "Hertz", "Linear"\n selectObject: i\n y = Get value at time: t, "Cubic"\n selectObject: f\n f1 = Get value at time: 1, t, "Hertz", "Linear"\n f2 = Get value at time: 2, t, "Hertz", "Linear"\n f3 = Get value at time: 3, t, "Hertz", "Linear"\n appendInfoLine: "T ", t, " ", x, " ", y, " ", f1, " ", f2, " ", f3\nendfor\nselectObject: q\ncount = Get number of points\nfor n from 1 to count\n t = Get time from index: n\n appendInfoLine: "P ", t\nendfor`;
    const r=await ctx.run(script), out={pitch:[],intensity:[],formants:[],pulses:[]};
    for(const line of r.info.split(/\r?\n/)){const a=line.trim().split(/\s+/); if(a[0]==='T'&&a.length>=7){const n=a.slice(1).map(Number);if(Number.isFinite(n[1]))out.pitch.push([n[0],n[1]]);if(Number.isFinite(n[2]))out.intensity.push([n[0],n[2]]);out.formants.push([n[0],...n.slice(3).map(x=>Number.isFinite(x)?x:null)])}else if(a[0]==='P'&&Number.isFinite(+a[1]))out.pulses.push(+a[1])}return out;
  };
})();


