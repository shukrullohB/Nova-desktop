# NOVA — Desktop Assistant (Stage 1)

Stage 1 foundation for NOVA: a compact, always-on-top Tauri 2 desktop window with a local-only chat UI.

## What this stage includes
- Tauri 2 + React + TypeScript + Vite + Tailwind CSS scaffold
- Frameless, transparent, always-on-top, fixed-size (420x560) floating window
- Custom title bar (drag, minimize, close)
- Local chat UI with placeholder assistant replies (no AI/API)

## Not included (by design)
- No AI provider integration, no API keys, no network calls
- No desktop automation, screen capture, or background monitoring
- No auto-start, no global shortcuts

## Manual setup (run these yourself)
From `D:\NOVA`:

```powershell
npm install
npm run tauri dev
```

Build (optional):

```powershell
npm run tauri build
```

## Notes
- The app works without any AI key. Assistant replies are local placeholders.
- On Windows, transparent frameless windows depend on system composition; if transparency looks off, the UI remains usable due to the dark translucent surface.
- Tauri CLI/bundle build requires the Rust toolchain and Windows build prerequisites (Visual Studio C++ Build Tools + WebView2 runtime).
