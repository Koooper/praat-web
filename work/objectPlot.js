(function () {
    const types={Pitch:['pitch_hz','Get value at time: t, "Hertz", "Linear"'],Intensity:['intensity_db','Get value at time: t, "Cubic"'],Harmonicity:['hnr_db','Get value at time: t, "Cubic"'],Formant:['F1_hz','Get value at time: 1, t, "Hertz", "Linear"']};
  async function samplePictureObject(ctx,obj){
    let rows=[],cols=[];
    const c=types[obj.type],points=obj.type==="PointProcess";
      let script;
      if(points){cols=['time_s'];script='count = Get number of points\nwriteInfoLine: "DATA"\nfor n from 1 to count\n t = Get time from index: n\n appendInfoLine: "D ", t\nendfor'}
      else {cols=['time_s',c[0]];let extra='';if(obj.type==='Formant'){cols.push('F2_hz','F3_hz');extra='\n w = Get value at time: 2, t, "Hertz", "Linear"\n x = Get value at time: 3, t, "Hertz", "Linear"'}script=`start = Get start time\nend = Get end time\nwriteInfoLine: "DATA"\nfor n from 0 to 500\n t = start + (end - start) * n / 500\n v = ${c[1]}${extra}\n appendInfoLine: "D ", t, " ", v${extra?', " ", w, " ", x':''}\nendfor`}

        const result=await ctx.query(obj,script);
        for(const line of result.info.split(/\r?\n/)){const p=line.trim().split(/\s+/);if(p[0]==='D'&&p.length>cols.length){const row=p.slice(1,cols.length+1).map(Number);if(Number.isFinite(row[0]))rows.push(row)}}
    return {rows,cols};
  }
  window.samplePictureObject=samplePictureObject;
  window.objectPlot = function (root, ctx) {
    root.innerHTML = `<style>.op{display:grid;gap:8px;font:14px system-ui;color:#234c4b}.op svg{width:100%;height:300px;background:#fffef9;border:1px solid #cadbd5}.op button{font:inherit;padding:6px;border:1px solid #a9c3bd;border-radius:5px;background:#176f6a;color:white}.op table{border-collapse:collapse;font-size:12px}.op td,.op th{padding:3px 8px;border-bottom:1px solid #dce8e3;text-align:right}.op .scroll{max-height:200px;overflow:auto}</style><div class="op"><strong data-title>Object data</strong><div><button data-svg disabled>Export SVG</button> <button data-tsv disabled>Export TSV</button></div><svg viewBox="0 0 900 300" role="img" aria-label="Analysis plot"></svg><output>Select an analysis object.</output><div class="scroll"><table></table></div></div>`;
    const q = s => root.querySelector(s); let rows=[], cols=[], graph='', generation=0;
    q('[data-svg]').onclick=()=>ctx.download('object-plot.svg',new Blob([`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 900 300">${graph}</svg>`],{type:'image/svg+xml'}));
    q('[data-tsv]').onclick=()=>ctx.download('object-data.tsv',new Blob([cols.join('\t')+'\n'+rows.map(r=>r.map(v=>Number.isFinite(v)?v:'').join('\t')).join('\n')],{type:'text/tab-separated-values'}));
    return async function refresh(obj) {
      const token=++generation; rows=[]; graph=''; q('svg').innerHTML='';q('table').innerHTML='';q('[data-svg]').disabled=q('[data-tsv]').disabled=true;
      q('[data-title]').textContent=obj?`${obj.type}: ${obj.name}`:'Object data';
      if(!obj){q('output').textContent='Select an analysis object.';return}
      const c=types[obj.type], points=obj.type==='PointProcess';
      if(!c&&!points){q('output').textContent='Plotting is not available for this object type.';return}
      q('output').textContent='Reading object data…';
      try {
        const data=await samplePictureObject(ctx,obj);if(token!==generation)return;
        rows=data.rows;cols=data.cols;
        if(!rows.length){q('output').textContent='This object contains no data to display.';return}
        const minX=rows[0][0],maxX=rows.at(-1)[0]||minX+1;let values=points?[0,1]:rows.flatMap(r=>r.slice(1).filter(Number.isFinite));
        if(!values.length){q('output').textContent='No defined values in this object.';q('[data-tsv]').disabled=false;return}
        let minY=values.reduce((a,b)=>Math.min(a,b),Infinity),maxY=values.reduce((a,b)=>Math.max(a,b),-Infinity);if(maxY===minY){minY--;maxY++}
        const X=t=>55+815*(t-minX)/(maxX-minX||1),Y=y=>260-240*(y-minY)/(maxY-minY),colors=['#087c75','#d46542','#6556a3'];let paths='';
        if(points)paths=rows.map(r=>`<path d="M${X(r[0]).toFixed(2)} 260v-210" stroke="#087c75"/>`).join('');
        else for(let j=1;j<cols.length;j++){let segments=[],segment=[];for(const row of rows){if(Number.isFinite(row[j]))segment.push(`${X(row[0]).toFixed(2)},${Y(row[j]).toFixed(2)}`);else if(segment.length){segments.push(segment);segment=[]}}if(segment.length)segments.push(segment);paths+=segments.map(p=>`<polyline points="${p.join(' ')}" fill="none" stroke="${colors[j-1]}" stroke-width="1.5"/>`).join('')}
        graph=`<rect width="900" height="300" fill="#fffef9"/><path d="M55 20V260H870" fill="none" stroke="#54736f"/>${paths}<g fill="#385b57" font-family="system-ui" font-size="12"><text x="2" y="24">${maxY.toFixed(1)}</text><text x="2" y="260">${minY.toFixed(1)}</text><text x="55" y="280">${minX.toFixed(3)} s</text><text x="800" y="280">${maxX.toFixed(3)} s</text></g>`;
        q('svg').innerHTML=graph;q('output').textContent=`${rows.length} ${points?'points':'sampled times'}${cols.length>2?' · teal F1, orange F2, purple F3':''}`;
        q('table').innerHTML='<thead><tr>'+cols.map(h=>`<th>${h}</th>`).join('')+'</tr></thead><tbody>'+rows.slice(0,100).map(r=>'<tr>'+r.map(v=>`<td>${Number.isFinite(v)?v.toFixed(4):'—'}</td>`).join('')+'</tr>').join('')+'</tbody>';
        q('[data-svg]').disabled=q('[data-tsv]').disabled=false;
      } catch(e){if(token===generation){q('output').textContent='Could not read this object.';ctx.message('Object plot failed: '+(e.message||e))}}
    };
  };
})();
