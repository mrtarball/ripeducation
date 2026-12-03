# EDU.RIP v1.0.0 — Initial Release

Portable gaming, application, and entertainment hub for Windows 10 & 11 engineered for restricted or locked-down environments. Zero administrator privileges required.

---

## ⚡ Highlights

### 🎮 Dual-Mode Minecraft Launcher & Modrinth Engine
- **Instant Offline Singleplayer & LAN**: Play offline without a Microsoft account. Generates standard Java-compatible deterministic RFC 4122 MD5 v3 UUIDs (`OfflinePlayer:<username>`) so player inventories, statistics, and world data persist cleanly across sessions.
- **3D Head Avatars**: Automatically fetches live 3D isometric player heads from `mc-heads.net` for offline and online profiles.
- **Official Microsoft OAuth2**: Standard Xbox Live / Minecraft Services sign-in for multiplayer and online servers, with tokens safely secured using Windows DPAPI encryption (`safeStorage`).
- **Modrinth API v2 Modpack Support**: Search, filter, and install `.mrpack` modpacks across Fabric, Quilt, NeoForge, and Forge with automatic SHA-1 verification and 12-worker parallel asset downloads.
- **Automated Temurin Java Runtimes**: Automatically downloads and provisions isolated Eclipse Temurin JREs (Java 8, 17, 21, and 25) with zero manual configuration.

### 🛡️ Universal uBlock Origin Lite Protection & Streaming Hub
- **CineJoy Streaming**: Dedicated streaming portal connecting directly to `cinejoy.pk` inside an isolated browsing session (`persist:edurip-streaming`).
- **Bundled uBlock Origin Lite (MV3)**: Pre-packaged unpacked Manifest V3 ad blocker installed across every embedded web session (Streaming, Browser Games, and Social Views).
- **Network Popunder & Hijack Prevention**: Active `session.webRequest` filters block aggressive redirects, video popunders, and tracker scripts, paired with a real-time blocked counter in the toolbar.

### 🚀 Zero-Admin Steam & Portable Utilities
- **User-Level Steam Installation**: Launches official `SteamSetup.exe` directly into `%LOCALAPPDATA%\EDU.RIP\apps\steam` using `__COMPAT_LAYER=RunAsInvoker` with verbatim arguments—completely bypassing UAC prompts and administrative elevation.
- **Built-in Portable Apps**: One-click download and launch for VLC Media Player, 7-Zip, and Notepad++.
- **Web Arcades**: Instant speed-dial access to Poki, CrazyGames, itch.io, and GamePix in a tabbed, isolated browser view.

### 🎨 Smoked Glass Design & Bilingual UI
- **Architectural Obsidian & Polar Ice Design**: Clean smoked glass visual language with custom folded prism branding, smooth transitions, and five hardware finishes (*Tungsten & Amber*, *Olive & Brass*, *Cobalt Deck*, *Signal Oxide*, and *Braun Aluminium*).
- **Two-Stage Boot Screen**: Fast startup diagnostic bar providing immediate feedback on portable storage and slower drives.
- **Full Bilingual Support**: Instant toggling between **English** and **Português (Portugal)**.

---

## 🌐 Showcase & Download Website

Alongside the application, a standalone website inspired by the dark technical aesthetics of `anticheat.ac` has been released:
- 60fps interactive HTML5 ASCII canvas with fluid particle streams and pointer wake ripples.
- Dynamic `ScanWord` laser-scrambling typography.
- In-browser Minecraft Offline UUID v3 calculator with real-time `mc-heads.net` avatar previews.
- Real high-resolution screenshot gallery with zoom lightbox.
- Direct distribution bridge serving `EDU.RIP-Portable-1.0.0.exe`.

---

## 📦 Asset Downloads & Verification

| Asset | Platform | Architecture | Size |
| :--- | :--- | :--- | :--- |
| **`EDU.RIP-Portable-1.0.0.exe`** | Windows 10 / 11 | x64 | ~271.8 MB |

### Checksum & Verification

- **SHA-256**: `65803a223332df7e35fab683e5e8f0eec17a79e12bac1d04a3cf49765308d405`

To verify the file integrity in PowerShell before running:

```powershell
(Get-FileHash -Algorithm SHA256 "EDU.RIP-Portable-1.0.0.exe").Hash -eq "65803a223332df7e35fab683e5e8f0eec17a79e12bac1d04a3cf49765308d405"
```
*(Should return `True`)*

---

## 💡 System Requirements & Notes

- **Operating System**: Windows 10 (1809+) or Windows 11 (64-bit).
- **Elevation**: None required (`asInvoker`). Runs cleanly under standard, non-administrator user accounts.
- **Data Location**: All downloads, caches, instances, and runtimes remain isolated inside `%LOCALAPPDATA%\EDU.RIP`. Simply delete that folder to completely wipe all local data.
