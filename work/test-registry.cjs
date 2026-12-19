const assert = require('node:assert/strict')
const path = require('node:path')
const {chromium} = require('playwright-core')
global.window = {}
require('./registry.js')
const {groups} = window.NativeRegistry

const sound = {type: 'Sound', name: 'voice.wav'}, grid = {type: 'TextGrid', name: 'words.TextGrid'}
const req = (type, count) => ({type, count})
const one = [req('Sound', 1)], many = [req('Sound', 0)], pair = [req('Sound', 2)]
const mixed = [...one, req('TextGrid', 1)]
const action = (title, callback, depth, requirements = one) => ({title, callback, depth, requirements})
const duration = action('Get total duration', 'QUERY_ONE_FOR_REAL__duration', 1)
const rate = action('Get sampling frequency', 'QUERY_ONE_FOR_REAL__rate', 2)
const mean = action('Get mean...', 'QUERY_ONE_FOR_REAL__mean', 1)
const reverse = action('Reverse', 'MODIFY_Sound_reverse', 1, many)
const stereo = action('Combine to stereo', 'COMBINE_TWO_TO_ONE__stereo', 0, pair)
const extract = action('Extract intervals...', 'CONVERT_ONE_AND_ONE_TO_MULTIPLE__extract', 0, mixed)
const actions = [
  action('Query -', '', 0), duration,
  action('Query time sampling', '', 1), rate,
  action('-- statistics --', '', 1), mean,
  action('Modify -', '', 0), reverse,
  stereo, extract,
  {...mean, title: 'Old name...', hidden: true},
  {...mean, title: 'Obsolete...', deprecated: 2017},
  {...mean, title: 'GUI only...', noApi: true},
  {...duration, depth: 0},
  action('Play', 'PLAY_EACH__Sound_play', 0),
  action('Sound help', 'HELP__Sound_help', 0),
  action('View & Edit', 'EDITOR_ONE__Sound_viewAndEdit', 0),
  action('Save...', 'SAVE_ONE__Sound_save', 0),
  action('Draw...', 'GRAPHICS_EACH__Sound_draw', 0),
  action('Speech activity...', 'CONVERT_EACH_TO_ONE__Sound_to_TextGrid_speechActivity_silero', 0),
  action('Align...', 'MODIFY_TextGrid_Sound_alignInterval', 0, mixed)
]
const expected = [
  {title: 'Query', actions: [duration, mean]},
  {title: 'Query › Query time sampling', actions: [rate]},
  {title: 'Modify', actions: [reverse]}
]
assert.deepEqual(groups(actions, [sound]), expected)
assert.deepEqual(groups(actions, [sound], '  FREQUENCY   time  '), [expected[1]])
assert.deepEqual(groups(actions, [sound, sound]), [expected[2], {title: 'Combine', actions: [stereo]}])
assert.deepEqual(groups(actions, [sound, sound, sound]), [expected[2]])
assert.deepEqual(groups(actions, [grid, sound]), [{title: 'Convert', actions: [extract]}])
assert.deepEqual(groups(actions, [grid, sound, sound]), [])
assert.deepEqual(groups(actions, [grid]), [])
assert.deepEqual(groups(actions, []), [])
const anyPair = action('Compare', 'BOOLEAN_equal', 0, [req('Data', 2)])
assert.deepEqual(groups([anyPair], [grid, sound]), [{title: 'Query', actions: [anyPair]}])
assert.deepEqual(groups([anyPair], [grid]), [])

async function checkKeyboard() {
  const browser = await chromium.launch({channel: 'chrome'})
  try {
    const page = await browser.newPage({viewport: {width: 345, height: 470}})
    await page.setContent('<button id="open">Native commands…</button>')
    for (const name of ['desktop.css', 'registry.css']) await page.addStyleTag({path: path.join(__dirname, name)})
    for (const name of ['shortcuts.js', 'registry.js', 'native-form.js']) await page.addScriptTag({path: path.join(__dirname, name)})
    await page.evaluate(({actions, sound}) => {
      window.calls = []
      createShortcutManager(['Enter', 'Escape'].map(key => ({
        id: key, scope: 'global', defaults: {Praat: key}, inText: true, run: () => calls.push('unexpected shortcut')
      })))
      document.querySelector('#open').onclick = () => NativeRegistry.open(actions, [sound], a => calls.push(a.title))
    }, {actions, sound})
    const search = page.getByRole('searchbox')
    await page.click('#open')
    assert(await search.evaluate(input => input === document.activeElement))
    assert(await page.locator('#nativeRegistry').evaluate(node => node.scrollWidth <= node.clientWidth))
    await search.fill('absent')
    assert.equal(await page.getByRole('status').innerText(), '0 commands')
    await search.press('Enter')
    await search.fill('get')
    await search.press('ArrowDown')
    assert.equal(await page.evaluate(() => document.activeElement.textContent), duration.title)
    await page.keyboard.press('End')
    assert.equal(await page.evaluate(() => document.activeElement.textContent), rate.title)
    await page.keyboard.press('Tab')
    assert.equal(await page.evaluate(() => document.activeElement.textContent), 'Cancel')
    await page.keyboard.press('Shift+Tab')
    await page.keyboard.press('Home')
    await page.keyboard.press('ArrowDown')
    await page.keyboard.press('ArrowUp')
    await page.keyboard.press('Enter')
    await page.click('#open')
    await page.getByRole('combobox').selectOption('Modify')
    assert.equal(await page.getByRole('status').innerText(), '1 command')
    await search.fill('reverse')
    await search.press('Escape')
    await page.click('#open')
    await search.fill('frequency')
    await search.press('Enter')
    assert.deepEqual(await page.evaluate(() => calls), [duration.title, rate.title])
    assert.equal(await page.getByRole('dialog').count(), 0)

    // Generate each reachable form from the bundled engine. No command bodies
    // run here. The desktop integration test executes representative commands.
    const {createPraatWasm} = await import('./package/js/praat-wasm.mjs')
    const registry = (await createPraatWasm()).commandRegistry()
    const coverage = await page.evaluate(({actions}) => {
      const eligible = actions.filter(NativeForm.supports)
      const selections = new Map(), seen = new Set(), invalid = []
      for (const {requirements} of eligible) {
        selections.set(JSON.stringify(requirements),requirements.flatMap(({type,count}) =>
          Array(count || 1).fill({type,name:type})))
      }
      let forms = 0
      for (const chosen of selections.values()) {
        for (const group of NativeRegistry.groups(eligible,chosen)) for (const action of group.actions) {
          if (seen.has(action.id)) continue
          seen.add(action.id)
          if (!action.fields) continue
          NativeForm.open(action,chosen,async()=>{},document,error=>{throw error})
          const dialog = document.querySelector('#nativeForm')
          if (!dialog.querySelector('form').checkValidity()) invalid.push(action.callback)
          dialog.close()
          dialog.remove()
          forms++
        }
      }
      return {actions:seen.size,forms,invalid}
    },registry)
    assert(coverage.actions > 2000 && coverage.forms > 1500)
    // These upstream declarations default to zero despite requiring positive values.
    for (const callback of coverage.invalid)
      assert(['QUERY_ONE_FOR_REAL__SVD_getEffectiveDegreesOfFreedom','QUERY_ONE_FOR_REAL_VECTOR__Network_getActivities'].includes(callback),callback)
    console.log('PASS registry coverage',coverage.actions,'actions,',coverage.forms,'generated dialogs')
  } finally {
    await browser.close()
  }
}

checkKeyboard().then(() => console.log('PASS native registry selection, grouping, search and keyboard')).catch(error => {
  console.error(error)
  process.exitCode = 1
})
