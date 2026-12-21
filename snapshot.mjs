// Only a deployment artifact holds this fallback. No player history in Git.
import {readFileSync,writeFileSync} from 'node:fs'
const root='https://silentpeak-stats.alkatrazzzzajr.workers.dev/'
const request=async url=>{
  const res=await fetch(url,{signal:AbortSignal.timeout(9000)})
  if(!res.ok)throw Error('Unavailable')
  return res.json()
}
let snapshot
try{
  const [world,changes,journal]=await Promise.all([request(root+'world'),request(root+'changes'), request(root+'journal')])
  if(!world) throw Error()
  snapshot={world,changes,journal}
}catch{
  snapshot=await request('https://alkatrazzjr.github.io/silentpeak/last.json')
}
if(!snapshot?.world?.at||!Array.isArray(snapshot.world.players)||!Array.isArray(snapshot.changes))throw Error('Empty fallback')
writeFileSync('docs/last.json',JSON.stringify(snapshot))

const html=readFileSync('docs/index.html','utf8')
const initial=JSON.stringify(snapshot).replaceAll('&','&amp;').replaceAll('<','&lt;')
writeFileSync('docs/index.html',html.replace('<template id="initial"></template>',()=>'<template id="initial">'+initial+'</template>'))
