import { existsSync } from 'node:fs'
import { delimiter, join, resolve } from 'node:path'
import { run } from '@tauri-apps/cli'

// Scope the optional workspace toolchain to this process and its children.
const cargo = resolve('.tools/cargo')
const rustup = resolve('.tools/rustup')
if (
  process.platform === 'win32' &&
  existsSync(join(cargo, 'bin/cargo.exe')) &&
  existsSync(rustup)
) {
  process.env.CARGO_HOME = cargo
  process.env.RUSTUP_HOME = rustup
  process.env.PATH = join(cargo, 'bin') + delimiter + process.env.PATH
}

await run(process.argv.slice(2), 'npm run tauri')
