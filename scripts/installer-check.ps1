# Run from the project root in a disposable Windows session with Cargo on PATH.
# Only check builds use an overlay. Keep the normal launcher's target separate.
$ErrorActionPreference = 'Stop'
$token = [Guid]::NewGuid().ToString('N').Substring(0, 10)
$name = "cotidieCheck$token"
$id = "local.cotidie.notescheck.pack$token"
$target = 'x86_64-pc-windows-msvc'
$output = "$PWD\src-tauri\target\$target\release"
$dest = "$PWD\src-tauri\target\check 東京 with spaces\$name"
$exe = "$dest\cotidie.exe"
$config = "$PWD\src-tauri\target\$name.json"
$key = "HKCU:\Software\Microsoft\Windows\CurrentVersion\Uninstall\$name"
$version = (Get-Content package.json -Raw | ConvertFrom-Json).version
$prior = '0.0.9'
foreach ($path in @($dest, $key, "$env:LOCALAPPDATA\$id", $config)) {
    if (Test-Path -LiteralPath $path) { throw 'Test identity already used' }
}
New-Item -ItemType Directory -Path src-tauri/target -Force | Out-Null

function Build-CheckInstaller($number) {
    @{productName=$name; identifier=$id; version=$number} | ConvertTo-Json | Set-Content $config -Encoding utf8NoBOM
    npm.cmd run tauri -- build --target $target --config $config --bundles nsis
    if ($LASTEXITCODE) { throw 'Build failed' }
}
function Install-CheckVersion($number, $expected) {
    $setup = "$output\bundle\nsis\$($name)_$($number)_x64-setup.exe"
    $process = Start-Process -FilePath $setup -ArgumentList "/S /D=$dest" -PassThru -Wait -WindowStyle Hidden
    if ($process.ExitCode -ne $expected) { throw "Installer returned $($process.ExitCode)" }
}
function Assert-CheckBuild($number) {
    $info = (Get-Item -LiteralPath $exe).VersionInfo
    if ($info.ProductName -cne $name -or $info.ProductVersion -ne $number -or
        (Get-ItemProperty $key).DisplayVersion -ne $number) { throw 'Unexpected installed version' }
    node -e "const b=require('fs').readFileSync(process.argv[1]); if(!b.includes(process.argv[2])||b.includes('local.cotidie.foundation')) process.exit(1)" $exe $id
    if ($LASTEXITCODE) { throw 'Refusing to launch without verified test identity' }
}
function Test-CheckLibrary {
    cargo test --locked --manifest-path src-tauri/Cargo.toml installer_fixture -- --ignored
    if ($LASTEXITCODE) { throw 'Fixture verification failed' }
}
function Uninstall-CheckVersion {
    Assert-CheckBuild $version
    $process = Start-Process -FilePath "$dest\uninstall.exe" -ArgumentList '/S' -PassThru -Wait -WindowStyle Hidden
    if ($process.ExitCode -ne 0) { throw 'Uninstall failed' }
    foreach ($path in @($exe, "$dest\uninstall.exe", $key, "$([Environment]::GetFolderPath('Programs'))\$name.lnk", "$([Environment]::GetFolderPath('DesktopDirectory'))\$name.lnk")) {
        if (Test-Path -LiteralPath $path) { throw 'Installation remnants found' }
    }
    Test-CheckLibrary
}
function Test-CheckLaunch($number) {
    Assert-CheckBuild $number
    $app = Start-Process -FilePath $exe -WorkingDirectory $env:TEMP -WindowStyle Hidden -PassThru
    Start-Sleep -Seconds 4
    $app.Refresh()
    if ($app.HasExited -or !$app.MainWindowHandle) { throw 'No application window' }
    try {
        Install-CheckVersion $version 2
        Assert-CheckBuild $number
        if ($app.HasExited) { throw 'Setup stopped the application' }
    } finally {
        if (!$app.HasExited) {
            if (!$app.CloseMainWindow() -or !$app.WaitForExit(15000)) { throw 'Quit the test copy normally' }
        }
    }
}
Write-Host "Disposable test profile $id"
Build-CheckInstaller $prior
Build-CheckInstaller $version
$env:COTIDIE_CHECK_SUFFIX = $token
try {
    $env:COTIDIE_SEED = '1'
    Test-CheckLibrary
    $env:COTIDIE_SEED = $null
    Install-CheckVersion $prior 0
    Test-CheckLaunch $prior
    Install-CheckVersion $version 0
    Install-CheckVersion $prior 2
    Install-CheckVersion $version 0
    Test-CheckLibrary
    Uninstall-CheckVersion
    Install-CheckVersion $version 0
    Test-CheckLaunch $version
    Uninstall-CheckVersion
    Write-Host 'PASS disposable Windows lifecycle'
} finally {
    $env:COTIDIE_SEED = $null
    $env:COTIDIE_CHECK_SUFFIX = $null
}
