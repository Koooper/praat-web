(function () {
  const configurations = {
    matrix: ['', 'X', 'Y'],
    spectrum: ['To Matrix', 'Frequency (Hz)', 'Power spectral density (dB/Hz)', 'spectrum'],
    spectrogram: ['To Matrix', 'Time (s)', 'Frequency (Hz)', 'spectralPower'],
    lpc: ['To Spectrogram: 20, 0, 50\nTo Matrix', 'Time (s)', 'Frequency (Hz)', 'spectralPower'],
    ltas: ['To Matrix', 'Frequency (Hz)', 'Power spectral density (dB/Hz)'],
    cochleagram: ['To Matrix', 'Time (s)', 'Bark'],
    powercepstrum: ['To Matrix', 'Quefrency (s)', 'Power (dB)', 'cepstralPower'],
    powercepstrogram: ['To Matrix', 'Time (s)', 'Quefrency (s)', 'cepstralPower'],
    mfcc: ['', 'Time (s)', 'Coefficient'],
    pitchtier: ['', 'Time (s)', 'Frequency (Hz)'],
    durationtier: ['', 'Time (s)', 'Duration factor'],
    intensitytier: ['', 'Time (s)', 'Intensity (dB)'],
    manipulation: ['Extract pitch tier', 'Time (s)', 'Pitch tier (Hz)']
  };

  function readMatrix(bytes) {
    const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
    const offset = 13 + bytes[12];
    const nx = view.getInt32(offset + 16);
    const dx = view.getFloat64(offset + 20);
    const x1 = view.getFloat64(offset + 28);
    const ny = view.getInt32(offset + 52);
    const dy = view.getFloat64(offset + 56);
    const y1 = view.getFloat64(offset + 64);
    if (nx < 1 || ny < 1 || bytes.length !== offset + 72 + 8 * nx * ny) {
      throw new Error('Unexpected Praat Matrix dimensions.');
    }
    return {nx, ny, dx, dy, x1, y1, value: (x, y) => view.getFloat64(offset + 72 + 8 * (y * nx + x))};
  }

  function numericText(bytes) {
    const decoder = bytes[0] === 254 && bytes[1] === 255 ? new TextDecoder('utf-16be') : new TextDecoder();
    return decoder.decode(bytes).trim().split(/\r?\n/).slice(2).join(' ').trim().split(/\s+/).map(Number);
  }

  function readMFCC(bytes) {
    const data = numericText(bytes);
    const nx = data[2], dx = data[3], x1 = data[4], frames = [];
    let ny = 0, index = 8;
    for (let x = 0; x < nx; x++) {
      const count = data[index++];
      if (!Number.isInteger(count) || count < 0 || index + count >= data.length) throw new Error('Invalid MFCC frame.');
      frames.push(data.slice(index, index + count + 1));
      index += count + 1;
      ny = Math.max(ny, count + 1);
    }
    return {nx, ny, dx, x1, dy: 1, y1: 0, value: (x, y) => frames[x][y]};
  }

  function readTier(bytes) {
    const [xmin, xmax, count, ...data] = numericText(bytes);
    const points = [];
    for (let i = 0; i < count; i++) points.push([data[2 * i], data[2 * i + 1]]);
    return {xmin, xmax, points};
  }

  const decibels = value => 10 * Math.log10(Math.max(value, 1e-30));
  function buildSVG(data, xLabel, yLabel, transform) {
    const width = 900, height = 320;
    const left = 88, top = 16, plotWidth = 790, plotHeight = 244;
    const {nx, ny, x1, y1, dx, dy} = data;
    let trace = data.points;
    let heat = '';
    let xmin = data.xmin ?? x1;
    let xmax = data.xmax ?? x1 + dx * (nx - 1);
    let ymin = Infinity, ymax = -Infinity;
    if (!trace && (ny === 1 || transform === 'spectrum')) {
      trace = Array.from({length: nx}, (_, x) => {
        let value = data.value(x, 0);
        if (transform === 'spectrum') {
          const imaginary = data.value(x, 1);
          const power = 2 * (value ** 2 + imaginary ** 2) * dx / 4e-10;
          value = power === 0 ? -300 : 10 * Math.log10(power);
        } else if (transform === 'cepstralPower') value = decibels(value);
        return [x1 + dx * x, value];
      });
    }
    if (trace) {
      trace = trace.filter(([x, y]) => Number.isFinite(x) && Number.isFinite(y));
      if (!trace.length) return '';
      for (const [, y] of trace) {
        ymin = Math.min(ymin, y);
        ymax = Math.max(ymax, y);
      }
    } else {
      xmin = x1 - dx / 2;
      xmax = x1 + dx * (nx - 0.5);
      ymin = y1 - dy / 2;
      ymax = y1 + dy * (ny - 0.5);
      const cols = Math.min(nx, 300), rows = Math.min(ny, 150);
      const samples = [];
      let min = Infinity, max = -Infinity;
      for (let y = 0; y < rows; y++) {
        for (let x = 0; x < cols; x++) {
          let value = data.value(Math.floor((x + 0.5) * nx / cols), Math.floor((y + 0.5) * ny / rows));
          if (transform === 'spectralPower' || transform === 'cepstralPower') value = decibels(value);
          samples.push(value);
          if (Number.isFinite(value)) {
            min = Math.min(min, value);
            max = Math.max(max, value);
          }
        }
      }
      if (transform === 'spectralPower') min = Math.max(min, max - 70);
      const palette = Array.from({length: 32}, () => []);
      const w = plotWidth / cols, h = plotHeight / rows;
      for (let y = 0, i = 0; y < rows; y++) {
        for (let x = 0; x < cols; x++, i++) {
          const v = samples[i];
          if (!Number.isFinite(v)) continue;
          const level = Math.min(31, Math.max(0, Math.round(31 * (v - min) / (max - min || 1))));
          palette[level].push('M' + (left + x * w).toFixed(2) + ' ' + (top + (rows - y - 1) * h).toFixed(2) + 'h' + w.toFixed(2) + 'v' + h.toFixed(2) + 'h-' + w.toFixed(2) + 'z');
        }
      }
      heat = palette.map((paths, i) => {
        const gray = Math.round(255 * (1 - i / 31));
        return paths.length ? '<path fill="rgb(' + [gray, gray, gray].join(',') + ')" d="' + paths.join('') + '"/>' : '';
      }).join('');
    }
    if (xmax <= xmin) { xmin -= 0.5; xmax += 0.5; }
    if (ymax <= ymin) { ymin -= 0.5; ymax += 0.5; }
    const xPixel = x => left + (x - xmin) * plotWidth / (xmax - xmin);
    const yPixel = y => top + (ymax - y) * plotHeight / (ymax - ymin);
    let plotted = heat;
    if (trace) {
      // Preserve narrow peaks when compressing long spectra to one pixel per column.
      const path = [];
      for (let i = 0; i < trace.length;) {
        const start = i;
        const column = Math.floor(xPixel(trace[i][0]));
        let low = i, high = i;
        do {
          if (trace[i][1] < trace[low][1]) low = i;
          if (trace[i][1] > trace[high][1]) high = i;
          i++;
        } while (i < trace.length && Math.floor(xPixel(trace[i][0])) === column);
        const indices = [...new Set([start, low, high, i - 1])].sort((a, b) => a - b);
        for (const index of indices) {
          const [x, y] = trace[index];
          path.push((path.length ? 'L' : 'M') + xPixel(x).toFixed(2) + ' ' + yPixel(y).toFixed(2));
        }
      }
      plotted = '<path fill="none" stroke="#185d7d" stroke-width="1.4" d="' + path.join('') + '"/>';
      if (data.points && trace.length <= 300) {
        for (const [x, y] of trace) plotted += '<circle fill="#185d7d" r="2.5" cx="' + xPixel(x) + '" cy="' + yPixel(y) + '"/>';
      }
    }
    let ticks = '';
    const format = n => Number(n.toPrecision(4)).toString();
    for (let i = 0; i <= 5; i++) {
      const x = left + plotWidth * i / 5;
      const y = top + plotHeight * (1 - i / 5);
      ticks += '<text x="' + x + '" y="280" text-anchor="middle">' + format(xmin + (xmax - xmin) * i / 5) + '</text>';
      ticks += '<text x="80" y="' + (y + 4) + '" text-anchor="end">' + format(ymin + (ymax - ymin) * i / 5) + '</text>';
    }
    return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ' + width + ' ' + height + '" width="900" height="320" style="display:block;max-width:100%;height:auto" role="img" aria-label="' + yLabel + ' by ' + xLabel + '"><rect width="' + width + '" height="' + height + '" fill="white"/>' + plotted + '<rect x="' + left + '" y="' + top + '" width="' + plotWidth + '" height="' + plotHeight + '" fill="none" stroke="#555"/><g font-family="sans-serif" font-size="12" fill="#222">' + ticks + '<text x="483" y="306" text-anchor="middle">' + xLabel + '</text><text transform="translate(17 138) rotate(-90)" text-anchor="middle">' + yLabel + '</text></g></svg>';
  }

  window.renderExtra = async function(root, ctx, obj) {
    if (!obj) return false;
    const type = obj.type.toLowerCase();
    const spec = Object.hasOwn(configurations, type) ? configurations[type] : null;
    root.innerHTML = '<div style="font:14px system-ui;display:grid;gap:8px"><strong></strong><div><button type="button">Export object</button></div><div class="object-plot"></div><pre style="white-space:pre-wrap;overflow:auto;max-height:250px;background:white;border:1px solid #bbb;padding:12px">Reading object information…</pre></div>';
    const title = root.querySelector('strong'), plot = root.querySelector('.object-plot'), info = root.querySelector('pre');
    title.textContent = obj.type + ' · ' + obj.name;
    root.querySelector('button').onclick = () => ctx.download(obj.name, new Blob([obj.bytes || obj.text || ''], {type: 'application/octet-stream'}));
    if (spec) {
      const [convert, xLabel, yLabel, transform] = spec;
      const isTier = type.endsWith('tier') || type === 'manipulation';
      const text = isTier || type === 'mfcc';
      const script = [convert, 'Save as ' + (text ? 'short text' : 'binary') + ' file: "/out/plot-data"'].filter(Boolean).join('\n');
      try {
        const result = await ctx.query(obj, 'Info\n' + script);
        const bytes = result.files.find(([name]) => name === 'plot-data')?.[1];
        if (!bytes) throw new Error('Praat did not return plot data.');
        const data = isTier ? readTier(bytes) : type === 'mfcc' ? readMFCC(bytes) : readMatrix(bytes);
        plot.innerHTML = buildSVG(data, xLabel, yLabel, transform);
        if (!plot.innerHTML) plot.textContent = 'This object has no values to plot.';
        info.textContent = result.info || 'No object information available.';
        return true;
      } catch (error) {
        plot.textContent = 'Plot unavailable. ' + (error.message || error);
      }
    }
    try {
      const result = await ctx.query(obj, 'Info');
      info.textContent = result.info || 'No object information available.';
    } catch (error) {
      info.textContent = obj.text || ('Could not read object information. ' + (error.message || error));
    }
    return true;
  };
})();

