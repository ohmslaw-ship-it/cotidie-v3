import { createHash } from 'node:crypto'
import { execFileSync } from 'node:child_process'
import { readFileSync, writeFileSync } from 'node:fs'
import assert from 'node:assert/strict'
const { version, bundle } = JSON.parse(readFileSync('src-tauri/tauri.conf.json', 'utf8'))
const dir = 'src-tauri/target/release/'
const filename = 'cotidie_' + version + '_x64-setup.exe'
const artifact = dir + 'bundle/nsis/' + filename
const git = (...args) => execFileSync('git', args, { encoding: 'utf8' }).trim()
const signature = []
for (const path of [dir + 'cotidie.exe', artifact]) {
  const info = JSON.parse(
    execFileSync(
      'pwsh.exe',
      [
        '-NoProfile',
        '-Command',
        `$v=(Get-Item -LiteralPath '${path}').VersionInfo; $s=Get-AuthenticodeSignature -LiteralPath '${path}'; @{name=$v.ProductName;version=$v.ProductVersion;publisher=$v.CompanyName;status=$s.Status.ToString();timestamp=($null -ne $s.TimeStamperCertificate)}|ConvertTo-Json`,
      ],
      { encoding: 'utf8' },
    ),
  )
  assert.equal(info.name, 'cotidie')
  assert.equal(info.publisher, bundle.publisher)
  assert.equal(info.version, version)
  if (process.env.COTIDIE_REQUIRE_SIGNING === '1' || info.status !== 'NotSigned') {
    assert.equal(info.status, 'Valid')
    assert.ok(info.timestamp)
  }
  signature.push(info.status)
}
const exe = readFileSync(dir + 'cotidie.exe')
assert.equal(exe.readUInt16LE(exe.readUInt32LE(60) + 4), 0x8664)
assert.ok(exe.includes('local.cotidie.foundation'))
const bytes = readFileSync(artifact)
const sha256 = createHash('sha256').update(bytes).digest('hex')
const report = {
  version,
  arch: 'x64',
  verifiedUTC: new Date().toISOString(),
  commit: git('rev-parse', 'HEAD'),
  trackedChanges: !!git('status', '--porcelain', '-uno'),
  signature,
  artifact,
  bytes: bytes.length,
  sha256,
}
writeFileSync(artifact + '.sha256', sha256 + '  ' + filename + '\n')
writeFileSync(artifact + '.json', JSON.stringify(report, null, 2) + '\n')
console.log(report)
