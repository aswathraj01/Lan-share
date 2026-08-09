# LanShare

A high-speed, local network file-sharing Windows application with a premium glassmorphism UI. Share files directly from PC to PC seamlessly, without needing to know IP addresses.

## Features

- **Blazing Fast Transfers:** Uses direct HTTP multipart streams over your local network. Speed is only limited by your router's bandwidth.
- **Zero Configuration:** Uses mDNS (Multicast DNS) to automatically discover other devices running LanShare on your network.
- **Modern UI:** Built with React, Vite, and Framer Motion for a smooth, dark-mode glassmorphic desktop experience.
- **Drag & Drop:** Simply drop a file into the window to send it instantly.

## Quick Start (PowerShell One-Liner)

You can launch LanShare instantly on any Windows PC without installation! Open PowerShell and run:

```powershell
irm https://raw.githubusercontent.com/aswathraj01/Lan-share/main/run.ps1 | iex
```

*(This bootstrapper downloads the portable `.exe` into your temporary folder and launches it.)*

### Pass a file directly:

If you have the bootstrapper script downloaded locally (`run.ps1`), you can pass a file directly to the app from the terminal:

```powershell
.\run.ps1 "C:\Path\To\Your\File.mp4"
```

## Development Setup

If you want to build or modify the app yourself:

1. Clone this repository:
   ```bash
   git clone https://github.com/aswathraj01/Lan-share.git
   cd Lan-share
   ```

2. Install dependencies:
   ```bash
   npm install
   ```

3. Run the development server:
   ```bash
   npm start
   ```

4. Build the portable executable:
   ```bash
   npm run dist
   ```

## Architecture
- **Frontend:** React + Vite + TailwindCSS / Vanilla CSS
- **Backend/Desktop:** Electron + Node.js (Express server for file receiving)
- **Discovery:** `multicast-dns` for local network peer discovery
