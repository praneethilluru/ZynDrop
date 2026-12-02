// Selector shortcuts
const $ = query => document.getElementById(query);
const $$ = query => document.querySelector(query);

// Event listener shortcuts
class Events {
    static fire(type, detail = {}) {
        window.dispatchEvent(new CustomEvent(type, { detail: detail }));
    }

    static on(type, callback, options) {
        return window.addEventListener(type, callback, options);
    }

    static off(type, callback, options) {
        return window.removeEventListener(type, callback, options);
    }
}

// UIs needed on start
class ThemeUI {

    constructor() {
        this.$themeWrapper = document.getElementById('theme-wrapper');
        this.$themeAutoBtn = document.getElementById('theme-auto');
        this.$themeLightBtn = document.getElementById('theme-light');
        this.$themeDarkBtn = document.getElementById('theme-dark');

        let currentTheme = this.getCurrentTheme();
        if (currentTheme === 'dark') {
            this.setModeToDark();
        } else if (currentTheme === 'mix' || currentTheme === 'auto') {
            this.setModeToAuto();
        } else {
            this.setModeToLight();
        }

        // Single-click direct cycle: Light -> Dark -> Mix -> Light (no dropdown)
        this.$themeLightBtn.addEventListener('click', _ => this.setModeToDark());
        this.$themeDarkBtn.addEventListener('click', _ => this.setModeToAuto());
        this.$themeAutoBtn.addEventListener('click', _ => this.setModeToLight());
    }

    getCurrentTheme() {
        return localStorage.getItem('theme');
    }

    setCurrentTheme(theme) {
        localStorage.setItem('theme', theme);
    }

    _updateWrapperTitle(label) {
        if (this.$themeWrapper) {
            this.$themeWrapper.setAttribute('title', label);
            this.$themeWrapper.setAttribute('aria-label', label);
        }
    }

    setModeToDark() {
        document.body.classList.remove('light-theme', 'mix-theme');
        document.body.classList.add('dark-theme');

        this.setCurrentTheme('dark');

        this.$themeAutoBtn.classList.remove("selected");
        this.$themeLightBtn.classList.remove("selected");
        this.$themeDarkBtn.classList.add("selected");
        this._updateWrapperTitle('Theme: Dark (click for Mix)');
    }

    setModeToLight() {
        document.body.classList.remove('dark-theme', 'mix-theme');
        document.body.classList.add('light-theme');

        this.setCurrentTheme('light');

        this.$themeAutoBtn.classList.remove("selected");
        this.$themeLightBtn.classList.add("selected");
        this.$themeDarkBtn.classList.remove("selected");
        this._updateWrapperTitle('Theme: Light (click for Dark)');
    }

    setModeToAuto() {
        document.body.classList.remove('dark-theme', 'light-theme');
        document.body.classList.add('mix-theme');
        this.setCurrentTheme('mix');

        this.$themeAutoBtn.classList.add("selected");
        this.$themeLightBtn.classList.remove("selected");
        this.$themeDarkBtn.classList.remove("selected");
        this._updateWrapperTitle('Theme: Mix (click for Light)');
    }
}

class HeaderUI {

    constructor() {
        this.$header = $$('header');
        this.$expandBtn = $('expand');
        this.$statusPill = $('connection-status-pill');
        this.$statusText = this.$statusPill ? this.$statusPill.querySelector('.bp-status-text') : null;
        this.$footerStatus = $('footer-status-badge');
        this.$footerStatusText = this.$footerStatus ? this.$footerStatus.querySelector('span:last-child') : null;

        this.$hero = $$('.l-hero');
        this.$heroPairBtn = $('hero-pair-btn');
        this.$heroRoomBtn = $('hero-room-btn');
        this.$finalPairBtn = $('final-pair-btn');

        this.$studioPairBtn = $('studio-pair-btn');
        this.$studioRoomBtn = $('studio-room-btn');
        this.$studioEditPairedBtn = $('studio-edit-paired-btn');
        this.$studioDropFileBtn = $('studio-drop-file-btn');
        this.$studioDropFolderBtn = $('studio-drop-folder-btn');
        this.$studioFolderInput = $('studio-folder-input');
        this.$studioPasteBtn = $('studio-paste-btn');
        this.$studioDropCodeBtn = $('studio-drop-code-btn');
        this.$studioMergePartsBtn = $('studio-merge-parts-btn');
        this.$studioMergePartsInput = $('studio-merge-parts-input');
        this.$studioFolderBtn = $('studio-folder-btn');
        this.$folderPopover = $('folder-fact-popover');
        this.$folderFactTag = $('folder-fact-tag');
        this.$folderFactText = $('folder-fact-text');
        this.$folderFactNext = $('folder-fact-next');
        this._factIndex = 0;
        this.$studioPeerCount = $('studio-peer-count');
        this.$studioRoomStatus = $('studio-room-status');
        this.$studioE2eeHash = $('studio-e2ee-hash');
        this.$studioHistoryList = $('studio-history-list');
        this.$studioHistoryClear = $('studio-history-clear');
        this._historyEntries = [];

        Events.on("resize", _ => this.evaluateOverflowing());
        Events.on("scroll", _ => this._onScroll(), { passive: true });
        this.$expandBtn.addEventListener('click', _ => this.onExpandBtnClick());

        Events.on('ws-connected', _ => this.setSignalingStatus('connected'));
        Events.on('ws-disconnected', _ => this.setSignalingStatus('disconnected'));
        Events.on('offline', _ => this.setSignalingStatus('offline'));
        Events.on('online', _ => this.setSignalingStatus('connecting'));

        Events.on('peer-added', _ => this._updateStudioStats());
        Events.on('peer-connected', _ => setTimeout(() => this._updateStudioStats(), 50));
        Events.on('peer-disconnected', _ => setTimeout(() => this._updateStudioStats(), 50));
        Events.on('public-room-created', e => this._setRoomStatus(e.detail));
        Events.on('join-public-room', e => this._setRoomStatus(e.detail?.roomId));
        Events.on('public-room-left', _ => this._setRoomStatus(null));
        Events.on('transfer-history-add', e => this._addHistoryEntry(e.detail));

        this._bindStudioActions();
        this._initScrollReveals();
        this._onScroll();
    }

    _initScrollReveals() {
        const targets = document.querySelectorAll('.feat, .cmp-card, .faq-item, .s-head, .l-faq-left, .ft-inner');
        if (!targets.length || !('IntersectionObserver' in window)) return;

        targets.forEach((el, idx) => {
            el.classList.add('bp-reveal');
            el.style.transitionDelay = `${Math.min((idx % 4) * 55, 165)}ms`;
        });

        const observer = new IntersectionObserver((entries) => {
            entries.forEach(entry => {
                if (entry.isIntersecting) {
                    entry.target.classList.add('is-visible');
                    observer.unobserve(entry.target);
                }
            });
        }, { threshold: 0.12, rootMargin: '0px 0px -32px 0px' });

        targets.forEach(el => observer.observe(el));
    }

    _onScroll() {
        if (!this.$header || !this.$hero) return;
        const rect = this.$hero.getBoundingClientRect();
        if (rect.bottom > 80) {
            this.$header.setAttribute('data-tone', 'hero');
        } else {
            this.$header.removeAttribute('data-tone');
        }
    }

    _bindStudioActions() {
        const triggerPair = () => $('pair-device')?.click();
        const triggerRoom = () => $('join-public-room')?.click();
        const triggerEditPaired = () => $('edit-paired-devices')?.click();

        this.$heroPairBtn?.addEventListener('click', triggerPair);
        this.$finalPairBtn?.addEventListener('click', triggerPair);
        this.$studioPairBtn?.addEventListener('click', triggerPair);

        this.$heroRoomBtn?.addEventListener('click', triggerRoom);
        this.$studioRoomBtn?.addEventListener('click', triggerRoom);

        this.$studioEditPairedBtn?.addEventListener('click', triggerEditPaired);

        this.$studioDropFileBtn?.addEventListener('click', () => {
            const $peerInput = $$('x-peer input[type="file"]');
            if ($peerInput) {
                $peerInput.click();
            } else {
                Events.fire('notify-user', 'Open ZynDrop on another device or tab first to send files.');
            }
        });

        this.$studioDropFolderBtn?.addEventListener('click', () => {
            this.$studioFolderInput?.click();
        });

        this.$studioFolderInput?.addEventListener('change', e => {
            const files = [...(e.target.files || [])];
            e.target.value = '';
            if (!files.length) return;
            files.forEach(f => {
                if (f.webkitRelativePath) f._relativePath = f.webkitRelativePath;
            });
            const $peers = document.querySelectorAll('x-peers > x-peer');
            if ($peers.length === 1) {
                Events.fire('files-selected', { files: files, to: $peers[0].id });
            } else {
                Events.fire('activate-share-mode', { files: files });
            }
        });

        this.$studioPasteBtn?.addEventListener('click', async () => {
            try {
                if (navigator.clipboard && navigator.clipboard.read) {
                    const items = await navigator.clipboard.read();
                    for (const item of items) {
                        const imageType = item.types.find(t => t.startsWith('image/'));
                        if (imageType) {
                            const blob = await item.getType(imageType);
                            const ext = imageType.split('/')[1] || 'png';
                            const file = new File([blob], `clipboard_${Date.now()}.${ext}`, { type: imageType });
                            Events.fire('activate-share-mode', { files: [file] });
                            return;
                        }
                    }
                }
                if (navigator.clipboard && navigator.clipboard.readText) {
                    const text = await navigator.clipboard.readText();
                    if (text && text.length > 0) {
                        Events.fire('activate-share-mode', { text: text });
                        return;
                    }
                }
                Events.fire('notify-user', 'Clipboard is empty or blocked — press Ctrl+V anywhere in the studio.');
            } catch (err) {
                Events.fire('notify-user', 'Clipboard access denied — press Ctrl+V directly in the studio.');
            }
        });

        this.$studioE2eeHash?.addEventListener('click', () => {
            const hash = this.$studioE2eeHash.dataset.fullHash;
            if (!hash) return;
            navigator.clipboard?.writeText(hash)
                .then(() => Events.fire('notify-user', `DTLS Hash copied: ${hash}`))
                .catch(() => {});
        });

        this.$studioHistoryClear?.addEventListener('click', () => {
            this._historyEntries = [];
            this._renderHistory();
        });

        this.$studioDropCodeBtn?.addEventListener('click', () => {
            const $peer = $$('x-peer');
            if ($peer && $peer.ui) {
                Events.fire('text-recipient', {
                    peerId: $peer.id,
                    deviceName: $peer.ui._displayName()
                });
                setTimeout(() => $('send-mode-code')?.click(), 40);
            } else {
                Events.fire('notify-user', 'Open ZynDrop on another device or tab first to drop a snippet.');
            }
        });

        this.$studioMergePartsBtn?.addEventListener('click', () => {
            this.$studioMergePartsInput?.click();
        });

        this.$studioMergePartsInput?.addEventListener('change', e => {
            const files = [...(e.target.files || [])];
            e.target.value = '';
            if (!files.length) return;
            Events.fire('merge-parts-selected', { files: files });
        });

        const fieldNotes = [
            { tag: 'FIELD NOTE // E2EE', text: 'Zero cloud storage: files stream directly device-to-device inside a DTLS-encrypted WebRTC DataChannel.' },
            { tag: 'FIELD NOTE // 5 GB+', text: 'Files over 512 MB auto-split with zero-copy slicing. Pick Stream to Disk on Chrome or Edge to save one intact file.' },
            { tag: 'FIELD NOTE // CODE', text: 'Right-click (or long-press on mobile) any peer node to send syntax-highlighted Code Snippets with 1-click copy.' },
            { tag: 'FIELD NOTE // SPEED', text: '8 MB SCTP partitions with bufferedAmount flow control saturate full LAN Wi-Fi and gigabit Ethernet speeds.' },
            { tag: 'FIELD NOTE // ROOMS', text: 'On different networks? Pair via a 6-digit code or scan the instant SVG QR code to bridge across any internet link.' },
            { tag: 'FIELD NOTE // HASH', text: 'Compare the 8-digit DTLS fingerprint hash between both devices to verify your P2P tunnel has zero MITM risk.' }
        ];

        const renderFact = (advance = false) => {
            if (advance) this._factIndex = (this._factIndex + 1) % fieldNotes.length;
            const note = fieldNotes[this._factIndex % fieldNotes.length];
            if (this.$folderFactTag) this.$folderFactTag.textContent = note.tag;
            if (this.$folderFactText) this.$folderFactText.textContent = note.text;
        };

        const setFolderPopover = (open, advance = true) => {
            if (!this.$studioFolderBtn || !this.$folderPopover) return;
            if (open) {
                renderFact(advance);
                this.$folderPopover.removeAttribute('hidden');
                this.$studioFolderBtn.classList.add('is-open');
                this.$studioFolderBtn.setAttribute('aria-expanded', 'true');
                requestAnimationFrame(() => this.$folderPopover?.classList.add('is-shown'));
            } else {
                this.$studioFolderBtn.classList.remove('is-open');
                this.$studioFolderBtn.setAttribute('aria-expanded', 'false');
                this.$folderPopover.classList.remove('is-shown');
                setTimeout(() => {
                    if (!this.$studioFolderBtn?.classList.contains('is-open')) {
                        this.$folderPopover?.setAttribute('hidden', true);
                    }
                }, 220);
            }
        };

        renderFact(false);

        this.$studioFolderBtn?.addEventListener('click', e => {
            e.stopPropagation();
            const willOpen = !this.$studioFolderBtn.classList.contains('is-open');
            setFolderPopover(willOpen, willOpen);
        });

        this.$folderFactNext?.addEventListener('click', e => {
            e.stopPropagation();
            renderFact(true);
        });

        this.$folderPopover?.addEventListener('click', e => e.stopPropagation());

        document.addEventListener('click', () => {
            if (this.$studioFolderBtn?.classList.contains('is-open')) {
                setFolderPopover(false);
            }
        });

        document.addEventListener('keydown', e => {
            if (e.key === 'Escape' && this.$studioFolderBtn?.classList.contains('is-open')) {
                setFolderPopover(false);
            }
        });

        document.querySelectorAll('.bp-folder-head').forEach($head => {
            $head.addEventListener('click', () => {
                const $folder = $head.closest('.bp-folder');
                if (!$folder) return;
                const willOpen = !$folder.classList.contains('is-open');
                $folder.classList.toggle('is-open', willOpen);
                $head.setAttribute('aria-expanded', String(willOpen));
                const $tag = $head.querySelector('.bp-folder-chevron');
                if ($tag) $tag.textContent = willOpen ? 'OPEN' : 'SHUT';
            });
        });

        PersistentStorage.getAllRoomSecrets().then(secrets => {
            if (secrets && secrets.length > 0) {
                this.$studioEditPairedBtn?.removeAttribute('hidden');
            }
        }).catch(() => {});
    }

    _updateStudioStats() {
        const $peers = document.querySelectorAll('x-peers > x-peer');
        if (this.$studioPeerCount) {
            this.$studioPeerCount.textContent = String($peers.length);
        }
        if (this.$studioE2eeHash) {
            const firstHash = $peers[0]?.ui?._connectionHash?.trim();
            if (firstHash) {
                this.$studioE2eeHash.dataset.fullHash = firstHash;
                this.$studioE2eeHash.textContent = firstHash.substring(0, 9);
            } else {
                delete this.$studioE2eeHash.dataset.fullHash;
                this.$studioE2eeHash.textContent = '—';
            }
        }
        if (this.$studioEditPairedBtn) {
            const headerEdit = $('edit-paired-devices');
            if (headerEdit && !headerEdit.hasAttribute('hidden')) {
                this.$studioEditPairedBtn.removeAttribute('hidden');
            } else {
                this.$studioEditPairedBtn.setAttribute('hidden', true);
            }
        }
    }

    _formatHistorySize(bytes) {
        if (!bytes) return '';
        if (bytes >= 1048576) return `${(bytes / 1048576).toFixed(1)} MB`;
        if (bytes >= 1024) return `${Math.round(bytes / 1024)} KB`;
        return `${bytes} B`;
    }

    _addHistoryEntry(entry) {
        if (!entry) return;
        const $peer = $(entry.peerId);
        const peerName = $peer && $peer.ui ? $peer.ui._displayName() : 'Peer';
        const time = new Date(entry.timestamp || Date.now()).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });

        let label = '';
        let meta = '';
        if (entry.kind === 'files') {
            const list = entry.files || entry.header || [];
            label = list.length === 1 ? list[0].name : `${list.length} files`;
            meta = this._formatHistorySize(entry.totalSize);
        } else if (entry.kind === 'code') {
            label = (entry.text || '').trim().split(/\r?\n/)[0].slice(0, 26) || 'Code snippet';
            meta = (entry.language || 'code').toUpperCase();
        } else {
            label = (entry.text || '').trim().slice(0, 26) || 'Text message';
            meta = 'TEXT';
        }

        this._historyEntries.unshift({
            ...entry,
            peerName,
            time,
            label,
            meta
        });
        if (this._historyEntries.length > 15) {
            this._historyEntries.length = 15;
        }
        this._renderHistory();
    }

    _renderHistory() {
        if (!this.$studioHistoryList) return;
        this.$studioHistoryList.innerHTML = '';

        if (!this._historyEntries.length) {
            this.$studioHistoryClear?.setAttribute('hidden', true);
            const empty = document.createElement('div');
            empty.className = 'ed-history-empty';
            empty.textContent = 'No transfers yet this session.';
            this.$studioHistoryList.appendChild(empty);
            return;
        }

        this.$studioHistoryClear?.removeAttribute('hidden');

        this._historyEntries.forEach(item => {
            const row = document.createElement('div');
            row.className = 'ed-history-item';

            const top = document.createElement('div');
            top.className = 'ed-history-top';

            const dir = document.createElement('span');
            dir.className = `ed-history-dir l-mono ${item.direction === 'sent' ? 'dir-sent' : 'dir-recv'}`;
            dir.textContent = item.direction === 'sent' ? '↑ SENT' : '↓ RECV';

            const timeEl = document.createElement('span');
            timeEl.className = 'ed-history-time l-mono';
            timeEl.textContent = `${item.meta ? item.meta + ' • ' : ''}${item.time}`;

            top.appendChild(dir);
            top.appendChild(timeEl);

            const body = document.createElement('div');
            body.className = 'ed-history-body';

            const title = document.createElement('span');
            title.className = 'ed-history-title';
            title.textContent = `${item.label} · ${item.peerName}`;
            body.appendChild(title);

            if (item.kind !== 'files' && item.text) {
                const copyBtn = document.createElement('button');
                copyBtn.type = 'button';
                copyBtn.className = 'ed-history-act l-mono';
                copyBtn.textContent = 'Copy';
                copyBtn.addEventListener('click', () => {
                    navigator.clipboard?.writeText(item.text)
                        .then(() => Events.fire('notify-user', 'Copied from session history'))
                        .catch(() => {});
                });
                body.appendChild(copyBtn);
            } else if (item.direction === 'recv' && item.kind === 'files' && item.files && item.files.length === 1) {
                const saveBtn = document.createElement('button');
                saveBtn.type = 'button';
                saveBtn.className = 'ed-history-act l-mono';
                saveBtn.textContent = 'Save';
                saveBtn.addEventListener('click', () => {
                    const a = document.createElement('a');
                    a.download = item.files[0].name;
                    a.href = URL.createObjectURL(item.files[0]);
                    a.click();
                });
                body.appendChild(saveBtn);
            }

            row.appendChild(top);
            row.appendChild(body);
            this.$studioHistoryList.appendChild(row);
        });
    }

    _setRoomStatus(roomId) {
        if (!this.$studioRoomStatus) return;
        this.$studioRoomStatus.textContent = roomId ? `Room ${String(roomId).toUpperCase()}` : 'LAN Mesh';
    }

    setSignalingStatus(state) {
        if (!this.$statusPill || !this.$statusText) return;
        this.$statusPill.classList.remove('status-connecting', 'status-connected', 'status-disconnected');
        if (state === 'connected') {
            this.$statusPill.classList.add('status-connected');
            this.$statusText.textContent = 'CONNECTED • E2EE';
            if (this.$footerStatus) this.$footerStatus.setAttribute('data-level', 'operational');
            if (this.$footerStatusText) this.$footerStatusText.textContent = 'Signaling operational';
        } else if (state === 'offline') {
            this.$statusPill.classList.add('status-disconnected');
            this.$statusText.textContent = 'OFFLINE';
            if (this.$footerStatus) this.$footerStatus.setAttribute('data-level', 'outage');
            if (this.$footerStatusText) this.$footerStatusText.textContent = 'Offline';
        } else if (state === 'disconnected') {
            this.$statusPill.classList.add('status-disconnected');
            this.$statusText.textContent = 'RECONNECTING';
            if (this.$footerStatus) this.$footerStatus.setAttribute('data-level', 'degraded');
            if (this.$footerStatusText) this.$footerStatusText.textContent = 'Reconnecting…';
        } else {
            this.$statusPill.classList.add('status-connecting');
            this.$statusText.textContent = 'CONNECTING';
            if (this.$footerStatus) this.$footerStatus.setAttribute('data-level', 'degraded');
            if (this.$footerStatusText) this.$footerStatusText.textContent = 'Connecting…';
        }
    }

    async fadeIn() {
        this.$header.classList.remove('opacity-0');
    }

    async evaluateOverflowing() {
        this.$expandBtn.setAttribute('hidden', true);
        this.$header.classList.remove('overflow-hidden', 'overflow-expanded');
    }

    onExpandBtnClick() {
        if (this.$header.classList.contains('overflow-hidden')) {
            this.$header.classList.remove('overflow-hidden');
            this.$header.classList.add('overflow-expanded');
            this.$expandBtn.classList.remove('flipped');
        }
        else {
            this.$header.classList.add('overflow-hidden');
            this.$header.classList.remove('overflow-expanded');
            this.$expandBtn.classList.add('flipped');
        }
        Events.fire('header-changed');
    }
}

class CenterUI {

    constructor() {
        this.$center = $$('#center');
        this.$xNoPeers = $$('x-no-peers');
    }

    async fadeIn() {
        this.$center.classList.remove('opacity-0');

        // Prevent flickering on load
        setTimeout(() => {
            this.$xNoPeers.classList.remove('no-animation-on-load');
        }, 600);
    }
}

class FooterUI {

    constructor() {
        this.$footer = $$('footer');
        this.$displayName = $('display-name');
        this.$discoveryWrapper = $$('.discovery-wrapper');

        this.$displayName.addEventListener('keydown', e => this._onKeyDownDisplayName(e));
        this.$displayName.addEventListener('focus', e => this._onFocusDisplayName(e));
        this.$displayName.addEventListener('blur', e => this._onBlurDisplayName(e));

        Events.on('display-name', e => this._onDisplayName(e.detail.displayName));
        Events.on('self-display-name-changed', e => this._insertDisplayName(e.detail));
        Events.on('evaluate-footer-badges', _ => this._evaluateFooterBadges());
    }

    async showLoading() {
        this.$displayName.setAttribute('placeholder', this.$displayName.dataset.placeholder);
    }

    async fadeIn() {
        this.$footer.classList.remove('opacity-0');
    }

    async _evaluateFooterBadges() {
        if (this.$discoveryWrapper.querySelectorAll('div:last-of-type > span[hidden]').length < 2) {
            this.$discoveryWrapper.classList.remove('row');
            this.$discoveryWrapper.classList.add('column');
        }
        else {
            this.$discoveryWrapper.classList.remove('column');
            this.$discoveryWrapper.classList.add('row');
        }
        Events.fire('redraw-canvas');
    }

    async _loadSavedDisplayName() {
        const displayNameSaved = await this._getSavedDisplayName()

        if (!displayNameSaved) return;

        console.log("Retrieved edited display name:", displayNameSaved)
        Events.fire('self-display-name-changed', displayNameSaved);
    }

    async _onDisplayName(displayNameServer){
        // load saved displayname first to prevent flickering
        await this._loadSavedDisplayName();

        // set original display name as placeholder
        this.$displayName.setAttribute('placeholder', displayNameServer);
    }


    _insertDisplayName(displayName) {
        this.$displayName.textContent = displayName;
    }

    _onKeyDownDisplayName(e) {
        if (e.key === "Enter" || e.key === "Escape") {
            e.preventDefault();
            e.target.blur();
        }
    }

    _onFocusDisplayName(e) {
        if (!e.target.innerText) {
            // Fix z-position of cursor when div is completely empty (Firefox only)
            e.target.innerText = "\n";

            // On Chromium based browsers the cursor position is lost when adding sth. to the focused node. This adds it back.
            let sel = window.getSelection();
            sel.collapse(e.target.lastChild);
        }
    }

    async _onBlurDisplayName(e) {
        // fix for Firefox inserting a linebreak into div on edit which prevents the placeholder from showing automatically when it is empty
        if (/^(\n|\r|\r\n)$/.test(e.target.innerText)) {
            e.target.innerText = '';
        }

        // Remove selection from text
        window.getSelection().removeAllRanges();

        await this._saveDisplayName(e.target.innerText)
    }

    async _saveDisplayName(newDisplayName) {
        newDisplayName = newDisplayName.replace(/(\n|\r|\r\n)/, '')
        const savedDisplayName = await this._getSavedDisplayName();
        if (newDisplayName === savedDisplayName) return;

        if (newDisplayName) {
            PersistentStorage.set('edited_display_name', newDisplayName)
                .then(_ => {
                    Events.fire('notify-user', Localization.getTranslation("notifications.display-name-changed-permanently"));
                })
                .catch(_ => {
                    console.log("This browser does not support IndexedDB. Use localStorage instead.");
                    localStorage.setItem('edited_display_name', newDisplayName);
                    Events.fire('notify-user', Localization.getTranslation("notifications.display-name-changed-temporarily"));
                })
                .finally(() => {
                    Events.fire('self-display-name-changed', newDisplayName);
                    Events.fire('broadcast-send', {type: 'self-display-name-changed', detail: newDisplayName});
                });
        }
        else {
            PersistentStorage.delete('edited_display_name')
                .catch(_ => {
                    console.log("This browser does not support IndexedDB. Use localStorage instead.")
                    localStorage.removeItem('edited_display_name');
                })
                .finally(() => {
                    Events.fire('notify-user', Localization.getTranslation("notifications.display-name-random-again"));
                    Events.fire('self-display-name-changed', '');
                    Events.fire('broadcast-send', {type: 'self-display-name-changed', detail: ''});
                });
        }
    }

    _getSavedDisplayName() {
        return new Promise((resolve) => {
            PersistentStorage.get('edited_display_name')
                .then(displayName => {
                    if (!displayName) displayName = "";
                    resolve(displayName);
                })
                .catch(_ => {
                    let displayName = localStorage.getItem('edited_display_name');
                    if (!displayName) displayName = "";
                    resolve(displayName);
                })
        });
    }
}

class BackgroundCanvas {
    constructor() {
        this.$canvas = $$('canvas');
        this.$stage = $$('#center');

        this.initAnimation();
    }

    async fadeIn() {
        this.$canvas.classList.remove('opacity-0');
    }

    initAnimation() {
        this.baseColorNormal = '16 75 255';
        this.baseColorShareMode = '73 118 255';
        this.baseOpacityNormal = 0.14;
        this.baseOpacityShareMode = 0.35;
        this.speed = 0.5;
        this.fps = 60;

        // if browser supports OffscreenCanvas
        //      -> put canvas drawing into serviceworker to unblock main thread
        // otherwise
        //      -> use main thread
        let {init, startAnimation, switchAnimation, onShareModeChange} =
            this.$canvas.transferControlToOffscreen
                ? this.initAnimationOffscreen()
                : this.initAnimationOnscreen();

        init();
        startAnimation();

        // redraw canvas
        Events.on('resize', _ => init());
        Events.on('redraw-canvas', _ => init());
        Events.on('translation-loaded', _ => init());

        // ShareMode
        Events.on('share-mode-changed', e => onShareModeChange(e.detail.active));

        // Start and stop animation
        Events.on('background-animation', e => switchAnimation(e.detail.animate))
        Events.on('offline', _ => switchAnimation(false));
        Events.on('online', _ => switchAnimation(true));
    }

    initAnimationOnscreen() {
        let $canvas = this.$canvas;
        let $stage = this.$stage;

        let baseColorNormal = this.baseColorNormal;
        let baseColorShareMode = this.baseColorShareMode;
        let baseOpacityNormal = this.baseOpacityNormal;
        let baseOpacityShareMode = this.baseOpacityShareMode;
        let speed = this.speed;
        let fps = this.fps;

        let c;
        let cCtx;

        let x0, y0, w, h, dw, offset;

        let startTime;
        let animate = true;
        let currentFrame = 0;
        let lastFrame;
        let baseColor;
        let baseOpacity;

        function createCanvas() {
            c = $canvas;
            cCtx = c.getContext('2d');

            lastFrame = fps / speed - 1;
            baseColor = baseColorNormal;
            baseOpacity = baseOpacityNormal;
        }

        function init() {
            const w = $stage ? $stage.clientWidth : document.documentElement.clientWidth;
            const h = $stage ? $stage.clientHeight : document.documentElement.clientHeight;
            initCanvas(Math.round(h / 2) + 28, w, h);
        }

        function initCanvas(footerOffsetHeight, clientWidth, clientHeight) {
            let oldW = w;
            let oldH = h;
            let oldOffset = offset;
            w = clientWidth;
            h = clientHeight;
            offset = footerOffsetHeight - 28;

            if (oldW === w && oldH === h && oldOffset === offset) return; // nothing has changed

            c.width = w;
            c.height = h;
            x0 = w / 2;
            y0 = h - offset;
            dw = Math.round(Math.min(Math.max(0.6 * w, h)) / 10);

            drawFrame(currentFrame);
        }

        function startAnimation() {
            startTime = Date.now();
            animateBg();
        }

        function switchAnimation(state) {
            if (!animate && state) {
                // animation starts again. Set startTime to specific value to prevent frame jump
                startTime = Date.now() - 1000 * currentFrame / fps;
            }
            animate = state;
            requestAnimationFrame(animateBg);
        }

        function onShareModeChange(active) {
            baseColor = active ? baseColorShareMode : baseColorNormal;
            baseOpacity = active ? baseOpacityShareMode : baseOpacityNormal;
            drawFrame(currentFrame);
        }

        function drawCircle(ctx, radius) {
            ctx.lineWidth = 2;

            let opacity = Math.max(0, baseOpacity * (1 - 1.2 * radius / Math.max(w, h)));
            if (radius > dw * 7) {
                opacity *= (8 * dw - radius) / dw
            }

            if (ctx.setStrokeColor) {
                // older blink/webkit browsers do not understand opacity in strokeStyle. Use deprecated setStrokeColor
                // https://developer.mozilla.org/en-US/docs/Web/API/CanvasRenderingContext2D/strokeStyle#webkitblink-specific_note
                ctx.setStrokeColor("grey", opacity);
            }
            else {
                ctx.strokeStyle = `rgb(${baseColor} / ${opacity})`;
            }
            ctx.beginPath();
            ctx.arc(x0, y0, radius, 0, 2 * Math.PI);
            ctx.stroke();
        }

        function drawCircles(ctx, frame) {
            ctx.clearRect(0, 0, w, h);
            for (let i = 7; i >= 0; i--) {
                drawCircle(ctx, dw * i + speed * dw * frame / fps + 33);
            }
        }

        function drawFrame(frame) {
            cCtx.clearRect(0, 0, w, h);
            drawCircles(cCtx, frame);
        }

        function animateBg() {
            let now = Date.now();

            if (!animate && currentFrame === lastFrame) {
                // Animation stopped and cycle finished -> stop drawing frames
                return;
            }

            let timeSinceLastFullCycle = (now - startTime) % (1000 / speed);
            let nextFrame = Math.trunc(fps * timeSinceLastFullCycle / 1000);

            // Only draw frame if it differs from current frame
            if (nextFrame !== currentFrame) {
                drawFrame(nextFrame);
                currentFrame = nextFrame;
            }

            requestAnimationFrame(animateBg);
        }

        createCanvas();

        return {init, startAnimation, switchAnimation, onShareModeChange};
    }

    initAnimationOffscreen() {
        console.log("Use OffscreenCanvas to draw background animation.")

        let baseColorNormal = this.baseColorNormal;
        let baseColorShareMode = this.baseColorShareMode;
        let baseOpacityNormal = this.baseOpacityNormal;
        let baseOpacityShareMode = this.baseOpacityShareMode;
        let speed = this.speed;
        let fps = this.fps;
        let $canvas = this.$canvas;
        let $stage = this.$stage;

        const offscreen = $canvas.transferControlToOffscreen();
        const worker = new Worker("scripts/worker/canvas-worker.js");

        function createCanvas() {
            worker.postMessage({
                type: "createCanvas",
                canvas: offscreen,
                baseColorNormal: baseColorNormal,
                baseColorShareMode: baseColorShareMode,
                baseOpacityNormal: baseOpacityNormal,
                baseOpacityShareMode: baseOpacityShareMode,
                speed: speed,
                fps: fps
            }, [offscreen]);
        }

        function init() {
            const w = $stage ? $stage.clientWidth : document.documentElement.clientWidth;
            const h = $stage ? $stage.clientHeight : document.documentElement.clientHeight;
            worker.postMessage({
                type: "initCanvas",
                footerOffsetHeight: Math.round(h / 2) + 28,
                clientWidth: w,
                clientHeight: h
            });
        }

        function startAnimation() {
            worker.postMessage({ type: "startAnimation" });
        }

        function onShareModeChange(active) {
            worker.postMessage({ type: "onShareModeChange", active: active });
        }

        function switchAnimation(animate) {
            worker.postMessage({ type: "switchAnimation", animate: animate });
        }

        createCanvas();

        return {init, startAnimation, switchAnimation, onShareModeChange};
    }
}