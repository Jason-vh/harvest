import { chromium, webkit } from 'playwright'
import assert from 'node:assert/strict'

const ios = !!process.env.IOS
const browser = await (ios ? webkit : chromium).launch({ executablePath: process.env.EXE })
const page = await browser.newPage({ viewport: { width:390, height:844 }, isMobile:true, hasTouch:true })
const scans = []
const errors = []
const lines = (...updates) => ({ contentType: 'application/x-ndjson', body: updates.map(update => JSON.stringify(update) + '\n').join('') })
page.on('pageerror', error => errors.push(error.message))
page.setDefaultTimeout(6000)
await page.route('**/api/read', route => {
  scans.push(route.request().postDataJSON())
  const roll = { dice:[6,6], problem:'', tiles:[{
    resource:'Ore', blocked:false, buildings:[{ player:'White',kind:'city' }]
  }] }
  const diagnostics = { model: 'gpt-6.2-sol', raw: JSON.stringify(roll) }
  return route.fulfill(lines({ dice: roll.dice }, { roll, diagnostics }))
})
await page.goto(process.env.URL || 'http://127.0.0.1:3131/', { waitUntil:'networkidle' })
const click = name => page.getByRole('button', {name,exact:true}).click()
await click('Voice on')
await page.getByRole('heading', { name: 'Scan your board' }).waitFor()
assert.equal(await page.locator('.count').innerText(), '0')
await click('Settings')
await page.locator('input[type=password]').fill('test-only')
await click('Done')
await page.locator('input[type=file]').setInputFiles({
  name:'test.png', mimeType:'image/png', buffer:await page.screenshot()
})
await page.getByText('Change photo').waitFor()
assert.equal(scans.length, 0)
await click('Scan')
await page.locator('.payouts').getByText('2 Ore').waitFor()
assert.equal(await page.locator('.count').innerText(), '1')
assert.equal(await page.getByText('Confirm roll').count(), 0)
assert.ok(scans[0].image.startsWith('data:image/jpeg;base64,'))
await page.getByText('Last scan').click()
const details = page.locator('.diagnostics')
await details.getByText('gpt-6.2-sol').waitFor()
assert.equal(await details.locator('img').getAttribute('src'), scans[0].image)
assert.deepEqual(JSON.parse(await details.locator('pre').textContent()).dice, [6,6])
await click('Actual size')
await click('Fit image')
await page.route('**/api/read', route => route.fulfill(lines({
  roll:{dice:[], tiles:[], problem:'Bad reply'}, diagnostics:{model:'test-model',raw:'incomplete JSON'}
})), { times:1 })
await click('Scan')
await page.getByRole('alert').waitFor()
assert.equal(await details.locator('pre').textContent(), 'incomplete JSON')
assert.equal(await page.locator('.roll').count(), 0)
assert.equal(await page.locator('.count').innerText(), '1')
await page.route('**/api/read', route => route.fulfill(lines({
  roll:{dice:[5,1], tiles:[], checks:['buildings'], problem:''}, diagnostics:{model:'test-model',raw:'{}'}
})), { times:1 })
await click('Scan')
await page.locator('.caution').getByText(/Check payouts manually/).waitFor()
assert.equal(await page.locator('.roll strong').innerText(),'6')
assert.equal(await page.locator('.die').count(),2)
assert.equal(await page.locator('.payouts').count(),0)
assert.equal(await page.locator('.count').innerText(), '2')
await page.getByText('Roll history',{exact:true}).click()
await click('Clear history')
await click('Close board')
if (!ios) {
  await page.evaluate(() => {
    const surface = document.createElement('canvas')
    surface.width=800
    surface.height=600
    window.paint = color => {
      const ctx = surface.getContext('2d')
      ctx.fillStyle = color
      ctx.fillRect(0,0,800,600)
    }
    window.paint('white')
    setInterval(() => surface.getContext('2d').drawImage(surface,0,0), 100)
    navigator.mediaDevices.getUserMedia = async () => surface.captureStream(10)
  })
  await click('Start camera')
  await page.getByRole('button', { name: 'Exit full screen' }).waitFor()
  await page.getByText('Camera ready').waitFor().catch(async error => {
    console.log(await page.locator('body').innerText(), errors)
    throw error
  })
  await page.waitForFunction(()=>document.querySelector('video').currentTime > .5)
  await page.evaluate(()=>window.paint('black'))
  await page.waitForFunction(()=>document.querySelector('video').currentTime > 2)
  assert.equal(scans.length, 1)
  let answer
  const held = new Promise(resolve => { answer = resolve })
  await page.route('**/api/read', async route => {
    await held
    await route.fallback()
  }, { times:1 })
  await click('Scan')
  await page.getByText('Photo taken').waitFor()
  const frozen = await page.locator('.captured img').getAttribute('src')
  await page.waitForTimeout(500)
  if (process.env.SHOT) await page.screenshot({ path: process.env.SHOT })
  answer()
  await page.locator('.expanded .payouts').getByText('2 Ore').waitFor()
  assert.equal(await page.locator('.count').textContent(), '1')
  assert.equal(await page.locator('.captured').count(), 0)
  assert.equal(frozen, scans[1].image)
  assert.ok(scans[1].image.startsWith('data:image/jpeg;base64,'))
  await page.locator('.expanded .payouts').getByText('2 Ore').waitFor()
  const boxes = await Promise.all(['.frame', '.result', '.actions'].map(name => page.locator(name).boundingBox()))
  assert.ok(boxes[0].y + boxes[0].height <= boxes[1].y && boxes[1].y + boxes[1].height <= boxes[2].y)
  assert.ok(boxes[2].y + boxes[2].height <= 844)
  if (process.env.SHOT) await page.screenshot({ path: process.env.SHOT.replace('.png', '-result.png') })

  const lock = hidden => page.evaluate(hidden => {
    Object.defineProperty(document, 'hidden', { configurable: true, value: hidden })
    document.dispatchEvent(new Event('visibilitychange'))
  }, hidden)
  const before = await page.evaluate(() => document.querySelector('video').srcObject.id)
  await lock(true)
  assert.equal(await page.evaluate(() => document.querySelector('video').srcObject), null)
  await lock(false)
  await page.getByText('Camera ready').waitFor()
  assert.notEqual(await page.evaluate(() => document.querySelector('video').srcObject.id), before)
  await click('Scan')
  await page.waitForFunction(() => !document.querySelector('.captured'))
  assert.equal(scans.length, 3)

  await page.evaluate(() => { navigator.mediaDevices.getUserMedia = async () => { throw new Error('Denied') } })
  await lock(true)
  await lock(false)
  await page.getByText('The camera stopped.').waitFor()
  assert.equal(await page.locator('main.expanded').count(), 0)
  await page.getByRole('heading', { name: 'Scan your board' }).waitFor()
  assert.equal(await page.locator('.count').innerText(), '2')
}
assert.deepEqual(errors, [])
await browser.close()
console.log('Passed', ios ? 'mobile WebKit upload' : 'Chromium upload + camera')