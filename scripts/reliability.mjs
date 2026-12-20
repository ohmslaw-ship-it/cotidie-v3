// Disposable Edge + Vite check. Use the workspace-local playwright-core installation.
import { createRequire } from 'node:module'
import { createServer } from 'vite'
import assert from 'node:assert/strict'
const { chromium } = createRequire(new URL('../.tools/package.json', import.meta.url))(
  'playwright-core',
)
const server = await createServer({ server: { host: '127.0.0.1', port: 5256 } })
await server.listen()
const browser = await chromium.launch({ channel: 'msedge' })
const page = await browser.newPage({
  viewport: { width: 1366, height: 768 },
  reducedMotion: 'reduce',
})
const errors = []
page.on('pageerror', () => errors.push('page error'))
const find = (s) => page.locator(s).first()
const route = async (name, selector) => {
  const start = performance.now()
  await find('a[aria-label="' + name + '"]').evaluate((el) => el.click())
  await find(selector).waitFor()
  return Math.round(performance.now() - start)
}
const cdp = await page.context().newCDPSession(page)
const memory = async () => {
  await cdp.send('HeapProfiler.collectGarbage')
  const { usedSize } = await cdp.send('Runtime.getHeapUsage')
  console.log(
    'renderer MiB',
    Math.round(usedSize / 1048576),
    await cdp.send('Memory.getDOMCounters'),
  )
}
try {
  const url = server.resolvedUrls.local[0]
  if (process.argv.includes('--large')) {
    await page.route('**/src/dev/fixtures.ts*', (route) =>
      route.fulfill({
        contentType: 'application/javascript',
        body: `export function sampleWorkspace(){
     const now=Date.now()
     return {name:'Demo',sample:true,items:Array.from({length:5000},(_,i)=>({id:'doc'+i,kind:i%3?'Notes':'Journal',title:'Example '+i,created:now-i*3600000,modified:now-i*3600000,tags:[i%2?'Study':'Travel'],preview:'A quiet morning by the river. '.repeat(1+i%60)+(i===4999?'Golden lighthouse':'') }))}}`,
      }),
    )
    await page.goto(url)
    await find('.home').waitFor()
    await page.waitForTimeout(1000)
    await memory()
    console.log(
      'Notes ms',
      await route('Notes', '.note-row'),
      'rendered rows',
      await page.locator('.note-row').count(),
    )
    await memory()
    await page.getByRole('button', { name: 'Next', exact: true }).click()
    await page.getByText('2 / 34', { exact: true }).waitFor()
    await find('#note-search').fill('lighthouse')
    await page.getByText('2 / 34', { exact: true }).waitFor({ state: 'detached' })
    await page.getByText('Example 4999', { exact: true }).waitFor()
    await find('.note-row').click()
    await find('.tiptap').waitFor()
    await page.keyboard.press('Control+k')
    await find('.quick-search input').fill('lighthouse')
    await find('.search-hit mark').waitFor()
    assert.equal(await page.locator('.search-hit').count(), 1)
  } else if (process.argv.includes('--editor')) {
    await page.goto(url)
    await find('.action.primary').click()
    await find('.note-title').fill('Long document check')
    const editor = find('.tiptap')
    await editor.focus()
    const start = performance.now()
    await editor.evaluate((el) => {
      const clipboardData = new DataTransfer()
      clipboardData.setData(
        'text/html',
        '<p>' +
          'A quiet day in the garden. '.repeat(10000) +
          '</p><ol>' +
          '<li><p><strong>Orchid</strong> in <em>bloom</em></p></li>'.repeat(300) +
          '</ol>',
      )
      el.dispatchEvent(
        new ClipboardEvent('paste', { bubbles: true, cancelable: true, clipboardData }),
      )
    })
    await page.locator('.tiptap li').nth(299).waitFor()
    console.log(
      'paste ms',
      Math.round(performance.now() - start),
      'characters',
      (await editor.textContent()).length,
    )
    const png = await page.evaluate(() => {
      const canvas = document.createElement('canvas')
      canvas.width = canvas.height = 48
      canvas.getContext('2d').fillRect(0, 0, 48, 48)
      return canvas.toDataURL().split(',')[1]
    })
    const insert = async (name) => {
      const event = page.waitForEvent('filechooser')
      await find('[aria-label="Insert image"]').click()
      const chooser = await event
      await chooser.setFiles({ name, mimeType: 'image/png', buffer: Buffer.from(png, 'base64') })
      await find('.tiptap img[alt="' + name + '"]').waitFor()
    }
    await page.keyboard.press('Control+End')
    await insert('first.png')
    await insert('second.png')
    await page.keyboard.press('Control+f')
    await find('[aria-label="Find in document"]').fill('Orchid')
    await find('[aria-label="Replace with"]').fill('Tulip')
    await page.getByText('Replace all (300)').click()
    const change = performance.now()
    await page.getByRole('dialog').getByText('Replace all', { exact: true }).click()
    await page.waitForFunction(
      () => document.querySelector('.tiptap').textContent.split('Tulip').length === 301,
    )
    console.log('replace 300 ms', Math.round(performance.now() - change))
    await find('[aria-label="Close find"]').click()
    await find('[aria-label^="Undo"]').click()
    assert.equal((await editor.textContent()).split('Orchid').length, 301)
    await find('[aria-label^="Redo"]').click()
    assert.equal((await editor.textContent()).split('Tulip').length, 301)
    await find('.tiptap img[alt="second.png"]').click()
    await find('.tiptap img[alt="second.png"].ProseMirror-selectednode').waitFor({ timeout: 2500 })
    console.log(
      'selected media has editor focus',
      await editor.evaluate((e) => document.activeElement === e),
    )
    await page.keyboard.press('Delete')
    await find('.tiptap img[alt="second.png"]').waitFor({ state: 'detached', timeout: 2500 })
    await route('Home', '.home')
    await find('.highlights.notes .entry').click()
    await find('.tiptap img[alt="first.png"]').waitFor()
    assert.equal(await page.locator('.tiptap img').count(), 1)
    assert.equal(await page.locator('.tiptap li strong').count(), 300)
    await memory()
  } else {
    await page.goto(url)
    await find('.home').waitFor()
    await find('.action.primary').click()
    await find('.note-title').fill('Example reliability')
    await find('.tiptap').fill('A test body')
    await page.keyboard.press('Control+s')
    const cycle = async (i) => {
      await page.keyboard.press('Control+f')
      await find('[aria-label="Find in document"]').fill('body')
      await find('.find-current').waitFor()
      await page.keyboard.press('Escape')
      await page.keyboard.press('Control+k')
      await find('.quick-search input').fill('Example reliability')
      await find('.quick-search .search-hit').waitFor()
      if (i % 2) {
        await page.keyboard.press('Escape')
      } else {
        await find('.quick-search .view-all').click()
        await find('.full-search .search-hit').click()
        await find('.search-preview .tag-primary').click()
        await find('.tiptap').waitFor()
      }
      await route('Calendar', '.calendar-grid')
      const timezoneId = i % 2 ? 'America/Los_Angeles' : 'Pacific/Kiritimati'
      await cdp.send('Emulation.setTimezoneOverride', { timezoneId })
      await page.evaluate(() => document.dispatchEvent(new Event('resume')))
      // Return a primitive. Retaining a remote element handle pins its detached Calendar.
      await page.waitForFunction(() => {
        const today = document.querySelector('.calendar-grid [aria-current="date"]')
        return (
          Number(today?.firstElementChild?.textContent) === new Date().getDate() &&
          !!today?.querySelector('.note-mark')
        )
      })
      await route('Tags', '.organizer')
      await route('Archive', '.recovery')
      await route('Settings', '.setting-panel')
      await page.evaluate(async (i) => {
        const { settings } = await import('/src/features/settings/store.ts')
        const { appearance } = await import('/src/features/appearance/engine.ts')
        await settings.update({
          density: ['Compact', 'Comfortable', 'Spacious'][i % 3],
          scale: [85, 100, 125][i % 3],
        })
        appearance.change({
          mode: 'fixed',
          fixed: ['soft-dawn', 'quiet-sage', 'amber-dusk', 'lunar-stillness'][i % 4],
        })
        await appearance.flush()
      }, i)
      await route('Journal', '.journal-nav')
      await route('Home', '.home')
      assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth))
      await find('.highlights.notes .entry').click()
      await find('.tiptap').waitFor()
      assert.equal(await find('.note-title').inputValue(), 'Example reliability')
      assert.equal(await find('.tiptap').innerText(), 'A test body')
    }
    for (const [width, height] of [
      [760, 520],
      [1024, 640],
      [1366, 768],
      [1920, 1080],
      [2560, 1440],
    ]) {
      await page.setViewportSize({ width, height })
      for (let i = 0; i < 6; i++) await cycle(i)
      await memory()
      console.log('PASS', width, height)
    }
  }
  assert.deepEqual(errors, [])
} finally {
  await browser.close()
  await server.close()
}
