import catalog from './catalog.js'

const api = 'https://silentpeak-stats.alkatrazzzzajr.workers.dev'
const $ = selector => document.querySelector(selector)
const $$ = selector => [...document.querySelectorAll(selector)]
const escape = s => String(s).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))
const pretty = s => escape(s).replace(/(^|[\s(«])(в|во|к|с|у|за|по|о|от|на|для|а|и|но|не|под|из|до|или|при|без) /giu,'$1$2 ')
const icon = name => `<svg class="ico" aria-hidden="true"><use href="#i-${name}"/></svg>`
const number = n => n == null ? '—' : Number(n).toLocaleString('ru-RU')
const duration = n => n<1?'<1 мин': [n>=60?Math.floor(n/60)+' ч':'', n%60 ? n%60+' мин':''].filter(Boolean).join(' ')
const local = (ts, includeTime=true) => new Date(ts).toLocaleString('ru-RU',{timeZone:'Europe/Moscow',day:'numeric',month:includeTime?'short':'long',...(includeTime ? {hour:'2-digit',minute:'2-digit'} : {year:'numeric'})}).replace(' г.','')
const columns = {name:'Игрок',tasks:'Достижения',minutes:'Время',mined:'Блоки',kills:'Мобы',deaths:'Смерти'}
const metrics = {tasks:'Достижения',minutes:'Время в игре',mined:'Добыто блоков',diamonds:'Алмазная руда',kills:'Убито мобов',deaths:'Смерти',distance:'Путь пешком',trades:'Сделки с жителями'}
const goals = {iron:'Слиток железа',diamond:'Алмаз',nether:'Незер',fortress:'Крепость Незера',end:'Край',dragon:'Дракон побеждён',wings:'Элитры',wither:'Иссушитель побеждён'}
const metric = (p,k) => k==='minutes'?duration(p.minutes):number(p[k])+(k==='distance'?' м':'')
const dialog=$('dialog'), search=$('input'), menu=$('#menu')
let data, fresh=false, sort='tasks', direction=-1, category='server', expanded=false
let view='', lastLink, modalOrigin, pending=false, failed=false
function portrait(p) {
  // A decorative pixel helmet, never a request to an external skin service.
  const palettes=[['#95755c','#bf9971','#fbce8f'],['#578d8f','#79c3be','#b8e3d6'],['#848696','#b7bac8','#e3e3ed'],['#708559','#9fb679','#cedfa3']]
  const [a,b,c]=palettes[[...p.name].reduce((n,k)=>n+k.charCodeAt(0),0)%palettes.length]
  return `<span class="portrait" aria-hidden="true"><svg viewBox="0 0 10 10" shape-rendering="crispEdges">
  <path fill="${a}" d="M1 0h8v1h1v8H9v1H1V9H0V1h1Z"/><path fill="${b}" d="M1 1h8v3H1zM1 4h1v4H1zM8 4h1v4H8zM3 7h4v2H3z"/>
  <path fill="${c}" d="M2 1h5v1H2zM1 2h2v1H1zM3 7h2v1H3z"/>
  <path fill="#13202b" d="M2 4h6v3H2zM4 8h2v1H4z"/><path fill="#fff3c8" d="M2 5h2v1H2zM6 5h2v1H6z"/></svg>${fresh&&p.online?'<i class="dot live"></i>':''}</span>`
}
function cell(p,k){
  if(k!=='minutes')return metric(p,k)
  const n=p.minutes
  const compact=n>=60000?Math.floor(n/60)+' ч':n>=60?Math.floor(n/60)+':'+String(n%60).padStart(2,'0'):escape(duration(n))
  return `<span class="wide-time">${escape(duration(n))}</span><span class="narrow-time" aria-label="${escape(duration(n))}">${compact}</span>`
}
const playerLink=p=>'#player/'+encodeURIComponent(p.name)
function renderPlayers(){
  const target=$('#board')
  const rows=[...data.players].sort((a,b)=>{
    if (a[sort]===null || b[sort]===null) return (a[sort]===null)-(b[sort]===null)
    return direction*(sort==='name'?a.name.localeCompare(b.name):a[sort]-b[sort])||a.name.localeCompare(b.name)
  })
  if(!rows.length){delete target.dataset.render;target.innerHTML='<div class="empty">Здесь появятся результаты после первой игры в этом мире.</div>';return}
  const head=Object.entries(columns).map(([k,label])=>{
    const active=k===sort
    return `<th scope="col" ${active?'aria-sort="'+(direction>0?'ascending':'descending')+'"':''}><button data-sort="${k}">${label}${icon(active?'chevron':'sort')}</button></th>`
  }).join('')
  const body=rows.map(p=>`<tr><td><a class="person" href="${playerLink(p)}" aria-label="${escape(p.name)}${p.online&&fresh?', в игре':''}">${portrait(p)}<span class="nick">${escape(p.name)}</span></a></td>${Object.keys(columns).slice(1).map(k=>`<td>${cell(p,k)}</td>`).join('')}<td>${icon('select')}</td></tr>`).join('')
  const html=`<table aria-label="Прогресс игроков"><thead><tr>${head}<th aria-label="Профиль"></th></tr></thead><tbody>${body}</tbody></table>`
  if(target.dataset.render===html)return
  const active=document.activeElement, key=active.dataset.sort, url=active.getAttribute('href')
  target.dataset.render=html
  target.innerHTML=html
  if(lastLink?.classList.contains('person'))lastLink=[...target.querySelectorAll('a')].find(a=>a.hash===lastLink.hash)
  if(key) target.querySelector('[data-sort="'+key+'"]')?.focus({preventScroll:true})
  if(active.classList.contains('person')) [ ...target.querySelectorAll('a') ].find(a=>a.getAttribute('href')===url)?.focus({preventScroll:true})
}
$('#board').addEventListener('click',e=>{
  const k=e.target.closest('button')?.dataset.sort
  if(k){direction=k===sort?-direction:k==='name'?1:-1;sort=k;renderPlayers();return}
  if(!e.target.closest('a'))e.target.closest('tr')?.querySelector('a')?.click()
})
function renderStatus(){
  fresh=Date.now()-data.at<180000
  $('#status').classList.toggle('fresh',fresh)
  $('#status span').textContent=fresh?`${data.online} / ${data.max} в игре`:'Статистика'
  $('#world').textContent=data.test?'Тестовый мир':'Основной мир'
  $('#day').textContent='День '+number(data.day)
  $('#day').hidden=data.day==null
  $('#stamp').innerHTML=icon('time')+`<span>${fresh?'Обновлено в '+local(data.at).split(', ').at(-1):'Данные за '+local(data.at)} мск</span>`
  renderPlayers()
  if(dialog.open && view.startsWith('player/'))showDialog(view)
}

const names = new Map(catalog.server.map(([id,n])=>[id,n]))
function entry(id,ver,isPack=false){
  const desc=catalog.descriptions[id]
  if(isPack)return Array.isArray(desc)?desc:[id.replace(/\.zip$/i,''),'','Набор данных мира']
  return [names.get(id)||id,ver,typeof desc==='string'?desc:'Серверный мод']
}
const normalize = s => s.replace(/\s+/g,' ').toLowerCase().replaceAll('ё','е')
function catalogView(){
  const server=data?.mods||catalog.server.map(([id,,v])=>[id,v])
  const packs=data?.packs||catalog.packs
  const sets={server:server.map(([id,v])=>entry(id,v)),packs:packs.map(id=>entry(id,'',true)),client:catalog.client.map(([id,n,v])=>[n,v,catalog.descriptions[id]])}
  const q=normalize(search.value.trim())
  $('.search button').hidden=!search.value
  const match=items=>items.filter(item=>normalize(item.join(' ')).includes(q))
  const rows=match(sets[category]).sort((a,b)=>a[0].localeCompare(b[0]))
  for(const btn of $$('.switch button')){
    const name=btn.dataset.category
    btn.setAttribute('aria-pressed',String(name===category))
    btn.querySelector('span').textContent=match(sets[name]).length
  }
  $('#hint').textContent={server:'Установлены на сервере. Встроенные библиотеки отдельно не считаются.',packs:'Отдельные наборы данных активного мира. Встроенные наборы уже входят в игру и моды.',client:'Дополнения из профиля SilentPeak для компьютера. Для входа на сервер они не нужны.'}[category]
  const hi=s=>{
    const i=normalize(s).indexOf(q)
    return !q||i<0?pretty(s):pretty(s.slice(0,i))+'<mark>'+escape(s.slice(i,i+q.length))+'</mark>'+pretty(s.slice(i+q.length))
  }
  $('#catalog').innerHTML=rows.length?(expanded||q?rows:rows.slice(0,6)).map(([n,v,d])=>`<div class="mod"><b>${hi(n)}</b><p>${hi(d)}</p><small>${hi(v)}</small></div>`).join(''):'<div class="empty">В этом разделе ничего не нашлось.<button id="reset">Сбросить поиск</button></div>'
  if(!rows.length){
    const labels={packs:'Датапаки',client:'Клиент',server:'Моды'}
    const matches=Object.keys(sets).filter(k=>k!==category&&match(sets[k]).length)
    if(matches.length){
      const empty=$('#catalog .empty')
      empty.innerHTML='Совпадения в других разделах'+matches.map(k=>`<button data-goto="${k}">${labels[k]} · ${match(sets[k]).length} ${icon('arrow')}</button>`).join('')
    }
  }
  $('#more').hidden=!!q||rows.length<=6
  $('#more').textContent=expanded?'Свернуть список':'Показать все '+rows.length
}
function changeFilter(){
  const params=new URLSearchParams()
  if(category!=='server')params.set('type',category)
  if(search.value)params.set('q',search.value)
  history.replaceState(null,'','#mods'+(params.size?'?'+params:''))
  expanded=false
  catalogView()
}
$('.switch').onclick=e=>{
  const k=e.target.closest('button')?.dataset.category
  if(k){category=k;changeFilter()}
}
search.oninput=changeFilter
function reset(){search.value='';changeFilter();search.focus()}
$('.search button').onclick=reset
$('#catalog').onclick=e=>{if(e.target.id==='reset')reset();const k=e.target.closest('button')?.dataset.goto;if(k){category=k;changeFilter()}}
$('#more').onclick=()=>{expanded=!expanded;catalogView();if(!expanded){$('#mods').scrollIntoView();$('.switch [aria-pressed=true]').focus({preventScroll:true})}}
function showChanges(changes){
  $('#changes').innerHTML=changes.map(([ts,items])=>`<details><summary><time>${local(ts,false)}</time><b>${items.length===1 && items[0][0]==='silentpeak_stats'?'Статистика игроков на сайте':'Изменения в сборке'} </b>${icon('chevron')}</summary><ul>${items.map(([id,prev,next])=>{
    const [name]=entry(id,'',id.endsWith('.zip'))
    const text=prev===null?'Добавлено':next===null?'Убрано':'Обновлено'
    const version=next==='pack'||!next?'':prev?prev+' → '+next:next
    return `<li>${text} · ${escape(name)} ${escape(version)}${id==='silentpeak_stats'?' — достижения, время в игре и личные результаты обновляются каждую минуту.':''}</li>`
  }).join('')}</ul></details>`).join('')
}


function showDialog(route){
  const [type,key]=route.split('/')
  const heading=$('#modal-heading'), content=$('.modal-content')
  const guide=catalog.guide.find(([id])=>id===key)
  const offset=view===route?content.scrollTop:0
  if(type==='join'||type==='guide'&&guide){
    heading.textContent=type==='join'?'Как зайти на сервер':guide[1]
    content.replaceChildren($(type==='join'?'#join-info':'#guide-'+key).content.cloneNode(true))
  }else if(type==='player'&&key){
    const p=data?.players.find(p=>p.name===key)
    heading.textContent=p?.name||'Прогресс игрока'
    content.innerHTML=p?`<div class="profile">${portrait(p)}<div><b>${fresh?(p.online?'В игре':'Не в игре'):'Последний отчёт'}</b><p>${local(data.at)} мск</p></div></div>
    <dl class="stats">${Object.entries(metrics).map(([k,label])=>`<div><dt>${pretty(label)}</dt><dd>${escape(metric(p,k))}</dd></div>`).join('')}</dl>
    <h3>Этапы прохождения</h3><div class="goals">${Object.entries(goals).map(([id,name])=>{
      const done=p.milestones.includes(id)
      return `<span class="${done?'done':''}"><i role="img" aria-label="${done?'Выполнено':'Не выполнено'}">${done?icon('check'):''}</i>${pretty(name)}</span>`
    }).join('')}</div>
    <p class="note">Здесь отмечены ключевые события. В счётчике достижений учтены все задания из списка Tab.</p>`:
    data?'<p>В текущем мире такого игрока нет.</p>':failed?'<p>Сервер пока не прислал статистику.</p>':'<p>Загружаем статистику…</p>'
  }else return false
  if(dialog.open && view!==route)$('#close').focus({preventScroll:true})
  view=route
  if(!dialog.open){lastLink=document.activeElement;dialog.showModal()}
  content.scrollTop=offset
  return true
}
function showMenu(open){
  menu.setAttribute('aria-expanded',String(open))
  $('#links').classList.toggle('open',open)
  menu.innerHTML=icon(open?'close':'menu')
  if(open)$('#links a').focus({preventScroll:true})
}
menu.onclick=()=>showMenu(menu.getAttribute('aria-expanded')!=='true')
document.addEventListener('keydown',e=>{
  if(e.key==='Escape'&&$('#links').classList.contains('open')){showMenu(false);menu.focus()}
  if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='k'&&!dialog.open){
    e.preventDefault();$('#mods').scrollIntoView();search.focus({preventScroll:true})
  }
})
function route(){
  const [path,q]=location.hash.slice(1).split('?')
  showMenu(false)
  if(showDialog(path))return
  const returning=dialog.open
  if(returning){
    dialog.close()
    if(lastLink?.isConnected)lastLink.focus({preventScroll:true})
  }
  view=''
  modalOrigin=null
  if(path==='mods'&&!returning){
    const params=new URLSearchParams(q)
    category=['packs','client'].includes(params.get('type'))?params.get('type'):'server'
    search.value=(params.get('q')||'').slice(0,100)
    catalogView()
    if(q)$('#mods').scrollIntoView({behavior:'instant'})
  }
}
function close(){
  if(modalOrigin!=null)history.back()
  else{
    history.replaceState(null,'','#'+(view.startsWith('player/')?'players':view==='join'?'top':'guide'))
    route()
    document.querySelector(location.hash)?.scrollIntoView({behavior:'instant'})
  }
}
document.addEventListener('click',e=>{
  if(!e.composedPath().includes(menu)&&$('#links').classList.contains('open'))showMenu(false)
  const link=e.target.closest('a')
  if(!link||!link.hash||e.metaKey||e.ctrlKey||e.shiftKey)return
  if(/^#(guide\/|player\/|join)/.test(link.hash)){
    if(dialog.open){e.preventDefault();history.replaceState(null,'',link.hash);route()}
    else modalOrigin=location.hash
  }
})
$('#close').onclick=close
dialog.oncancel=e=>{e.preventDefault();close()}
dialog.onclick=e=>{if(e.target===dialog){const b=dialog.getBoundingClientRect();if(e.clientX<b.left||e.clientX>b.right||e.clientY<b.top||e.clientY>b.bottom)close()}}
window.addEventListener('hashchange',route)
const links=$$('nav a')
function track(){
  const current=window.innerHeight+window.scrollY>=document.documentElement.scrollHeight-2?$('#updates'):$$('.block').filter(s=>s.getBoundingClientRect().top<=145).at(-1)
  for(const a of links)if(a.hash==='#'+current?.id)a.setAttribute('aria-current','location');else a.removeAttribute('aria-current')
}
window.addEventListener('scroll',track,{passive:true})
function valid(item){
  return item && Number.isSafeInteger(item.at) && Array.isArray(item.players) && item.players.every(p=>/^[A-Za-z0-9_]{1,16}$/.test(p.name)&&Array.isArray(p.milestones)) && Array.isArray(item.mods)&&Array.isArray(item.packs)
}
function saved(key){try{return JSON.parse(localStorage.getItem('sp:'+key))}catch{return null}}
function remember(key,val){try{localStorage.setItem('sp:'+key,JSON.stringify(val))}catch{}}
async function get(path){
  const res=await fetch(api+'/'+path,{signal:AbortSignal.timeout(8000),cache:'no-store'})
  if(!res.ok)throw Error()
  return res.json()
}
function repaint(next){
  const changed=JSON.stringify(data?.mods)!==JSON.stringify(next.mods)||JSON.stringify(data?.packs)!==JSON.stringify(next.packs)
  data=next
  renderStatus()
  if(changed)catalogView()
  return changed
}
async function refresh(force=false){
  if(pending)return
  pending=true
  try{
    const next=await get('world')
    if(!valid(next)||data&&next.at<data.at)throw Error()
    failed=false
    const changed=repaint(next)
    remember('world',next)
    if(changed||force||!saved('changes')){
      try{
        const updates=await get('changes')
        if(Array.isArray(updates)){showChanges(updates);remember('changes',updates)}
      }catch{}
    }
  }catch{
    failed=true
    try{
      const cached=await fetch('last.json',{signal:AbortSignal.timeout(4500)}).then(r=>r.json())
      if(valid(cached.world)&&(!data||cached.world.at>data.at)){
        repaint(cached.world)
        remember('world',cached.world)
        if(Array.isArray(cached.changes))showChanges(cached.changes)
      }
    }catch{}
    if(!data){
      $('#board').innerHTML='<div class="empty">Не удалось получить статистику. Попробуем снова через минуту.<button id="retry">Повторить сейчас</button></div>'
      $('#retry').onclick=()=>refresh(true)
      if(view.startsWith('player/'))showDialog(view)
    }else renderStatus()
  }finally{pending=false}
}
const old=saved('world'), edits=saved('changes')
if(valid(old))repaint(old)
else catalogView()
if(Array.isArray(edits))showChanges(edits)
route()
track()
setTimeout(()=>{if(!data&&!failed)$('#board').innerHTML='<div class="empty">Загружаем статистику…</div>'},500)
refresh(true)
setInterval(()=>refresh(),60000)
document.addEventListener('visibilitychange',()=>{if(!document.hidden)refresh(true)})
window.addEventListener('online',()=>refresh(true))
