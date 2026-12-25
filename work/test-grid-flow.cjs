const assert = require('node:assert/strict')
const path = require('node:path')
const {chromium} = require('playwright-core')

async function test() {
  const browser = await chromium.launch({channel:'chrome'})
  try {
    const page = await browser.newPage({viewport:{width:1020,height:700}})
    page.setDefaultTimeout(4000)
    const errors = []
    page.on('pageerror',e=>errors.push(e.message))
    await page.setContent('<main id="grid"></main>')
    await page.addScriptTag({path:path.join(__dirname,'grid.js')})
    await page.evaluate(()=>{
      const intervals = (name,items)=>({name,type:'IntervalTier',items:items.map(([a,b,text])=>({a,b,text}))})
      const tiers = [
        intervals('phones',[[0,.5,'k'],[.5,1,'a'],[1,2,'t']]),
        intervals('words',[[0,1.5,'kat'],[1.5,2,'end']]),
        {name:'marks',type:'TextTier',items:[{time:.12,text:'1'},{time:1.4,text:'2'}]}
      ]
      const obj = {id:1,name:'demo.TextGrid',text:writeTextGrid({xmin:0,xmax:2,tiers})}
      const sound = {}
      window.view = {start:0,end:2,a:0,b:0}
      window.read = ()=>readTextGrid(obj.text)
      const refresh = gridUI(document.querySelector('main'),{
        sound:()=>sound,grid:()=>obj,view:()=>({...view}),
        select:(a,b)=>Object.assign(view,{a,b}),
        reveal:(a,b)=>{window.revealed=[a,b]},
        addGrid:(name,text)=>{obj.text=text;refresh()},
        importGrid:(name,text)=>{window.imported=name},
        query:async (o,cmd)=>{window.query=cmd;return {info:'0.49 seconds'}},
        message:text=>{window.notice=text}
      })
      refresh()
      gridChoose(0,1)
    })
    const range = ()=>page.evaluate(()=>[view.a,view.b])
    const label = page.locator('.label')
    const action = name=>page.click('[data-act='+name+']')
    const key = name=>page.evaluate(name=>gridKey(name),name)
    assert.equal(await label.inputValue(),'a')
    await key('down')
    assert.equal(await label.inputValue(),'kat')
    assert.deepEqual(await range(),[0,1.5])
    await page.evaluate(()=>gridChoose(0,1))
    await label.fill('æ')
    await label.press('Control+Enter')
    assert.equal(await label.inputValue(),'t')
    assert.deepEqual(await page.evaluate(()=>revealed),[1,2])
    assert(await label.evaluate(n=>document.activeElement===n&&n.selectionEnd===n.value.length))
    await label.fill('d')
    await label.press('Control+z')
    assert.equal(await label.inputValue(),'t')
    await label.press('Control+Shift+Enter')
    assert.equal(await label.inputValue(),'æ')
    await key('delete')
    assert.equal(await label.inputValue(),'kæ')
    assert.deepEqual(await range(),[0,1])
    await action('undo')
    assert.equal(await label.inputValue(),'æ')
    assert.deepEqual(await range(),[.5,1])
    await action('redo')
    assert.equal(await label.inputValue(),'kæ')
    await action('undo')
    await page.evaluate(()=>{view.a=view.b=1})
    await key('delete')
    assert.equal(await label.inputValue(),'æt')
    await action('undo')
    assert.deepEqual(await range(),[1,1])
    await page.evaluate(()=>gridChoose(0,1))
    await action('zero')
    assert.equal(await page.evaluate(()=>query),'Get nearest zero crossing: 1, 0.5')
    assert.deepEqual(await range(),[.49,1])
    await action('undo')
    const box = await page.locator('svg line').first().boundingBox()
    await page.mouse.move(box.x+box.width/2,box.y+25)
    await page.mouse.down()
    await page.mouse.move(box.x+55,box.y+25)
    await page.mouse.up()
    const moved = await page.evaluate(()=>read().tiers[0].items[1].a)
    assert(moved>.5 && moved<1)
    assert.deepEqual(await range(),[moved,1])
    await action('undo')
    assert.deepEqual(await range(),[.5,1])
    await page.evaluate(()=>gridChoose(2,1))
    await key('delete')
    assert.deepEqual(await range(),[.12,.12])
    await action('undo')
    assert.deepEqual(await range(),[1.4,1.4])
    await page.setInputFiles('input[type=file]',{
      name:'other.TextGrid',mimeType:'text/plain',buffer:Buffer.from(await page.evaluate(()=>emptyGrid(2)))
    })
    await page.waitForFunction(()=>window.imported==='other.TextGrid')
    await page.setViewportSize({width:390,height:700})
    // Wait for ResizeObserver to lay out the tiers at the new width.
    await page.waitForFunction(()=>{
      const svg=document.querySelector('svg')
      return svg.clientWidth<400&&Math.abs(svg.clientHeight-3*46)<=1
    })
    const narrow = await page.evaluate(()=>{
      const svg=document.querySelector('svg'),box=svg.getBoundingClientRect()
      const labels=[...svg.querySelectorAll('.grid-label')]
      return {box:{width:box.width,height:box.height},viewBox:svg.getAttribute('viewBox'),labels:labels.map(n=>({name:n.getAttribute('aria-label'),title:n.querySelector('title')?.textContent,width:n.getBoundingClientRect().width,font:getComputedStyle(n).fontSize})),hit:svg.querySelector('line[stroke="transparent"]').getAttribute('stroke-width')}
    })
    assert.equal(narrow.viewBox,'0 0 1000 192')
    assert(narrow.box.height>=132)
    assert.equal(narrow.labels.find(x=>x.name==='phones').title,'phones')
    assert(narrow.labels.find(x=>x.name==='phones').width<=narrow.box.width*55/1000)
    assert(parseFloat(narrow.hit)*narrow.box.width/1000>=43)
    const hit=page.locator('svg line[stroke="transparent"]').first()
    const hitBox=await hit.boundingBox()
    await page.mouse.move(hitBox.x+hitBox.width/2,hitBox.y+hitBox.height/2)
    await page.mouse.down()
    await page.mouse.move(hitBox.x+hitBox.width/2+20,hitBox.y+hitBox.height/2)
    await page.mouse.up()
    assert((await page.evaluate(()=>read().tiers[0].items[1].a))>.5)
    assert.deepEqual(errors,[])
    console.log('PASS TextGrid tier alignment, keyboard labels, merge, undo/redo, zero crossing, drag and import')
  } finally { await browser.close() }
}
test().catch(e=>{console.error(e);process.exitCode=1})
