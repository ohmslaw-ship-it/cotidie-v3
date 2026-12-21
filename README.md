# cotidie

Windows-first notes and journal workspace built with Tauri 2, React and TypeScript. The Windows app includes Home, [Notes](docs/NOTES.md), [Journal](docs/JOURNAL.md), Calendar, Tags, [Adaptive Atmosphere](docs/APPEARANCE.md), [Archive & Recovery](docs/ARCHIVE.md), [Settings](docs/SETTINGS.md) and [Search](docs/SEARCH.md). Writing is encrypted with Windows DPAPI for the current account. There is no in-app recovery for lost account keys. Browser development uses temporary sample data.

## Launch on Windows

Install the [development prerequisites](docs/DEVELOPMENT.md), then run these commands from the project root.

```powershell
npm.cmd ci
npm.cmd run desktop
```

- **Browser preview** — run `npm.cmd start` and open the local URL printed by Vite.
- **Private installer** — see [Windows packaging](docs/PACKAGING.md) for the unsigned per-user x64 build and [verification](docs/DEVELOPMENT.md#phase-11-packaging).
- **Windows release** — double-click `Launch cotidie.cmd`. It opens the local executable and builds it if missing. After changing code, close the app and run `npm.cmd run build:desktop` to refresh the executable.
- **Tray** — choose minimize or close to tray under **Settings → General**. Choose **Show cotidie** to reopen the window or **Quit cotidie** to exit.

See the [roadmap](docs/ROADMAP.md), [architecture](docs/ARCHITECTURE.md) and [decision log](docs/DECISIONS.md).
