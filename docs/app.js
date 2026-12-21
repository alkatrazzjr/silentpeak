const {default:catalog}=await import('./catalog.js'+new URL(import.meta.url).search)

const {paint}=await import('./skin.js'+new URL(import.meta.url).search)
const {showBook,leaveBook,backToBook}=await import('./achievements.js'+new URL(import.meta.url).search)
const api = 'https://silentpeak-stats.alkatrazzzzajr.workers.dev'
const $ = selector => document.querySelector(selector)
const $$ = selector => [...document.querySelectorAll(selector)]
const escape = s => String(s).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))
const pretty = s => escape(s).replace(/(^|[\s(«])(в|во|к|с|у|за|по|о|от|на|для|а|и|но|не|под|из|до|или|при|без) /giu,'$1$2 ')
const icon = name => `<svg class="ico" aria-hidden="true"><use href="#i-${name}"/></svg>`
const number = n => n == null ? '—' : Number(n).toLocaleString('ru-RU')
const duration = n => n<1?'<1 мин': [n>=60?Math.floor(n/60)+' ч':'', n%60 ? n%60+' мин':''].filter(Boolean).join(' ')
const local = (ts, includeTime=true) => new Date(ts).toLocaleString('ru-RU',{timeZone:'Europe/Moscow',day:'numeric',month:includeTime?'short':'long',...(includeTime ? {hour:'2-digit',minute:'2-digit'} : {year:'numeric'})}).replace(' г.','')
const columns={name:'Игрок',lastLogin:'Последний вход',tasks:'Достижения',minutes:'Время в игре',mined:'Блоки',kills:'Мобы',deaths:'Смерти'}
const metrics={tasks:'Достижения',minutes:'Время в игре',mined:'Добыто блоков',diamonds:'Алмазная руда',kills:'Убито мобов',deaths:'Смерти',distance:'Путь пешком',trades:'Сделки с жителями'}
const goals={iron:'Слиток железа',diamond:'Первый алмаз',nether:'Вход в Незер',fortress:'Крепость Незера',end:'Вход в Край',dragon:'Победа над драконом',wings:'Элитры',wither:'Победа над Иссушителем'}
const item=(name)=>`<svg class="item" aria-hidden="true"><use href="assets/items.svg#${name}"/></svg>`
const metric=(p,k)=>k==='minutes'?duration(p.minutes):number(p[k])+(k==='distance'?' м':'')
const dialog=$('dialog'), search=$('#mods input'), menu=$('#menu')
let data, fresh=false, sort='tasks', direction=-1, category='server', expanded=false
let view='', lastLink, modalOrigin, pending=false, failed=false
const time=ts=>new Date(ts).toLocaleTimeString('ru-RU',{hour:'2-digit',minute:'2-digit',timeZone:'Europe/Moscow'})
const calendarDay=ts=>Math.floor((ts+10800000)/86400000)
function dateLine(ts,short=false,mini=false){
  if(!ts)return 'Нет данных'
  const diff=calendarDay(Date.now())-calendarDay(ts)
  const day=diff===0?'Сегодня':diff===1?'Вчера':new Date(ts).toLocaleDateString('ru-RU',{day:'numeric',month:short?'short':'long',timeZone:'Europe/Moscow'})
  const compact=new Date(ts).toLocaleDateString('ru-RU',{day:'2-digit',month:'2-digit',timeZone:'Europe/Moscow'})
  return `<time datetime="${new Date(ts).toISOString()}">${mini?'<wbr>'+compact:day}${short?', ':' в '}${time(ts)}</time>`
}
const face=p=>`<span class="portrait" aria-hidden="true"><canvas class="face" width="160" height="160" hidden></canvas><span class="skin-missing">${icon('user')}</span>${p.online&&fresh?'<i class="dot live"></i>':''}</span>`
const playerLink=p=>'#player/'+encodeURIComponent(p.name)
function cell(p,k){
  if(k==='lastLogin')return dateLine(p.lastLogin)
  if(k!=='minutes')return metric(p,k)
  return escape(duration(p.minutes)).replace('ч ','ч <wbr>')
}
function renderPlayers(){
  const target=$('#board')
  const rows=[...data.players].sort((a,b)=>{
    if(a[sort]==null||b[sort]==null)return (a[sort]==null)-(b[sort]==null)
    return direction*(sort==='name'?a.name.localeCompare(b.name):a[sort]-b[sort])||a.name.localeCompare(b.name)
  })
  if(!rows.length){delete target.dataset.render;target.innerHTML='<div class="empty">Здесь появятся результаты после первой игры в этом мире.</div>';return}
  const head=Object.entries(columns).map(([k,label])=>{
    const active=k===sort
    const caption=k==='tasks'?`<span class="tasks-text">${label}</span><span class="tasks-icon">${item('trophy')}</span>`:k==='minutes'?'<span class="full">Время в игре</span><span class="short">Время</span>':label
    return `<th class="col-${k}" scope="col" ${active?'aria-sort="'+(direction>0?'ascending':'descending')+'"':''}><button aria-label="${label}" data-sort="${k}">${caption}${icon(active?'chevron':'sort')}</button></th>`
  }).join('')
  const body=rows.map(p=>`<tr><td class="col-name"><a class="person" href="${playerLink(p)}" aria-label="${escape(p.name)}${p.online&&fresh?', в игре':''}">${face(p)}<span class="identity"><b class="nick">${escape(p.name)}</b><small class="presence">${fresh?(p.online?'В игре':'Не в игре'):'Статус неизвестен'}</small><small class="mobile-login">Вход · ${dateLine(p.lastLogin,true,true)}</small></span></a></td>${Object.keys(columns).slice(1).map(k=>`<td class="col-${k}">${cell(p,k)}</td>`).join('')}<td>${icon('select')}</td></tr>`).join('')
  const html=`<table aria-label="Прогресс игроков"><thead><tr>${head}<th aria-label="Профиль"></th></tr></thead><tbody>${body}</tbody></table>`
  if(target.dataset.render!==html){
    const active=document.activeElement, key=active.dataset.sort, url=active.getAttribute('href')
    target.dataset.render=html
    target.innerHTML=html
    if(lastLink?.classList.contains('person'))lastLink=$$('.person').find(a=>a.hash===lastLink.hash)
    if(key)target.querySelector('[data-sort="'+key+'"]')?.focus({preventScroll:true})
    if(active.classList.contains('person'))$$('.person').find(a=>a.getAttribute('href')===url)?.focus({preventScroll:true})
  }
  $$('.face').forEach((canvas,i)=>paint(canvas,rows[i]))
}
function playerView(p){
  const events=[...p.recent||[]].sort((a,b)=>b.at-a.at)
  const earned=Object.entries(goals).filter(([id])=>p.milestones.includes(id)).sort(([a],[b])=>(p.earned?.[b]||0)-(p.earned?.[a]||0))
  const status=fresh&&p.online
  const info=Object.entries(metrics).map(([key,title])=>`<div><dt>${pretty(title)}</dt><dd>${escape(metric(p,key))}</dd></div>`)
  return `<div class="profile">
    <div class="character">
      <div class="model"><canvas class="doll" width="360" height="560" tabindex="0" aria-label="Скин игрока ${escape(p.name)}. Поворот мышью или стрелками" hidden></canvas><span class="skin-missing">Скин пока недоступен</span></div>
      ${p.skin?`<div class="rotate"><button data-turn="-1" aria-label="Повернуть влево">${icon('select')}</button><button data-turn="0" aria-label="Вернуть исходный ракурс">${icon('rotate')}</button><button data-turn="1" aria-label="Повернуть вправо">${icon('select')}</button></div>`:''}
    </div>
    <div class="records">
      <div class="player-status"><span><i class="dot ${status?'live':''}"></i>${fresh?status?'В игре':'Не в игре':'Статус неизвестен'}</span>
      <span class="login">Последний вход <b>${dateLine(p.lastLogin)}${p.lastLogin?' мск':''}</b></span></div>
      <dl class="stats">${info.join('')}</dl>
    </div>
    <section class="achieved">
    <div class="section-title"><h3>Ключевые события</h3><span>${earned.length} из ${Object.keys(goals).length}</span></div>
    <div class="goals">${Object.entries(goals).map(([key,title])=>{
      const done=p.milestones.includes(key)
      return `<button type="button" class="${done?'done':''}" aria-label="${pretty(title)}${done?', выполнено':', пока не выполнено'}" aria-pressed="false" data-goal="${key}">${item(key)}</button>`
    }).join('')}</div>
    <div id="milestone" role="status"></div>
    </section>
    ${events.length?`<section class="recent"><div class="section-title"><h3>Последние достижения</h3><a href="${playerLink(p)}/achievements">Все ${icon('arrow')}</a></div><ul>${events.map(a=>`<li>${pretty(a.title)}${dateLine(a.at,true)}</li>`).join('')}</ul></section>`:''}
  </div>`
}
function activatePlayer(p,selected){
  const canvas=$('.doll')
  paint(canvas,p)
  for(const button of $$('.rotate button'))button.onclick=()=>canvas.onkeydown?.({key:['ArrowLeft','Home','ArrowRight'][Number(button.dataset.turn)+1],preventDefault(){}})
  const select=key=>{
    $$('.goals button').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.goal===key)))
    const ts=p.earned?.[key]
    $('#milestone').innerHTML=`<b>${pretty(goals[key])}</b> ${ts?dateLine(ts,true):p.milestones.includes(key)?'Выполнено':'Ещё не получено'}`
  }
  const buttons=$$('.goals button')
  for(const b of buttons)b.onclick=()=>select(b.dataset.goal)
  const latest=Object.keys(p.earned||{}).sort((a,b)=>p.earned[b]-p.earned[a])[0]
  select(selected||latest||p.milestones[0]||'iron')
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
function datasets(){
  const server=data?.mods||catalog.server.map(([id,,v])=>[id,v])
  const packs=data?.packs||catalog.packs
  return {server:server.map(([id,v])=>entry(id,v)),packs:packs.map(id=>entry(id,'',true)),client:catalog.client.map(([id,n,v])=>[n,v,catalog.descriptions[id]])}
}
const chapterIcons=['village','trade','raiders','world','end','dragon','decor','controls']
const related=new Map(Object.entries({
  silentpeak_market:'village',silentpeak_vanilla:'bosses',endrem:'end',polydecorations:'decor',tlc:'world',silentpeak_wardrobe:'controls',
  silentpeak_tab:'controls',silentpeak_worldgen:'world',silentpeak_generation:'world',
  'zzzz_SilentPeak-Bosses.zip':'bosses','zzz_SilentPeak-Loot.zip':'world','zz_SilentPeak-Villages.zip':'trade',
  'BACAP-1.22.zip':'controls','zz_SilentPeak.zip':'decor','silentpeak_flight_view':'controls'
}).map(([id,chapter])=>[names.get(id)||entry(id,'',true)[0],chapter]))
const featured=[...related.keys()]
function catalogView(){
  const sets=datasets()
  const q=normalize(search.value.trim())
  $('.search button').hidden=!search.value
  const match=items=>items.filter(item=>normalize(item.join(' ')).includes(q))
  const order=([name])=>related.has(name)?featured.indexOf(name):featured.length
  const rows=match(sets[category]).sort((a,b)=>order(a)-order(b)||a[0].localeCompare(b[0]))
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
  $('#catalog').innerHTML=rows.length?(expanded||q?rows:rows.slice(0,6)).map(([n,v,d])=>{
    const i=catalog.guide.findIndex(([id])=>id===related.get(n))
    const label=`<b>${hi(n)}</b>`
    const name=i<0?label:`<a href="#guide/${catalog.guide[i][0]}" aria-label="${escape(n)} · ${escape(catalog.guide[i][1])}"><span class="art">${item(chapterIcons[i])}</span>${label}${icon('select')}</a>`
    return `<div class="mod">${name}<p>${hi(d)}</p><small>${hi(v)}</small></div>`
  }).join(''):'<div class="empty">В этом разделе ничего не нашлось.<button id="reset">Сбросить поиск</button></div>'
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
const types={added:['Добавили','plus'],changed:['Изменили','change'],fixed:['Исправили','wrench']}
const covers={stats:true,village:true,bosses:true,trade:true,raiders:true,world:true,end:true,decor:true,controls:true}
const titles={village:'Деревни',trade:'Торговля',bosses:'Боссы',world:'Исследование',end:'Край',decor:'Дом',raiders:'Набеги',controls:'Игра',stats:'Сайт'}
const linkFor=n=>'#update/'+n.id
const when=n=>n.ts?local(n.ts)+' мск':local(n.date,false)
function artFor(n){
  const key={bosses:'dragon',stats:'stats'}[n.cover]||n.cover
  return item(key)
}
const changesFor=n=>Object.keys(types).filter(k=>n[k].length)
const firstText=(n,k)=>k==='all'?n.summary||n[changesFor(n)[0]][0]:n[k][0]
const tag=k=>`<span class="tag ${k}">${icon(types[k][1])}${types[k][0]}</span>`
let filter='all',archive=false,articles=[],journalKey='',journalError=false,checkedAt=0

// The server sends only confirmed game changes and safe component IDs.
function release(n){
  const {added,changed,fixed}=n
  const result={...n,added:[...added],changed:[...changed],fixed:[...fixed]}
  const component=id=>entry(id,'',id.endsWith('.zip'))[0]
  for(const [id,before,after] of n.edits||[]){
    const title=component(id)
    if(!before)result.added.push(title+(after!=='pack'?' '+after:'')+'.')
    else if(!after)result.changed.push('Убрали '+title+'.')
    else result.changed.push(`${title} — ${before} → ${after}.`)
  }
  for(const id of n.replaced||[])result.changed.push('Обновили '+component(id)+' без смены версии.')
  if(n.edits){
    const first=n.edits[0]?.[0]||n.replaced?.[0]
    if(first && n.edits.length+n.replaced.length===1)result.title=component(first)
    if(!first)result.title='Настройки мира'
  }
  return result
}
function showJournal(items=[]){
  const key=JSON.stringify(items)
  if(journalKey===key)return
  journalKey=key
  const valid=items.filter(n=>n&&/^[a-z0-9-]+$/.test(n.id)&&Number.isSafeInteger(n.ts)&&Object.hasOwn(covers,n.cover)&&typeof n.title==='string'&&Object.keys(types).every(k=>Array.isArray(n[k])))
  const seen=new Set()
  articles=[...valid.map(release),...catalog.news].filter(n=>{
    if(seen.has(n.id)||!changesFor(n).length)return false
    seen.add(n.id)
    return true
  })
  renderFeed()
  if(view.startsWith('update/'))showDialog(view)
  if(view==='find'&&!$('.result:focus'))findResults()
}
function renderFeed(){
  const rows=articles.filter(n=>filter==='all'||n[filter].length)
  for(const btn of $$('.filters button'))btn.setAttribute('aria-pressed',String(btn.dataset.filter===filter))
  const compact=filter==='all'&&!archive
  $('#feed').className=compact?'editorial':'list'
  $('#feed').innerHTML=rows.length?(compact?rows.slice(0,4):rows).map((n,i)=>`<a class="story${i===0&&compact?' feature':''}" href="${linkFor(n)}">
    <div class="picture">${artFor(n)}</div>
    <div class="story-text"><h3>${pretty(n.title)}</h3>
    ${!compact||i===0?`<p>${pretty(firstText(n,filter))}</p>`:''}</div>
    <time>${when(n)}</time>${icon('select')}</a>`).join(''):'<p class="empty">В этом разделе пока нет записей.</p>'
  const btn=$('#archive')
  btn.hidden=filter!=='all'||rows.length<=4
  btn.setAttribute('aria-expanded',String(archive))
  btn.innerHTML=(archive?'Свернуть историю':'Вся история · '+rows.length)+' '+icon('chevron')
}
$('.filters').onclick=e=>{
  const k=e.target.closest('button')?.dataset.filter
  if(k){filter=k;archive=false;renderFeed()}
}
$('#archive').onclick=()=>{
  archive=!archive
  renderFeed()
  $('#updates').scrollIntoView()
  $('.filters [aria-pressed=true]').focus({preventScroll:true})
}
function articleView(n){
  const chapter=catalog.guide.find(([id])=>id===n.cover)
  let groups=changesFor(n)
  if(groups.includes(filter))groups=[filter,...groups.filter(k=>k!==filter)]
  return `<div class="story-date">${artFor(n)}<b>${n.edits?'Сборка':titles[n.cover]}</b><time>${when(n)}</time></div>
    ${groups.map(k=>`<section class="patch"><h3>${tag(k)}</h3><ul>${n[k].map(text=>`<li>${pretty(text)}</li>`).join('')}</ul></section>`).join('')}
    ${chapter&&!n.edits?`<a href="#guide/${chapter[0]}" class="next">${icon('book')}${pretty(chapter[1])} ${icon('arrow')}</a>`:''}`
}
function findResults(){
  const field=$('dialog input')
  if(!field)return
  const q=normalize(field.value.trim())
  $('dialog .search button').hidden=!field.value
  const match=s=>normalize(s).includes(q)
  const list=[]
  function add(url,title,type,subtitle=''){
    list.push(`<a class="result" href="${url}"><div><small>${pretty(type)}</small><b>${pretty(title)}</b>${subtitle?`<p>${pretty(subtitle)}</p>`:''}</div>${icon('select')}</a>`)
  }
  if(!q||match('Вход по приглашению на сервер регистрация пароль как зайти'))add('#join','Как зайти на сервер','Начало игры')
  if(q)for(const p of data?.players||[])if(match(p.name))add(playerLink(p),p.name,'Игрок')
  for(const [id,title] of catalog.guide){
    const sections=[...$('#guide-'+id).content.querySelectorAll('h3')]
    const hits=q?sections.filter(h=>match(h.textContent+' '+h.nextElementSibling.textContent)):[]
    if(!hits.length&&match(title))add('#guide/'+id,title,'Справочник')
    for(const h of hits)add('#guide/'+id+'/'+(sections.indexOf(h)+1),h.textContent,'Справочник · '+title)
  }
  if(q){
    for(const n of articles){
      const k=changesFor(n).find(k=>n[k].some(match))
      if(k||match(n.title)||match(n.summary||''))add(linkFor(n),n.title,'Обновления · '+(k?types[k][0]:titles[n.cover]))
    }
    for(const [key,label] of Object.entries({server:'Моды',packs:'Датапаки',client:'Клиент'})){
      const matches=datasets()[key].filter(row=>match(row.join(' ')))
      if(matches.length)add('#mods?type='+key+'&amp;q='+encodeURIComponent(field.value.trim()),label+' · '+matches.length,'Сборка',matches.slice(0,3).map(row=>row[0]).join(', '))
    }
  }
  $('#results').innerHTML=list.join('')||'<p class="empty">Ничего не нашлось. Попробуй другое слово.</p>'
}
let searchTerm='',searchOffset=0,searchLink=''
function openSearch(content){
  content.replaceChildren($('#find-info').content.cloneNode(true))
  const field=content.querySelector('input')
  field.value=searchTerm
  field.oninput=()=>{searchTerm=field.value;findResults();$('#results').scrollTop=0}
  content.querySelector('button').onclick=()=>{field.value='';field.oninput();field.focus()}
  field.onkeydown=e=>{
    if(e.key==='Enter'||e.key==='ArrowDown'){
      const top=$('.result')
      if(top){e.preventDefault();e.key==='Enter'?top.click():top.focus()}
    }
  }
  findResults()
  $('#results').scrollTop=searchOffset
  $('#results').onkeydown=e=>{
    if(!['ArrowDown','ArrowUp'].includes(e.key))return
    const results=$$('.result'),i=results.indexOf(document.activeElement)
    e.preventDefault()
    if(e.key==='ArrowDown')results[i+1]?.focus()
    else (results[i-1]||field).focus()
  }
}
function showDialog(route){
  const [type,key,part]=route.split('/')
  const heading=$('#modal-heading'), content=$('.modal-content')
  const guide=catalog.guide.find(([id])=>id===key)
  const offset=view===route?content.scrollTop:0
  dialog.classList.toggle('player-modal',type==='player')
  const tabs=$('#profile-tabs'), isBook=type==='player'&&part==='achievements'
  tabs.hidden=true
  dialog.classList.toggle('book-modal',isBook)
  if(!isBook)leaveBook()
  if(type==='update'&&key){
    const n=articles.find(a=>a.id===key)
    heading.textContent=n?.title||'Обновления'
    content.innerHTML=n?articleView(n):pending?'<p>Загружаем запись…</p>':'<p>Запись пока недоступна.</p><a class="next" href="#updates">Все обновления</a>'
  }else if(type==='find'){
    heading.textContent='Поиск по сайту'
    openSearch(content)
  }else if(type==='join'||type==='guide'&&guide){
    heading.textContent=type==='join'?'Как зайти на сервер':guide[1]
    content.replaceChildren($(type==='join'?'#join-info':'#guide-'+key).content.cloneNode(true))
  }else if(type==='player'&&key){
    const p=data?.players.find(p=>p.name===key)
    heading.textContent=p?.name||'Прогресс игрока'
    if(p){
      const inBook=Boolean(p.book&&data.atlas?.length)
      tabs.hidden=false
      const base=playerLink(p)
      const html=`<a href="${base}" ${!isBook?'aria-current="page"':''}>Обзор</a><a href="${base}/achievements" ${isBook?'aria-current="page"':''}>${item('trophy')}Достижения${inBook?' <span>'+number(p.tasks)+' / '+number(data.atlas.length)+'</span>':''}</a>`
      if(tabs.dataset.html!==html){tabs.dataset.html=html;tabs.innerHTML=html}
      if(isBook){
        showBook(content,p,data.atlas,{escape,pretty,normalize,number,icon,dateLine,item})
        view=route
        if(!dialog.open){lastLink=document.activeElement;dialog.showModal()}
        return true
      }
    }
    const selected=view===route?$('.goals [aria-pressed=true]')?.dataset.goal:null
    const focused=view===route?document.activeElement?.dataset.goal:null
    content.innerHTML=p?playerView(p):
    data?'<p>В текущем мире такого игрока нет.</p>':failed?'<p>Сервер пока не прислал статистику.</p>':'<p>Загружаем статистику…</p>'
    if(p){
      activatePlayer(p,selected)
      if(focused)document.querySelector('[data-goal="'+focused+'"]')?.focus({preventScroll:true})
    }
  }else return false
  if(dialog.open && view!==route)$('#close').focus({preventScroll:true})
  view=route
  if(!dialog.open){lastLink=document.activeElement;dialog.showModal()}
  if(type==='find'){
    const selected=$$('.result').find(a=>a.hash===searchLink)
    ;(selected||$('dialog input')).focus({preventScroll:true})
  }
  content.scrollTop=offset
  if(type==='guide'&&/^[1-9]\d?$/.test(part)){
    const section=content.querySelectorAll('h3')[Number(part)-1]
    if(section){
      section.classList.add('matched')
      content.scrollTop+=section.getBoundingClientRect().top-content.getBoundingClientRect().top-18
    }
  }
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
    e.preventDefault();$('#find').click()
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
  const finding=view==='find'
  view=''
  searchLink=''
  modalOrigin=null
  if(path==='mods'&&(!returning||finding)){
    const params=new URLSearchParams(q)
    category=['packs','client'].includes(params.get('type'))?params.get('type'):'server'
    search.value=(params.get('q')||'').slice(0,100)
    catalogView()
    if(q)$('#mods').scrollIntoView({behavior:'instant'})
  }
}
function close(){
  if(view!=='find'&&searchLink&&modalOrigin!=null){history.go(-2);searchLink=''}
  else if(modalOrigin!=null)history.back()
  else{
    history.replaceState(null,'','#'+(view.startsWith('player/')?'players':view.startsWith('update/')?'updates':view==='join'||view==='find'?'top':'guide'))
    route()
    document.querySelector(location.hash)?.scrollIntoView({behavior:'instant'})
  }
}
document.addEventListener('click',e=>{
  if(!e.composedPath().includes(menu)&&$('#links').classList.contains('open'))showMenu(false)
  const link=e.target.closest('a')
  if(!link||!link.hash||e.metaKey||e.ctrlKey||e.shiftKey)return
  if(/^#(guide\/|player\/|update\/|find|join)/.test(link.hash)){
    if(dialog.open&&view==='find'){
      searchOffset=$('#results').scrollTop
      searchLink=link.hash
    }else if(dialog.open){
      e.preventDefault()
      history.replaceState(null,'',link.hash)
      route()
    }else{
      if(link.hash==='#find'){searchTerm='';searchOffset=0;searchLink=''}
      modalOrigin=location.hash
    }
  }
})
$('#close').onclick=close
dialog.oncancel=e=>{e.preventDefault();if(!backToBook())close()}
dialog.onclick=e=>{if(e.target===dialog){const b=dialog.getBoundingClientRect();if(e.clientX<b.left||e.clientX>b.right||e.clientY<b.top||e.clientY>b.bottom)close()}}
window.addEventListener('hashchange',route)
const links=$$('nav a')
function track(){
  const current=window.innerHeight+window.scrollY>=document.documentElement.scrollHeight-2?$('#mods'):$$('.block').filter(s=>s.getBoundingClientRect().top<=145).at(-1)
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
  for(const p of next.players){
    if(p.book&&next.atlas){
      if(!Object.hasOwn(p,'tabCount'))p.tabCount=p.tasks
      p.tasks=Object.values(p.book).filter(v=>typeof v==='number').length
    }
  }
  const changed=JSON.stringify(data?.mods)!==JSON.stringify(next.mods)||JSON.stringify(data?.packs)!==JSON.stringify(next.packs)
  data=next
  renderStatus()
  if(changed)catalogView()
  if(view==='find'&&!$('.result:focus'))findResults()
}
function ingestJournal(items){
  if(!Array.isArray(items))throw Error()
  showJournal(items)
  remember('journal',items)
}
function journalStatus(){
  $('#journal-status').textContent=journalError?'Последняя сохранённая версия журнала':checkedAt?'Проверено в '+local(checkedAt).split(', ').at(-1)+' мск':''
}
async function refresh(){
  if(pending)return
  pending=true
  try{
    const [stats,news]=await Promise.allSettled([get('world').then(next=>{
      if(!valid(next)||data&&next.at<data.at)throw Error()
      repaint(next)
      remember('world',next)
    }),get('journal').then(items=>{ingestJournal(items);checkedAt=Date.now();journalError=false;journalStatus()})])
    failed=stats.status==='rejected'
    journalError=news.status==='rejected'
    if(failed||journalError)try{
      const cached=await fetch('last.json',{signal:AbortSignal.timeout(4500),cache:'no-store'}).then(r=>r.json())
      if(failed&&valid(cached.world)&&(!data||cached.world.at>data.at)){
        repaint(cached.world)
        remember('world',cached.world)
      }
      if(journalError&&cached.journal?.[0]?.ts>(saved('journal')?.[0]?.ts||0))ingestJournal(cached.journal)
    }catch{}
    if(!data){
      $('#board').innerHTML='<div class="empty">Не удалось получить статистику. Попробуем снова через минуту.<button id="retry">Повторить сейчас</button></div>'
      $('#retry').onclick=refresh
    }else if(failed)renderStatus()
    journalStatus()
  }finally{
    pending=false
    if(view.startsWith('update/')&&!articles.some(n=>linkFor(n)==='#'+view)||view.startsWith('player/')&&!data)showDialog(view)
  }
}
let initial={}
try{initial=JSON.parse($('#initial').content.textContent)}catch{}
const old=[saved('world'),initial.world].filter(valid).sort((a,b)=>b.at-a.at)[0]
if(old)repaint(old)
else catalogView()
const first=[saved('journal'),initial.journal].filter(Array.isArray).sort((a,b)=>(b[0]?.ts||0)-(a[0]?.ts||0))[0]
showJournal(first)
journalStatus()
refresh()
route()
track()
setTimeout(()=>{if(!data&&!failed)$('#board').innerHTML='<div class="empty">Загружаем статистику…</div>'},500)
setInterval(refresh,60000)
document.addEventListener('visibilitychange',()=>{if(!document.hidden)refresh()})
window.addEventListener('online',refresh)
