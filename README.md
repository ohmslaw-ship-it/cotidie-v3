# cotidie

Windows-first notes and journal workspace built with Tauri 2, React and TypeScript. This foundation includes the desktop shell and Home dashboard. Writing and protected storage are pending. Development uses labeled sample records.

## Launch on Windows

Install the [development prerequisites](docs/DEVELOPMENT.md), then run these commands from the project root.

```powershell
npm.cmd ci
npm.cmd run desktop
```

- **Browser preview** — run `npm.cmd start` and open the local URL printed by Vite.
- **Windows release** — double-click `Launch cotidie.cmd`. It opens the local executable and builds it if missing. After changing code, close the app and run `npm.cmd run build:desktop` to refresh the executable.
- **Tray** — select **Close to tray this session** from the notification-area menu. Choose **Show cotidie** to reopen the window or **Quit cotidie** to exit.

See the [roadmap](docs/ROADMAP.md), [architecture](docs/ARCHITECTURE.md) and [decision log](docs/DECISIONS.md).
