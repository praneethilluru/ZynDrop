<div align="center">
  <a href="https://github.com/praneethilluru/ZynDrop">
    <img src="public/images/logo_blue_512x512.png" alt="ZynDrop Logo" width="128" height="128">
  </a>

  <h1>ZynDrop</h1>

  <p>
    <strong>Zero-login, encrypted peer-to-peer WebRTC file, folder, and code transfer workspace — for browsers &amp; Windows desktop.</strong>
  </p>

  <p>
    Engineered by <a href="https://github.com/praneethilluru">Praneeth Reddy Illuru</a>
    &nbsp;&bull;&nbsp;
    <a href="docs/faq.md">FAQ</a>
    &nbsp;&bull;&nbsp;
    <a href="docs/host-your-own.md">Self-Hosting</a>
    &nbsp;&bull;&nbsp;
    <a href="https://github.com/praneethilluru/ZynDrop/releases">Windows Downloads</a>
    &nbsp;&bull;&nbsp;
    <a href="https://github.com/praneethilluru/ZynDrop/issues">Report an Issue</a>
  </p>
</div>

---

## Overview

**ZynDrop** is a high-speed, zero-cloud file, folder, and code snippet transfer platform built on WebRTC DataChannels (`DTLS 1.2+` end-to-end encrypted). Your browser or Windows desktop discovers nearby devices on the same network automatically, or links across networks via 6-digit pairing codes, temporary 5-letter public rooms, and instant client-side SVG QR codes.

All transfers flow directly device-to-device — files are never uploaded to or stored on any intermediate server.

---

## Key Features

### Transfers & Large-File Streaming
- **5 GB+ Automatic Large-File Splitting (`512 MB` / `150 MB` iOS):** Files larger than `512 MB` (`150 MB` on iOS Safari) are sliced cleanly using zero-copy `file.slice()` and streamed sequentially part by part without crashing browser memory.
- **Direct Stream to Disk (Chrome / Edge Desktop):** Pick a destination once and stream multi-gigabyte transfers straight to a single intact file on disk via `FileSystemWritableFileStream` with minimal RAM overhead.
- **In-Browser Part Merger (`Merge .part Files`):** Combine downloaded `.part001`, `.part002`, ... slices back into a single file directly inside the Quick Drop panel.
- **High-Speed `8 MB` SCTP Pipeline:** `FileChunker` reads `8 MB` partitions and streams `64 KB` SCTP chunks with `bufferedAmount` flow-control backpressure to saturate LAN Wi-Fi and gigabit Ethernet links.
- **Recursive Folder Drop & `Send to All Peers`:** Drop nested directories or select a folder to preserve relative paths as a streamed ZIP, or broadcast staged files/text to all discovered peers at once.

### Developer & Collaboration Tools
- **Syntax-Highlighted Code & Snippet Drop:** Right-click (or long-press on mobile) any peer node to toggle between **Plain Text / Link** and **Code Snippet** (`TypeScript`, `Python`, `JavaScript`, `JSON`, `Bash`, `HTML/CSS`, `SQL`, etc.) with one-click copy on receipt.
- **Instant Clipboard `Paste Drop`:** Stage screenshots or copied text directly from your clipboard into the studio.
- **Live WebRTC Telemetry Pill & DTLS E2EE Hash:** Shows live speed (`MB/s`), transferred vs. total bytes, multi-part progress (`Part X/Y`), connection path (`Direct P2P` vs. `TURN Relay` / `WS Relay`), and an 8-digit copyable DTLS verification fingerprint.
- **Session Recent Activity Feed:** Tracks sent and received files and code snippets across your current session.

### Blueprint Studio UI & Windows Desktop App
- **Blueprint Website Architecture:** Crisp off-white (`#F8FAFC`), deep navy (`#0B1120`), and cobalt (`#104BFF`) mix themes with a single-click Light / Dark / Mix cycler, interactive Field Notes popover (`#studio-folder-btn`), and collapsible studio folders.
- **Cross-Network Rooms & Client-Side SVG QR:** Generate zero-API inline SVG QR codes for 6-digit permanent device pairing and 5-character public rooms.
- **Windows Desktop Application (`Electron`):** Embedded local ZynDrop server, Windows System Tray with one-click LAN link sharing, native Windows taskbar download progress (`setProgressBar`), collision-safe direct Downloads saving, and `.exe` portable/installer packaging.

---

## Quick Start

### 1. Run the Web App (`Node.js`)

```bash
npm install
npm start
```

Open `http://localhost:3000` in two browser tabs or devices on the same network.

### 2. Run or Build the Windows Desktop App

```bash
# Launch the ZynDrop Windows desktop app directly
npm run desktop

# Package portable (.exe) and NSIS Setup installer into dist-desktop/
npm run desktop:build
```

> **Note:** Prebuilt Windows executables (`ZynDrop <version>.exe` portable and `ZynDrop Setup <version>.exe` installer) can be published directly under [GitHub Releases](https://github.com/praneethilluru/ZynDrop/releases).

### 3. Docker Self-Hosting

```bash
docker compose up -d
```

See [docs/host-your-own.md](docs/host-your-own.md) for reverse-proxy HTTPS setup, TURN relay (`coturn`) configuration, and WebSocket fallback flags.

---

## Project Structure

```text
ZynDrop/
├── index.js                 # Server entrypoint
├── package.json             # Web + Electron desktop scripts & build config
├── server/                  # Express static server & WebSocket signaling peer mesh
├── public/
│   ├── index.html           # Blueprint landing page & ZynDrop Peer Radar Studio
│   ├── manifest.json        # PWA & Android Web Share Target manifest
│   ├── service-worker.js    # Offline shell cache
│   ├── styles/              # Light, Dark & Mix Blueprint stylesheets
│   ├── scripts/             # WebRTC DataChannel, FileChunker/Digester, QR, Zip & UI
│   └── images/              # ZynDrop vector & PNG brand icons
├── desktop/
│   ├── main.js              # Electron main process, tray, embedded server & taskbar progress
│   ├── preload.cjs          # Context-isolated desktop IPC bridge
│   └── assets/              # Multi-resolution Windows .ico & tray icons
└── docs/                    # Architecture, FAQ & self-hosting guides
```

---

## Tech Stack

- **Frontend:** Vanilla ES6+ JavaScript, CSS Grid / Custom Properties, HTML5
- **P2P Transport:** WebRTC DataChannels (`RTCDataChannel` + DTLS/SCTP), WebSockets (`ws`) signaling
- **Backend:** Node.js & Express (`express`, `express-rate-limit`, `ua-parser-js`, `unique-names-generator`)
- **Desktop:** Electron & `electron-builder` (Windows x64 Portable + NSIS Installer)
- **Bundled Browser Utilities:** `zip.js` (folder ZIP streaming), client-side SVG `qr-code.min.js`, `heic2any`, `no-sleep`

---

## Documentation

- [Frequently Asked Questions](docs/faq.md)
- [Self-Hosting & coturn Guide](docs/host-your-own.md)
- [Technical Documentation](docs/technical-documentation.md)
- [ZynDrop CLI](zyndrop-cli/README.md)

---

## License

GPL-v3.0 License &mdash; ZynDrop &copy; 2026 **Praneeth Reddy Illuru** ([github.com/praneethilluru/ZynDrop](https://github.com/praneethilluru/ZynDrop))
