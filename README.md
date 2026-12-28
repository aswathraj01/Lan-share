# LanShare

> Share files directly between computers on your local network, without a cloud upload.

![Platform](https://img.shields.io/badge/platform-Windows-2563eb) ![Desktop](https://img.shields.io/badge/desktop-Electron-47848f) ![UI](https://img.shields.io/badge/UI-React%20%2B%20Vite-61dafb)

## ✨ What it does

- Discover nearby LanShare instances with multicast DNS (mDNS).
- Choose a file or drag it onto the desktop interface, then select a peer and send it.
- Transfer files using HTTP multipart streams instead of loading the entire file into memory.
- Save incoming files in `Downloads/LanShare`, with a unique suffix to prevent accidental overwrites.

## 🚀 Run from source

**Requirements:** Windows for the desktop target, Git, and Node.js 24 LTS (includes npm).

```powershell
git clone https://github.com/aswathraj01/Lan-share.git
cd Lan-share
npm ci
npm start
```

Open LanShare on both computers on the same trusted local network. Select a discovered peer, choose the file, and send it. If discovery fails, check that both computers are on the same subnet and that local firewalls permit the application and mDNS; guest Wi-Fi may isolate clients.

### Build and checks

| Command | Purpose |
| --- | --- |
| `npm ci` | Install the locked dependency versions |
| `npm run build` | Build the React interface |
| `npm run lint` | Run Oxlint |
| `node --test tests/server-startup.test.cjs` | Exercise initialization with mocked network and desktop host |
| `npm run dist` | Build the desktop distribution using electron-builder |

On Windows, the portable executable is configured as `build-electron/LanShare.exe`. A published portable release is not required for source development. `run.ps1` requires a matching executable on GitHub Releases: check [releases](https://github.com/aswathraj01/Lan-share/releases) before using it, and inspect any script before running it. Do not execute remote PowerShell directly.

## 🧩 Architecture

```text
React / Vite interface
        │ Electron IPC (preload)
        ▼
Electron main process
        ├── mDNS peer discovery
        └── Express + Multer / HTTP file transport
```

- `src/` — interface and transfer progress
- `electron/main.cjs` — desktop window and file selection
- `electron/preload.cjs` — context-isolated bridge
- `electron/server.cjs` — peer discovery, incoming file storage and outbound streams
- `run.ps1` — optional portable Windows launcher

## 🔒 Network safety

This prototype is designed for a trusted private LAN. Transfers are currently plain HTTP and there is no peer authentication, encryption, or recipient approval prompt. Do not expose the listening port to the internet or an untrusted network, and do not use it for confidential files. Incoming files are accepted automatically; review files before opening them.

## 🧪 Verification and limitations

The reproducible dependency installation and frontend build can be checked without starting a transfer. A real two-computer Windows transfer, firewall behavior and production installer must be verified separately before relying on the application.
