import assert from 'node:assert/strict';
import create from './package/dist/praat.mjs';

globalThis.window = {};
await import('./objectPlot.js');
const {samplePictureObject, pictureFrameRows, objectPlot} = window;
const engine = await create({print:()=>{},printErr:()=>{}});
engine.praatInit();
const tone = 'Create Sound as pure tone: "test", 1, 0, 0.3, 22050, 220, 0.3, 0.01, 0.01\n';
const commands = {
  Pitch:'To Pitch: 0, 75, 600',
  Intensity:'To Intensity: 100, 0, "yes"',
  Harmonicity:'To Harmonicity (cc): 0.01, 75, 0.1, 1',
  Formant:'To Formant (burg): 0, 5, 5500, 0.025, 50',
  PointProcess:'To PointProcess (periodic, cc): 75, 500'
};
let calls = 0;
const query = (_, script) => {
  ++calls;
  return {info:engine.executeScript(script+'\n')};
};
for (const [type, command] of Object.entries(commands)) {
  const points = type === 'PointProcess';
  const count = Number(engine.executeScript(tone+command+'\nn = Get number of '+(points?'points':'frames')+'\nwriteInfoLine: n\n'));
  const time = Number(engine.executeScript('t = Get time from '+(points?'index':'frame number')+': 3\nwriteInfoLine: t\n'));
  const reference = points ? [] : (type === 'Formant' ? [1,2,3] : [1]).map(n => {
    const expression = type === 'Formant' ? 'Get value at time: '+n+', '+time+', "Hertz", "Linear"'
      : 'Get value in frame: 3'+(type === 'Pitch'?', "Hertz"':'');
    return Number(engine.executeScript('v = '+expression+'\nwriteInfoLine: v\n'));
  });
  calls = 0;
  const {rows, start, end} = await samplePictureObject({query}, {type});
  assert.equal(calls, 1);
  assert.equal(start, 0);
  assert.equal(end, 0.3);
  assert.equal(rows.length, count);
  assert.equal(rows[2][0], time);
  assert.equal(rows[2].length, reference.length + 1);
  reference.forEach((value, i) => assert(Math.abs(rows[2][i+1] - value) < 1e-8, type));
  if (points) assert.deepEqual(pictureFrameRows(rows,start,end,1),rows);
  console.log('PASS', type, count);
}

// One short dropout and two narrow peaks in the same pixel column.
const dense = Array.from({length: 2000}, (_, i) => [i/1000, 0, 1]);
dense[230][1] = NaN;
dense[232][1] = 100;
dense[233][2] = -80;
const reduced = pictureFrameRows(dense,0,2,10);
assert(reduced.length < 50);
for (const index of [229,230,231,232,233]) assert(reduced.includes(dense[index]));
assert.deepEqual(pictureFrameRows(dense,0.23,0.24,10), dense.slice(230,241));
assert(pictureFrameRows(dense,0,2,50).length > reduced.length);

// Render a dense Pitch into a small inspector and confirm TSV keeps the
// original frames, including undefined values, after display reduction.
const count = Number(engine.executeScript(
  'Create Sound from formula: "gap", 1, 0, 1, 16000, "if x > 0.4 and x < 0.6 then 0 else sin(2*pi*220*x) fi"\n'+
  'To Pitch: 0.001, 75, 600\nn = Get number of frames\nwriteInfoLine: n\n'));
const nodes = new Map();
const root = {querySelector(key){
  if (!nodes.has(key)) nodes.set(key,{clientWidth:40});
  return nodes.get(key);
}};
let tsv;
const refresh = objectPlot(root,{query,download:(_,blob)=>{tsv=blob.text()},message:assert.fail});
await refresh({type:'Pitch',name:'gap'});
assert.match(nodes.get('output').textContent,/plotted/);
assert.equal(nodes.get('svg').innerHTML.match(/<polyline/g).length, 2);
nodes.get('[data-tsv]').onclick();
const lines = (await tsv).split('\n');
assert(count > 501);
assert.equal(lines.length,count+1);
assert(lines.some(line => line.endsWith('\t')));
console.log('PASS extrema, gaps, ranges and full TSV',count);
