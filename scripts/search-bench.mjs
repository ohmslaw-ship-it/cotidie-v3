// Run from root using node --expose-gc scripts/search-bench.mjs
import assert from 'node:assert/strict'
import { createServer } from 'vite'
const server = await createServer({
  server: { middlewareMode: true, hmr: false, watch: null },
  appType: 'custom',
})
const { SearchIndex } = await server.ssrLoadModule('/src/features/search/index.ts')
const { defaults } = await server.ssrLoadModule('/src/features/search/query.ts')
await server.close()
const sentences = [
  'We stopped at the café before the train and talked about summer plans.',
  'A quiet morning in the garden. I walked to the station after breakfast.',
  'Later we reviewed the design and made notes about the college project.',
  'I took the long way home through the trees and along the river.',
  'Read another chapter of the book. Send the draft to the group tomorrow.',
  'This week I want to practice Spanish and finish the kitchen shelves.',
  'The sunset over the sea was beautiful, even in December.',
  'Photography and travel ideas for our next holiday in the mountains.',
  'Today was busy but I managed to call home before the meeting.',
  'Things to remember for next year. Take breaks and plan time to think.',
]
function sample(i) {
  let x = i + 17
  const next = () => {
    x = (Math.imul(x, 1664525) + 1013904223) >>> 0
    return x
  }
  const journal = i % 3 === 1 ? { date: '2026-11-05' } : undefined
  const text =
    Array.from(
      { length: 1 + (next() % (i % 97 ? 25 : 200)) },
      () => sentences[next() % sentences.length],
    ).join(' ') +
    ' ' +
    i +
    (i % 103 === 1 ? ' productivity tips' : '')
  return {
    id: String(i),
    revision: 1,
    status: i % 8 ? 'active' : 'archived',
    title: (journal ? 'Journal' : 'Project') + ' ' + i,
    text,
    tags: [i % 2 ? 'Travel' : 'Ideas'],
    notebook: 'Studies',
    folder: '',
    favorite: i % 11 === 0,
    created: 10000000 + i,
    modified: 20000000 + i,
    files: i % 27 ? [] : ['photo.jpg'],
    journal,
  }
}
function memory() {
  global.gc?.()
  const { heapUsed, arrayBuffers } = process.memoryUsage()
  return (heapUsed + arrayBuffers) / 1048576
}
function measure(count) {
  const docs = Array.from({ length: count }, (_, i) => sample(i))
  const before = memory(),
    index = new SearchIndex()
  const start = performance.now()
  docs.forEach((doc) => index.put(doc))
  const build = performance.now() - start,
    mb = memory() - before
  const search = (query) =>
    index.search({
      query,
      filters: defaults,
      today: '2026-12-01',
      sort: 'Relevance',
      limit: 24,
      page: 0,
    })
  assert.equal(search('project 2').hits[0].key, 'd2')
  assert.equal(
    search('type:journal #travel').total,
    docs.filter((d) => d.journal && d.tags.includes('Travel')).length,
  )
  assert.equal(
    search('prodcutivity').total,
    docs.filter((d) => d.status === 'active' && d.text.includes('productivity')).length,
  )
  assert.equal(search('in:archive').total, Math.ceil(count / 8))
  const times = [],
    edits = []
  const tests = [
    'project',
    'cafe',
    'prodcutivity',
    '"quiet morning"',
    'type:journal #travel',
    'shelves kitchen',
    'in:archive',
    'pro',
    'project 978',
    'holiday',
    'the',
    'unavailable',
  ]
  for (let round = 0; round < 6; round++)
    for (const query of tests) {
      const t = performance.now()
      search(query)
      times.push(performance.now() - t)
    }
  for (let i = 0; i < 100; i++) {
    const doc = { ...docs[1], text: 'revised body ' + i }
    const t = performance.now()
    index.put(doc)
    edits.push(performance.now() - t)
  }
  assert.equal(search('revised').total, 1)
  const stat = (a) => {
    a.sort((a, b) => a - b)
    return [0.5, 0.95, 1].map((f) => +a[Math.ceil(f * a.length) - 1].toFixed(3))
  }
  console.log({
    count,
    build,
    mb,
    queries: stat(times),
    edits: stat(edits),
    meanLength: docs.reduce((s, d) => s + d.text.length, 0) / count,
  })
}
for (const size of [1000, 10000, 50000]) measure(size)
