import { execFileSync } from 'node:child_process'
import { readFileSync, readdirSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import assert from 'node:assert/strict'

const read = (path) => readFileSync(path, 'utf8').trim().replaceAll('\r\n', '\n')
const texts = new Map()
const lines = [
  'Third-party software used by cotidie for Windows',
  'SQLite • Public domain',
  'Rust standard library • The Rust Project Developers (https://thanks.rust-lang.org) • Apache-2.0 OR MIT',
  'Microsoft Edge WebView2 Evergreen is a separately serviced Microsoft runtime.',
  '',
]
function entry(name, license, files, source = '') {
  assert(license && files.length, 'Missing notices for ' + name)
  const refs = files.map((path) => {
    const text = read(path)
    assert(files.length > 1 || text.length > 50, path)
    if (!texts.has(text)) texts.set(text, texts.size + 1)
    return '[' + texts.get(text) + ']'
  })
  lines.push(name + ' • ' + license + ' ' + refs.join(' ') + (source ? '\n' + source : ''))
}
function files(dir) {
  return readdirSync(dir, { withFileTypes: true })
    .filter((f) => f.isFile() && /^(licen[cs]e|copying|notice|copyright)/i.test(f.name))
    .map((f) => join(dir, f.name))
}
const npm = JSON.parse(read('package-lock.json')).packages
for (const [dir, p] of Object.entries(npm)) {
  if (!dir || (p.dev && dir !== 'node_modules/tailwindcss')) continue
  entry(dir.split('node_modules/').at(-1) + ' ' + p.version, p.license, files(dir))
}
const cargo = (...args) =>
  execFileSync('cargo', args, { cwd: 'src-tauri', encoding: 'utf8', maxBuffer: 32 * 1024 * 1024 })
const target = 'x86_64-pc-windows-msvc'
const packages = JSON.parse(
  cargo('metadata', '--locked', '--format-version', '1', '--filter-platform', target),
).packages
const tree = new Set(
  cargo(
    'tree',
    '--locked',
    '--features',
    'custom-protocol',
    '--edges',
    'normal',
    '--target',
    target,
    '--prefix',
    'none',
  )
    .trim()
    .split(/\r?\n/)
    .map((line) => line.split(' (')[0]),
)
const licenses = (name) => files(dirname(packages.find((p) => p.name === name).manifest_path))
tree.delete('cotidie v' + npm[''].version)
for (const p of packages) {
  const id = p.name + ' v' + p.version
  if (!tree.delete(id)) continue
  let list = files(dirname(p.manifest_path))
  // Some crates omit the repository-level license file from their archive.
  if (!list.length && p.name === 'alloc-stdlib') list = licenses('alloc-no-stdlib')
  if (!list.length && p.name === 'selectors') list = licenses('cssparser')
  if (!list.length && p.name.startsWith('webview2-com'))
    list = ['src-tauri/windows/webview2-rs-LICENSE.txt']
  const source = p.license?.includes('MPL-2.0')
    ? 'Unmodified source available at https://crates.io/api/v1/crates/' +
      p.name +
      '/' +
      p.version +
      '/download'
    : ''
  entry(id, p.license, list, source)
}
assert.equal(tree.size, 0, 'Unmatched Cargo components ' + [...tree].join(', '))
entry('NSIS 3.13 with zlib', 'zlib/libpng', ['src-tauri/windows/NSIS-LICENSE.txt'])
entry('Tauri installer template (adapted)', 'MIT', ['src-tauri/windows/TAURI-LICENSE.txt'])
entry('nsis-tauri-utils 0.6.1', 'MIT', ['src-tauri/windows/nsis-tauri-utils-LICENSE.txt'])
for (const [body, n] of texts) lines.push('', '[' + n + ']', body)
writeFileSync('dist/third-party.txt', lines.join('\n'))
console.log(texts.size, 'distinct third-party texts')
