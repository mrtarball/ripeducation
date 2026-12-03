# EDU.RIP — Official Download & Technical Showcase Website

Standalone React + TypeScript + Vite + Tailwind CSS v4 website for **EDU.RIP (`EDU.RIP-Portable-1.0.0.exe`)**, inspired by the interactive ASCII cell-grid physics, laser scan typography, and dark telemetry aesthetic of `anticheat.ac`.

## Features

- **Interactive 60fps ASCII Prism & Payload Field (`AsciiHeroCanvas.tsx`)**: Real-time HTML5 `<canvas>` ASCII cell-grid rasterizer (`" .-=+xX0S8#@"` + directional strokes `"-|/\\"`) with 3 articulated ASCII prism streams, diffusing wake buffer, pointer wave ripples, and clickable portable payload drops (`MC:26.3-OFFLINE`, `COBBLEMON.MRPACK`, `STEAM:RUNASINVOKER`, `uBOLITE:MV3`).
- **`ScanWord` Laser Beam Typography (`ScanWord.tsx`)**: Sweeps a vertical cobalt scan beam across the hero title, scrambling characters under the beam into live monospace ASCII glyphs before snapping back with an oklab flash.
- **Interactive App Screenshot Showcase**: Switch between 6 real high-resolution captures from EDU.RIP (`Home Deck`, `Minecraft & Modrinth`, `CineJoy + uBlock Lite`, `Steam & Apps`, `Glass Finishes & JRE`, and `Boot Telemetry`) with full-resolution lightbox zoom.
- **Live Minecraft Offline UUID v3 Calculator (`offlineUuid.ts`)**: Computes deterministic RFC 4122 MD5 v3 UUIDs (`OfflinePlayer:<username>`) and fetches live 3D `mc-heads.net` avatars directly in the browser.
- **Direct Portable `.exe` Download & SHA-256 Vault**: Serves `/downloads/EDU.RIP-Portable-1.0.0.exe` (`271.8 MB`) directly from `../app/dist/EDU.RIP-Portable-1.0.0.exe` in dev mode and links/bundles it into `dist/downloads/EDU.RIP-Portable-1.0.0.exe` on production build.

## Commands

```powershell
# Start development server (http://localhost:5173)
npm run dev

# Typecheck
npm run typecheck

# Build production bundle into dist/
npm run build

# Preview production build (http://localhost:4173)
npm run preview
```
