(function () {
window.pictureUI = function (root, ctx, getSVG) {
  root.innerHTML = `<div style="font:13px Arial;color:#111"><div id="picmenu" style="display:flex;background:#eee"></div><div style="display:flex;gap:6px;align-items:center;padding:6px;background:#eee"><button id="picdraw">Draw current plot</button><button id="picundo">Undo</button></div><div style="overflow:auto;background:#bdbdbd"><svg id="picsheet" width="616" height="616" viewBox="0 0 616 616" style="display:block;cursor:crosshair;touch-action:none" aria-label="Picture drawing sheet"></svg></div><div id="picstatus" style="padding:5px;background:#eee" aria-live="polite"></div></div>`;
  const sheet = root.querySelector('#picsheet');
  const menu = root.closest('.win')?.querySelector('.menus') || root.querySelector('#picmenu');
  const status = root.querySelector('#picstatus');
  const ns = 'http://www.w3.org/2000/svg';
  const edge = 20, inch = 48, page = 12 * inch;
  let outer = {x:edge, y:edge, width:6*inch, height:4*inch};
  let layers = [], font = 'Times New Roman', size = 12, color = '#000', lineWidth = 1, dash = '';
  let mouseMode = 'Outer viewport', drag, openMenu, plotSerial = 0;
  let axes = [0, 1, 0, 1];

  function svg(tag, attrs = {}, label) {
    const node = sheet.ownerDocument.createElementNS(ns, tag);
    for (const [key, value] of Object.entries(attrs)) node.setAttribute(key, value);
    if (label !== undefined) node.textContent = label;
    return node;
  }
  function padding() {
    const fontPixels = size * inch / 72;
    return {x:4.2 * fontPixels, y:2.8 * fontPixels};
  }
  function inner() {
    const p = padding();
    const x = Math.min(p.x, outer.width * .45), y = Math.min(p.y, outer.height * .45);
    return {x:outer.x+x, y:outer.y+y, width:outer.width-2*x, height:outer.height-2*y};
  }
  function ruler() {
    const group = svg('g', {'aria-hidden':'true', fill:'#333', 'font-family':'Arial', 'font-size':10});
    for (let tick = 0; tick <= 48; tick++) {
      const at = edge + tick * inch / 4, full = tick % 4 === 0, length = full ? 7 : tick % 2 === 0 ? 5 : 3;
      group.append(svg('path', {
        d:`M ${at} ${edge-length} v ${length} m 0 ${page} v ${length} M ${edge-length} ${at} h ${length} m ${page} 0 h ${length}`,
        stroke:'#555', fill:'none'
      }));
      if (full) group.append(
        svg('text',{x:at,y:10,'text-anchor':'middle'},tick/4),
        svg('text',{x:at,y:613,'text-anchor':'middle'},tick/4),
        svg('text',{x:11,y:at+3,'text-anchor':'end'},tick/4),
        svg('text',{x:606,y:at+3},tick/4)
      );
    }
    return group;
  }
  const rulers = ruler();
  function render() {
    const inside = inner();
    const selection = svg('g', {'pointer-events':'none', 'data-viewport':mouseMode});
    const path = r => `M${r.x},${r.y} h${r.width} v${r.height} h${-r.width} z`;
    selection.append(svg('path', {d:path(outer)+path(inside),fill:'#ff9bad','fill-opacity':.46,'fill-rule':'evenodd'}));
    selection.append(svg('rect', {...outer,fill:'none',stroke:'#d67989'}), svg('rect', {...inside,fill:'none',stroke:'#d67989','stroke-dasharray':'3 2'}));
    const paper = svg('svg', {x:edge,y:edge,width:page,height:page,viewBox:`${edge} ${edge} ${page} ${page}`});
    paper.append(svg('rect',{x:edge,y:edge,width:page,height:page,fill:'#fff'}));
    for (const layer of layers) paper.append(layer.cloneNode(true));
    paper.append(selection);
    sheet.replaceChildren(paper, svg('rect',{x:edge,y:edge,width:page,height:page,fill:'none',stroke:'#777'}), rulers);
    const r = mouseMode === 'Inner viewport' ? inside : outer;
    const inches = value => ((value-edge)/inch).toFixed(2);
    status.textContent = `${mouseMode}   ${inches(r.x)}–${inches(r.x+r.width)} in horizontally · ${inches(r.y)}–${inches(r.y+r.height)} in from top`;
    root.querySelector('#picundo').disabled = !layers.length;
  }
  function add(node) { layers.push(node); render(); }
  function undo() { if(classic.hidden)return; layers.pop(); render(); }
  function draw() {
    switchMode(false);
    const source = getSVG();
    if (!source || source.localName !== 'svg') {
      ctx.message('There is no current plot to draw.');
      return;
    }
    const copy = source.cloneNode(true);
    const nodes = [copy,...copy.querySelectorAll('*')];
    const ids = new Map();
    const prefix = 'picture-plot-' + ++plotSerial + '-';
    for (const node of nodes) {
      if (!node.id) continue;
      ids.set(node.id, prefix + node.id);
      node.id = ids.get(node.id);
    }
    if (ids.size) for (const node of nodes) {
      for (const attr of node.attributes) {
        const value = attr.value;
        if (attr.localName === 'href' && value.startsWith('#') && ids.has(value.slice(1))) {
          attr.value = '#' + ids.get(value.slice(1));
        } else if (value.includes('url(')) {
          attr.value = value.replace(/url\(\s*["']?#([^"'\s)]+)["']?\s*\)/g, (match,id) => {
            return ids.has(id) ? 'url(#' + ids.get(id) + ')' : match;
          });
        }
      }
    }
    if (!copy.hasAttribute('viewBox')) {
      const shown = source.getBoundingClientRect();
      const width = parseFloat(source.getAttribute('width')) || shown.width || 600;
      const height = parseFloat(source.getAttribute('height')) || shown.height || 400;
      copy.setAttribute('viewBox', `0 0 ${width} ${height}`);
    }
    const viewport = inner();
    for (const [key,value] of Object.entries(viewport)) copy.setAttribute(key,value);
    copy.style.removeProperty('width');
    copy.style.removeProperty('height');
    add(copy);
  }
  function download(type) {
    const {x,y,width,height} = outer;
    const scale = type === 'png' ? 2 : 1;
    const image = svg('svg',{width:Math.ceil(width*scale),height:Math.ceil(height*scale),viewBox:`${x} ${y} ${width} ${height}`});
    image.append(svg('rect',{x,y,width,height,fill:'#fff'}));
    for (const layer of layers) image.append(layer.cloneNode(true));
    saveImage(image,type,'picture');
  }
  // Canvas defaults to 96 dpi. Replace its pHYs chunk with the selected print density.
  async function setDensity(blob,dpi) {
    const bytes=new Uint8Array(await blob.arrayBuffer());
    const view=new DataView(bytes.buffer);
    const chunk=new Uint8Array(21), out=new DataView(chunk.buffer);
    out.setUint32(0,9);
    chunk.set([112,72,89,115],4);
    out.setUint32(8,Math.round(dpi/.0254));
    out.setUint32(12,Math.round(dpi/.0254));
    chunk[16]=1;
    let crc=0xffffffff;
    for(const byte of chunk.subarray(4,17)){
      crc^=byte;
      for(let j=0;j<8;j++)crc=(crc>>>1)^((crc&1)?0xedb88320:0);
    }
    out.setUint32(17,~crc);
    const parts=[bytes.subarray(0,33),chunk];
    for(let pos=33;pos<bytes.length;){
      const next=pos+12+view.getUint32(pos);
      if(view.getUint32(pos+4)!==0x70485973)parts.push(bytes.subarray(pos,next));
      pos=next;
    }
    return new Blob(parts,{type:'image/png'});
  }
  function saveImage(image,type,name,dpi) {
    const source = new Blob([new XMLSerializer().serializeToString(image)],{type:'image/svg+xml'});
    if (type === 'svg') { ctx.download(name+'.svg', source); return; }
    const url = URL.createObjectURL(source);
    const bitmap = new Image();
    bitmap.onerror = () => {
      URL.revokeObjectURL(url);
      ctx.message('The picture could not be saved as PNG.');
    };
    bitmap.onload = () => {
      URL.revokeObjectURL(url);
      const canvas = sheet.ownerDocument.createElement('canvas');
      canvas.width = bitmap.width;
      canvas.height = bitmap.height;
      canvas.getContext('2d').drawImage(bitmap,0,0);
      canvas.toBlob(async blob => {
        if (blob) ctx.download(name+'.png',dpi?await setDensity(blob,dpi):blob);
        else ctx.message('The picture could not be saved as PNG.');
      },'image/png');
    };
    bitmap.src = url;
  }
  function ask(label, value) { return sheet.ownerDocument.defaultView.prompt(label,value); }
  function numberList(label, defaults) {
    const input = ask(label, defaults.join(', '));
    if (input === null) return;
    const values = input.trim().split(/[\s,]+/).map(Number);
    if (!input.trim() || values.length !== defaults.length || !values.every(Number.isFinite)) {
      ctx.message(`Enter ${defaults.length} numbers separated by commas or spaces.`);
      return;
    }
    return values;
  }
  function setNumber(label, current, update) {
    const input = ask(label, current);
    if (input === null) return;
    const value = Number(input);
    if (Number.isFinite(value) && value > 0) update(value);
    else ctx.message('Enter a positive number.');
  }
  function setAxes() {
    const values = numberList('Left, right, bottom, top', axes);
    if (!values) return;
    if (values[0] === values[1] || values[2] === values[3]) {
      ctx.message('Each axis needs two distinct bounds.');
      return;
    }
    axes = values;
  }
  function world(x,y) {
    const [left,right,bottom,top] = axes;
    const r = inner();
    return {x:r.x+r.width*(x-left)/(right-left),y:r.y+r.height*(top-y)/(top-bottom)};
  }
  function stroke() { return {fill:'none',stroke:color,'stroke-width':lineWidth,'stroke-dasharray':dash || 'none'}; }
  function line() {
    const v = numberList('From X, from Y, to X, to Y', [axes[0],axes[2],axes[1],axes[3]]);
    if (!v) return;
    const a = world(v[0],v[1]), b = world(v[2],v[3]);
    add(svg('line',{x1:a.x,y1:a.y,x2:b.x,y2:b.y,...stroke()}));
  }
  function rectangle(fill) {
    const v = numberList('Left, right, bottom, top', axes);
    if (!v) return;
    const a = world(v[0],v[2]), b = world(v[1],v[3]);
    add(svg('rect',{x:Math.min(a.x,b.x),y:Math.min(a.y,b.y),width:Math.abs(a.x-b.x),height:Math.abs(a.y-b.y),...(fill ? {fill:color} : stroke())}));
  }
  function text() {
    const v = numberList('X, Y',[(axes[0]+axes[1])/2,(axes[2]+axes[3])/2]);
    if (!v) return;
    const label = ask('Text','');
    if (label) add(svg('text',{...world(...v),'text-anchor':'middle','dominant-baseline':'middle','font-family':font,'font-size':size*inch/72,fill:color},label));
  }
  function viewport(mode) {
    const r = mode === 'Inner viewport' ? inner() : outer;
    const v = numberList('Left, right, top, bottom (inches)', [r.x,r.x+r.width,r.y,r.y+r.height].map(n => Number(((n-edge)/inch).toFixed(3))));
    if (!v) return;
    const [left,right,top,bottom] = v;
    if (v.some(n => n < 0 || n > 12) || left >= right || top >= bottom) { ctx.message('Enter increasing bounds within the 12-inch sheet.'); return; }
    select({x:edge+left*inch,y:edge+top*inch,width:(right-left)*inch,height:(bottom-top)*inch},mode);
  }
  function select(rect, mode) {
    if (mode === 'Inner viewport') {
      const p = padding();
      rect = {x:rect.x-p.x,y:rect.y-p.y,width:rect.width+2*p.x,height:rect.height+2*p.y};
    }
    const x = Math.max(edge,rect.x), y = Math.max(edge,rect.y);
    outer = {x,y,width:Math.min(edge+page,rect.x+rect.width)-x,height:Math.min(edge+page,rect.y+rect.height)-y};
    render();
  }
  const choices = {
    File:[['Save as SVG…',()=>download('svg')],['Save as PNG…',()=>download('png')]],
    Edit:[['Undo',undo],['Erase all',()=>{layers=[];render();}]],
    Select:[
      ['Mouse selects outer viewport',()=>{mouseMode='Outer viewport';render();},()=>mouseMode==='Outer viewport'],
      ['Mouse selects inner viewport',()=>{mouseMode='Inner viewport';render();},()=>mouseMode==='Inner viewport'],
      ['Select outer viewport…',()=>viewport('Outer viewport')],
      ['Select inner viewport…',()=>viewport('Inner viewport')]
    ],
    Font:[
      ...Object.entries({Times:'Times New Roman',Helvetica:'Arial',Palatino:'Palatino',Courier:'Courier New'}).map(([name,value])=>[name,()=>{font=value;},()=>font===value]),
      ...[10,12,14,18,24].map(value=>[`${value} pt`,()=>{size=value;render();},()=>size===value]),
      ['Font size…',()=>setNumber('Font size (pt)',size,value=>{size=value;render();})]
    ],
    Pen:[
      ...Object.entries({Black:'#000',White:'#fff',Red:'#f00',Green:'#008000',Blue:'#00f',Yellow:'#ff0'}).map(([name,value])=>[name,()=>{color=value;},()=>color===value]),
      ...Object.entries({'Solid line':'','Dotted line':'1 3','Dashed line':'6 4'}).map(([name,value])=>[name,()=>{dash=value;},()=>dash===value]),
      ['Line width…',()=>setNumber('Line width',lineWidth,value=>{lineWidth=value;})]
    ],
    Margins:[['Draw inner box',()=>add(svg('rect',{...inner(),...stroke()}))],['Draw outer box',()=>add(svg('rect',{...outer,...stroke()}))]],
    World:[['Axes…',setAxes],['Draw line…',line],['Draw rectangle…',()=>rectangle(false)],['Paint rectangle…',()=>rectangle(true)],['Text…',text],['Draw current plot',draw]]
  };

  function closeMenu() {
    if (!openMenu) return;
    const {popup,anchor,dismiss,keydown} = openMenu;
    const doc = anchor.ownerDocument;
    popup.remove();
    anchor.setAttribute('aria-expanded','false');
    doc.removeEventListener('pointerdown',dismiss,true);
    doc.removeEventListener('keydown',keydown,true);
    openMenu = null;
  }
  for (const [title,items] of Object.entries(choices)) {
    const anchor = menu.ownerDocument.createElement('button');
    anchor.type = 'button';
    anchor.textContent = title;
    anchor.setAttribute('aria-haspopup','menu');
    anchor.setAttribute('aria-expanded','false');
    anchor.onclick = event => {
      const wasOpen = openMenu?.anchor === anchor;
      closeMenu();
      if (wasOpen) return;
      const doc = anchor.ownerDocument, popup = doc.createElement('div');
      popup.className = 'pop';
      popup.role = 'menu';
      popup.setAttribute('aria-label',title);
      popup.style.cssText = 'position:fixed;z-index:10000;background:#eee;color:#111;border:1px solid #888;box-shadow:2px 3px 5px #0004;padding:3px;min-width:155px';
      for (const [label,action,checked] of items) {
        const item = doc.createElement('button');
        item.type = 'button';
        item.textContent = checked?.() ? `✓  ${label}` : label;
        item.role = checked ? 'menuitemcheckbox' : 'menuitem';
        if (checked) item.setAttribute('aria-checked',String(checked()));
        item.style.cssText = 'display:block;width:100%;text-align:left;white-space:nowrap';
        item.onclick = () => { closeMenu(); action(); anchor.focus(); };
        popup.append(item);
      }
      doc.body.append(popup);
      const bounds = anchor.getBoundingClientRect();
      popup.style.left = Math.max(0,Math.min(bounds.left,doc.defaultView.innerWidth-popup.offsetWidth))+'px';
      popup.style.top = Math.max(0,Math.min(bounds.bottom,doc.defaultView.innerHeight-popup.offsetHeight))+'px';
      const dismiss = e => { if (!popup.contains(e.target) && e.target !== anchor) closeMenu(); };
      const keydown = e => {
        if (e.key === 'Escape') {closeMenu();anchor.focus();}
        if (e.key === 'ArrowUp' || e.key === 'ArrowDown') {
          e.preventDefault();
          const all = [...popup.children], index = all.indexOf(doc.activeElement);
          const next = index < 0 ? (e.key === 'ArrowDown' ? 0 : all.length-1) : (index+(e.key === 'ArrowDown' ? 1 : -1)+all.length)%all.length;
          all[next].focus();
        }
      };
      openMenu = {popup,anchor,dismiss,keydown};
      anchor.setAttribute('aria-expanded','true');
      doc.addEventListener('pointerdown',dismiss,true);
      doc.addEventListener('keydown',keydown,true);
      if (!event.detail) popup.firstChild.focus();
    };
    menu.append(anchor);
  }
  root.querySelector('#picdraw').onclick = draw;
  root.querySelector('#picundo').onclick = undo;
  function point(event) {
    const p = new DOMPoint(event.clientX,event.clientY).matrixTransform(sheet.getScreenCTM().inverse());
    const snap = n => Math.max(edge,Math.min(edge+page,edge+Math.round((n-edge)/(inch/4))*(inch/4)));
    return {x:snap(p.x),y:snap(p.y)};
  }
  sheet.onpointerdown = event => {
    if (event.button !== 0) return;
    drag = point(event);
    sheet.setPointerCapture(event.pointerId);
  };
  sheet.onpointermove = event => {
    if (!drag) return;
    const p = point(event), width = Math.abs(drag.x-p.x), height = Math.abs(drag.y-p.y);
    if (width && height) select({x:Math.min(p.x,drag.x),y:Math.min(p.y,drag.y),width,height},mouseMode);
  };
  sheet.onlostpointercapture = () => { drag = null; };
  render();
  // Figure mode keeps an independent preview and never mutates classic layers.
  const classic = root.firstElementChild;
  const controls = sheet.ownerDocument.createElement('div');
  controls.innerHTML = `<style>
  .picModes,.figRow{display:flex;align-items:center;gap:6px;flex-wrap:wrap}
  .picModes{padding:6px;background:#eee;border-bottom:1px solid #ccc}
  #figBuilder{background:#f4f5f6;color:#182534;padding:12px;font:13px "Segoe UI",sans-serif}
  #figBuilder label{display:grid;gap:3px;min-width:0;flex:1 1 130px}
  #figBuilder input,#figBuilder select{min-width:0;width:100%;box-sizing:border-box}
  #figBuilder .figRow{margin:0 0 10px}
  #figBuilder .figRow:last-child{margin:10px 0 0}
  #figBuilder output{display:block;overflow-wrap:anywhere;margin:6px 0;color:#455869}
  #figPaper{background:white;box-shadow:0 1px 4px #142a4636}
  #figPaper svg{width:100%;height:auto;display:block}
  #figBuilder #figPNG{background:#145d94!important;border-color:#145d94!important;color:white!important}
  </style>
  <div class="picModes"><button id="picClassic" aria-pressed="true">Classic</button><button id="picFigure" aria-pressed="false">Figure</button></div>
  <div id="figBuilder" hidden>
    <div class="figRow"><button id="figLoad">Use selected objects</button><button id="figEditor">Use editor sound</button></div>
    <output id="figInfo" aria-live="polite"></output>
    <div class="figRow">
      <label>Time range<select id="figRange"><option>Full duration</option><option>Editor window</option><option>Editor selection</option></select></label>
      <label>Sound panels<select id="figType"><option>Waveform</option><option>Waveform + spectrogram</option><option>Spectrogram</option></select></label>
      <label>Style<select id="figStyle"><option>Journal</option><option>Monochrome</option><option>Presentation</option></select></label>
    </div>
    <div class="figRow">
      <label>Figure title<input id="figTitle" maxlength="100" placeholder="Optional"></label>
      <label>Time axis<input id="figTime" value="Time (s)" maxlength="50"></label>
      <label>Panel labels<select id="figLabels"><option>Letters and names</option><option>Letters only</option><option>None</option></select></label>
    </div>
    <div id="figTracking" hidden><label>FastTrack on spectrogram<select id="figOverlay"><option>Measured formants</option><option>Off</option></select></label></div>
    <div id="figPaper"></div>
    <output id="figStatus" aria-live="polite"></output>
    <div class="figRow"><label>Print width<select id="figWidth"><option value="3.5">Single column · 3.5 in</option><option selected value="7">Double column · 7 in</option></select></label>
      <label>PNG resolution<select id="figRes"><option>300 dpi</option><option>600 dpi</option></select></label>
      <button id="figSVG">Save SVG</button><button id="figPNG">Save PNG</button>
    </div>
  </div>`;
  root.prepend(controls);
  const field = name => controls.querySelector('#fig'+name);
  const supports = o => !!o.buffer || ['TextGrid','Pitch','Intensity','Formant','Harmonicity','PointProcess'].includes(o.type);
  let panels=[], preview, request=0, bounds, pixels;
  function switchMode(active) {
    closeMenu();
    classic.hidden = active;
    field('Builder').hidden = !active;
    if (!classic.contains(menu)) menu.style.display = active ? 'none' : '';
    controls.querySelector('#picClassic').setAttribute('aria-pressed',String(!active));
    controls.querySelector('#picFigure').setAttribute('aria-pressed',String(active));
  }
  controls.querySelector('#picClassic').onclick = () => switchMode(false);
  controls.querySelector('#picFigure').onclick = () => panels.length ? switchMode(true) : figure();
  field('Load').onclick = () => figure();
  field('Editor').onclick = () => figure(true);
  function clearPreview(message) {
    preview=null;
    field('Paper').replaceChildren();
    field('PNG').disabled=field('SVG').disabled=true;
    field('Status').textContent=message;
  }
  async function figure(editor=false) {
    switchMode(true);
    const token=++request;
    panels=[];
    const all=editor?[ctx.sound()].filter(Boolean):ctx.selectedObjects();
    const objects=all.filter(supports);
    field('Info').textContent=objects.map(o=>o.name).join(' · ')+(objects.length<all.length?' (unsupported objects omitted)':'');
    if(!objects.length)return clearPreview('Select a Sound, TextGrid, Pitch, Formant, Intensity, Harmonicity or PointProcess in Objects, then choose Use selected objects.');
    if(objects.length>6)return clearPreview('Select up to six objects to stack on a shared time axis.');
    clearPreview('Reading data…');
    const v=ctx.view(), range=field('Range');
    const linked=objects.includes(ctx.sound());
    range.options[1].disabled=!linked;
    range.options[2].disabled=!linked||v.b<=v.a;
    range.selectedIndex=linked&&v.b>v.a?2:editor?1:0;
    field('Type').disabled=!objects.some(o=>o.buffer);
    const tracked=objects.some(o=>o.fastTrack?.active);
    field('Tracking').hidden=!tracked;
    if(tracked&&editor){field('Type').selectedIndex=1;field('Overlay').selectedIndex=0}
    try {
      const next=await Promise.all(objects.map(async o=>{
        if(o.buffer)return {o,start:0,end:o.duration};
        if(o.type==='TextGrid'){
          const {xmin,xmax,tiers}=window.readTextGrid(o.text);
          if(!tiers.length||!(xmax>xmin))throw Error('No tiers or invalid time bounds in '+o.name);
          if(tiers.length>6)throw Error('Choose a TextGrid with up to six tiers.');
          return {o,start:xmin,end:xmax,tiers};
        }
        const {rows,start,end}=await window.samplePictureObject(ctx,o);
        if(!rows.length)throw Error('No data in '+o.name);
        return {o,rows,start,end};
      }));
      if(token!==request)return;
      const start=Math.min(...next.map(p=>p.start)),end=Math.max(...next.map(p=>p.end));
      bounds=[[start,end>start?end:start+.01],[v.start,v.end],[v.a,v.b]];
      panels=next;
      refreshFigure();
    } catch(e){if(token===request)clearPreview(e.message)}
  }
  function refreshFigure() {
    if(!panels.length)return;
    const [a,b]=bounds[field('Range').selectedIndex], type=field('Type').selectedIndex;
    const plots=[];
    for(const p of panels){
      if(p.o.buffer){
        if(type!==2)plots.push({...p,kind:'Waveform'});
        if(type)plots.push({...p,kind:'Spectrogram',cache:p});
      }else plots.push({...p,kind:p.o.type});
    }
    if(plots.length>6)return clearPreview('Choose fewer objects or one sound panel per object. Six panels fit on one page.');
    const inches=+field('Width').value, theme=field('Style').selectedIndex;
    const W=inches===7?900:540, H=210, top=field('Title').value?53:10, height=top+H*plots.length+60;
    const L=93,R=W-32, X=t=>L+(R-L)*(t-a)/(b-a);
    pixels=Math.round(inches*parseInt(field('Res').value));
    const plotPixels=Math.ceil(pixels*(R-L)/W);
    let drawnFrames=0;
    const colors=theme===1?['#111','#555','#888']:['#145a88','#be4b12','#00775e'];
    const fontSize=theme===2?20:16;
    const image=svg('svg',{viewBox:`0 0 ${W} ${height}`,width:inches+'in',height:height*inches/W+'in','font-family':theme===1?'Times New Roman, serif':'Arial, sans-serif','font-size':fontSize,fill:'#16191d'});
    image.append(svg('rect',{width:W,height,fill:'white'}));
    const measure=sheet.ownerDocument.createElement('canvas').getContext('2d');
    measure.font='bold '+fontSize+'px Arial';
    const label=(x,y,text,attrs={},max=W-24)=>{
      const node=svg('text',{x,y,'text-anchor':'middle',...attrs},text);
      image.append(node);
      const width=measure.measureText(text).width*(attrs['font-size']||fontSize)/fontSize;
      if(width>max)node.setAttribute('font-size',max*(attrs['font-size']||fontSize)/width);
    };
    const path=(d,stroke,width=1)=>image.append(svg('path',{d,stroke,'stroke-width':width,fill:'none'}));
    label(W/2,32,field('Title').value,{'font-weight':'bold','font-size':23});
    for(const [index,p] of plots.entries()){
      const {kind,o,rows}=p, y=top+index*H+36, base=y+159;
      const left=Math.max(a,p.start), right=Math.min(b,p.end);
      const letter='('+String.fromCharCode(97+index)+')';
      const mode=field('Labels').selectedIndex;
      if(mode!==2)label(L,y-12,letter+(mode?'':'  '+o.name),{'text-anchor':'start','font-weight':'bold'},R-L);
      let low=-1,high=1,unit='Amplitude',data=[];
      if(p.tiers)unit='TextGrid';
      else if(kind==='Spectrogram'){
        low=0;high=Math.min(5000,o.buffer.sampleRate/2);unit='Frequency (Hz)';
      }else if(rows){
        data=window.pictureFrameRows(rows,a,b,plotPixels);
        if(kind!=='PointProcess')drawnFrames+=data.length;
        unit={Pitch:'F0 (Hz)',Intensity:'Level (dB)',Harmonicity:'HNR (dB)',Formant:'F1–3 (Hz)',PointProcess:'Pulses'}[kind];
        low=Infinity;high=-Infinity;
        for(const row of data)for(const val of row.slice(1))if(Number.isFinite(val)){low=Math.min(low,val);high=Math.max(high,val)}
        if(kind==='PointProcess'){low=0;high=1}
        else if(low<=high){const pad=(high-low)*.08||1;low-=pad;high+=pad}
      }
      const Y=v=>base-159*(v-low)/(high-low);
      label(0,0,unit,{transform:`translate(22,${y+80}) rotate(-90)`},160);
      if(left>right||low>high||rows&&!data.length){
        label((L+R)/2,y+84,'No data in this range');
      }else if(p.tiers){
        const h=159/p.tiers.length;
        for(const [i,tier] of p.tiers.entries()){
          const yy=y+h*i;
          label(L-6,yy+h/2+4,tier.name,{'text-anchor':'end'},56);
          path('M'+L+' '+yy+'H'+R,'#89959d');
          for(const item of tier.items){
            if(tier.type==='TextTier'){
              if(item.time<a||item.time>b)continue;
              const x=X(item.time);
              path('M'+x+' '+(yy+h*.7)+'v'+h*.3,colors[0],2);
              label(x,yy+h*.5,item.text,{},56);
            }else{
              const x1=X(Math.max(item.a,a)),x2=X(Math.min(item.b,b));
              if(x2<=x1)continue;
              image.append(svg('rect',{x:x1,y:yy,width:x2-x1,height:h,fill:'none',stroke:'#89959d'}));
              if(x2-x1>10)label((x1+x2)/2,yy+h/2+5,item.text,{},x2-x1-4);
            }
          }
        }
      }else if(kind==='Spectrogram'){
        const key=left+' '+right+' '+o.revision;
        if(p.cache.key!==key){
          p.cache.url=heat(o.buffer.getChannelData(0),o.buffer.sampleRate,left,right,high,5,50);
          p.cache.key=key;
        }
        image.append(svg('image',{x:X(left),y,width:X(right)-X(left),height:159,href:p.cache.url,preserveAspectRatio:'none'}));
        if(o.fastTrack?.active&&!field('Overlay').selectedIndex){
          const points=svg('g',{'aria-label':'FastTrack '+o.fastTrack.cutoff+' Hz',fill:theme===1?'#111':'#a31414',stroke:'#fff','stroke-width':.45});
          for(const [t,...fs] of o.fastTrack.rows)if(t>=left&&t<=right)
            for(const f of fs)if(f>0&&f<=high)points.append(svg('circle',{cx:X(t),cy:Y(f),r:1.95}));
          image.append(points);
        }
      }else if(kind==='Waveform'){
        path(`M${L} ${Y(0)}H${R}`,'#ccd2da');
        const samples=o.buffer.getChannelData(0),rate=o.buffer.sampleRate;
        const start=Math.ceil(left*rate),end=Math.min(samples.length,Math.ceil(right*rate));
        const stride=Math.max(1,Math.ceil((end-start)/2400));
        let d='';
        for(let i=start;i<end;i+=stride){
          let min=samples[i],max=min;
          for(let j=i+1;j<Math.min(i+stride,end);j++){min=Math.min(min,samples[j]);max=Math.max(max,samples[j])}
          d+=(d?'L':'M')+X(i/rate).toFixed(2)+' '+Y(max).toFixed(2);
          if(max!==min)d+='V'+Y(min).toFixed(2);
        }
        path(d,colors[0],1.2);
      }else if(kind==='PointProcess'){
        path(data.map(([t])=>'M'+X(t).toFixed(2)+' '+y+'v159').join(''),colors[0]);
      }else for(let j=1;j<data[0].length;j++){
        let d='',move=true,isolated=false;
        for(const row of data){
          if(!Number.isFinite(row[j])){if(isolated)d+='h0';move=true;isolated=false;continue}
          d+=(move?'M':'L')+X(row[0]).toFixed(2)+' '+Y(row[j]).toFixed(2);
          isolated=move;
          move=false;
        }
        if(isolated)d+='h0';
        if(d)image.append(svg('path',{d,stroke:colors[j-1],'stroke-width':2,'stroke-linecap':'round',fill:'none'}));
      }
      path(`M${L} ${y}V${base}H${R}`,'#272e35',1.4);
      if(!p.tiers&&kind!=='PointProcess'&&low<=high)for(const v of [low,(low+high)/2,high]){
        label(L-9,Y(v)+5,String(+v.toPrecision(4)),{'text-anchor':'end'},54);
        path(`M${L-5} ${Y(v)}h5`,'#272e35');
      }
      for(let j=0;j<=4;j++){
        const t=a+(b-a)*j/4;
        path(`M${X(t)} ${base}v6`,'#272e35');
        if(index===plots.length-1)label(X(t),base+26,t.toFixed(Math.min(9,Math.max(2,Math.ceil(-Math.log10((b-a)/4))+1))),{},62);
      }
    }
    label((L+R)/2,height-12,field('Time').value);
    preview=image;
    field('Paper').replaceChildren(image);
    field('Status').textContent=[pixels+' × '+Math.round(height/W*pixels)+' px',panels.some(p=>p.o.buffer?.numberOfChannels>1)?'Channel 1':'',type&&!field('Type').disabled?'FFT · 5 ms · 50 dB':'',drawnFrames?drawnFrames+' native frames plotted':''].filter(Boolean).join(' · ');
    field('PNG').disabled=field('SVG').disabled=false;
  }
  field('Builder').oninput=refreshFigure;
  field('SVG').onclick=()=>saveImage(preview,'svg','figure');
  field('PNG').onclick=()=>{
    const copy=preview.cloneNode(true);
    copy.setAttribute('width',pixels);
    copy.setAttribute('height',Math.round(pixels*preview.viewBox.baseVal.height/preview.viewBox.baseVal.width));
    saveImage(copy,'png','figure',parseInt(field('Res').value));
  };

  return {draw,figure,supports};
};
})();
