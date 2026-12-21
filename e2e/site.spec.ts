import {test, expect, check} from './fixtures'
import {readFileSync} from 'node:fs'

const catalog=JSON.parse(readFileSync('source/catalog.json','utf8'))
const lastLogin=Date.parse('2026-12-21T14:12:00Z')
const base={lastLogin,skin:{model:'wide',png:''},earned:{iron:lastLogin+30000,diamond:lastLogin+90000},
  recent:[{title:'Алмазы!',at:lastLogin+90000},{title:'Куй железо',at:lastLogin+30000}],name:'Example_1',tasks:35,online:true,minutes:165,mined:1405,kills:42,deaths:3,trades:0,distance:1267,diamonds:1,milestones:['iron','diamond']}
const world={day:12,test:true,online:1,max:20,at:Date.parse('2026-12-21T15:44:48Z'),
  players:[base,{...base,lastLogin:lastLogin-86400000,name:'Example_2',online:false,minutes:1128,tasks:12}],
  mods:catalog.server.map(([id,,v])=>[id,v]),packs:catalog.packs}

const latest={id:'council',ts:world.at,cover:'village',title:'Староста и новый совет деревни',
  added:['Старосту теперь видно издалека. Ищи бордовую шапку с золотым колокольчиком. Нажми по старосте правой кнопкой мыши, чтобы открыть совет.'],
  changed:['В совете подписали разделы. «Профессии» теперь в правом верхнем углу.'],fixed:[] as string[]}
test.beforeEach(async({page})=>{
  base.skin.png=await page.evaluate(()=>{
    const canvas=document.createElement('canvas')
    canvas.width=canvas.height=64
    const ctx=canvas.getContext('2d')!
    for(const [color,x,y,w,h] of [
      ['#b77845',0,0,32,16],['#f5c995',8,10,8,6],['#283945',9,12,2,1],['#283945',13,12,2,1],
      ['#8c4a31',11,14,2,1],['#357965',16,16,40,16],['#233642',0,16,16,16],['#233642',16,48,16,16],
      ['#357965',32,48,16,16],['#e3a73f',40,8,8,2]
    ] as const){ctx.fillStyle=color;ctx.fillRect(x,y,w,h)}
    return canvas.toDataURL().split(',')[1]
  })
  await page.route('**/world',route=>route.fulfill({json:world}))
  await page.route('**/journal',route=>route.fulfill({json:[latest]}))
})
test('Игроки и профиль',async({page})=>{
  await page.goto('/')
  const player=page.locator('.person')
  await expect(player).toHaveCount(2)
  await expect(page.locator('.face').first()).toBeVisible()
  await expect(page.locator('tbody tr:first-child time:visible')).toHaveAttribute('datetime',new Date(lastLogin).toISOString())
  await check(page,'home')
  if(page.viewportSize()!.width<950){
    await page.locator('#menu').click()
    await expect(page.locator('nav a').first()).toBeFocused()
    await check(page,'menu',{fullPage:false})
    await page.keyboard.press('Escape')
    await expect(page.locator('#menu')).toBeFocused()
  }
  await page.locator('[data-sort=minutes]').click()
  await expect(player.first()).toHaveAttribute('href','#player/Example_2')
  await page.locator('[data-sort=minutes]').click()
  await player.first().click()
  await expect(page.locator('dialog .done')).toHaveCount(2)
  await expect(page.locator('dialog dd').first()).toHaveText('35')
  const skin=page.locator('canvas.doll')
  await expect(skin).toBeVisible()
  await expect(page.locator('.recent li')).toHaveCount(2)
  await expect(page.locator('#milestone time')).toHaveAttribute('datetime',new Date(base.earned.diamond).toISOString())
  await check(page,'profile',{fullPage:false})
  const pose=()=>skin.evaluate((c:HTMLCanvasElement)=>c.toDataURL())
  const start=await pose()
  await page.locator('[data-turn="1"]').click()
  expect(await pose()).not.toBe(start)
  await page.locator('[data-goal="iron"]').click()
  await expect(page.locator('#milestone time')).toHaveAttribute('datetime',new Date(base.earned.iron).toISOString())
  await page.locator('[data-goal="wings"]').click()
  await expect(page.locator('#milestone time')).toHaveCount(0)
  await page.keyboard.press('Escape')
  await expect(page.locator('dialog')).not.toBeVisible()
})
test('Вход и восемь глав',async({page})=>{
  await page.goto('/')
  await page.locator('.secondary').click()
  await expect(page.locator('.next')).toBeVisible()
  await check(page,'join',{fullPage:false})
  await page.locator('.next').click()
  await expect(page.locator('dialog .entry')).toBeVisible()
  await check(page,'chapter',{fullPage:false})
  await page.locator('#close').click()
  await expect(page.locator('dialog')).not.toBeVisible()
  for (const chapter of await page.locator('.chapter').all()){
    await chapter.click()
    await expect(page.locator('dialog .entry')).toBeVisible()
    await expect(page.locator('dialog')).toHaveAccessibleName(await chapter.locator('h3').innerText())
    await page.locator('#close').click()
    await expect(page.locator('dialog')).not.toBeVisible()
  }
})
test('Каталог, поиск и новости',async({page})=>{
  await page.goto('/#mods')
  await expect(page.locator('.person')).toHaveCount(2)
  await expect(page.locator('.feature')).toHaveAttribute('href','#update/council')
  const search=page.getByRole('searchbox')
  await search.fill('дракон')
  await page.locator('[data-goto=packs]').click()
  await expect(page.locator('.mod')).toHaveCount(1)
  await page.locator('#catalog').evaluate(el=>el.scrollIntoView({block:'center',behavior:'instant'}))
  await check(page,'search',{fullPage:false})
  await page.reload()
  await expect(search).toHaveValue('дракон')
  const guide=page.locator('.chapter').first()
  await guide.evaluate(a=>a.scrollIntoView({block:'center'}))
  const y=await guide.evaluate(a=>a.getBoundingClientRect().top)
  await guide.click()
  await page.locator('#close').click()
  await expect(page.locator('dialog')).not.toBeVisible()
  expect(await guide.evaluate(a=>a.getBoundingClientRect().top)).toBeCloseTo(y,0)
  await search.fill('zzzz-test-none')
  await expect(page.locator('#reset')).toBeVisible()
  await page.locator('#reset').click()
  for(const key of ['client','packs','server']){
    await page.locator('[data-category='+key+']').click()
    await page.locator('#more').click()
    await expect(page.locator('.mod')).toHaveCount(catalog[key].length)
  }
  await page.locator('#more').click()
  await page.locator('.mod a').first().click()
  await expect(page.locator('dialog .entry')).toBeVisible()
  await page.locator('#close').click()
  await expect(page.locator('dialog')).not.toBeVisible()
  await expect(page.locator('#feed .story')).toHaveCount(4)
  await page.locator('footer a').click()
  await expect(page.locator('h1')).toBeInViewport()
})
test('Автообновление, запасная копия и узкий экран',async({page})=>{
  let state:any=world
  await page.setViewportSize({width:320,height:780})
  await page.route('**/world',r=>state?r.fulfill({json:state}):r.fulfill({body:'null',contentType:'application/json'}))
  await page.route('**/last.json',r=>r.fulfill({json:{world}}))
  const refresh=async()=>{await Promise.all([page.waitForRequest('**/world'),page.evaluate(()=>dispatchEvent(new Event('online')))])}
  await page.goto('/')
  await expect(page.locator('.person')).toHaveCount(2)
  state={...world,players:[]}
  await refresh()
  await expect(page.locator('#board .empty')).toBeVisible()
  state=world
  await refresh()
  await expect(page.locator('.person')).toHaveCount(2)
  state={...world,at:world.at+10,players:[{...base,minutes:123456,name:'WWWWWWWWWWWWWWWW',tasks:1222}]}
  await refresh()
  await expect(page.locator('.person')).toHaveCount(1)
  expect(await page.locator('td:nth-child(4)').evaluate(e=>e.scrollWidth<=e.clientWidth)).toBeTruthy()
  await check(page,'narrow',{fullPage:false})
  state=null
  await page.evaluate(()=>localStorage.clear())
  await page.reload()
  await expect(page.locator('.person')).toHaveCount(2)
})

test('Журнал, фильтр, ссылка на статью и переход к справочнику',async({page})=>{
  await page.goto('/#updates')
  await expect(page.locator('.feature')).toHaveAttribute('href','#update/council')
  await page.locator('.feature').click()
  await expect(page.locator('.patch')).toHaveCount(2)
  await check(page,'story',{fullPage:false})
  await page.evaluate(()=>Object.defineProperty(navigator,'clipboard',{value:{writeText:async (s:string)=>{document.body.dataset.copied=s}}}))
  await page.locator('#share').click()
  await expect(page.locator('#copied')).toBeVisible()
  await expect(page.locator('body')).toHaveAttribute('data-copied',page.url())
  await page.locator('.next').click()
  await expect(page.locator('.entry')).toBeVisible()
  await page.locator('#close').click()
  await expect(page.locator('dialog')).not.toBeVisible()
  await page.locator('#archive').click()
  await expect(page.locator('#feed a')).toHaveCount(7)
  await page.locator('[data-filter=fixed]').click()
  await expect(page.locator('#feed a')).toHaveCount(3)
  await check(page,'fixes',{fullPage:false})
  await page.locator('#feed a').first().click()
  await expect(page.locator('.patch').first().locator('.fixed')).toBeVisible()
  await page.reload()
  await expect(page.locator('dialog .fixed')).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(page).toHaveURL(/#updates$/)
  await page.locator('[data-filter=changed]').click()
  await expect(page.locator('#feed a')).toHaveCount(7)
})
test('Поиск по тексту, игрокам и сборке',async({page})=>{
  await page.goto('/')
  await expect(page.locator('.person')).toHaveCount(2)
  await page.locator('#find').click()
  const field=page.locator('dialog input')
  await expect(field).toBeFocused()
  await field.fill('элитры')
  await expect(page.locator('.result[href^="#guide/"]').first()).toBeVisible()
  await check(page,'lookup',{fullPage:false})
  await field.press('ArrowDown')
  await page.keyboard.press('ArrowDown')
  await expect(page.locator('.result').nth(1)).toBeFocused()
  await page.locator('.result[href^="#guide/bosses/"]').last().click()
  await expect(page.locator('dialog .matched')).toBeInViewport()
  await page.goBack()
  await expect(field).toHaveValue('элитры')
  await field.fill('Example_2')
  await field.press('Enter')
  await expect(page.locator('dialog dd').first()).toHaveText('12')
  await page.keyboard.press('Escape')
  await expect(page.locator('dialog')).not.toBeVisible()
  await page.keyboard.press('Control+k')
  await field.fill('lithium')
  await expect(page.locator('.result[href^="#mods"]')).toHaveCount(2)
  await page.locator('.result[href^="#mods?type=server"]').click()
  await expect(page.locator('.mod')).toHaveCount(1)
  await expect(page.locator('#mods input')).toHaveValue('lithium')
})
test('Новая запись при неизменной версии и возврат из архива',async({page})=>{
  let journal=[latest]
  await page.route('**/journal',r=>r.fulfill({json:journal}))
  await page.goto('/#update/council')
  await expect(page.locator('dialog .patch')).toHaveCount(2)
  const patch={...latest,id:'fresh',ts:world.at+1,added:[],changed:[],fixed:['Первая правка']}
  journal.unshift(patch)
  await page.evaluate(()=>dispatchEvent(new Event('online')))
  await expect(page.locator('.feature')).toHaveAttribute('href','#update/fresh')
  await expect(page.locator('dialog .patch')).toHaveCount(2)
  await page.keyboard.press('Escape')
  await page.locator('.feature').click()
  await expect(page.locator('.fixed')).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(page.locator('dialog')).not.toBeVisible()
  await page.route('**/last.json',r=>r.fulfill({json:{world,journal}}))
  await page.evaluate(()=>localStorage.clear())
  await page.route('**/journal',r=>r.fulfill({body:'unavailable'}))
  await page.reload()
  await expect(page.locator('.feature')).toHaveAttribute('href','#update/fresh')
})
