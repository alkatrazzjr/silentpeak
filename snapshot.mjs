// Only a deployment artifact holds this fallback. No player history in Git.
import {writeFileSync} from 'node:fs'
const root='https://silentpeak-stats.alkatrazzzzajr.workers.dev/'
const request=async url=>{
  const res=await fetch(url,{signal:AbortSignal.timeout(9000)})
  if(!res.ok)throw Error('Unavailable')
  return res.json()
}
let snapshot
try{
  const [world,changes]=await Promise.all([request(root+'world'),request(root+'changes')])
  if(!world) throw Error()
  snapshot={world,changes}
}catch{
  snapshot=await request('https://alkatrazzjr.github.io/silentpeak/last.json')
}
if(!snapshot?.world?.at||!Array.isArray(snapshot.world.players)||!Array.isArray(snapshot.changes))throw Error('Empty fallback')
writeFileSync('docs/last.json',JSON.stringify(snapshot))
