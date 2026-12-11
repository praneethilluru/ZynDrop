class ServerConnection {

    constructor() {
        Events.on('pagehide', _ => this._disconnect());
        Events.on(window.visibilityChangeEvent, _ => this._onVisibilityChange());

        if (navigator.connection) {
            navigator.connection.addEventListener('change', _ => this._reconnect());
        }

        Events.on('room-secrets', e => this.send({ type: 'room-secrets', roomSecrets: e.detail }));
        Events.on('join-ip-room', _ => this.send({ type: 'join-ip-room'}));
        Events.on('room-secrets-deleted', e => this.send({ type: 'room-secrets-deleted', roomSecrets: e.detail}));
        Events.on('regenerate-room-secret', e => this.send({ type: 'regenerate-room-secret', roomSecret: e.detail}));
        Events.on('pair-device-initiate', _ => this._onPairDeviceInitiate());
        Events.on('pair-device-join', e => this._onPairDeviceJoin(e.detail));
        Events.on('pair-device-cancel', _ => this.send({ type: 'pair-device-cancel' }));

        Events.on('create-public-room', _ => this._onCreatePublicRoom());
        Events.on('join-public-room', e => this._onJoinPublicRoom(e.detail.roomId, e.detail.createIfInvalid));
        Events.on('leave-public-room', _ => this._onLeavePublicRoom());

        Events.on('offline', _ => clearTimeout(this._reconnectTimer));
        Events.on('online', _ => this._connect());

        this._getConfig().then(() => this._connect());
    }

    _getConfig() {
        console.log("Loading config...")
        return new Promise((resolve, reject) => {
            let xhr = new XMLHttpRequest();
            xhr.addEventListener("load", () => {
                if (xhr.status === 200) {
                    // Config received
                    let config = JSON.parse(xhr.responseText);
                    console.log("Config loaded:", config)
                    this._config = config;
                    Events.fire('config', config);
                    resolve()
                } else if (xhr.status < 200 || xhr.status >= 300) {
                    retry(xhr);
                }
            })

            xhr.addEventListener("error", _ => {
                retry(xhr);
            });

            function retry(request) {
                setTimeout(function () {
                    openAndSend(request)
                }, 1000)
            }

            function openAndSend() {
                xhr.open('GET', 'config');
                xhr.send();
            }

            openAndSend(xhr);
        })
    }

    _setWsConfig(wsConfig) {
        this._wsConfig = wsConfig;
        Events.fire('ws-config', wsConfig);
    }

    _connect() {
        clearTimeout(this._reconnectTimer);
        if (this._isConnected() || this._isConnecting() || this._isOffline()) return;
        if (this._isReconnect) {
            Events.fire('notify-user', {
                message: Localization.getTranslation("notifications.connecting"),
                persistent: true
            });
        }
        const ws = new WebSocket(this._endpoint());
        ws.binaryType = 'arraybuffer';
        ws.onopen = _ => this._onOpen();
        ws.onmessage = e => this._onMessage(e.data);
        ws.onclose = _ => this._onDisconnect();
        ws.onerror = e => this._onError(e);
        this._socket = ws;
    }

    _onOpen() {
        console.log('WS: server connected');
        Events.fire('ws-connected');
        if (this._isReconnect) Events.fire('notify-user', Localization.getTranslation("notifications.connected"));
    }

    _onPairDeviceInitiate() {
        if (!this._isConnected()) {
            Events.fire('notify-user', Localization.getTranslation("notifications.online-requirement-pairing"));
            return;
        }
        this.send({ type: 'pair-device-initiate' });
    }

    _onPairDeviceJoin(pairKey) {
        if (!this._isConnected()) {
            setTimeout(() => this._onPairDeviceJoin(pairKey), 1000);
            return;
        }
        this.send({ type: 'pair-device-join', pairKey: pairKey });
    }

    _onCreatePublicRoom() {
        if (!this._isConnected()) {
            Events.fire('notify-user', Localization.getTranslation("notifications.online-requirement-public-room"));
            return;
        }
        this.send({ type: 'create-public-room' });
    }

    _onJoinPublicRoom(roomId, createIfInvalid) {
        if (!this._isConnected()) {
            setTimeout(() => this._onJoinPublicRoom(roomId), 1000);
            return;
        }
        this.send({ type: 'join-public-room', publicRoomId: roomId, createIfInvalid: createIfInvalid });
    }

    _onLeavePublicRoom() {
        if (!this._isConnected()) {
            setTimeout(() => this._onLeavePublicRoom(), 1000);
            return;
        }
        this.send({ type: 'leave-public-room' });
    }

    _onMessage(msg) {
        msg = JSON.parse(msg);
        if (msg.type !== 'ping') console.log('WS receive:', msg);
        switch (msg.type) {
            case 'ws-config':
                this._setWsConfig(msg.wsConfig);
                break;
            case 'peers':
                this._onPeers(msg);
                break;
            case 'peer-joined':
                Events.fire('peer-joined', msg);
                break;
            case 'peer-left':
                Events.fire('peer-left', msg);
                break;
            case 'signal':
                Events.fire('signal', msg);
                break;
            case 'ping':
                this.send({ type: 'pong' });
                break;
            case 'display-name':
                this._onDisplayName(msg);
                break;
            case 'pair-device-initiated':
                Events.fire('pair-device-initiated', msg);
                break;
            case 'pair-device-joined':
                Events.fire('pair-device-joined', msg);
                break;
            case 'pair-device-join-key-invalid':
                Events.fire('pair-device-join-key-invalid');
                break;
            case 'pair-device-canceled':
                Events.fire('pair-device-canceled', msg.pairKey);
                break;
            case 'join-key-rate-limit':
                Events.fire('notify-user', Localization.getTranslation("notifications.rate-limit-join-key"));
                break;
            case 'secret-room-deleted':
                Events.fire('secret-room-deleted', msg.roomSecret);
                break;
            case 'room-secret-regenerated':
                Events.fire('room-secret-regenerated', msg);
                break;
            case 'public-room-id-invalid':
                Events.fire('public-room-id-invalid', msg.publicRoomId);
                break;
            case 'public-room-created':
                Events.fire('public-room-created', msg.roomId);
                break;
            case 'public-room-left':
                Events.fire('public-room-left');
                break;
            case 'request':
            case 'header':
            case 'partition':
            case 'partition-received':
            case 'progress':
            case 'files-transfer-response':
            case 'file-transfer-complete':
            case 'message-transfer-complete':
            case 'text':
            case 'display-name-changed':
            case 'ws-chunk':
                // ws-fallback
                if (this._wsConfig.wsFallback) {
                    Events.fire('ws-relay', JSON.stringify(msg));
                }
                else {
                    console.log("WS receive: message type is for websocket fallback only but websocket fallback is not activated on this instance.")
                }
                break;
            default:
                console.error('WS receive: unknown message type', msg);
        }
    }

    send(msg) {
        if (!this._isConnected()) return;
        if (msg.type !== 'pong') console.log("WS send:", msg)
        this._socket.send(JSON.stringify(msg));
    }

    _onPeers(msg) {
        Events.fire('peers', msg);
    }

    _onDisplayName(msg) {
        // Add peerId and peerIdHash to sessionStorage to authenticate as the same device on page reload
        sessionStorage.setItem('peer_id', msg.peerId);
        sessionStorage.setItem('peer_id_hash', msg.peerIdHash);

        // Add peerId to localStorage to mark it for other ZynDrop tabs on the same browser
        BrowserTabsConnector
            .addPeerIdToLocalStorage()
            .then(peerId => {
                if (!peerId) return;
                console.log("successfully added peerId to localStorage");

                // Only now join rooms
                Events.fire('join-ip-room');
                PersistentStorage.getAllRoomSecrets()
                    .then(roomSecrets => {
                        Events.fire('room-secrets', roomSecrets);
                    });
            });

        Events.fire('display-name', msg);
    }

    _endpoint() {
        const protocol = location.protocol.startsWith('https') ? 'wss' : 'ws';
        // Check whether the instance specifies another signaling server otherwise use the current instance for signaling
        let wsServerDomain = this._config.signalingServer
            ? this._config.signalingServer
            : location.host + location.pathname;

        let wsUrl = new URL(protocol + '://' + wsServerDomain + 'server');

        wsUrl.searchParams.append('webrtc_supported', window.isRtcSupported ? 'true' : 'false');

        const peerId = sessionStorage.getItem('peer_id');
        const peerIdHash = sessionStorage.getItem('peer_id_hash');
        if (peerId && peerIdHash) {
            wsUrl.searchParams.append('peer_id', peerId);
            wsUrl.searchParams.append('peer_id_hash', peerIdHash);
        }

        return wsUrl.toString();
    }

    _disconnect() {
        this.send({ type: 'disconnect' });

        const peerId = sessionStorage.getItem('peer_id');
        BrowserTabsConnector
            .removePeerIdFromLocalStorage(peerId)
            .then(_ => {
                console.log("successfully removed peerId from localStorage");
            });

        if (!this._socket) return;

        this._socket.onclose = null;
        this._socket.close();
        this._socket = null;
        Events.fire('ws-disconnected');
        this._isReconnect = true;
    }

    _onDisconnect() {
        console.log('WS: server disconnected');
        setTimeout(() => {
            this._isReconnect = true;
            Events.fire('ws-disconnected');
            this._reconnectTimer = setTimeout(() => this._connect(), 1000);
        }, 100); //delay for 100ms to prevent flickering on page reload
    }

    _onVisibilityChange() {
        if (window.hiddenProperty) return;
        this._connect();
    }

    _isConnected() {
        return this._socket && this._socket.readyState === this._socket.OPEN;
    }

    _isConnecting() {
        return this._socket && this._socket.readyState === this._socket.CONNECTING;
    }

    _isOffline() {
        return !navigator.onLine;
    }

    _onError(e) {
        console.error(e);
    }

    _reconnect() {
        this._disconnect();
        this._connect();
    }
}

class Peer {

    static SPLIT_PART_SIZE_DEFAULT = 512 * 1024 * 1024; // 512 MB safe browser assembly slice
    static SPLIT_PART_SIZE_IOS = 150 * 1024 * 1024; // 150 MB safe slice for iOS Safari

    constructor(serverConnection, isCaller, peerId, roomType, roomId) {
        this._server = serverConnection;
        this._isCaller = isCaller;
        this._peerId = peerId;

        this._roomIds = {};
        this._updateRoomIds(roomType, roomId);

        this._filesQueue = [];
        this._pendingBatches = [];
        this._acceptedSplitIds = {};
        this._splitDiskWriters = {};
        this._singleDiskWriter = null;
        this._busy = false;

        // evaluate auto accept
        this._evaluateAutoAccept();
    }

    sendJSON(message) {
        this._send(JSON.stringify(message));
    }

    // Is overwritten in expanding classes
    _send(message) {}

    sendDisplayName(displayName) {
        this.sendJSON({type: 'display-name-changed', displayName: displayName});
    }

    _isSameBrowser() {
        return BrowserTabsConnector.peerIsSameBrowser(this._peerId);
    }

    _isPaired() {
        return !!this._roomIds['secret'];
    }

    _getPairSecret() {
        return this._roomIds['secret'];
    }

    _regenerationOfPairSecretNeeded() {
        return this._getPairSecret() && this._getPairSecret().length !== 256
    }

    _getRoomTypes() {
        return Object.keys(this._roomIds);
    }

    _updateRoomIds(roomType, roomId) {
        const roomTypeIsSecret = roomType === "secret";
        const roomIdIsNotPairSecret = this._getPairSecret() !== roomId;

        // if peer is another browser tab, peer is not identifiable with roomSecret as browser tabs share all roomSecrets
        // -> do not delete duplicates and do not regenerate room secrets
        if (!this._isSameBrowser()
            && roomTypeIsSecret
            && this._isPaired()
            && roomIdIsNotPairSecret) {
            // multiple roomSecrets with same peer -> delete old roomSecret
            PersistentStorage
                .deleteRoomSecret(this._getPairSecret())
                .then(deletedRoomSecret => {
                    if (deletedRoomSecret) console.log("Successfully deleted duplicate room secret with same peer: ", deletedRoomSecret);
                });
        }

        this._roomIds[roomType] = roomId;

        if (!this._isSameBrowser()
            &&  roomTypeIsSecret
            &&  this._isPaired()
            &&  this._regenerationOfPairSecretNeeded()
            &&  this._isCaller) {
            // increase security by initiating the increase of the roomSecret length
            // from 64 chars (<v1.7.0) to 256 chars (v1.7.0+)
            console.log('RoomSecret is regenerated to increase security')
            Events.fire('regenerate-room-secret', this._getPairSecret());
        }
    }

    _removeRoomType(roomType) {
        delete this._roomIds[roomType];

        Events.fire('room-type-removed', {
            peerId: this._peerId,
            roomType: roomType
        });
    }

    _evaluateAutoAccept() {
        if (!this._isPaired()) {
            this._setAutoAccept(false);
            return;
        }

        PersistentStorage
            .getRoomSecretEntry(this._getPairSecret())
            .then(roomSecretEntry => {
                const autoAccept = roomSecretEntry
                    ? roomSecretEntry.entry.auto_accept
                    : false;
                this._setAutoAccept(autoAccept);
            })
            .catch(_ => {
                this._setAutoAccept(false);
            });
    }

    _setAutoAccept(autoAccept) {
        this._autoAccept = !this._isSameBrowser()
            ? autoAccept
            : false;
    }

    _getSplitPartSize(overrideSize = null) {
        if (Number.isFinite(overrideSize) && overrideSize > 0) return overrideSize;
        if (typeof window !== 'undefined' && Number.isFinite(window.ZYNDROP_SPLIT_THRESHOLD_BYTES) && window.ZYNDROP_SPLIT_THRESHOLD_BYTES > 0) {
            return window.ZYNDROP_SPLIT_THRESHOLD_BYTES;
        }
        return this._peerOS === 'iOS' ? Peer.SPLIT_PART_SIZE_IOS : Peer.SPLIT_PART_SIZE_DEFAULT;
    }

    _buildTransferBatches(files, maxPartSize) {
        const batches = [];
        let normalGroup = [];
        const flushNormal = () => {
            if (normalGroup.length) {
                batches.push({ files: normalGroup, splitMeta: null });
                normalGroup = [];
            }
        };

        for (let i = 0; i < files.length; i++) {
            const file = files[i];
            if (file.size <= maxPartSize) {
                normalGroup.push(file);
                continue;
            }
            flushNormal();
            const totalParts = Math.ceil(file.size / maxPartSize);
            const padLen = Math.max(3, String(totalParts).length);
            const splitId = `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
            const relPath = file._relativePath || file.webkitRelativePath || '';
            for (let partIdx = 0; partIdx < totalParts; partIdx++) {
                const start = partIdx * maxPartSize;
                const end = Math.min(start + maxPartSize, file.size);
                const partNumber = partIdx + 1;
                const partName = `${file.name}.part${String(partNumber).padStart(padLen, '0')}`;
                const partSlice = {
                    name: partName,
                    size: end - start,
                    type: file.type || 'application/octet-stream',
                    lastModified: file.lastModified || Date.now(),
                    _relativePath: relPath && relPath !== file.name ? `${relPath}.part${String(partNumber).padStart(padLen, '0')}` : '',
                    slice: (s = 0, e = (end - start)) => {
                        const cs = Math.max(0, Math.min(s, end - start));
                        const ce = Math.max(cs, Math.min(e, end - start));
                        return file.slice(start + cs, start + ce);
                    }
                };
                batches.push({
                    files: [partSlice],
                    splitMeta: {
                        splitId,
                        partIndex: partNumber,
                        totalParts,
                        originalName: file.name,
                        originalSize: file.size,
                        originalMime: file.type || 'application/octet-stream',
                        partSize: maxPartSize,
                        offsetStart: start,
                        relativePath: relPath && relPath !== file.name ? relPath : undefined
                    }
                });
            }
        }
        flushNormal();
        return batches;
    }

    async requestFileTransfer(files, maxPartSizeOverride = null) {
        if (!files || !files.length) return;
        this._lastRequestedOriginalFiles = files;
        const maxPartSize = this._getSplitPartSize(maxPartSizeOverride);
        const batches = this._buildTransferBatches(files, maxPartSize);
        this._pendingBatches.push(...batches);

        if (!this._busy && !this._filesRequested && !this._filesQueue.length) {
            await this._dispatchNextBatch();
        }
    }

    async _dispatchNextBatch() {
        if (!this._pendingBatches.length) return;
        const batch = this._pendingBatches.shift();
        const files = batch.files;
        const splitMeta = batch.splitMeta;

        const isContinuation = !!(splitMeta && splitMeta.partIndex > 1);
        let header = [];
        let totalSize = 0;
        let imagesOnly = true;
        for (let i = 0; i < files.length; i++) {
            if (!isContinuation) {
                Events.fire('set-progress', { peerId: this._peerId, progress: 0.8 * i / files.length, status: 'prepare' });
            }
            const relPath = files[i]._relativePath || files[i].webkitRelativePath || '';
            header.push({
                name: files[i].name,
                relativePath: relPath && relPath !== files[i].name ? relPath : undefined,
                mime: files[i].type,
                size: files[i].size
            });
            totalSize += files[i].size;
            if (!files[i].type || files[i].type.split('/')[0] !== 'image') imagesOnly = false;
        }

        if (!isContinuation) {
            Events.fire('set-progress', { peerId: this._peerId, progress: 0.8, status: 'prepare' });
        }

        let dataUrl = '';
        if (!splitMeta && files[0].type && files[0].type.split('/')[0] === 'image') {
            try {
                dataUrl = await getThumbnailAsDataUrl(files[0], 400, null, 0.9);
            } catch (e) {
                console.error(e);
            }
        }

        if (!isContinuation) {
            Events.fire('set-progress', { peerId: this._peerId, progress: 1, status: 'prepare' });
        }

        this._filesRequested = files;
        this._activeOutgoingSplitMeta = splitMeta;
        if (!splitMeta || splitMeta.partIndex === 1) {
            this._outgoingSplitStartTime = splitMeta ? performance.now() : null;
        }
        this._outgoingTotalSize = totalSize;
        this._outgoingHeaderSummary = header;

        this.sendJSON({
            type: 'request',
            header: header,
            totalSize: totalSize,
            imagesOnly: imagesOnly,
            thumbnailDataUrl: dataUrl,
            splitMeta: splitMeta || undefined
        });
        if (!isContinuation) {
            Events.fire('set-progress', { peerId: this._peerId, progress: 0, status: 'wait' });
        }
    }

    async sendFiles() {
        for (let i = 0; i < this._filesRequested.length; i++) {
            this._filesQueue.push(this._filesRequested[i]);
        }
        this._filesRequested = null;
        this._transferStartTime = performance.now();
        this._lastTelemetryUpdate = 0;
        if (!this._activeOutgoingSplitMeta || this._activeOutgoingSplitMeta.partIndex === 1) {
            this._speedSampleTime = 0;
            this._speedSampleBytes = 0;
            this._smoothedSpeedBps = 0;
        }
        this._refreshConnectionType();
        if (this._busy) return;
        this._dequeueFile();
    }

    _refreshConnectionType() {
        if (typeof this._detectConnectionType === 'function') {
            this._detectConnectionType();
        }
    }

    _dequeueFile() {
        this._busy = true;
        const file = this._filesQueue.shift();
        this._sendFile(file);
    }

    async _sendFile(file) {
        this.sendJSON({
            type: 'header',
            size: file.size,
            name: file.name,
            mime: file.type
        });
        const hasBackpressure = typeof this._waitForBuffer === 'function';
        const chunkSize = typeof this._getOptimalChunkSize === 'function' ? this._getOptimalChunkSize() : 131072;
        this._chunker = new FileChunker(file,
            chunk => this._send(chunk),
            offset => this._onPartitionEnd(offset),
            hasBackpressure ? () => this._waitForBuffer() : null,
            {
                chunkSize: chunkSize,
                firstPartitionSize: hasBackpressure ? 4 * 1024 * 1024 : 8 * 1024 * 1024,
                maxPartitionSize: 16 * 1024 * 1024,
                streamContinuously: hasBackpressure
            });
        this._chunker.nextPartition();
    }

    _onPartitionEnd(offset) {
        this.sendJSON({ type: 'partition', offset: offset });
    }

    _onReceivedPartitionEnd(offset) {
        this.sendJSON({ type: 'partition-received', offset: offset });
    }

    _sendNextPartition() {
        if (!this._chunker || this._chunker.isFileEnd()) return;
        this._chunker.nextPartition();
    }

    _sendProgress(progress, transferredBytes = 0, totalBytes = 0) {
        this.sendJSON({ type: 'progress', progress: progress, transferredBytes: transferredBytes, totalBytes: totalBytes });
    }

    _onMessage(message) {
        if (typeof message !== 'string') {
            this._onChunkReceived(message);
            return;
        }
        const messageJSON = JSON.parse(message);
        switch (messageJSON.type) {
            case 'request':
                this._onFilesTransferRequest(messageJSON);
                break;
            case 'header':
                this._onFileHeader(messageJSON);
                break;
            case 'partition':
                this._onReceivedPartitionEnd(messageJSON);
                break;
            case 'partition-received':
                this._sendNextPartition();
                break;
            case 'progress':
                this._onDownloadProgress(messageJSON.progress, messageJSON.transferredBytes, messageJSON.totalBytes);
                break;
            case 'files-transfer-response':
                this._onFileTransferRequestResponded(messageJSON);
                break;
            case 'file-transfer-complete':
                this._onFileTransferCompleted();
                break;
            case 'message-transfer-complete':
                this._onMessageTransferCompleted();
                break;
            case 'text':
                this._onTextReceived(messageJSON);
                break;
            case 'display-name-changed':
                this._onDisplayNameChanged(messageJSON);
                break;
        }
    }

    _onFilesTransferRequest(request) {
        if (this._requestPending) {
            // Only accept one request at a time per peer
            this.sendJSON({type: 'files-transfer-response', accepted: false});
            return;
        }
        if (window.iOS && request.totalSize >= 200*1024*1024) {
            // iOS Safari can only put ~200-400MB at once in memory.
            // Signal sender to split into <=150MB parts instead:
            this.sendJSON({type: 'files-transfer-response', accepted: false, reason: 'ios-memory-limit'});
            return;
        }

        const splitMeta = request.splitMeta;
        if (splitMeta && this._acceptedSplitIds[splitMeta.splitId]) {
            const splitState = this._acceptedSplitIds[splitMeta.splitId];
            if (!splitState.accepted) {
                this.sendJSON({type: 'files-transfer-response', accepted: false});
                return;
            }
            this._requestPending = request;
            this._respondToFileTransferRequest(true);
            return;
        }

        this._requestPending = request;

        if (this._autoAccept) {
            // auto accept if set via Edit Paired Devices Dialog
            this._respondToFileTransferRequest(true);
            return;
        }

        // default behavior: show user transfer request
        Events.fire('files-transfer-request', {
            request: request,
            peerId: this._peerId
        });
    }

    _respondToFileTransferRequest(accepted, options = {}) {
        const pending = this._requestPending;
        const splitMeta = pending ? pending.splitMeta : null;
        this._requestPending = null;

        if (!accepted) {
            if (splitMeta) {
                this._acceptedSplitIds[splitMeta.splitId] = { accepted: false };
            }
            this.sendJSON({type: 'files-transfer-response', accepted: false});
            return;
        }

        const diskWriter = options.diskWriter || (splitMeta ? this._splitDiskWriters[splitMeta.splitId] : null) || null;
        if (options.diskWriter) {
            if (splitMeta) {
                this._splitDiskWriters[splitMeta.splitId] = options.diskWriter;
            }
            else if (pending && pending.header && pending.header.length === 1) {
                this._singleDiskWriter = options.diskWriter;
            }
        }
        else if (!splitMeta) {
            this._singleDiskWriter = null;
        }

        if (splitMeta) {
            this._acceptedSplitIds[splitMeta.splitId] = {
                accepted: true,
                totalParts: splitMeta.totalParts,
                originalName: splitMeta.originalName,
                originalSize: splitMeta.originalSize,
                streamedToDisk: !!diskWriter
            };
            if (splitMeta.partIndex === 1 || !this._splitTransferStartTime) {
                this._splitTransferStartTime = performance.now();
            }
        }
        else {
            this._splitTransferStartTime = null;
        }

        this._requestAccepted = pending;
        this._totalBytesReceived = 0;
        this._transferStartTime = performance.now();
        this._lastTelemetryUpdate = 0;
        if (!splitMeta || splitMeta.partIndex === 1) {
            this._speedSampleTime = 0;
            this._speedSampleBytes = 0;
            this._smoothedSpeedBps = 0;
        }
        this._refreshConnectionType();
        this._busy = true;
        this._filesReceived = [];

        this.sendJSON({type: 'files-transfer-response', accepted: true});
    }

    _onFileHeader(header) {
        if (this._requestAccepted && this._requestAccepted.header.length) {
            this._lastProgress = 0;
            const splitMeta = this._requestAccepted.splitMeta || null;
            const diskWriter = splitMeta
                ? (this._splitDiskWriters[splitMeta.splitId] || null)
                : (this._requestAccepted.header.length === 1 ? this._singleDiskWriter : null);
            const closeDiskWriter = !!diskWriter && (!splitMeta || splitMeta.partIndex === splitMeta.totalParts);
            this._digester = new FileDigester({size: header.size, name: header.name, mime: header.mime},
                this._requestAccepted.totalSize,
                this._totalBytesReceived,
                fileBlob => this._onFileReceived(fileBlob),
                {
                    diskWriter,
                    closeDiskWriter,
                    onError: () => this._abortTransfer()
                }
            );
        }
    }

    _abortTransfer() {
        const splitMeta = this._requestAccepted ? this._requestAccepted.splitMeta : null;
        if (splitMeta && this._splitDiskWriters[splitMeta.splitId]) {
            const dw = this._splitDiskWriters[splitMeta.splitId];
            delete this._splitDiskWriters[splitMeta.splitId];
            if (dw && dw.writable && typeof dw.writable.abort === 'function') {
                dw.writable.abort().catch(() => {});
            }
        }
        if (this._singleDiskWriter) {
            const dw = this._singleDiskWriter;
            this._singleDiskWriter = null;
            if (dw && dw.writable && typeof dw.writable.abort === 'function') {
                dw.writable.abort().catch(() => {});
            }
        }
        Events.fire('set-progress', {peerId: this._peerId, progress: 1, status: 'wait'});
        Events.fire('notify-user', Localization.getTranslation("notifications.files-incorrect"));
        this._filesReceived = [];
        this._requestAccepted = null;
        this._digester = null;
        throw new Error("Received files differ from requested files. Abort!");
    }

    _onChunkReceived(chunk) {
        if(!this._digester || !(chunk.byteLength || chunk.size)) return;

        this._digester.unchunk(chunk);
        const progress = this._digester.progress;

        if (progress > 1) {
            this._abortTransfer();
        }

        const transferredBytes = this._totalBytesReceived + this._digester._bytesReceived;
        const totalBytes = this._requestAccepted ? this._requestAccepted.totalSize : 0;

        // Throttle DOM and progress signaling updates (~50ms) so high-speed WebRTC streams are never UI-bound
        const now = performance.now();
        if (progress === 1 || !this._lastProgressUiTime || (now - this._lastProgressUiTime >= 50)) {
            this._lastProgressUiTime = now;
            this._onDownloadProgress(progress, transferredBytes, totalBytes);
        }

        // occasionally notify sender about our progress without congesting ordered channel
        if (progress !== 1 && (progress - this._lastProgress < 0.02 || (this._lastProgressSignalTime && (now - this._lastProgressSignalTime < 150)))) return;
        this._lastProgress = progress;
        this._lastProgressSignalTime = now;
        this._sendProgress(progress, transferredBytes, totalBytes);
    }

    _onDownloadProgress(progress, transferredBytes = null, totalBytes = null) {
        const partTotal = totalBytes || this._outgoingTotalSize || (this._requestAccepted ? this._requestAccepted.totalSize : 0) || 0;
        const partTransferred = transferredBytes !== null && transferredBytes !== undefined
            ? transferredBytes
            : Math.round(progress * partTotal);
        const splitMeta = this._activeOutgoingSplitMeta || (this._requestAccepted ? this._requestAccepted.splitMeta : null);

        let effectiveTotal = partTotal;
        let effectiveTransferred = partTransferred;
        let effectiveProgress = progress;
        let elapsedStart = this._transferStartTime;

        if (splitMeta) {
            effectiveTotal = splitMeta.originalSize;
            effectiveTransferred = Math.min(splitMeta.originalSize, splitMeta.offsetStart + partTransferred);
            effectiveProgress = splitMeta.originalSize > 0 ? (effectiveTransferred / splitMeta.originalSize) : progress;
            if (splitMeta.partIndex < splitMeta.totalParts && effectiveProgress >= 1) {
                effectiveProgress = 0.9999;
            }
            else if (splitMeta.partIndex < splitMeta.totalParts && progress >= 1) {
                effectiveProgress = Math.min(effectiveProgress, 0.9999);
            }
            elapsedStart = this._outgoingSplitStartTime || this._splitTransferStartTime || this._transferStartTime;
        }

        const now = performance.now();
        const elapsedSec = elapsedStart ? Math.max((now - elapsedStart) / 1000, 0.05) : 0;
        let speedBps = elapsedSec > 0 ? effectiveTransferred / elapsedSec : 0;

        if (this._speedSampleTime && this._speedSampleBytes !== undefined) {
            const dt = (now - this._speedSampleTime) / 1000;
            const dBytes = effectiveTransferred - this._speedSampleBytes;
            if (dt >= 0.25 && dBytes >= 0) {
                const instBps = dBytes / dt;
                this._smoothedSpeedBps = this._smoothedSpeedBps
                    ? (this._smoothedSpeedBps * 0.45 + instBps * 0.55)
                    : instBps;
                this._speedSampleTime = now;
                this._speedSampleBytes = effectiveTransferred;
            }
        } else {
            this._speedSampleTime = now;
            this._speedSampleBytes = effectiveTransferred;
            this._smoothedSpeedBps = 0;
        }
        if (this._smoothedSpeedBps > 0 && elapsedSec > 0.3) {
            speedBps = this._smoothedSpeedBps;
        }

        Events.fire('set-progress', {
            peerId: this._peerId,
            progress: effectiveProgress,
            status: 'transfer',
            transferredBytes: effectiveTransferred,
            totalBytes: effectiveTotal,
            speedBps: speedBps,
            connectionType: this._connectionType || (this.rtcSupported ? 'Direct P2P' : 'WS Relay'),
            splitPartIndex: splitMeta ? splitMeta.partIndex : null,
            splitTotalParts: splitMeta ? splitMeta.totalParts : null,
            originalName: splitMeta ? splitMeta.originalName : null
        });
    }

    async _onFileReceived(fileBlob) {
        const acceptedHeader = this._requestAccepted.header.shift();
        const splitMeta = this._requestAccepted.splitMeta || null;
        this._totalBytesReceived += fileBlob.size;

        const sameSize = fileBlob.size === acceptedHeader.size;
        const sameName = fileBlob.name === acceptedHeader.name;
        if (!sameSize || !sameName) {
            this._abortTransfer();
        }
        if (acceptedHeader.relativePath) {
            fileBlob._relativePath = acceptedHeader.relativePath;
        }

        // include for compatibility with 'Snapdrop & ZynDrop for Android' app
        if (!fileBlob._streamedToDisk) {
            Events.fire('file-received', fileBlob);
        }

        this._filesReceived.push(fileBlob);
        if (!this._requestAccepted.header.length) {
            const batchTotalSize = this._requestAccepted.totalSize;
            const imagesOnly = this._requestAccepted.imagesOnly;
            const receivedFiles = [...this._filesReceived];
            const isFinalSplit = !splitMeta || splitMeta.partIndex === splitMeta.totalParts;

            this._busy = false;
            this._filesReceived = [];
            this._requestAccepted = null;
            this._singleDiskWriter = null;

            if (isFinalSplit) {
                Events.fire('set-progress', {peerId: this._peerId, progress: 0, status: 'process'});
                if (splitMeta) {
                    delete this._acceptedSplitIds[splitMeta.splitId];
                    delete this._splitDiskWriters[splitMeta.splitId];
                    this._splitTransferStartTime = null;
                }
            }

            Events.fire('files-received', {
                peerId: this._peerId,
                files: receivedFiles,
                imagesOnly: imagesOnly,
                totalSize: batchTotalSize,
                splitMeta: splitMeta
            });

            if (isFinalSplit) {
                if (splitMeta) {
                    Events.fire('transfer-history-add', {
                        direction: 'recv',
                        kind: 'files',
                        peerId: this._peerId,
                        files: [{ name: splitMeta.originalName, size: splitMeta.originalSize, type: splitMeta.originalMime }],
                        totalSize: splitMeta.originalSize,
                        timestamp: Date.now()
                    });
                }
                else {
                    Events.fire('transfer-history-add', {
                        direction: 'recv',
                        kind: 'files',
                        peerId: this._peerId,
                        files: receivedFiles,
                        totalSize: batchTotalSize,
                        timestamp: Date.now()
                    });
                }
            }
        }

        this.sendJSON({type: 'file-transfer-complete'});
    }

    _onFileTransferCompleted() {
        this._chunker = null;
        if (!this._filesQueue.length) {
            this._busy = false;
            const completedMeta = this._activeOutgoingSplitMeta;
            const isFinalSplit = !completedMeta || completedMeta.partIndex === completedMeta.totalParts;

            if (isFinalSplit && this._outgoingHeaderSummary) {
                if (completedMeta) {
                    Events.fire('transfer-history-add', {
                        direction: 'sent',
                        kind: 'files',
                        peerId: this._peerId,
                        header: [{
                            name: completedMeta.originalName,
                            size: completedMeta.originalSize,
                            mime: completedMeta.originalMime,
                            relativePath: completedMeta.relativePath
                        }],
                        totalSize: completedMeta.originalSize,
                        timestamp: Date.now()
                    });
                }
                else {
                    Events.fire('transfer-history-add', {
                        direction: 'sent',
                        kind: 'files',
                        peerId: this._peerId,
                        header: this._outgoingHeaderSummary,
                        totalSize: this._outgoingTotalSize || 0,
                        timestamp: Date.now()
                    });
                }
            }

            this._outgoingHeaderSummary = null;
            this._activeOutgoingSplitMeta = null;

            if (this._pendingBatches.length > 0) {
                this._dispatchNextBatch();
                return;
            }

            this._outgoingSplitStartTime = null;
            this._lastRequestedOriginalFiles = null;
            Events.fire('notify-user', Localization.getTranslation("notifications.file-transfer-completed"));
            Events.fire('files-sent'); // used by 'Snapdrop & ZynDrop for Android' app
        }
        else {
            this._dequeueFile();
        }
    }

    _onFileTransferRequestResponded(message) {
        if (!message.accepted) {
            Events.fire('set-progress', {peerId: this._peerId, progress: 1, status: 'wait'});
            const rejectedMeta = this._activeOutgoingSplitMeta;
            this._filesRequested = null;
            this._activeOutgoingSplitMeta = null;

            if (message.reason === 'ios-memory-limit') {
                if (this._lastRequestedOriginalFiles && this._getSplitPartSize() > Peer.SPLIT_PART_SIZE_IOS) {
                    this._peerOS = 'iOS';
                    if (rejectedMeta) {
                        this._pendingBatches = this._pendingBatches.filter(b => !b.splitMeta || b.splitMeta.splitId !== rejectedMeta.splitId);
                    }
                    this.requestFileTransfer(this._lastRequestedOriginalFiles, Peer.SPLIT_PART_SIZE_IOS);
                    return;
                }
                Events.fire('notify-user', Localization.getTranslation("notifications.ios-memory-limit"));
            }

            if (rejectedMeta) {
                this._pendingBatches = this._pendingBatches.filter(b => !b.splitMeta || b.splitMeta.splitId !== rejectedMeta.splitId);
            }
            if (this._pendingBatches.length > 0) {
                this._dispatchNextBatch();
            }
            else {
                this._outgoingSplitStartTime = null;
                this._lastRequestedOriginalFiles = null;
            }
            return;
        }
        Events.fire('file-transfer-accepted');
        const initialProgress = this._activeOutgoingSplitMeta && this._activeOutgoingSplitMeta.partIndex > 1 && this._activeOutgoingSplitMeta.originalSize > 0
            ? Math.min(0.9999, this._activeOutgoingSplitMeta.offsetStart / this._activeOutgoingSplitMeta.originalSize)
            : 0;
        Events.fire('set-progress', {peerId: this._peerId, progress: initialProgress, status: 'transfer'});
        this.sendFiles();
    }

    _onMessageTransferCompleted() {
        Events.fire('notify-user', Localization.getTranslation("notifications.message-transfer-completed"));
    }

    sendText(text, meta = null) {
        const unescaped = btoa(unescape(encodeURIComponent(text)));
        const payload = { type: 'text', text: unescaped };
        if (meta && meta.mode === 'code') {
            payload.mode = 'code';
            payload.language = meta.language || 'plaintext';
        }
        this.sendJSON(payload);
        Events.fire('transfer-history-add', {
            direction: 'sent',
            kind: payload.mode === 'code' ? 'code' : 'text',
            language: payload.language || null,
            text: text,
            peerId: this._peerId,
            timestamp: Date.now()
        });
    }

    _onTextReceived(message) {
        if (!message.text) return;
        const escaped = decodeURIComponent(escape(atob(message.text)));
        const mode = message.mode || 'text';
        const language = message.language || null;
        Events.fire('text-received', {
            text: escaped,
            peerId: this._peerId,
            mode: mode,
            language: language
        });
        Events.fire('transfer-history-add', {
            direction: 'recv',
            kind: mode === 'code' ? 'code' : 'text',
            language: language,
            text: escaped,
            peerId: this._peerId,
            timestamp: Date.now()
        });
        this.sendJSON({ type: 'message-transfer-complete' });
    }

    _onDisplayNameChanged(message) {
        const displayNameHasChanged = this._displayName !== message.displayName

        if (message.displayName && displayNameHasChanged) {
            this._displayName = message.displayName;
        }

        Events.fire('peer-display-name-changed', {peerId: this._peerId, displayName: message.displayName});

        if (!displayNameHasChanged) return;
        Events.fire('notify-peer-display-name-changed', this._peerId);
    }
}

class RTCPeer extends Peer {

    constructor(serverConnection, isCaller, peerId, roomType, roomId, rtcConfig) {
        super(serverConnection, isCaller, peerId, roomType, roomId);

        this.rtcSupported = true;
        this.rtcConfig = rtcConfig

        if (!this._isCaller) return; // we will listen for a caller
        this._connect();
    }

    _connect() {
        if (!this._conn || this._conn.signalingState === "closed") this._openConnection();

        if (this._isCaller) {
            this._openChannel();
        }
        else {
            this._conn.ondatachannel = e => this._onChannelOpened(e);
        }
    }

    _openConnection() {
        this._conn = new RTCPeerConnection(this.rtcConfig);
        this._conn.onicecandidate = e => this._onIceCandidate(e);
        this._conn.onicecandidateerror = e => this._onError(e);
        this._conn.onconnectionstatechange = _ => this._onConnectionStateChange();
        this._conn.oniceconnectionstatechange = e => this._onIceConnectionStateChange(e);
    }

    _openChannel() {
        if (!this._conn) return;

        const channel = this._conn.createDataChannel('data-channel', {
            ordered: true,
            reliable: true // Obsolete. See https://developer.mozilla.org/en-US/docs/Web/API/RTCDataChannel/reliable
        });
        channel.onopen = e => this._onChannelOpened(e);
        channel.onerror = e => this._onError(e);

        this._conn
            .createOffer()
            .then(d => this._onDescription(d))
            .catch(e => this._onError(e));
    }

    _onDescription(description) {
        // description.sdp = description.sdp.replace('b=AS:30', 'b=AS:1638400');
        this._conn
            .setLocalDescription(description)
            .then(_ => this._sendSignal({ sdp: description }))
            .catch(e => this._onError(e));
    }

    _onIceCandidate(event) {
        if (!event.candidate) return;
        this._sendSignal({ ice: event.candidate });
    }

    onServerMessage(message) {
        if (!this._conn) this._connect();

        if (message.sdp) {
            this._conn
                .setRemoteDescription(message.sdp)
                .then(_ => {
                    if (message.sdp.type === 'offer') {
                        return this._conn
                            .createAnswer()
                            .then(d => this._onDescription(d));
                    }
                })
                .catch(e => this._onError(e));
        }
        else if (message.ice) {
            this._conn
                .addIceCandidate(new RTCIceCandidate(message.ice))
                .catch(e => this._onError(e));
        }
    }

    _onChannelOpened(event) {
        console.log('RTC: channel opened with', this._peerId);
        const channel = event.channel || event.target;
        channel.binaryType = 'arraybuffer';
        channel.bufferedAmountLowThreshold = 4 * 1024 * 1024; // 4 MB low-water mark for high-throughput streaming
        channel.onmessage = e => this._onMessage(e.data);
        channel.onclose = _ => this._onChannelClosed();
        this._channel = channel;
        this._connectionType = 'Direct P2P';
        this._detectConnectionType();
        Events.on('beforeunload', e => this._onBeforeUnload(e));
        Events.on('pagehide', _ => this._onPageHide());
        Events.fire('peer-connected', {peerId: this._peerId, connectionHash: this.getConnectionHash()});
    }

    _getOptimalChunkSize() {
        const sctpMax = this._conn && this._conn.sctp && Number.isFinite(this._conn.sctp.maxMessageSize)
            ? this._conn.sctp.maxMessageSize
            : 0;
        if (sctpMax >= 262144) return 229376; // 224 KB SCTP-safe chunk (~3.6x faster than 64 KB)
        if (sctpMax >= 131072) return 114688; // 112 KB
        return 64000;
    }

    async _detectConnectionType() {
        if (!this._conn || typeof this._conn.getStats !== 'function') return;
        try {
            const stats = await this._conn.getStats();
            let activePair = null;
            stats.forEach(report => {
                if (report.type === 'candidate-pair' && (report.nominated || report.state === 'succeeded')) {
                    if (!activePair || report.nominated) {
                        activePair = report;
                    }
                }
            });
            if (activePair) {
                const local = stats.get(activePair.localCandidateId);
                const remote = stats.get(activePair.remoteCandidateId);
                const isRelay = (local && local.candidateType === 'relay') || (remote && remote.candidateType === 'relay');
                this._connectionType = isRelay ? 'TURN Relay' : 'Direct P2P';
            }
        } catch (e) {
            // Keep default Direct P2P on stats failure
        }
    }

    _onMessage(message) {
        if (typeof message === 'string') {
            console.log('RTC:', JSON.parse(message));
        }
        super._onMessage(message);
    }

    getConnectionHash() {
        const localDescriptionLines = this._conn.localDescription.sdp.split("\r\n");
        const remoteDescriptionLines = this._conn.remoteDescription.sdp.split("\r\n");
        let localConnectionFingerprint, remoteConnectionFingerprint;
        for (let i=0; i<localDescriptionLines.length; i++) {
            if (localDescriptionLines[i].startsWith("a=fingerprint:")) {
                localConnectionFingerprint = localDescriptionLines[i].substring(14);
                break;
            }
        }
        for (let i=0; i<remoteDescriptionLines.length; i++) {
            if (remoteDescriptionLines[i].startsWith("a=fingerprint:")) {
                remoteConnectionFingerprint = remoteDescriptionLines[i].substring(14);
                break;
            }
        }
        const combinedFingerprints = this._isCaller
            ? localConnectionFingerprint + remoteConnectionFingerprint
            : remoteConnectionFingerprint + localConnectionFingerprint;
        let hash = cyrb53(combinedFingerprints).toString();
        while (hash.length < 16) {
            hash = "0" + hash;
        }
        return hash;
    }

    _onBeforeUnload(e) {
        if (this._busy) {
            e.preventDefault();
            return Localization.getTranslation("notifications.unfinished-transfers-warning");
        }
    }

    _onPageHide() {
        this._disconnect();
    }

    _disconnect() {
        if (this._conn && this._channel) {
            this._channel.onclose = null;
            this._channel.close();
        }
        Events.fire('peer-disconnected', this._peerId);
    }

    _onChannelClosed() {
        console.log('RTC: channel closed', this._peerId);
        Events.fire('peer-disconnected', this._peerId);
        if (!this._isCaller) return;
        this._connect(); // reopen the channel
    }

    _onConnectionStateChange() {
        console.log('RTC: state changed:', this._conn.connectionState);
        switch (this._conn.connectionState) {
            case 'disconnected':
                Events.fire('peer-disconnected', this._peerId);
                this._onError('rtc connection disconnected');
                break;
            case 'failed':
                Events.fire('peer-disconnected', this._peerId);
                this._onError('rtc connection failed');
                break;
        }
    }

    _onIceConnectionStateChange() {
        switch (this._conn.iceConnectionState) {
            case 'failed':
                this._onError('ICE Gathering failed');
                break;
            default:
                console.log('ICE Gathering', this._conn.iceConnectionState);
        }
    }

    _onError(error) {
        console.error(error);
    }

    _waitForBuffer() {
        const highWaterMark = 12 * 1024 * 1024; // 12 MB in-flight SCTP window
        if (!this._channel || this._channel.readyState !== 'open' || this._channel.bufferedAmount < highWaterMark) {
            return null;
        }
        return new Promise(resolve => {
            let done = false;
            const finish = () => {
                if (done) return;
                done = true;
                this._channel?.removeEventListener('bufferedamountlow', finish);
                clearTimeout(timer);
                resolve();
            };
            // Long hang-safety fallback so bufferedamountlow governs full 8 MB burst refills (no 25ms busy-stall)
            const timer = setTimeout(finish, 400);
            this._channel.addEventListener('bufferedamountlow', finish, { once: true });
            if (this._channel.bufferedAmount <= this._channel.bufferedAmountLowThreshold) {
                finish();
            }
        });
    }

    _send(message) {
        if (!this._channel) this.refresh();
        this._channel.send(message);
    }

    _sendSignal(signal) {
        signal.type = 'signal';
        signal.to = this._peerId;
        signal.roomType = this._getRoomTypes()[0];
        signal.roomId = this._roomIds[this._getRoomTypes()[0]];
        this._server.send(signal);
    }

    refresh() {
        // check if channel is open. otherwise create one
        if (this._isConnected() || this._isConnecting()) return;

        // only reconnect if peer is caller
        if (!this._isCaller) return;

        this._connect();
    }

    _isConnected() {
        return this._channel && this._channel.readyState === 'open';
    }

    _isConnecting() {
        return this._channel && this._channel.readyState === 'connecting';
    }

    sendDisplayName(displayName) {
        if (!this._isConnected()) return;
        super.sendDisplayName(displayName);
    }
}

class WSPeer extends Peer {

    constructor(serverConnection, isCaller, peerId, roomType, roomId) {
        super(serverConnection, isCaller, peerId, roomType, roomId);

        this.rtcSupported = false;
        this._connectionType = 'WS Relay';

        if (!this._isCaller) return; // we will listen for a caller
        this._sendSignal();
    }

    _send(chunk) {
        this.sendJSON({
            type: 'ws-chunk',
            chunk: arrayBufferToBase64(chunk)
        });
    }

    sendJSON(message) {
        message.to = this._peerId;
        message.roomType = this._getRoomTypes()[0];
        message.roomId = this._roomIds[this._getRoomTypes()[0]];
        this._server.send(message);
    }

    _sendSignal(connected = false) {
        this.sendJSON({type: 'signal', connected: connected});
    }

    onServerMessage(message) {
        this._peerId = message.sender.id;
        Events.fire('peer-connected', {peerId: message.sender.id, connectionHash: this.getConnectionHash()})
        if (message.connected) return;
        this._sendSignal(true);
    }

    getConnectionHash() {
        // Todo: implement SubtleCrypto asymmetric encryption and create connectionHash from public keys
        return "";
    }
}

class PeersManager {

    constructor(serverConnection) {
        this.peers = {};
        this._server = serverConnection;
        Events.on('signal', e => this._onMessage(e.detail));
        Events.on('peers', e => this._onPeers(e.detail));
        Events.on('files-selected', e => this._onFilesSelected(e.detail));
        Events.on('respond-to-files-transfer-request', e => this._onRespondToFileTransferRequest(e.detail))
        Events.on('send-text', e => this._onSendText(e.detail));
        Events.on('peer-left', e => this._onPeerLeft(e.detail));
        Events.on('peer-joined', e => this._onPeerJoined(e.detail));
        Events.on('peer-connected', e => this._onPeerConnected(e.detail.peerId));
        Events.on('peer-disconnected', e => this._onPeerDisconnected(e.detail));

        // this device closes connection
        Events.on('room-secrets-deleted', e => this._onRoomSecretsDeleted(e.detail));
        Events.on('leave-public-room', e => this._onLeavePublicRoom(e.detail));

        // peer closes connection
        Events.on('secret-room-deleted', e => this._onSecretRoomDeleted(e.detail));

        Events.on('room-secret-regenerated', e => this._onRoomSecretRegenerated(e.detail));
        Events.on('display-name', e => this._onDisplayName(e.detail.displayName));
        Events.on('self-display-name-changed', e => this._notifyPeersDisplayNameChanged(e.detail));
        Events.on('notify-peer-display-name-changed', e => this._notifyPeerDisplayNameChanged(e.detail));
        Events.on('auto-accept-updated', e => this._onAutoAcceptUpdated(e.detail.roomSecret, e.detail.autoAccept));
        Events.on('ws-disconnected', _ => this._onWsDisconnected());
        Events.on('ws-relay', e => this._onWsRelay(e.detail));
        Events.on('ws-config', e => this._onWsConfig(e.detail));
    }

    _onWsConfig(wsConfig) {
        this._wsConfig = wsConfig;
    }

    _onMessage(message) {
        const peerId = message.sender.id;
        this.peers[peerId].onServerMessage(message);
    }

    _refreshPeer(peerId, roomType, roomId) {
        if (!this._peerExists(peerId)) return false;

        const peer = this.peers[peerId];
        const roomTypesDiffer = Object.keys(peer._roomIds)[0] !== roomType;
        const roomIdsDiffer = peer._roomIds[roomType] !== roomId;

        // if roomType or roomId for roomType differs peer is already connected
        // -> only update roomSecret and reevaluate auto accept
        if (roomTypesDiffer || roomIdsDiffer) {
            peer._updateRoomIds(roomType, roomId);
            peer._evaluateAutoAccept();

            return true;
        }

        peer.refresh();

        return true;
    }

    _createOrRefreshPeer(isCaller, peerId, roomType, roomId, rtcSupported, peerOS = null) {
        if (this._peerExists(peerId)) {
            if (peerOS) this.peers[peerId]._peerOS = peerOS;
            this._refreshPeer(peerId, roomType, roomId);
            return;
        }

        if (window.isRtcSupported && rtcSupported) {
            this.peers[peerId] = new RTCPeer(this._server, isCaller, peerId, roomType, roomId, this._wsConfig.rtcConfig);
        }
        else if (this._wsConfig.wsFallback) {
            this.peers[peerId] = new WSPeer(this._server, isCaller, peerId, roomType, roomId);
        }
        else {
            console.warn("Websocket fallback is not activated on this instance.\n" +
                "Activate WebRTC in this browser or ask the admin of this instance to activate the websocket fallback.")
        }
        if (this.peers[peerId] && peerOS) {
            this.peers[peerId]._peerOS = peerOS;
        }
    }

    _onPeerJoined(message) {
        const peerOS = message.peer && message.peer.name ? message.peer.name.os : null;
        this._createOrRefreshPeer(false, message.peer.id, message.roomType, message.roomId, message.peer.rtcSupported, peerOS);
    }

    _onPeers(message) {
        message.peers.forEach(peer => {
            const peerOS = peer.name ? peer.name.os : null;
            this._createOrRefreshPeer(true, peer.id, message.roomType, message.roomId, peer.rtcSupported, peerOS);
        })
    }

    _onWsRelay(message) {
        if (!this._wsConfig.wsFallback) return;

        const messageJSON = JSON.parse(message);
        if (messageJSON.type === 'ws-chunk') message = base64ToArrayBuffer(messageJSON.chunk);
        this.peers[messageJSON.sender.id]._onMessage(message);
    }

    _onRespondToFileTransferRequest(detail) {
        this.peers[detail.to]._respondToFileTransferRequest(detail.accepted, {
            diskWriter: detail.diskWriter || null
        });
    }

    async _onFilesSelected(message) {
        let files = mime.addMissingMimeTypesToFiles([...message.files]);
        await this.peers[message.to].requestFileTransfer(files);
    }

    _onSendText(message) {
        this.peers[message.to].sendText(message.text, { mode: message.mode, language: message.language });
    }

    _onPeerLeft(message) {
        if (this._peerExists(message.peerId) && this._webRtcSupported(message.peerId)) {
            console.log('WSPeer left:', message.peerId);
        }
        if (message.disconnect === true) {
            // if user actively disconnected from ZynDrop server, disconnect all peer to peer connections immediately
            this._disconnectOrRemoveRoomTypeByPeerId(message.peerId, message.roomType);

            // If no peers are connected anymore, we can safely assume that no other tab on the same browser is connected:
            // Tidy up peerIds in localStorage
            if (Object.keys(this.peers).length === 0) {
                BrowserTabsConnector
                    .removeOtherPeerIdsFromLocalStorage()
                    .then(peerIds => {
                        if (!peerIds) return;
                        console.log("successfully removed other peerIds from localStorage");
                    });
            }
        }
    }

    _onPeerConnected(peerId) {
        this._notifyPeerDisplayNameChanged(peerId);
    }

    _peerExists(peerId) {
        return !!this.peers[peerId];
    }

    _webRtcSupported(peerId) {
        return this.peers[peerId].rtcSupported
    }

    _onWsDisconnected() {
        if (!this._wsConfig || !this._wsConfig.wsFallback) return;

        for (const peerId in this.peers) {
            if (!this._webRtcSupported(peerId)) {
                Events.fire('peer-disconnected', peerId);
            }
        }
    }

    _onPeerDisconnected(peerId) {
        const peer = this.peers[peerId];
        delete this.peers[peerId];
        if (!peer || !peer._conn) return;
        if (peer._channel) peer._channel.onclose = null;
        peer._conn.close();
        peer._busy = false;
        peer._roomIds = {};
    }

    _onRoomSecretsDeleted(roomSecrets) {
        for (let i=0; i<roomSecrets.length; i++) {
            this._disconnectOrRemoveRoomTypeByRoomId('secret', roomSecrets[i]);
        }
    }

    _onLeavePublicRoom(publicRoomId) {
        this._disconnectOrRemoveRoomTypeByRoomId('public-id', publicRoomId);
    }

    _onSecretRoomDeleted(roomSecret) {
        this._disconnectOrRemoveRoomTypeByRoomId('secret', roomSecret);
    }

    _disconnectOrRemoveRoomTypeByRoomId(roomType, roomId) {
        const peerIds = this._getPeerIdsFromRoomId(roomId);

        if (!peerIds.length) return;

        for (let i=0; i<peerIds.length; i++) {
            this._disconnectOrRemoveRoomTypeByPeerId(peerIds[i], roomType);
        }
    }

    _disconnectOrRemoveRoomTypeByPeerId(peerId, roomType) {
        const peer = this.peers[peerId];

        if (!peer) return;

        if (peer._getRoomTypes().length > 1) {
            peer._removeRoomType(roomType);
        }
        else {
            Events.fire('peer-disconnected', peerId);
        }
    }

    _onRoomSecretRegenerated(message) {
        PersistentStorage
            .updateRoomSecret(message.oldRoomSecret, message.newRoomSecret)
            .then(_ => {
                console.log("successfully regenerated room secret");
                Events.fire("room-secrets", [message.newRoomSecret]);
            })
    }

    _notifyPeersDisplayNameChanged(newDisplayName) {
        this._displayName = newDisplayName ? newDisplayName : this._originalDisplayName;
        for (const peerId in this.peers) {
            this._notifyPeerDisplayNameChanged(peerId);
        }
    }

    _notifyPeerDisplayNameChanged(peerId) {
        const peer = this.peers[peerId];
        if (!peer) return;
        this.peers[peerId].sendDisplayName(this._displayName);
    }

    _onDisplayName(displayName) {
        this._originalDisplayName = displayName;
        // if the displayName has not been changed (yet) set the displayName to the original displayName
        if (!this._displayName) this._displayName = displayName;
    }

    _onAutoAcceptUpdated(roomSecret, autoAccept) {
        const peerId = this._getPeerIdsFromRoomId(roomSecret)[0];

        if (!peerId) return;

        this.peers[peerId]._setAutoAccept(autoAccept);
    }

    _getPeerIdsFromRoomId(roomId) {
        if (!roomId) return [];

        let peerIds = []
        for (const peerId in this.peers) {
            const peer = this.peers[peerId];

            // peer must have same roomId.
            if (Object.values(peer._roomIds).includes(roomId)) {
                peerIds.push(peer._peerId);
            }
        }
        return peerIds;
    }
}

class FileChunker {

    constructor(file, onChunk, onPartitionEnd, waitForBuffer = null, options = {}) {
        this._chunkSize = options.chunkSize || 64000;
        this._firstPartitionSize = options.firstPartitionSize || options.maxPartitionSize || (8 * 1024 * 1024);
        this._maxPartitionSize = options.maxPartitionSize || (8 * 1024 * 1024);
        this._streamContinuously = !!options.streamContinuously;
        this._offset = 0;
        this._partitionSize = 0;
        this._file = file;
        this._onChunk = onChunk;
        this._onPartitionEnd = onPartitionEnd;
        this._waitForBuffer = waitForBuffer;
    }

    async nextPartition() {
        const initialSize = this._offset === 0 ? this._firstPartitionSize : this._maxPartitionSize;
        let currentEnd = Math.min(this._offset + initialSize, this._file.size);
        let nextSlicePromise = this._file.slice(this._offset, currentEnd).arrayBuffer();

        while (true) {
            this._partitionSize = 0;
            const sliceBuffer = await nextSlicePromise;

            if (sliceBuffer.byteLength === 0) {
                this._onChunk(sliceBuffer);
                return;
            }

            // Concurrently read the next 16 MB partition from disk while streaming the current buffer
            const nextOffset = this._offset + sliceBuffer.byteLength;
            const hasMore = this._streamContinuously && nextOffset < this._file.size;
            if (hasMore) {
                const nextEnd = Math.min(nextOffset + this._maxPartitionSize, this._file.size);
                nextSlicePromise = this._file.slice(nextOffset, nextEnd).arrayBuffer();
            }

            let pos = 0;
            while (pos < sliceBuffer.byteLength) {
                const waiter = this._waitForBuffer ? this._waitForBuffer() : null;
                if (waiter) await waiter;

                const end = Math.min(pos + this._chunkSize, sliceBuffer.byteLength);
                // Zero-copy view avoids allocating thousands of intermediate ArrayBuffers
                const chunk = this._streamContinuously
                    ? new Uint8Array(sliceBuffer, pos, end - pos)
                    : sliceBuffer.slice(pos, end);
                pos = end;
                this._offset += chunk.byteLength;
                this._partitionSize += chunk.byteLength;
                this._onChunk(chunk);
            }

            if (this.isFileEnd()) return;

            if (!this._streamContinuously) {
                this._onPartitionEnd(this._offset);
                return;
            }
        }
    }

    repeatPartition() {
        this._offset -= this._partitionSize;
        this.nextPartition();
    }

    _isPartitionEnd() {
        return this._partitionSize >= this._maxPartitionSize;
    }

    isFileEnd() {
        return this._offset >= this._file.size;
    }
}

class FileDigester {

    constructor(meta, totalSize, totalBytesReceived, callback, options = {}) {
        this._diskWriter = options.diskWriter || null;
        this._closeDiskWriter = !!options.closeDiskWriter;
        this._onError = options.onError || null;
        this._buffer = this._diskWriter ? null : [];
        this._writeQueue = Promise.resolve();
        this._writeError = null;
        this._bytesReceived = 0;
        this._size = meta.size;
        this._name = meta.name;
        this._mime = meta.mime;
        this._totalSize = totalSize;
        this._totalBytesReceived = totalBytesReceived;
        this._callback = callback;
    }

    unchunk(chunk) {
        const chunkBytes = chunk.byteLength || chunk.size;
        this._bytesReceived += chunkBytes;
        this.progress = (this._totalBytesReceived + this._bytesReceived) / this._totalSize;
        if (isNaN(this.progress)) this.progress = 1;

        if (this._diskWriter) {
            this._writeQueue = this._writeQueue.then(() => {
                if (this._writeError) return;
                return this._diskWriter.writable.write(chunk);
            }).catch(err => {
                console.error(err);
                this._writeError = err;
            });

            if (this._bytesReceived < this._size) return;

            this._writeQueue.then(async () => {
                if (this._writeError) {
                    if (this._onError) this._onError(this._writeError);
                    return;
                }
                if (this._closeDiskWriter) {
                    await this._diskWriter.writable.close();
                }
                this._callback({
                    name: this._name,
                    size: this._bytesReceived,
                    type: this._mime || "application/octet-stream",
                    _streamedToDisk: true,
                    _diskFilename: this._diskWriter.name || this._name
                });
            }).catch(err => {
                console.error(err);
                if (this._onError) this._onError(err);
            });
            return;
        }

        this._buffer.push(chunk);
        if (this._bytesReceived < this._size) return;
        // Build File directly from chunk array and immediately release buffer references
        const chunks = this._buffer;
        this._buffer = null;
        this._callback(new File(chunks, this._name, {
            type: this._mime || "application/octet-stream",
            lastModified: Date.now()
        }));
    }
}
