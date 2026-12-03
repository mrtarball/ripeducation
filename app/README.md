# EDU.RIP — Portable Gaming, Applications & Entertainment Hub

A zero-admin Windows 10 / Windows 11 portable desktop hub built with **Electron**, **React**, and **TypeScript**, designed around an **Architectural Smoked Glass ("Obsidian & Polar Ice")** visual system (`Archivo` + `IBM Plex Sans` + `IBM Plex Mono`), a custom **Isometric Folded Prism Emblem**, and a two-stage **Boot & Readiness Screen** for fast feedback on slower drives.

## Key Capabilities

- **Bilingual Startup Experience (`pt-PT` & `en`)**: Prompts on startup to select **Português (Portugal)** or **English**, switchable live at any time from the title bar or Settings.
- **Portable Zero-Admin Architecture**: Stores all downloaded games, portable applications, Minecraft instances, Eclipse Temurin Java runtimes, configurations, and isolated Chromium sessions inside user-writable `%LOCALAPPDATA%\EDU.RIP` (configurable in Settings). Never writes to `Program Files`, modifies system registry keys, installs services/drivers, or requests administrator elevation (`requestedExecutionLevel: asInvoker`).
- **Games Library & Dual-Mode Minecraft Launcher**:
  - **Minecraft: Java Edition (Offline & Microsoft Login)**:
    - **Offline Login**: Sign in instantly with any `3–16` character username (`[a-zA-Z0-9_]`), generating a Java-compatible deterministic RFC 4122 MD5 v3 UUID (`OfflinePlayer:<username>`) and launching full singleplayer/LAN worlds (`user_type: 'legacy'`, no demo timer) even with zero internet once version files are cached.
    - **Microsoft Account Login**: Official OAuth2 / Xbox Live / Minecraft Services flow for online servers (`refreshToken` encrypted via Windows DPAPI `safeStorage`; account passwords are never seen or stored).
    - **Portable Instances & Java Runtimes**: Dynamic Mojang version manifest (`26.3`+), per-instance directories, custom RAM & JVM flags, and automatic portable Eclipse Temurin JRE management (Java 8, 17, 21, 25).
    - **Modrinth API v2 Modpack Browser & `.mrpack` Installer**: Search and filter Modrinth modpacks by query, loader (`Fabric`, `Quilt`, `NeoForge`, `Forge`), Minecraft version, and sort order (`downloads`, `relevance`, `updated`, `newest`), pick specific releases, and install `.mrpack` modpacks (including `overrides/`, parallel SHA-1 verified mod/resourcepack downloads, and Fabric/Quilt loader profiles) as isolated portable instances.
  - **Portable Free & Open-Source Games**: Dynamically resolves latest official releases & SHA-256 digests for **SuperTuxKart**, **OpenTTD**, **Luanti (Minetest)**, **SuperTux**, and **Endless Sky**, plus custom portable `.exe` imports.
- **Browser Games (`WebContentsView`)**: Multi-tab Chromium gaming browser with speed-dial portals (**Poki**, **CrazyGames**, **itch.io**, **GamePix**), navigation controls, URL bar, bookmarks, history, audio mute, and fullscreen support.
- **Streaming Hub (`cinejoy.pk` + uBlock Origin Lite)**: Dedicated cinema streaming section (`persist:edurip-streaming`) that opens **`https://cinejoy.pk`** with a smoked-glass cinema toolbar, bookmarking, audio mute, session reset, and fullscreen playback.
- **Universal uBlock Origin Lite (`uBOLite`) Ad & Popunder Protection**: Every embedded browser instance (**Streaming**, **Browser Games**, and all **Social** partitions) automatically loads a bundled unpacked Manifest V3 **uBlock Origin Lite** extension (`%LOCALAPPDATA%\EDU.RIP\extensions\ublock-lite`) paired with a session-level network ad/tracker/VAST/popunder blocker (`webRequest.onBeforeRequest` + popup hijack prevention) and a live blocked-ad counter in the toolbar.
- **Applications Manager**: Supports **Portable** (**VLC Media Player**, **7-Zip**, **Notepad++**) and **Per-User** (**Discord** in `%LOCALAPPDATA%\Discord`, plus **Steam** via Valve's official `SteamSetup.exe` targeting `%LOCALAPPDATA%\EDU.RIP\apps\steam` in standard user mode via `RunAsInvoker` without requiring administrator elevation), custom launch arguments, and directory inspection.
- **Isolated Social Views (`WebContentsView`)**: Dedicated persistent storage partitions (`persist:edurip-social-*`) for **Discord**, **Instagram**, **Facebook**, and **YouTube** with strict cookie isolation and honest fallback to the system browser if embedded sign-in is restricted.
- **Central Download Manager**: Live progress, rolling transfer speed, ETA, HTTP `Range` pause/resume, cryptographic SHA-256 verification, real-time `7za` extraction percentage, history, and retry.
- **5 Hardware Finishes**: Switch between **Tungsten & Amber** (default), **Olive & Brass**, **Cobalt Deck**, **Signal Oxide**, and **Braun Aluminium**.

## Commands

```powershell
# Start in development mode with HMR
npm run dev

# Run TypeScript checks across Main, Preload, and Renderer
npm run typecheck

# Build production Electron bundles
npm run build

# Package standalone portable Windows executable (dist/EDU.RIP-Portable-1.0.0.exe)
$env:CSC_IDENTITY_AUTO_DISCOVERY='false'; npm run dist:portable
```
