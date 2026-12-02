import { app, BrowserWindow, Tray, Menu, shell, clipboard, dialog, ipcMain, nativeImage, Notification } from 'electron';
import { fileURLToPath } from 'url';
import path, { dirname } from 'path';
import os from 'os';
import fs from 'fs';
import net from 'net';
import http from 'http';
import ZynDropServer from '../server/server.js';
import ZynDropWsServer from '../server/ws-server.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);
const assetPath = (...parts) => path.join(__dirname.replace('app.asar', 'app.asar.unpacked'), 'assets', ...parts);

const APP_NAME = 'ZynDrop';
const DEFAULT_PORT = Number(process.env.PORT) || 3000;

let mainWindow = null;
let tray = null;
let embeddedServer = null;
let activeUrl = `http://localhost:${DEFAULT_PORT}/`;
let activePort = DEFAULT_PORT;
let trayTipShown = false;

app.setAppUserModelId('com.praneethilluru.zyndrop');

const gotLock = app.requestSingleInstanceLock();
if (!gotLock) {
    app.quit();
    process.exit(0);
}

app.on('second-instance', () => {
    if (mainWindow) {
        if (mainWindow.isMinimized()) mainWindow.restore();
        mainWindow.show();
        mainWindow.focus();
    }
});

function getLocalIPv4() {
    const interfaces = os.networkInterfaces();
    for (const name of Object.keys(interfaces)) {
        for (const iface of interfaces[name] || []) {
            if (iface.family === 'IPv4' && !iface.internal) {
                return iface.address;
            }
        }
    }
    return '127.0.0.1';
}

function checkIsPortFree(port) {
    return new Promise(resolve => {
        const tester = net.createServer()
            .once('error', () => resolve(false))
            .once('listening', () => {
                tester.close(() => resolve(true));
            })
            .listen(port);
    });
}

function probeExistingZynDrop(port) {
    return new Promise(resolve => {
        const req = http.get({ host: '127.0.0.1', port, path: '/config', timeout: 1200 }, res => {
            let body = '';
            res.on('data', chunk => { body += chunk; });
            res.on('end', () => {
                try {
                    const parsed = JSON.parse(body);
                    resolve(res.statusCode === 200 && parsed && typeof parsed.signalingServer !== 'undefined');
                } catch {
                    resolve(false);
                }
            });
        });
        req.on('error', () => resolve(false));
        req.on('timeout', () => {
            req.destroy();
            resolve(false);
        });
    });
}

async function resolveServerAndUrl() {
    if (process.env.ZYNDROP_DESKTOP_URL) {
        activeUrl = process.env.ZYNDROP_DESKTOP_URL;
        return;
    }

    const freeDefault = await checkIsPortFree(DEFAULT_PORT);
    let chosenPort = DEFAULT_PORT;

    if (!freeDefault) {
        const existingZynDrop = await probeExistingZynDrop(DEFAULT_PORT);
        if (existingZynDrop) {
            activePort = DEFAULT_PORT;
            activeUrl = `http://localhost:${DEFAULT_PORT}/`;
            return;
        }
        // Pick an open ephemeral port if 3000 is held by something else
        chosenPort = await new Promise(resolve => {
            const probe = net.createServer().listen(0, () => {
                const { port } = probe.address();
                probe.close(() => resolve(port));
            });
        });
    }

    const conf = {
        debugMode: false,
        port: chosenPort,
        wsFallback: false,
        rtcConfig: {
            sdpSemantics: 'unified-plan',
            iceServers: [{ urls: 'stun:stun.l.google.com:19302' }]
        },
        signalingServer: false,
        ipv6Localize: false,
        rateLimit: false,
        buttons: {},
        autoStart: false,
        localhostOnly: false
    };

    const serverInstance = new ZynDropServer(conf);
    new ZynDropWsServer(serverInstance.server, conf);
    embeddedServer = serverInstance.server;
    activePort = chosenPort;
    activeUrl = `http://localhost:${chosenPort}/`;
}

function showOrFocusWindow() {
    if (!mainWindow) return;
    if (mainWindow.isMinimized()) mainWindow.restore();
    mainWindow.show();
    mainWindow.focus();
}

function createTray() {
    const trayPath = assetPath('tray-icon.png');
    const trayImg = nativeImage.createFromPath(trayPath);
    tray = new Tray(trayImg);
    tray.setToolTip(`${APP_NAME} — Zero-Login P2P Transfer`);

    const updateMenu = () => {
        const lanUrl = `http://${getLocalIPv4()}:${activePort}/`;
        const menu = Menu.buildFromTemplate([
            { label: `Open ${APP_NAME}`, click: () => showOrFocusWindow() },
            { label: `LAN URL: ${lanUrl}`, enabled: false },
            {
                label: 'Copy LAN Link for Other Devices',
                click: () => {
                    clipboard.writeText(lanUrl);
                    if (Notification.isSupported()) {
                        new Notification({
                            title: APP_NAME,
                            body: `Copied ${lanUrl} — open it on your phone or another PC.`
                        }).show();
                    }
                }
            },
            {
                label: 'Open Downloads Folder',
                click: () => shell.openPath(app.getPath('downloads'))
            },
            { type: 'separator' },
            {
                label: 'Reload Workspace',
                click: () => mainWindow?.webContents.reloadIgnoringCache()
            },
            {
                label: `Quit ${APP_NAME}`,
                click: () => {
                    app.isQuiting = true;
                    app.quit();
                }
            }
        ]);
        tray.setContextMenu(menu);
    };

    updateMenu();
    tray.on('click', () => {
        if (!mainWindow) return;
        if (mainWindow.isVisible()) {
            mainWindow.focus();
        } else {
            showOrFocusWindow();
        }
    });
    tray.on('right-click', updateMenu);
}

function createMainWindow() {
    const iconPath = assetPath('icon.ico');
    mainWindow = new BrowserWindow({
        width: 1280,
        height: 840,
        minWidth: 420,
        minHeight: 620,
        title: APP_NAME,
        icon: iconPath,
        backgroundColor: '#104bff',
        autoHideMenuBar: true,
        show: false,
        webPreferences: {
            preload: path.join(__dirname, 'preload.cjs'),
            contextIsolation: true,
            nodeIntegration: false,
            sandbox: false
        }
    });

    mainWindow.once('ready-to-show', () => {
        mainWindow.show();
    });

    mainWindow.on('close', event => {
        if (!app.isQuiting && tray) {
            event.preventDefault();
            mainWindow.hide();
            if (!trayTipShown && Notification.isSupported()) {
                trayTipShown = true;
                new Notification({
                    title: `${APP_NAME} running in background`,
                    body: 'Click the ZynDrop tray icon anytime to open or quit.'
                }).show();
            }
        }
    });

    mainWindow.webContents.setWindowOpenHandler(({ url }) => {
        if (url.startsWith('http://localhost:') || url.startsWith('http://127.0.0.1:')) {
            return { action: 'allow' };
        }
        shell.openExternal(url);
        return { action: 'deny' };
    });

    // Save incoming WebRTC downloads straight into Windows Downloads without overwriting existing files
    const getUniqueSavePath = (dir, rawName) => {
        const clean = path.basename(rawName || 'zyndrop-file');
        const ext = path.extname(clean);
        const stem = ext ? clean.slice(0, -ext.length) : clean;
        let candidate = path.join(dir, clean);
        let counter = 1;
        while (fs.existsSync(candidate)) {
            candidate = path.join(dir, `${stem} (${counter})${ext}`);
            counter++;
        }
        return candidate;
    };

    mainWindow.webContents.session.on('will-download', (_event, item) => {
        const downloadsDir = app.getPath('downloads');
        item.setSavePath(getUniqueSavePath(downloadsDir, item.getFilename()));

        item.on('updated', (_e, state) => {
            if (!mainWindow || mainWindow.isDestroyed()) return;
            const total = item.getTotalBytes();
            const received = item.getReceivedBytes();
            if (state === 'progressing' && total > 0) {
                mainWindow.setProgressBar(Math.min(1, received / total));
            }
        });

        item.once('done', (_e, state) => {
            if (!mainWindow || mainWindow.isDestroyed()) return;
            mainWindow.setProgressBar(-1);
            if (state === 'completed' && !mainWindow.isFocused()) {
                mainWindow.flashFrame(true);
            }
        });
    });

    mainWindow.webContents.session.setPermissionRequestHandler((_webContents, permission, callback) => {
        const allowed = ['clipboard-read', 'clipboard-sanitized-write', 'notifications', 'media'];
        callback(allowed.includes(permission));
    });

    mainWindow.loadURL(activeUrl);
}

ipcMain.handle('zyndrop:get-desktop-info', () => ({
    platform: process.platform,
    url: activeUrl,
    lanUrl: `http://${getLocalIPv4()}:${activePort}/`,
    downloadsDir: app.getPath('downloads')
}));

ipcMain.handle('zyndrop:open-downloads', () => shell.openPath(app.getPath('downloads')));

app.whenReady().then(async () => {
    try {
        await resolveServerAndUrl();
        createTray();
        createMainWindow();
        if (process.env.ZYNDROP_SMOKE_TEST === '1' && mainWindow) {
            mainWindow.webContents.once('did-finish-load', async () => {
                try {
                    const info = await mainWindow.webContents.executeJavaScript('({ title: document.title, hasBridge: !!(window.zynDropDesktop && window.zynDropDesktop.isDesktop), peers: !!document.querySelector("x-peers"), folderBtn: !!document.getElementById("studio-folder-btn") })');
                    console.log('ELECTRON_SMOKE_OK', JSON.stringify({ ...info, activeUrl, hasTray: !!tray }));
                    app.isQuiting = true;
                    app.quit();
                } catch (err) {
                    console.error('ELECTRON_SMOKE_ERR', err);
                    app.exit(1);
                }
            });
        }
    } catch (err) {
        dialog.showErrorBox(`${APP_NAME} Startup Error`, String(err && err.stack ? err.stack : err));
        app.quit();
    }
});

app.on('before-quit', () => {
    app.isQuiting = true;
    if (embeddedServer) {
        try {
            embeddedServer.close();
        } catch {
            // ignore close errors on shutdown
        }
        embeddedServer = null;
    }
});

app.on('window-all-closed', () => {
    if (process.platform !== 'darwin' && !tray) {
        app.quit();
    }
});
