import {createHash} from "node:crypto"
import {readFileSync,writeFileSync} from "node:fs"
const read = file=>readFileSync("source/"+file,"utf8")
const {guide,news}=JSON.parse(read("content.json"))
const catalog=JSON.parse(read("catalog.json"))
const descriptions=JSON.parse(read("descriptions.json"))
const safe = v => v.replaceAll("&","&amp;").replaceAll("<","&lt;").replaceAll(">","&gt;").replaceAll('"',"&quot;")
const text = v=>safe(v).replace(/(^|[\s(«])(в|во|к|с|у|за|по|о|от|на|для|а|и|но|не|под|из|до|или|при|без) /giu,"$1$2 ")
let icons={
  user:'M15 8a3.5 3.5 0 1 1-7 0 3.5 3.5 0 1 1 7 0M4 20v-1a5 5 0 0 1 5-5h6a5 5 0 0 1 5 5v1',
  rotate:'M4 4v6h6M4 10a8 8 0 1 1 .8 6',
  plus:'M4 12h16M12 4v16',
  change:'M4 8h16l-4-4m4 12H4l4 4',
  wrench:'M21 7a6 6 0 0 1-8 7l-6 6a2.5 2.5 0 0 1-3.5-3.5l6-6A6 6 0 0 1 17 3l-4 4 4 4z',
  arrow:'M4 12h16m-7-7 7 7-7 7',
  book:'M12 6v14M3 4h5l4 2 4-2h5v15h-5l-4 2-4-2H3z',
  close:'m6 6 12 12M6 18 18 6',
  select:'m9 6 6 6-6 6',
  chevron:'m6 9 6 6 6-6',
  search:'M18 10.5a7.5 7.5 0 1 1-15 0 7.5 7.5 0 0 1 15 0M16 16l5 5',
  menu:'M3 6h18M3 12h18M3 18h18',
  check:'m4 12 5 5L20 6',
  time:'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0M12 7v5l3 2',
  sort:'m8 9 4-4 4 4m-8 6 4 4 4-4',
  lock:'M5 10h14v11H5zM8 10V7a4 4 0 1 1 8 0v3',
  up:'M12 20V4m-7 7 7-7 7 7',
  cube:'M12 2 3 7v10l9 5 9-5V7zM3 7l9 5 9-5m-9 5v10'
}
const sprite=Object.entries(icons).map(([name,d])=>`<symbol id="i-${name}" viewBox="0 0 24 24"><path d="${d}"/></symbol>`).join('')
const svg=name=>`<svg class="ico" aria-hidden="true"><use href="#i-${name}"/></svg>`
const chapterIcon=i=>`<div class="art"><svg class="item" aria-hidden="true"><use href="assets/items.svg#${['village','trade','raiders','world','end','dragon','decor','controls'][i]}"/></svg></div>`
const cards=guide.map(({id,title,summary},i)=>`<a href="#guide/${id}" class="chapter">${chapterIcon(i)}<div><h3>${text(title)}</h3><p>${text(summary)}</p></div>${svg('select')}</a>`).join('\n')
const pages=guide.map(({id,parts},i)=>`<template id="guide-${id}"><div class="entry">${chapterIcon(i)}<div>${parts.map(([k,v])=>`<h3>${text(k)}</h3><p>${text(v)}</p>`).join('')}</div></div></template>`).join('\n')
const data={news,...catalog,descriptions,guide:guide.map(({id,title})=>[id,title])}
for (const id of [...catalog.server,...catalog.client].map(a=>a[0]).concat(catalog.packs))if(!descriptions[id])throw Error(id)
const html=read('index.html').replace('@icons',sprite).replace('@chapters',cards).replace('@pages',pages).replace(/@i-(\w+)/g,(_,s)=>svg(s))
const stamp=createHash('sha256').update(readFileSync('docs/app.js','utf8').replaceAll('\r','')).update(readFileSync('docs/style.css','utf8').replaceAll('\r','')).update(readFileSync('docs/skin.js','utf8').replaceAll('\r','')).update(readFileSync('docs/achievements.js','utf8').replaceAll('\r','')).update(readFileSync('docs/goals.json','utf8').replaceAll('\r','')).update(JSON.stringify(data)).digest('hex').slice(0,12)
writeFileSync('docs/index.html',html.replace('style.css"','style.css?v='+stamp+'"').replace('app.js"','app.js?v='+stamp+'"'))
writeFileSync('docs/catalog.js','export default '+JSON.stringify(data)+'\n')
