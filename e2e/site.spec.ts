import {test, expect, check} from './fixtures'
import {readFileSync} from 'node:fs'

const catalog=JSON.parse(readFileSync('source/catalog.json','utf8'))
const base={name:'Example_1',tasks:35,online:true,minutes:165,mined:1405,kills:42,deaths:3,trades:0,distance:1267,diamonds:1,milestones:['iron','diamond']}
const world={day:12,test:true,online:1,max:20,at:Date.parse('2026-12-21T15:44:48Z'),
  players:[base,{...base,name:'Example_2',online:false,minutes:1128,tasks:12}],
  mods:catalog.server.map(([id,,v])=>[id,v]),packs:catalog.packs}

test.beforeEach(async({page})=>{
  await page.route('**/world',route=>route.fulfill({json:world}))
  await page.route('**/changes',route=>route.fulfill({json:[[world.at,[['silentpeak_stats',null,'1.0.0']]]]}))
})
test('Игроки и профиль',async({page})=>{
  await page.goto('/')
  const player=page.locator('.person')
  await expect(player).toHaveCount(2)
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
  await check(page,'profile',{fullPage:false})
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
  const search=page.getByRole('searchbox')
  await search.fill('дракон')
  await page.locator('[data-goto=packs]').click()
  await expect(page.locator('.mod')).toHaveCount(1)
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
  await page.locator('#changes summary').click()
  await expect(page.locator('#changes li')).toBeVisible()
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
  expect(await page.locator('td:nth-child(3)').evaluate(e=>e.scrollWidth<=e.clientWidth)).toBeTruthy()
  await check(page,'narrow',{fullPage:false})
  state=null
  await page.evaluate(()=>localStorage.clear())
  await page.reload()
  await expect(page.locator('.person')).toHaveCount(2)
})
