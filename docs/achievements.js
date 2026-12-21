// The server sends the ordered set of IDs and only the player's earned or started entries.
let current, catalog
const version=new URL(import.meta.url).search
const load=()=>catalog??=fetch('goals.json'+version,{signal:AbortSignal.timeout(12000)}).then(r=>{
  if(!r.ok)throw Error()
  return r.json()
}).catch(e=>{catalog=null;throw e})
export function leaveBook(){current=null}
export function backToBook(){return current?.back?.()||false}

export async function showBook(el,p,ids,helpers){
  const key=JSON.stringify([p.name,p.book,p.tabCount,ids])
  if(current?.key===key)return
  const keep=current?.name===p.name
  const st=current={key,name:p.name,tab:keep?current.tab:'',mode:keep?current.mode:'all',q:keep?current.q:'',
    limit:keep?current.limit:40,stack:keep?current.stack:[],top:keep?current.top:0}
  const {escape,pretty,normalize,number,icon,item,dateLine}=helpers
  if(!ids?.length||!p.book){
    el.innerHTML='<div class="empty">Сервер ещё не передал полный список достижений. Он появится здесь автоматически.</div>'
    return
  }
  const inputFocused=el.querySelector('input:focus')!=null
  const cursor=el.querySelector('input:focus')?.selectionStart
  const remaining=keep&&el.querySelector('.missing')?.getAttribute('aria-pressed')==='true'
  if(keep&&!st.stack.length)st.top=el.querySelector('.book-list')?.scrollTop||0
  if(!keep)el.innerHTML=''
  const wait=setTimeout(()=>{if(current===st&&!el.children.length)el.innerHTML='<div class="empty">Загружаем достижения…</div>'},450)
  let meta
  try{meta=await load()}
  catch{
    if(current!==st)return
    el.innerHTML='<div class="empty">Не удалось загрузить список достижений.<button>Попробовать снова</button></div>'
    el.querySelector('button').onclick=()=>{current=null;showBook(el,p,ids,helpers)}
    return
  }finally{clearTimeout(wait)}
  if(current!==st)return
  const {goals,sheet}=meta
  const all=ids.map((id,i)=>{
    const g=goals[id]||{title:id.split('/').at(-1).replaceAll('_',' '),description:'Описание появится после обновления справочника.',tab:'Другие',criteria:[]}
    const value=p.book[i]
    const done=typeof value==='number'
    const partial=Array.isArray(value)?new Set(value):new Set()
    const find=normalize([g.title,g.description,g.tab,...(g.criteria||[])].join(' '))
    return {...g,id,i,done,partial,at:done?value*1000:0,find}
  })
  const total=all.length
  const byId=new Map(all.map(a=>[a.id,a]))
  const count=rows=>rows.filter(a=>a.done).length
  const completed=count(all)
  const tabs=new Map([['',all]])
  for(const a of all){
    if(!tabs.has(a.tab))tabs.set(a.tab,[])
    tabs.get(a.tab).push(a)
  }
  if(!tabs.has(st.tab))st.tab=''
  st.stack=st.stack.filter(id=>byId.has(id))
  const art=(a)=>{
    const i=a?.icon
    if(!Number.isInteger(i)||i<0)return item('trophy')
    const col=i%sheet.columns,row=Math.floor(i/sheet.columns)
    return `<svg class="game-item" viewBox="${col*sheet.size} ${row*sheet.size} ${sheet.size} ${sheet.size}" aria-hidden="true"><use href="#achievement-sheet"/></svg>`
  }
  const icons=`<svg class="defs" aria-hidden="true"><image id="achievement-sheet" width="${sheet.columns*sheet.size}" height="${sheet.rows*sheet.size}" href="assets/achievements.webp${version}"/></svg>`
  const state=a=>a.done?`<span class="complete">${icon('check')}Получено</span>`:
    a.partial.size?`<span class="started">${number(a.partial.size)} из ${number(a.criteria.length)}</span>`:'<span>Не получено</span>'
  const row=a=>`<button class="award ${a.done?'won':''}" data-award="${a.i}">
    <span class="prize">${art(a)}</span><span class="about"><b>${pretty(a.title)}</b><span>${pretty(a.description)}</span></span>
    <span class="result-state">${state(a)}${a.at?dateLine(a.at,true):''}</span>${icon('select')}</button>`
  const modes={all:'Все',done:'Получено',left:'Осталось',partial:'Начато'}
  const $=s=>el.querySelector(s)
  const list=()=>{
    const needle=normalize(st.q.trim())
    const grouped=needle?all:tabs.get(st.tab)
    const match=grouped.filter(a=>!needle||a.find.includes(needle))
    const counts={all:match.length,done:count(match),partial:match.filter(a=>a.partial.size).length}
    counts.left=counts.all-counts.done
    for(const button of el.querySelectorAll('[data-mode]')){
      const k=button.dataset.mode
      button.setAttribute('aria-pressed',String(k===st.mode))
      button.querySelector('span').textContent=number(counts[k])
    }
    const rows=match.filter(a=>({all:true,done:a.done,left:!a.done,partial:a.partial.size>0})[st.mode])
    rows.sort((a,b)=>{
      if(needle){
        const relevance=x=>normalize(x.title)===needle?2:normalize(x.title).includes(needle)?1:0
        if(relevance(a)!==relevance(b))return relevance(b)-relevance(a)
      }
      return b.done-a.done||b.at-a.at||Boolean(b.partial.size)-Boolean(a.partial.size)||a.title.localeCompare(b.title,'ru')
    })
    for(const choice of el.querySelectorAll('[data-tab]'))choice.setAttribute('aria-pressed',String(choice.dataset.tab===(needle?'':st.tab)))
    $('.clear-book').hidden=!st.q
    $('.tab-chooser b').textContent=needle?'Результаты поиска':st.tab||'Все разделы'
    $('.book-list').innerHTML=rows.length?rows.slice(0,st.limit).map(row).join('')+(rows.length>st.limit?`<button class="more" data-more>Показать ещё · ${number(rows.length-st.limit)}</button>`:''):
      '<div class="empty">Таких достижений нет.<button data-reset>Сбросить фильтры</button></div>'
    $('.book-list').scrollTop=st.top
  }
  function browse(focusId){
    const choices=[...tabs].sort(([a],[b])=>a.localeCompare(b,'ru')).map(([title,items])=>`<button data-tab="${escape(title)}">${title?art(goals[items[0].root]||items[0]):item('trophy')}<span>${pretty(title||'Все разделы')}<small>${number(count(items))} из ${number(items.length)}</small></span></button>`).join('')
    el.innerHTML=icons+`<div class="book">
      <button class="tab-chooser" aria-expanded="false"><b></b>${icon('chevron')}</button>
      <aside class="branches" aria-label="Разделы достижений">${choices}</aside>
      <div class="collection">
      <div class="search">${icon('search')}<input type="search" aria-label="Найти достижение" placeholder="Поиск по названию или условию" maxlength="96" value="${escape(st.q)}" autocomplete="off"><button class="clear-book" aria-label="Очистить поиск">${icon('close')}</button></div>
      <div class="modes">${Object.entries(modes).map(([id,label])=>`<button data-mode="${id}">${label}<span></span></button>`).join('')}</div>
      <div class="book-list"></div></div></div>
      <div class="book-summary">${completed===p.tabCount?'Получено '+number(completed)+' из '+number(total):'Получено во всех наборах · '+number(completed)+(p.tabCount==null?'':'　В TAB · '+number(p.tabCount))}</div>`
    const reset=()=>{st.limit=40;st.top=0;list()}
    const switchTabs=open=>{
      $('.book').classList.toggle('choosing',open)
      $('.tab-chooser').setAttribute('aria-expanded',String(open))
    }
    $('.tab-chooser').onclick=()=>switchTabs(!$('.book').classList.contains('choosing'))
    $('input').oninput=e=>{st.q=e.target.value;reset()}
    $('.clear-book').onclick=()=>{st.q=$('input').value='';reset();$('input').focus()}
    $('.branches').onclick=e=>{
      const b=e.target.closest('button')
      if(!b)return
      st.tab=b.dataset.tab;st.q=$('input').value='';switchTabs(false);reset()
    }
    $('.modes').onclick=e=>{
      const b=e.target.closest('button')
      if(b){st.mode=b.dataset.mode;reset()}
    }
    $('.book-list').onclick=e=>{
      const b=e.target.closest('button')
      if(!b)return
      if(b.hasAttribute('data-reset')){st.tab=st.q=$('input').value='';st.mode='all';reset();return}
      st.top=$('.book-list').scrollTop
      if(b.hasAttribute('data-more')){
        const n=st.limit
        st.limit+=40;list()
        el.querySelectorAll('.award')[n]?.focus({preventScroll:true})
      }else detail(all[+b.dataset.award])
    }
    list()
    const selected=$('[data-tab][aria-pressed=true]')
    if(selected) $('.branches').scrollTop=selected.offsetTop-70
    if(focusId)$('[data-award="'+byId.get(focusId).i+'"]')?.focus({preventScroll:true})
  }
  function detail(a,remember=true){
    if(remember)st.stack.push(a.id)
    const parts=a.criteria||[]
    const parent=byId.get(a.parent)
    const children=all.filter(x=>x.parent===a.id)
    const kind={challenge:'Испытание',goal:'Цель',task:'Достижение'}[a.frame]||'Достижение'
    const link=x=>`<button class="relative" data-index="${x.i}">${art(x)}<b>${pretty(x.title)}</b>${x.done?icon('check'):''}${icon('select')}</button>`
    el.innerHTML=icons+`<div class="detail">
      <button class="back">${icon('select')} ${st.stack.length>1?'Назад':'Все достижения'}</button>
      <div class="detail-scroll">
        <div class="award-heading"><span class="prize">${art(a)}</span><div><span>${pretty(a.tab)} · ${kind}</span><h3>${pretty(a.title)}</h3></div></div>
        <div class="earned">${state(a)}${a.at?dateLine(a.at)+' мск':''}</div>
        <h3>Как получить</h3><p>${pretty(a.description)}</p>
        ${parts.length>1?`<section class="conditions"><h3>Условия · ${number(a.done?parts.length:a.partial.size)} из ${number(parts.length)}</h3>
          ${!a.done&&a.partial.size?'<button class="missing" aria-pressed="false">Только оставшиеся</button>':''}
          <ul></ul></section>`:''}
        ${parent?'<h3>Предыдущее в ветке</h3>'+link(parent):''}
        ${children.length?'<h3>Дальше по ветке</h3>'+children.map(link).join(''):''}
      </div></div>`
    if(parts.length>1){
      let missing=false
      const redraw=()=>{
        $('.conditions ul').innerHTML=parts.map((v,i)=>{
          const yes=a.done||a.partial.has(i)
          if(missing&&yes)return ''
          return `<li class="${yes?'met':''}"><span aria-label="${yes?'Выполнено':'Осталось'}">${yes?icon('check'):''}</span>${pretty(v||'Условие '+(i+1))}</li>`
        }).join('')
      }
      redraw()
      if($('.missing'))$('.missing').onclick=e=>{
        missing=!missing;e.currentTarget.setAttribute('aria-pressed',String(missing));redraw()
      }
    }
    $('.back').onclick=st.back
    for(const b of el.querySelectorAll('.relative'))b.onclick=()=>detail(all[+b.dataset.index])
    $('.back').focus({preventScroll:true})
  }
  st.back=()=>{
    if($('.book.choosing')){$('.tab-chooser').click();return true}
    if(!st.stack.length)return false
    const id=st.stack.pop()
    if(st.stack.length)detail(byId.get(st.stack.at(-1)),false)
    else browse(id)
    return true
  }
  if(st.stack.length){
    const y=$('.detail-scroll')?.scrollTop||0
    detail(byId.get(st.stack.at(-1)),false)
    if(remaining)$('.missing')?.click()
    $('.detail-scroll').scrollTop=y
  }else{
    browse()
    if(inputFocused){$('input').focus();$('input').setSelectionRange(cursor,cursor)}
  }
}

