// Runs only inside notes_check. Report elapsed times, never DOM content.
async function profile() {
  const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms))
  const $ = (s) => document.querySelector(s)
  const wait = async (test) => {
    while (!test()) await sleep(5)
  }
  const times = []
  async function measure(action, done) {
    const start = performance.now()
    action()
    await wait(done)
    times.push(Math.round(performance.now() - start))
    await sleep(60)
  }
  await wait(() => $('.home'))
  times.push(Math.round(performance.now()))
  await sleep(150)
  for (const [route, selector] of Object.entries({
    Journal: '.journal-nav',
    Calendar: '.calendar-grid',
    Tags: '.organizer',
    Archive: '.recovery',
    Settings: '.setting-panel',
    Notes: '.collection',
  })) {
    await measure(
      () => $('a[aria-label="' + route + '"]').click(),
      () => $(selector),
    )
  }
  const add = () => $('.collection .new-note').click()
  await measure(add, () => $('.tiptap') && !$('.document[inert]'))
  const editor = $('.tiptap')
  editor.focus()
  await measure(
    () => document.execCommand('insertText', false, 'Speedcheck'),
    () => editor.textContent.includes('Speedcheck'),
  )
  await measure(
    () => window.dispatchEvent(new KeyboardEvent('keydown', { ctrlKey: true, key: 's' })),
    () => $('.save svg'),
  )
  await measure(
    () => {
      const data = new DataTransfer()
      data.items.add(new File([new Uint8Array(65536)], 'demo.bin'))
      const input = $('.document input[type=file]')
      input.files = data.files
      input.dispatchEvent(new Event('change', { bubbles: true }))
    },
    () => $('a[download]'),
  )
  await measure(add, () => $('.tiptap') !== editor && !$('.document[inert]'))
  await measure(
    () =>
      [...document.querySelectorAll('.note-row')]
        .find((e) => e.textContent.includes('Speedcheck'))
        .click(),
    () => $('a[download]'),
  )
  await measure(
    () => $('.sidebar .side-search').click(),
    () => $('.quick-search input'),
  )
  await measure(
    () => {
      const el = $('.quick-search input')
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(
        el,
        'Speedcheck',
      )
      el.dispatchEvent(new Event('input', { bubbles: true }))
    },
    () => $('.quick-search mark'),
  )
  history.replaceState(null, '', '#timing-' + times.join('-'))
}
void profile()
