# EDU.RIP

**EDU.RIP** is a zero-administrator portable desktop gaming, applications, and entertainment hub for Windows 10 & 11, paired with an `anticheat.ac`-inspired download and technical showcase website.

```text
edu-rip/
├── app/       # Desktop Application (Electron + React 19 + TypeScript + electron-vite)
└── website/   # Download Showcase Website (React 19 + Vite 8 + Tailwind CSS v4)
```

Both projects are structured as independent codebases with their own configurations, dependencies, and build pipelines.

---

## Table of Contents

1. [Project Overview](#project-overview)
2. [Directory Architecture](#directory-architecture)
3. [The Desktop Application (`/app`)](#the-desktop-application-app)
   - [Core Architecture & Security Model](#core-architecture--security-model)
   - [Key Subsystems](#key-subsystems)
   - [Development & Build Commands](#desktop-app-commands)
4. [The Showcase Website (`/website`)](#the-showcase-website-website)
   - [Design System & Visual Mechanics](#design-system--visual-mechanics)
   - [Interactive Features](#website-interactive-features)
   - [Development & Build Commands](#website-commands)
5. [Release Artifact Specifications](#release-artifact-specifications)

---

## Project Overview

- **Desktop App (`/app`)**: An Electron-powered hub engineered for restricted environments (such as school, university, or locked-down enterprise PCs) that isolates all data, games, runtimes, and configs into `%LOCALAPPDATA%\EDU.RIP`. It never writes to `Program Files`, never touches protected registry keys, and operates strictly with `requestedExecutionLevel: asInvoker` without asking for administrator elevation.
- **Showcase Website (`/website`)**: A high-performance, dark-aesthetic single-page download portal inspired by `anticheat.ac`. Features a 60fps ASCII canvas with fluid particle streams, laser-scanned text scrambling, real high-res screenshots of the app, interactive telemetry demos (live UUID v3 generation and uBlock Origin Lite blocker feeds), and direct distribution of `EDU.RIP-Portable-1.0.0.exe`.

---

## Directory Architecture

```text
edu-rip/
├── README.md                          # Root monorepo / project guide
├── app/                               # Desktop application source
│   ├── build/                         # App icons and packaging assets
│   ├── dist/                          # Packaged portable executable (EDU.RIP-Portable-1.0.0.exe)
│   ├── out/                           # Compiled Electron main, preload, and renderer bundles
│   ├── src/
│   │   ├── main/                      # Electron main process (IPC, downlods, JRE, Minecraft launcher)
│   │   ├── preload/                   # Context isolation bridge (`window.eduripApi`)
│   │   └── renderer/                  # React UI (Smoked Glass theme, views, state management)
│   ├── electron-builder.yml           # Portable packaging configuration
│   ├── electron.vite.config.ts        # Vite configuration for Electron processes
│   ├── package.json                   # Desktop app dependencies and scripts
│   └── tsconfig.json                  # Desktop app TypeScript configuration
│
└── website/                           # Standalone download website
    ├── public/
    │   ├── favicon.svg
    │   └── screenshots/               # Real application UI captures (Home, Modrinth, CineJoy, etc.)
    ├── src/
    │   ├── components/
    │   │   ├── AsciiHeroCanvas.tsx    # 60fps ASCII cell-grid canvas with interactive prism streams
    │   │   ├── ScanWord.tsx           # Laser-beam character scrambling effect
    │   │   └── AmbientCanvases.tsx    # Angled trajectory light streaks and backdrop matrices
    │   ├── utils/
    │   │   └── offlineUuid.ts         # Browser-side RFC 4122 MD5 v3 UUID generator
    │   ├── App.tsx                    # Main landing page (Bilingual EN/PT, FAQ, Download Vault)
    │   ├── main.tsx                   # React root entry point
    │   └── styles.css                 # Tailwind CSS v4 design tokens and animations
    ├── index.html                     # Web entry point (Schibsted Grotesk + JetBrains Mono)
    ├── package.json                   # Website dependencies and scripts
    ├── tsconfig.json                  # Website TypeScript configuration
    └── vite.config.ts                 # Vite 8 config with direct .exe download streaming & hardlinking
```

---

## The Desktop Application (`/app`)

### Core Architecture & Security Model

- **Zero-Admin Elevation**: Configured with `requestedExecutionLevel: asInvoker`. Eliminates UAC prompts when starting the app or installing dependencies.
- **Strict Isolation**: Everything operates out of user-writable storage:
  - Cache & State: `%LOCALAPPDATA%\EDU.RIP`
  - Java Runtimes: `%LOCALAPPDATA%\EDU.RIP\runtimes`
  - Minecraft Instances: `%LOCALAPPDATA%\EDU.RIP\instances`
  - Extensions & Portable Apps: `%LOCALAPPDATA%\EDU.RIP\apps` and `extensions\`
- **Smoked Glass Visual Design**: Architectural "Obsidian & Polar Ice" palette with 5 switchable finishes (*Tungsten & Amber*, *Olive & Brass*, *Cobalt Deck*, *Signal Oxide*, *Braun Aluminium*).
- **Two-Stage Boot & Readiness Screen**: Instant diagnostic feedback showing initialization progress before mounting the full dashboard.

### Key Subsystems

1. **Minecraft: Java Edition (Dual Offline + Microsoft Auth)**
   - **Offline Mode**: Enter any `3–16` character username to derive a deterministic Java RFC 4122 MD5 v3 UUID (`OfflinePlayer:<name>`) and launch full worlds with inventory persistence and zero internet requirement once version assets are cached.
   - **Microsoft Online Mode**: Standard OAuth2 / Xbox Live authentication for public servers, keeping refresh tokens protected via Windows DPAPI `safeStorage`.
   - **Automated Temurin JRE Management**: Fetches, extracts (`7za`), and links portable Eclipse Temurin runtimes (Java 8, 17, 21, 25).
   - **Modrinth API v2 Integration**: Search Modrinth modpacks directly, pick releases by game version and loader (`Fabric`, `Quilt`, `NeoForge`, `Forge`), and extract `.mrpack` files with parallel SHA-1 verified downloads.
2. **Streaming Hub (`cinejoy.pk`) & Universal uBlock Origin Lite**
   - Embedded streaming tab powered by Electron `WebContentsView` loading `https://cinejoy.pk`.
   - Unpacked Manifest V3 **uBlock Origin Lite** (`uBOLite`) bundled into `%LOCALAPPDATA%\EDU.RIP\extensions\ublock-lite`.
   - Paired with strict session-level ad/popunder/redirect blocking via `session.webRequest` across all embedded views (**Streaming**, **Browser Games**, and **Social Views**).
3. **Application & Tool Launcher**
   - **Steam (No Admin)**: Launches Valve's official `SteamSetup.exe` directly into `%LOCALAPPDATA%\EDU.RIP\apps\steam` using `__COMPAT_LAYER=RunAsInvoker` with verbatim arguments, bypassing admin elevation requirements.
   - **Portable Utilities**: Integrated download and launch for **VLC Media Player**, **7-Zip**, and **Notepad++**.
   - **Web Arcades**: Dedicated portals for **Poki**, **CrazyGames**, **itch.io**, and **GamePix**.
4. **Resilient Download Engine**
   - Central download manager supporting HTTP `Range` resume, SHA-256 integrity validation, real-time extraction progress via `7za`, and automatic retry.

<a id="desktop-app-commands"></a>
### Desktop App Commands

Navigate to the `app` folder:

```powershell
cd c:\Users\User\Desktop\projects\money\edu-rip\app
```

```powershell
# Install dependencies
npm install

# Start in development mode with HMR
npm run dev

# Run TypeScript checks across Main, Preload, and Renderer
npm run typecheck

# Build production Electron bundles into out/
npm run build

# Package standalone portable Windows executable (dist/EDU.RIP-Portable-1.0.0.exe)
$env:CSC_IDENTITY_AUTO_DISCOVERY='false'; npm run dist:portable
```

---

## The Showcase Website (`/website`)

### Design System & Visual Mechanics

Inspired by the dark technical elegance of `anticheat.ac`:

- **Typography**: Display typography set in `Schibsted Grotesk`, body copy in `Plus Jakarta Sans`, and technical telemetry in `JetBrains Mono`.
- **Palette**: Deep basalt/carbon canvas (`#08090C`, `#12141A`) with vivid cobalt telemetry (`#3B66F5`), periwinkle accents (`#789EFF`), and emerald status indicators (`#34D399`).
- **Laser-Beam Scramble (`ScanWord.tsx`)**: An animated scan beam sweeps across headline keywords, transforming characters into randomized ASCII symbols (`@#S8X0+=*`) before resolving back into clean typography.
- **Interactive 60fps ASCII Canvas (`AsciiHeroCanvas.tsx`)**: Articulated mathematical streams flowing across a cell grid (`" .-=+xX0S8#@"`), featuring reactive pointer wave physics and interactive payload drops on mouse click.
- **Trajectory Streaks & Ambient Field**: Angled `58°` particle streaks with double-radial `mask-composite: intersect` vignettes.

<a id="website-interactive-features"></a>
### Website Interactive Features

- **Direct Download Engine**: `website/vite.config.ts` includes a bridge plugin that serves `/downloads/EDU.RIP-Portable-1.0.0.exe` directly from `../app/dist/` in dev mode and automatically hardlinks it into `dist/downloads/` during production builds with zero extra disk footprint.
- **Bilingual Interface**: Seamless instant toggle between English (`EN`) and Portuguese (`PT`).
- **Interactive Screenshot Showcase**: 6-tab carousel featuring real application captures with full-resolution lightbox inspection.
- **Live Offline UUID v3 Tester**: In-browser calculation of Minecraft offline UUIDs matching the Java server standard (`OfflinePlayer:<username>`) with real-time 3D head rendering via `mc-heads.net`.
- **Download Vault**: One-click SHA-256 verification copying and pre-formatted PowerShell integrity check scripts.

<a id="website-commands"></a>
### Website Commands

Navigate to the `website` folder:

```powershell
cd c:\Users\User\Desktop\projects\money\edu-rip\website
```

```powershell
# Install dependencies
npm install

# Start local dev server (http://localhost:5173)
npm run dev

# Run TypeScript validation
npm run typecheck

# Build static production bundle into dist/ (includes hardlinked .exe)
npm run build

# Preview production build locally (http://localhost:4173)
npm run preview
```

---

## Release Artifact Specifications

| Property | Value |
| :--- | :--- |
| **Executable Name** | `EDU.RIP-Portable-1.0.0.exe` |
| **Output Path** | `app/dist/EDU.RIP-Portable-1.0.0.exe` (and `website/dist/downloads/`) |
| **File Size** | `~271.8 MB` (`284,973,751 bytes`) |
| **Architecture** | Windows x64 (Windows 10 / Windows 11) |
| **Execution Level** | `asInvoker` (Zero UAC elevation required) |
| **SHA-256 Checksum** | `65803a223332df7e35fab683e5e8f0eec17a79e12bac1d04a3cf49765308d405` |

### Verifying the Executable via PowerShell

```powershell
(Get-FileHash -Algorithm SHA256 "EDU.RIP-Portable-1.0.0.exe").Hash -eq "65803a223332df7e35fab683e5e8f0eec17a79e12bac1d04a3cf49765308d405"
```
