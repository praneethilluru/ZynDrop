<div align="center">
  <a href="https://github.com/praneethilluru/ZynDrop">
    <img src="public/images/android-chrome-512x512.png" alt="ZynDrop Logo" width="140" height="140">
  </a>

  # ZynDrop

  <p>
    <strong>Zero-login encrypted peer-to-peer WebRTC file, folder, and code transfer workspace.</strong>
    <br>
    Engineered by <strong>Praneeth Reddy Illuru</strong>
    <br><br>
    <a href="https://github.com/praneethilluru/ZynDrop/issues">Report a bug</a>
    &bull;
    <a href="https://github.com/praneethilluru/ZynDrop/issues">Request a feature</a>
  </p>
</div>

## Features

- **Zero-Cloud WebRTC Transfers:** Direct peer-to-peer encrypted (`DTLS/E2EE`) file, folder (ZIP streaming), and text/code transfers with zero cloud storage and zero login.
- **Automatic Local Peer Discovery:** Instantly discovers devices on the same local network.
- **Persistent Device Pairing:** Pair devices permanently via 6-digit code or instant client-side SVG QR code.
- **Temporary Public Rooms:** Join 5-letter public rooms or scan QR codes to connect across networks.
- **Syntax-Highlighted Code & Snippet Drop:** Send plain text, links, or syntax-highlighted code snippets (`Python`, `TypeScript`, `JavaScript`, `JSON`, `Bash`, etc.) with one-click copy.
- **Live WebRTC Transfer Telemetry:** Real-time transfer speed (`MB/s`), transferred/total size, and connection path (`Direct P2P` vs `TURN Relay`).
- **Blueprint Architectural UI:** Light (`#F8FAFC`) and Dark (`#0B1120`) technical drafting grid themes with responsive PWA support.

## Quick Start

```bash
npm install
node index.js
```

Open `http://localhost:3000` in two browser tabs or devices on the same network.

## Built With

- Vanilla HTML5 / ES6 JavaScript / CSS3
- [WebRTC](https://webrtc.org/) DataChannel & WebSockets (`ws`)
- [Node.js](https://nodejs.org/) & [Express](https://expressjs.com/)
- Progressive Web App (PWA) & IndexedDB API
- [zip.js](https://gildas-lormeau.github.io/zip.js/) & client-side SVG QR generation

## Documentation

- [FAQ](docs/faq.md)
- [Self-Hosting Guide](docs/host-your-own.md)
- [Technical Documentation](docs/technical-documentation.md)

## License

ISC &mdash; ZynDrop &copy; 2026 Praneeth Reddy Illuru ([github.com/praneethilluru/ZynDrop](https://github.com/praneethilluru/ZynDrop))
