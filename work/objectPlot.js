(function () {
  const types = {Pitch:['pitch_hz'], Intensity:['intensity_db'], Harmonicity:['hnr_db'], Formant:['F1_hz','F2_hz','F3_hz'], PointProcess:[]};
  // Read whole native vectors in one worker job. Matrix conversion happens
  // on the worker's private copy and preserves frame indices and precision.
  async function samplePictureObject(ctx, obj) {
    const cols = ['time_s', ...types[obj.type]];
    const lines = ['start = Get start time', 'end = Get end time', 'writeInfoLine: start, " ", end'];
    const matrixRow = ['values# = Get all values in row: 1', 'appendInfoLine: values#'];
    if (obj.type === 'PointProcess') {
      lines.push('count = Get number of points', 'if count > 0', 'To Matrix', ...matrixRow, 'endif');
    } else {
      lines.push('times# = List all frame times', 'appendInfoLine: times#');
      if (obj.type === 'Pitch') {
        lines.push('values# = List values in all frames: "Hertz"', 'appendInfoLine: values#');
      } else if (obj.type === 'Formant') {
        lines.push('source = selected("Formant")');
        for (let i = 1; i < cols.length; ++i) lines.push('selectObject: source', 'To Matrix: ' + i, ...matrixRow);
      } else {
        lines.push(obj.type === 'Intensity' ? 'Down to Matrix' : 'To Matrix', ...matrixRow);
      }
    }
    const {info} = await ctx.query(obj, lines.join('\n'));
    const [[start, end], times = [], ...vectors] = info.trim().split(/\r?\n/).map(line => line.split(/\s+/).map(Number));
    if (!(end >= start) || vectors.length !== cols.length - 1 || vectors.some(v => v.length !== times.length))
      throw Error('Incomplete native data for ' + obj.name);
    const rows = times.map((time, i) => [time, ...vectors.map(v =>
      // Formant_to_Matrix fills absent formants with zero.
      obj.type === 'Formant' && v[i] === 0 ? NaN : v[i]
    )]);
    return {rows, cols, start, end};
  }
  window.samplePictureObject=samplePictureObject;
  // Keep the endpoints and extrema of each pixel column in chronological
  // order. Split buckets on undefined transitions so no line spans a gap.
  window.pictureFrameRows = function(rows, start, end, pixels) {
    const data = rows.filter(row => row[0] >= start && row[0] <= end);
    if (!data.length || data[0].length === 1 || data.length <= pixels * 2 || end <= start) return data;
    const result = [], pixel = row => Math.floor((row[0] - start) * pixels / (end - start));
    for (let i = 0; i < data.length;) {
      const x = pixel(data[i]);
      let j = i + 1;
      while (j < data.length && pixel(data[j]) === x &&
        data[j].every((v,k) => Number.isFinite(v) === Number.isFinite(data[i][k]))) ++j;
      const indices = new Set([i, j - 1]);
      for (let k = 1; k < data[i].length; ++k) {
        let min = i, max = i;
        for (let n = i + 1; n < j; ++n) {
          if (data[n][k] < data[min][k]) min = n;
          if (data[n][k] > data[max][k]) max = n;
        }
        indices.add(min).add(max);
      }
      for (const index of [...indices].sort((a,b) => a-b)) result.push(data[index]);
      i = j;
    }
    return result;
  };
  window.objectPlot = function (root, ctx) {
    root.innerHTML = `<style>.op{display:grid;gap:8px;font:14px system-ui;color:#234c4b}.op svg{width:100%;height:300px;background:#fffef9;border:1px solid #cadbd5}.op button{font:inherit;padding:6px;border:1px solid #a9c3bd;border-radius:5px;background:#176f6a;color:white}.op table{border-collapse:collapse;font-size:12px}.op td,.op th{padding:3px 8px;border-bottom:1px solid #dce8e3;text-align:right}.op .scroll{max-height:200px;overflow:auto}</style><div class="op"><strong data-title>Object data</strong><div><button data-svg disabled>Export SVG</button> <button data-tsv disabled>Export TSV</button></div><svg viewBox="0 0 900 300" role="img" aria-label="Analysis plot"></svg><output>Select an analysis object.</output><div class="scroll"><table></table></div></div>`;
    const q = s => root.querySelector(s); let rows=[], cols=[], graph='', generation=0;
    let redraw;
    if (window.ResizeObserver) new ResizeObserver(() => redraw?.()).observe(q('svg'));
    q('[data-svg]').onclick=()=>ctx.download('object-plot.svg',new Blob([`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 900 300">${graph}</svg>`],{type:'image/svg+xml'}));
    q('[data-tsv]').onclick=()=>ctx.download('object-data.tsv',new Blob([cols.join('\t')+'\n'+rows.map(r=>r.map(v=>Number.isFinite(v)?v:'').join('\t')).join('\n')],{type:'text/tab-separated-values'}));
    return async function refresh(obj) {
      const token=++generation; redraw=null; rows=[]; graph=''; q('svg').innerHTML='';q('table').innerHTML='';q('[data-svg]').disabled=q('[data-tsv]').disabled=true;
      q('[data-title]').textContent=obj?`${obj.type}: ${obj.name}`:'Object data';
      if(!obj){q('output').textContent='Select an analysis object.';return}
      const c=types[obj.type], points=obj.type==='PointProcess';
      if(!c&&!points){q('output').textContent='Plotting is not available for this object type.';return}
      q('output').textContent='Reading object data…';
      try {
        const data=await samplePictureObject(ctx,obj);if(token!==generation)return;
        rows=data.rows;cols=data.cols;
        if(!rows.length){q('output').textContent='This object contains no data to display.';return}
        const minX=data.start,maxX=data.end;
        let minY=points?0:Infinity,maxY=points?1:-Infinity;
        for (const row of rows) for (let j=1;j<row.length;j++) if (Number.isFinite(row[j])) {
          minY=Math.min(minY,row[j]);maxY=Math.max(maxY,row[j]);
        }
        if(minY>maxY){q('output').textContent='No defined values in this object.';q('[data-tsv]').disabled=false;return}
        if(maxY===minY){minY--;maxY++}
        let previousWidth;
        redraw=()=>{
          const width=Math.round((q('svg').clientWidth||900)*815/900*(window.devicePixelRatio||1));
          if(previousWidth===width)return;
          previousWidth=width;
          const visible=window.pictureFrameRows(rows,minX,maxX,width);
          const X=t=>55+815*(t-minX)/(maxX-minX||1),Y=y=>260-240*(y-minY)/(maxY-minY),colors=['#087c75','#d46542','#6556a3'];let paths='';
          if(points)paths=rows.map(r=>`<path d="M${X(r[0]).toFixed(2)} 260v-210" stroke="#087c75"/>`).join('');
          else for(let j=1;j<cols.length;j++){
            let segment=[];
            function flush(){
              if(segment.length===1)paths+=`<circle cx="${segment[0][0]}" cy="${segment[0][1]}" r="1.5" fill="${colors[j-1]}"/>`;
              else if(segment.length)paths+=`<polyline points="${segment.join(' ')}" fill="none" stroke="${colors[j-1]}" stroke-width="1.5"/>`;
              segment=[];
            }
            for(const row of visible){
              if(Number.isFinite(row[j]))segment.push([X(row[0]).toFixed(2),Y(row[j]).toFixed(2)]);
              else flush();
            }
            flush();
          }
          graph=`<rect width="900" height="300" fill="#fffef9"/><path d="M55 20V260H870" fill="none" stroke="#54736f"/>${paths}<g fill="#385b57" font-family="system-ui" font-size="12"><text x="2" y="24">${maxY.toFixed(1)}</text><text x="2" y="260">${minY.toFixed(1)}</text><text x="55" y="280">${minX.toFixed(3)} s</text><text x="800" y="280">${maxX.toFixed(3)} s</text></g>`;
          q('svg').innerHTML=graph;q('output').textContent=`${rows.length} ${points?'points':'native frames'}${visible.length<rows.length?' · '+visible.length+' plotted':''}${cols.length>2?' · teal F1, orange F2, purple F3':''}`;
        };
        redraw();
        q('table').innerHTML='<thead><tr>'+cols.map(h=>`<th>${h}</th>`).join('')+'</tr></thead><tbody>'+rows.slice(0,100).map(r=>'<tr>'+r.map(v=>`<td>${Number.isFinite(v)?v.toFixed(4):'—'}</td>`).join('')+'</tr>').join('')+'</tbody>';
        q('[data-svg]').disabled=q('[data-tsv]').disabled=false;
      } catch(e){if(token===generation){q('output').textContent='Could not read this object.';ctx.message('Object plot failed: '+(e.message||e))}}
    };
  };
})();
