import assert from 'node:assert/strict';
import create from './package/dist/praat.mjs';
globalThis.window = {};
await import('./renderers.js');
const p = await create({print:()=>{}, printErr:()=>{}});
p.praatInit();
p.FS.mkdir('/out');
const pre = 'Create Sound as pure tone: "test", 1, 0, 0.3, 22050, 220, 0.3, 0.01, 0.01\n';
const cases = {
 Spectrum:'To Spectrum: "yes"',
 Spectrogram:'To Spectrogram: 0.005, 5000, 0.002, 20, "Gaussian"',
 MFCC:'To MFCC: 12, 0.015, 0.005, 100, 100, 0',
 LPC:'To LPC (burg): 16, 0.025, 0.005, 50',
 Ltas:'To Ltas: 100',
 PowerCepstrum:'To Spectrum: "yes"\nTo PowerCepstrum',
 PowerCepstrogram:'To PowerCepstrogram: 60, 0.002, 5000, 50',
 Cochleagram:'To Cochleagram: 0.01, 0.1, 0.03, 0.03',
 Manipulation:'To Manipulation: 0.01, 75, 600',
 PitchTier:'To Manipulation: 0.01, 75, 600\nExtract pitch tier',
 DurationTier:'Create DurationTier: "test", 0, 0.3\nAdd point: 0.15, 1.2',
 Sound:''
};
for (const [type, make] of Object.entries(cases)) {
 const nodes = new Map(['strong','pre','.object-plot','button'].map(s=>[s, {}]));
 const obj = {type, name:'test'};
 const ctx = {query: async (_, script) => {
   if (p.FS.analyzePath('/out/plot-data').exists) p.FS.unlink('/out/plot-data');
   const info = p.executeScript(pre + make + '\nSave as binary file: "/tmp/object"\nRead from file: "/tmp/object"\n' + script + '\n');
   return {info, files: p.FS.analyzePath('/out/plot-data').exists ? [['plot-data',p.FS.readFile('/out/plot-data')]] : []};
 }};
 assert(await window.renderExtra({querySelector:s=>nodes.get(s)},ctx,obj));
 const plot = nodes.get('.object-plot');
 if (type !== 'Sound') {
   assert.match(plot.innerHTML || plot.textContent || '', /<svg.+(?:path|circle)/, type);
   assert.doesNotMatch(plot.innerHTML, /NaN|Infinity/, type);
 }
 assert(nodes.get('pre').textContent.length > 10, type);
 console.log('PASS', type);
}
