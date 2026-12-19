const { chromium } = require('playwright-core')
const http = require('node:http')
const fs = require('node:fs')
const assert = require('node:assert/strict')
const routes = {'/':'index.html','/studio/':'studio/index.html','/praat.wasm':'praat.wasm'}
const server = http.createServer((req,res)=>{
  if(!Object.hasOwn(routes,req.url)){res.writeHead(404);return res.end()}
  res.setHeader('Content-Type',req.url.endsWith('.wasm')?'application/wasm':'text/html;charset=utf-8')
  fs.createReadStream('../dist/'+routes[req.url]).pipe(res)
})
server.listen(0,'127.0.0.1',async()=>{
  let browser
  try {
    browser=await chromium.launch({channel:'chrome'})
    for(const path of ['/','/studio/']){
      const p=await browser.newPage()
      const errors=[]
      p.on('pageerror',e=>errors.push(e.message))
      await p.goto('http://127.0.0.1:'+server.address().port+path)
      if(path==='/'){await p.click('#example');await p.click('#list button')}
      await p.waitForFunction(()=>document.querySelector('#source').textContent.includes('Gaussian'))
      assert(await p.locator('#surface circle').count()>100)
      assert.deepEqual(errors,[])
      console.log('PASS hosted '+path)
      await p.close()
    }
  } finally {await browser?.close();server.close()}
})
