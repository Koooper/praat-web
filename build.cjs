const fs = require('node:fs')
const {execFileSync} = require('node:child_process')
for (const [cwd,script] of [['work','build-desktop.cjs'],['studio/work','bundle.cjs']]) {
  fs.mkdirSync(cwd+'/../outputs',{recursive:true})
  execFileSync(process.execPath,[script],{cwd,stdio:'inherit'})
}
execFileSync(process.execPath,['pages.cjs'],{cwd:'work',stdio:'inherit'})
for (const file of fs.readdirSync('dist',{recursive:true})) {
  const stat = fs.statSync('dist/'+file)
  if (stat.size>25*1024*1024) throw Error(file+' exceeds the Cloudflare Pages asset limit')
  if (stat.isFile()) console.log(file,stat.size)
}
