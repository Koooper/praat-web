const assert = require('node:assert/strict');
const { chromium } = require('playwright-core');

(async () => {
  const browser = await chromium.launch({ channel: 'chrome' });
  try {
    const page = await browser.newPage();
    await page.setContent('<div class="win"><div class="menus"></div><div id="root"></div></div>');
    await page.addScriptTag({ path: 'work/picture.js' });
    await page.evaluate(() => {
      const source = new DOMParser().parseFromString('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 100"><svg x="0" y="0" width="100" height="100" viewBox="0 0 1 1"><rect width="1" height="1" fill="green"/></svg></svg>', 'image/svg+xml').documentElement;
      window.files = {};
      window.pictureUI(document.querySelector('#root'), {
        message(message) { throw Error(message); },
        download(name, blob) { files[name] = blob; }
      }, () => source);
    });
    await page.locator('#picdraw').click();
    await page.locator('#picdraw').click();
    await page.locator('#picundo').click();
    await page.getByRole('button', {name:'World', exact:true}).click();
    page.once('dialog', dialog => dialog.accept(dialog.defaultValue()));
    await page.getByRole('menuitem', {name:'Draw line…'}).click();
    await page.waitForFunction(() => document.querySelector('#picsheet line'));
    await page.getByRole('button', {name:'File', exact:true}).click();
    await page.getByRole('menuitem', {name:'Save as SVG…'}).click();
    const exported = await page.evaluate(async () => {
      const text = await files['picture.svg'].text();
      const svg = new DOMParser().parseFromString(text, 'image/svg+xml').documentElement;
      return { tag:svg.localName, crop:svg.getAttribute('viewBox'), nested:svg.querySelectorAll('svg').length, lines:svg.querySelectorAll('line').length, selection:svg.querySelectorAll('[data-viewport]').length };
    });
    assert.deepEqual(exported, {tag:'svg',crop:'20 20 288 192',nested:2,lines:1,selection:0});
    await page.waitForFunction(() => document.querySelector('#picsheet line'));
    await page.getByRole('button', {name:'File', exact:true}).click();
    await page.getByRole('menuitem', {name:'Save as PNG…'}).click();
    await page.waitForFunction(() => files['picture.png']);
    assert.deepEqual(await page.evaluate(async () => {
      const png = await createImageBitmap(files['picture.png']);
      return [png.width, png.height];
    }), [576,384]);
    await page.getByRole('button', {name:'Select', exact:true}).click();
    await page.getByRole('menuitemcheckbox', {name:'Mouse selects inner viewport'}).click();
    const bounds = await page.locator('#picsheet').boundingBox();
    await page.mouse.move(bounds.x+68,bounds.y+68);
    await page.mouse.down();
    await page.mouse.move(bounds.x+164,bounds.y+164);
    await page.mouse.up();
    assert.match(await page.locator('#picstatus').innerText(), /Inner viewport +1\.00–3\.00/);
    console.log('Picture menus, drawing, viewport selection, undo, SVG and PNG passed.');
  } finally { await browser.close(); }
})().catch(error => { console.error(error); process.exitCode = 1; });


