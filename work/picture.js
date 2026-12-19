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
  function undo() { layers.pop(); render(); }
  function draw() {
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
    const source = new Blob([new XMLSerializer().serializeToString(image)],{type:'image/svg+xml'});
    if (type === 'svg') { ctx.download('picture.svg', source); return; }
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
      canvas.toBlob(blob => {
        if (blob) ctx.download('picture.png',blob);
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
  return {draw};
};
})();
