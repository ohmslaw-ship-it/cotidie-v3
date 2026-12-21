import { readFileSync, readdirSync } from 'node:fs'
import assert from 'node:assert/strict'
const read = (path) => readFileSync(path, 'utf8')
const pkg = JSON.parse(read('package.json'))
const lock = JSON.parse(read('package-lock.json'))
const { version, bundle, identifier, productName, build } = JSON.parse(
  read('src-tauri/tauri.conf.json'),
)
assert.match(version, /^(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)$/)
assert.ok(version.split('.').every((n) => Number(n) <= 65535))
for (const value of [
  pkg.version,
  lock.version,
  lock.packages[''].version,
  ...['toml', 'lock'].map(
    (ext) => read('src-tauri/Cargo.' + ext).match(/name = "cotidie"\s+version = "([^"]+)"/)?.[1],
  ),
])
  assert.equal(value, version)
assert.equal(productName, 'cotidie')
assert.equal(identifier, 'local.cotidie.foundation')
assert.equal(build.frontendDist, '../dist')
assert.equal(bundle.active, true)
assert.deepEqual(bundle.targets, ['nsis'])
assert.equal(bundle.createUpdaterArtifacts, false)
assert.ok(bundle.publisher?.trim())
assert.equal(bundle.windows.allowDowngrades, false)
assert.equal(bundle.windows.webviewInstallMode.type, 'downloadBootstrapper')
const nsis = bundle.windows.nsis
assert.equal(nsis.installMode, 'currentUser')
assert.equal(nsis.template, 'windows/installer.nsi')
assert.equal(nsis.compression, 'zlib')
assert.equal(nsis.installerIcon, bundle.icon[0])
assert.equal(nsis.uninstallerIcon, bundle.icon[0])
const icon = readFileSync('src-tauri/' + bundle.icon[0])
assert.equal(icon.readUInt16LE(2), 1)
const sizes = Array.from({ length: icon.readUInt16LE(4) }, (_, i) => icon[6 + i * 16] || 256)
for (const size of [16, 32, 48, 256]) assert.ok(sizes.includes(size))
const script = read('src-tauri/' + nsis.template)
assert.doesNotMatch(script, /RmShutdown|CheckIfAppIsRunning|DELETEAPPDATA|rmdir\s+\/r|taskkill/i)
assert.match(script, /RequestExecutionLevel user/)
assert.match(script, /RmGetList/)
assert.match(script, /S== .*MAINBINARYNAME/)
assert.equal(script.match(/!insertmacro RequireClosed/g)?.length, 3)
assert.equal(JSON.parse(read('src-tauri/capabilities/main.json')).permissions.length, 0)
if (process.argv.includes('--assets')) {
  const files = readdirSync('dist', { recursive: true })
  for (const theme of ['soft-dawn', 'quiet-sage', 'amber-dusk', 'lunar-stillness']) {
    const file = files.find((f) => f.includes(theme + '-') && f.endsWith('.webp'))
    assert.ok(file, theme)
    assert.deepEqual(
      readFileSync('dist/' + file),
      readFileSync('src/assets/landscapes/' + theme + '.webp'),
    )
  }
  assert.match(read('dist/third-party.txt'), /MPL-2.0/)
  for (const file of files) {
    assert.match(
      file,
      /^(assets([\\/][\w.-]+\.(js|css|woff2|webp))?|index\.html|third-party\.txt)$/,
    )
    if (file.endsWith('.js'))
      assert.doesNotMatch(read('dist/' + file), /sampleWorkspace|notescheck\.|sourceMappingURL=/)
  }
}
console.log('Checked Windows packaging for', productName, version)
