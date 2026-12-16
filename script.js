(() => {
    'use strict';

    const systemColors = [
        { id: 'matrix', label: 'Matrix Green', short: 'Matrix', hex: '#00ff41' },
        { id: 'hacker', label: 'Terminal Monochrome', short: 'Mono', hex: '#00ff00' },
        { id: 'tron', label: 'System Cyan', short: 'Cyan', hex: '#00ffff' },
        { id: 'alert', label: 'Critical Red', short: 'Red', hex: '#ff003c' },
        { id: 'amber', label: 'Retro Amber', short: 'Amber', hex: '#ffcc00' },
        { id: 'cyber', label: 'Cyberpunk Purple', short: 'Violet', hex: '#bc13fe' }
    ];
    const DEFAULT_COLOR = systemColors[0].hex;
    const STORAGE_KEYS = {
        color: 'systemColor',
        sound: 'archerSound',
        entered: 'archerEntered'
    };
    const STATUS_MESSAGES = [
        'System initialized...',
        'Root access granted...',
        'Compiling source code...',
        'A R C H E R _ O N L I N E'
    ];

    let els = {};
    let reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
    let matrix = null;

    let audioCtx = null;
    let soundEnabled = false;

    let terminalOpen = false;
    let focusMode = false;
    let terminalBeforeFocus = false;

    let activeModal = null;
    let focusBeforeModal = null;

    let themeOpen = false;
    let themeFocusBefore = null;
    let themeInertTimer = 0;

    let introActive = false;
    let introReady = false;
    let introStarted = false;
    let finishIntro = null;
    let typingTimer = 0;

    /* ---------- Helpers ---------- */

    const $ = (id) => document.getElementById(id);

    function storageGet(key) {
        try { return window.localStorage.getItem(key); } catch (err) { return null; }
    }

    function storageSet(key, value) {
        try { window.localStorage.setItem(key, value); } catch (err) { /* storage can be blocked */ }
    }

    function sessionGet(key) {
        try { return window.sessionStorage.getItem(key); } catch (err) { return null; }
    }

    function sessionSet(key, value) {
        try { window.sessionStorage.setItem(key, value); } catch (err) { /* storage can be blocked */ }
    }

    function isElementVisible(el) {
        return !!(el && el.getClientRects().length > 0 && window.getComputedStyle(el).visibility !== 'hidden');
    }

    /* ---------- Matrix rain ---------- */

    function initMatrix() {
        const canvas = $('matrixCanvas');
        const emptyController = { setAccent() {}, setActive() {}, setPaused() {} };
        if (!canvas) return emptyController;

        const ctx = canvas.getContext('2d');
        if (!ctx) return emptyController;

        const glyphs = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789@#$%^&*()<>{}[]/\\|';
        let width = 0;
        let height = 0;
        let fontSize = 16;
        let columns = 0;
        let drops = [];
        let speeds = [];
        let accent = DEFAULT_COLOR;
        let active = false;
        let paused = false;
        let running = false;
        let rafId = 0;
        let lastDraw = 0;
        let resizeTimer = 0;

        function setup() {
            const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
            width = Math.max(1, window.innerWidth);
            height = Math.max(1, window.innerHeight);
            canvas.width = Math.floor(width * dpr);
            canvas.height = Math.floor(height * dpr);
            ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

            fontSize = width < 600 ? 13 : 16;
            columns = Math.ceil(width / fontSize);
            drops = new Array(columns);
            speeds = new Array(columns);

            for (let i = 0; i < columns; i++) {
                drops[i] = -Math.floor(Math.random() * 26);
                speeds[i] = 0.55 + Math.random() * 0.65;
            }

            ctx.fillStyle = '#030605';
            ctx.fillRect(0, 0, width, height);
        }

        function draw(step) {
            ctx.fillStyle = 'rgba(3, 6, 5, 0.18)';
            ctx.fillRect(0, 0, width, height);
            ctx.font = `${fontSize}px 'Share Tech Mono', 'Courier New', monospace`;
            ctx.textBaseline = 'top';
            ctx.fillStyle = accent;

            for (let i = 0; i < columns; i++) {
                const row = Math.floor(drops[i]);
                const y = row * fontSize;

                if (row >= -1 && y <= height) {
                    const glyph = glyphs[(Math.random() * glyphs.length) | 0];
                    ctx.globalAlpha = 0.75;
                    ctx.fillText(glyph, i * fontSize, y);
                }

                drops[i] += speeds[i] * step;

                if (row * fontSize > height && Math.random() > 0.975) {
                    drops[i] = -Math.floor(Math.random() * 14);
                }
            }

            ctx.globalAlpha = 1;
        }

        function stopLoop() {
            if (rafId) window.cancelAnimationFrame(rafId);
            rafId = 0;
            running = false;
        }

        function loop(now) {
            if (!running) return;
            rafId = window.requestAnimationFrame(loop);

            if (now - lastDraw < 32) return;
            const step = Math.min((now - lastDraw) / 16.67, 2.6);
            lastDraw = now;
            draw(step);
        }

        function sync() {
            const shouldRun = active && !paused && !document.hidden && !reduceMotion.matches;

            if (shouldRun && !running) {
                running = true;
                lastDraw = performance.now() - 40;
                rafId = window.requestAnimationFrame(loop);
            } else if (!shouldRun && running) {
                stopLoop();
            }
        }

        setup();

        document.addEventListener('visibilitychange', sync);

        window.addEventListener('resize', () => {
            window.clearTimeout(resizeTimer);
            resizeTimer = window.setTimeout(() => {
                setup();
                if (active && !paused && !document.hidden && reduceMotion.matches) {
                    ctx.fillStyle = '#030605';
                    ctx.fillRect(0, 0, width, height);
                }
            }, 140);
        });

        const onMotionPreferenceChange = () => {
            if (!reduceMotion.matches) setup();
            sync();
        };

        if (typeof reduceMotion.addEventListener === 'function') {
            reduceMotion.addEventListener('change', onMotionPreferenceChange);
        } else if (typeof reduceMotion.addListener === 'function') {
            reduceMotion.addListener(onMotionPreferenceChange);
        }

        return {
            setAccent(hex) {
                accent = hex;
            },
            setActive(value) {
                const next = !!value;
                if (next && !active) setup();
                active = next;
                sync();
            },
            setPaused(value) {
                paused = !!value;
                sync();
            }
        };
    }

    /* ---------- Color helpers ---------- */

    function normalizeHex(input) {
        let hex = String(input || '').trim().toLowerCase();
        if (/^#[0-9a-f]{3}$/.test(hex)) {
            hex = '#' + hex.slice(1).split('').map((ch) => ch + ch).join('');
        }
        return /^#[0-9a-f]{6}$/.test(hex) ? hex : null;
    }

    function hexToHsl(hex) {
        const r = parseInt(hex.slice(1, 3), 16) / 255;
        const g = parseInt(hex.slice(3, 5), 16) / 255;
        const b = parseInt(hex.slice(5, 7), 16) / 255;
        const max = Math.max(r, g, b);
        const min = Math.min(r, g, b);
        const l = (max + min) / 2;
        let h = 0;
        let s = 0;

        if (max !== min) {
            const d = max - min;
            s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
            if (max === r) h = (g - b) / d + (g < b ? 6 : 0);
            else if (max === g) h = (b - r) / d + 2;
            else h = (r - g) / d + 4;
            h /= 6;
        }

        return [h, s, l];
    }

    function hslToHex(h, s, l) {
        const hueToRgb = (p, q, t) => {
            let value = t;
            if (value < 0) value += 1;
            if (value > 1) value -= 1;
            if (value < 1 / 6) return p + (q - p) * 6 * value;
            if (value < 1 / 2) return q;
            if (value < 2 / 3) return p + (q - p) * (2 / 3 - value) * 6;
            return p;
        };

        let r;
        let g;
        let b;

        if (s === 0) {
            r = g = b = l;
        } else {
            const q = l < 0.5 ? l * (1 + s) : l + s - l * s;
            const p = 2 * l - q;
            r = hueToRgb(p, q, h + 1 / 3);
            g = hueToRgb(p, q, h);
            b = hueToRgb(p, q, h - 1 / 3);
        }

        const toHex = (value) => Math.round(value * 255).toString(16).padStart(2, '0');
        return '#' + toHex(r) + toHex(g) + toHex(b);
    }

    function sanitizeAccent(input) {
        const hex = normalizeHex(input) || DEFAULT_COLOR;
        const [h, s, l] = hexToHsl(hex);

        // Very dark custom colors would disappear on the dark background.
        if (l < 0.38) return hslToHex(h, s, 0.44);
        return hex;
    }

    function getOnAccent(hex) {
        const channels = [1, 3, 5].map((index) => {
            const value = parseInt(hex.slice(index, index + 2), 16) / 255;
            return value <= 0.03928 ? value / 12.92 : Math.pow((value + 0.055) / 1.055, 2.4);
        });
        const luminance = 0.2126 * channels[0] + 0.7152 * channels[1] + 0.0722 * channels[2];
        return luminance > 0.18 ? '#020403' : '#ffffff';
    }

    function applyColor(input, options = {}) {
        const { persist = true } = options;
        const hex = sanitizeAccent(input);

        els.root.style.setProperty('--main-color', hex);
        els.root.style.setProperty('--on-accent', getOnAccent(hex));

        if (els.customColor && els.customColor.value.toLowerCase() !== hex) {
            els.customColor.value = hex;
        }
        if (els.customHex) els.customHex.textContent = hex.toUpperCase();

        if (matrix) matrix.setAccent(hex);

        if (els.themeList) {
            els.themeList.querySelectorAll('.theme-item').forEach((btn) => {
                btn.setAttribute('aria-pressed', String(btn.dataset.color === hex));
            });
        }

        if (persist) storageSet(STORAGE_KEYS.color, hex);
    }

    function buildThemeList() {
        if (!els.themeList) return;
        els.themeList.replaceChildren();

        systemColors.forEach((color) => {
            const btn = document.createElement('button');
            btn.type = 'button';
            btn.className = 'theme-item';
            btn.dataset.color = color.hex;
            btn.title = color.label;
            btn.setAttribute('aria-label', color.label);

            const swatch = document.createElement('span');
            swatch.className = 'color-preview';
            swatch.style.backgroundColor = color.hex;
            swatch.style.boxShadow = `0 0 12px -2px ${color.hex}`;

            const label = document.createElement('span');
            label.className = 'theme-item__label';
            label.textContent = color.short;

            const check = document.createElement('span');
            check.className = 'theme-item__check';
            check.textContent = '✓';
            check.setAttribute('aria-hidden', 'true');

            btn.append(swatch, label, check);
            els.themeList.appendChild(btn);
        });
    }

    function openTheme() {
        if (!els.themeOverlay || themeOpen) return;
        if (activeModal) closeModal(false);

        themeOpen = true;
        themeFocusBefore = document.activeElement instanceof HTMLElement ? document.activeElement : els.themeButton;
        window.clearTimeout(themeInertTimer);

        els.themeOverlay.inert = false;
        els.themeOverlay.classList.add('is-open');
        els.themeOverlay.setAttribute('aria-hidden', 'false');
        els.themeButton.setAttribute('aria-expanded', 'true');
        els.body.classList.add('modal-open');

        window.requestAnimationFrame(() => {
            if (!themeOpen) return;
            const target = els.themeList.querySelector('.theme-item[aria-pressed="true"]') || els.themeCloseButton;
            target.focus({ preventScroll: true });
        });
    }

    function closeTheme(restoreFocus = true) {
        if (!els.themeOverlay || !themeOpen) return;

        themeOpen = false;
        els.themeOverlay.classList.remove('is-open');
        els.themeOverlay.setAttribute('aria-hidden', 'true');
        els.themeButton.setAttribute('aria-expanded', 'false');

        if (!activeModal) els.body.classList.remove('modal-open');

        window.clearTimeout(themeInertTimer);
        themeInertTimer = window.setTimeout(() => {
            if (!themeOpen) els.themeOverlay.inert = true;
        }, 260);

        if (restoreFocus) {
            const target = themeFocusBefore && document.contains(themeFocusBefore) ? themeFocusBefore : els.themeButton;
            target.focus({ preventScroll: true });
        }
        themeFocusBefore = null;
    }

    function initThemePanel() {
        buildThemeList();
        els.themeOverlay.inert = true;

        if (els.themeList) {
            els.themeList.addEventListener('click', (event) => {
                const btn = event.target.closest('.theme-item');
                if (!btn) return;
                applyColor(btn.dataset.color);
            });
        }

        if (els.customColor) {
            els.customColor.addEventListener('input', (event) => applyColor(event.target.value));
        }

        if (els.themeResetButton) {
            els.themeResetButton.addEventListener('click', () => applyColor(DEFAULT_COLOR));
        }

        if (els.themeButton) {
            els.themeButton.addEventListener('click', () => {
                if (themeOpen) closeTheme(true);
                else openTheme();
            });
        }

        if (els.themeCloseButton) {
            els.themeCloseButton.addEventListener('click', () => closeTheme(true));
        }

        if (els.themeOverlay) {
            els.themeOverlay.addEventListener('click', (event) => {
                if (event.target === els.themeOverlay) closeTheme(true);
            });
        }

        applyColor(storageGet(STORAGE_KEYS.color) || DEFAULT_COLOR, { persist: false });
    }

    /* ---------- Sound effects ---------- */

    function ensureAudio() {
        if (!soundEnabled) return null;
        const AudioCtor = window.AudioContext || window.webkitAudioContext;
        if (!AudioCtor) return null;

        if (!audioCtx) {
            try { audioCtx = new AudioCtor(); } catch (err) { return null; }
        }
        if (audioCtx.state === 'suspended') {
            const resumed = audioCtx.resume();
            if (resumed && typeof resumed.catch === 'function') resumed.catch(() => {});
        }
        return audioCtx;
    }

    function playTone({ freq, endFreq = null, duration = 0.12, type = 'sine', volume = 0.04, delay = 0 }) {
        const ctx = ensureAudio();
        if (!ctx) return;

        try {
            const startAt = ctx.currentTime + delay;
            const osc = ctx.createOscillator();
            const gain = ctx.createGain();

            osc.type = type;
            osc.frequency.setValueAtTime(freq, startAt);
            if (endFreq) osc.frequency.exponentialRampToValueAtTime(endFreq, startAt + duration);

            gain.gain.setValueAtTime(0.0001, startAt);
            gain.gain.exponentialRampToValueAtTime(volume, startAt + 0.012);
            gain.gain.exponentialRampToValueAtTime(0.0001, startAt + duration);

            osc.connect(gain);
            gain.connect(ctx.destination);
            osc.start(startAt);
            osc.stop(startAt + duration + 0.03);
        } catch (err) { /* sound is optional */ }
    }

    function playTypingSound() {
        playTone({ freq: 460 + Math.random() * 140, duration: 0.035, type: 'triangle', volume: 0.016 });
    }

    function playConfirmSound() {
        playTone({ freq: 560, endFreq: 820, duration: 0.2, type: 'sine', volume: 0.045 });
    }

    function playStartSound() {
        playTone({ freq: 380, endFreq: 760, duration: 0.3, type: 'sine', volume: 0.04 });
        playTone({ freq: 760, duration: 0.16, type: 'sine', volume: 0.02, delay: 0.13 });
    }

    function playErrorSound() {
        playTone({ freq: 170, endFreq: 115, duration: 0.17, type: 'sawtooth', volume: 0.026 });
    }

    function playAccessSound() {
        playTone({ freq: 520, endFreq: 1040, duration: 0.35, type: 'sine', volume: 0.05 });
        playTone({ freq: 780, duration: 0.22, type: 'triangle', volume: 0.024, delay: 0.2 });
    }

    function updateSoundUI() {
        if (!els.soundButton) return;
        els.soundButton.setAttribute('aria-pressed', String(soundEnabled));
        els.soundButton.setAttribute('aria-label', soundEnabled ? 'Mute sound effects' : 'Enable sound effects');
        els.soundButton.dataset.tooltip = soundEnabled ? 'Sound: on' : 'Sound: off';
    }

    function initSound() {
        soundEnabled = storageGet(STORAGE_KEYS.sound) === 'on';
        updateSoundUI();

        if (!els.soundButton) return;
        els.soundButton.addEventListener('click', () => {
            soundEnabled = !soundEnabled;
            storageSet(STORAGE_KEYS.sound, soundEnabled ? 'on' : 'off');
            updateSoundUI();

            if (soundEnabled) {
                ensureAudio();
                playConfirmSound();
            } else if (audioCtx && audioCtx.state === 'running' && typeof audioCtx.suspend === 'function') {
                const suspended = audioCtx.suspend();
                if (suspended && typeof suspended.catch === 'function') suspended.catch(() => {});
            }
        });
    }

    /* ---------- Clock ---------- */

    function initClock() {
        let tick = 0;

        function updateClock() {
            const now = new Date();
            const hh = String(now.getHours()).padStart(2, '0');
            const mm = String(now.getMinutes()).padStart(2, '0');
            const ss = String(now.getSeconds()).padStart(2, '0');

            if (els.sysTime) {
                els.sysTime.textContent = `${hh}:${mm}:${ss}`;
                els.sysTime.dateTime = `${hh}:${mm}:${ss}`;
            }

            tick++;
            if (tick % 4 === 0 && els.sysCpu) {
                const spike = Math.random() > 0.82 ? Math.floor(Math.random() * 18) : 0;
                els.sysCpu.textContent = String(8 + Math.floor(Math.random() * 14) + spike);
            }
            if (tick % 7 === 0 && els.sysRam) {
                const value = 0x1a4b + Math.floor(Math.random() * 0x180);
                els.sysRam.textContent = value.toString(16).toUpperCase().padStart(4, '0');
            }
        }

        updateClock();
        window.setInterval(updateClock, 1000);
    }

    /* ---------- Modals ---------- */

    function trapFocus(event, container) {
        const focusables = Array.from(container.querySelectorAll(
            'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])'
        )).filter(isElementVisible);

        if (!focusables.length) {
            event.preventDefault();
            container.focus({ preventScroll: true });
            return;
        }

        const first = focusables[0];
        const last = focusables[focusables.length - 1];
        const active = document.activeElement;

        if (event.shiftKey) {
            if (active === first || active === container || !container.contains(active)) {
                event.preventDefault();
                last.focus({ preventScroll: true });
            }
        } else if (active === last || !container.contains(active)) {
            event.preventDefault();
            first.focus({ preventScroll: true });
        }
    }

    function openModal(id, opener) {
        const modal = $(id);
        if (!modal) return;

        if (themeOpen) closeTheme(false);
        if (activeModal && activeModal !== modal) closeModal(false);

        activeModal = modal;
        focusBeforeModal = opener || (document.activeElement instanceof HTMLElement ? document.activeElement : null);

        window.clearTimeout(modal._inertTimer);
        modal.inert = false;
        modal.classList.add('show');
        modal.setAttribute('aria-hidden', 'false');
        els.body.classList.add('modal-open');

        window.requestAnimationFrame(() => {
            const content = modal.querySelector('.modal-content');
            if (content) content.focus({ preventScroll: true });
        });
    }

    function closeModal(restoreFocus = true) {
        if (!activeModal) return;

        const modal = activeModal;
        activeModal = null;

        modal.classList.remove('show');
        modal.setAttribute('aria-hidden', 'true');
        if (!themeOpen) els.body.classList.remove('modal-open');

        window.clearTimeout(modal._inertTimer);
        modal._inertTimer = window.setTimeout(() => {
            if (activeModal !== modal) modal.inert = true;
        }, 340);

        if (restoreFocus && focusBeforeModal && document.contains(focusBeforeModal) && typeof focusBeforeModal.focus === 'function') {
            focusBeforeModal.focus({ preventScroll: true });
        }
        focusBeforeModal = null;
    }

    function initModals() {
        els.modals = Array.from(document.querySelectorAll('.modal'));
        els.modals.forEach((modal) => { modal.inert = true; });

        document.addEventListener('click', (event) => {
            const openBtn = event.target.closest('[data-open-modal]');
            if (openBtn) {
                event.preventDefault();
                openModal(openBtn.dataset.openModal, openBtn);
                return;
            }

            const closeBtn = event.target.closest('[data-close-modal]');
            if (closeBtn) {
                event.preventDefault();
                closeModal(true);
                return;
            }

            if (event.target.classList && event.target.classList.contains('modal')) {
                closeModal(true);
            }
        });
    }

    function fallbackCopy(text) {
        const area = document.createElement('textarea');
        area.value = text;
        area.setAttribute('readonly', '');
        area.style.position = 'fixed';
        area.style.top = '0';
        area.style.left = '-9999px';
        area.style.opacity = '0';
        document.body.appendChild(area);
        area.select();

        let copied = false;
        try { copied = document.execCommand('copy'); } catch (err) { copied = false; }
        area.remove();
        return copied;
    }

    function initCopy() {
        if (!els.copyWalletBtn || !els.walletAddress) return;
        let resetTimer = 0;

        els.copyWalletBtn.addEventListener('click', async () => {
            const text = els.walletAddress.textContent.trim();
            let copied = false;

            try {
                if (navigator.clipboard && window.isSecureContext) {
                    await navigator.clipboard.writeText(text);
                    copied = true;
                } else {
                    copied = fallbackCopy(text);
                }
            } catch (err) {
                copied = fallbackCopy(text);
            }

            if (!copied) {
                const range = document.createRange();
                range.selectNodeContents(els.walletAddress);
                const selection = window.getSelection();
                if (selection) {
                    selection.removeAllRanges();
                    selection.addRange(range);
                }
            }

            els.copyWalletBtn.textContent = copied ? 'Copied' : 'Select with Ctrl+C';
            els.copyWalletBtn.classList.toggle('is-copied', copied);

            window.clearTimeout(resetTimer);
            resetTimer = window.setTimeout(() => {
                els.copyWalletBtn.textContent = 'Copy';
                els.copyWalletBtn.classList.remove('is-copied');
            }, 1800);
        });
    }

    /* ---------- Terminal & focus mode ---------- */

    function appendShellLine(text, variant = 'muted') {
        const line = document.createElement('div');
        line.className = `shell-line shell-line--${variant}`;
        line.textContent = text;
        els.shellOutput.appendChild(line);
        els.shellOutput.scrollTop = els.shellOutput.scrollHeight;
    }

    function focusShellInput() {
        const delay = reduceMotion.matches ? 0 : 170;
        window.setTimeout(() => {
            if (terminalOpen && !activeModal && !themeOpen) {
                els.shellInput.focus({ preventScroll: true });
            }
        }, delay);
    }

    function keepActionsClear() {
        if (!terminalOpen || focusMode) return;

        const bottomDock = window.matchMedia('(max-width: 720px)').matches;
        if (bottomDock && els.navLinks && els.floatingActions) {
            const navRect = els.navLinks.getBoundingClientRect();
            const dockRect = els.floatingActions.getBoundingClientRect();
            const overlap = navRect.bottom + 12 - dockRect.top;
            if (overlap > 0) {
                window.scrollBy({
                    top: overlap,
                    left: 0,
                    behavior: reduceMotion.matches ? 'auto' : 'smooth'
                });
            }
            return;
        }

        const terminalRect = els.terminalShell.getBoundingClientRect();
        const navRect = els.navLinks ? els.navLinks.getBoundingClientRect() : terminalRect;
        const lowest = Math.max(terminalRect.bottom, navRect.bottom);
        const bottomLimit = window.innerHeight - 10;
        if (lowest > bottomLimit) {
            window.scrollBy({
                top: lowest - bottomLimit,
                left: 0,
                behavior: reduceMotion.matches ? 'auto' : 'smooth'
            });
        }
    }

    function setTerminal(open, options = {}) {
        const { focus = true } = options;

        if (terminalOpen === open) {
            if (open && focus) focusShellInput();
            return;
        }

        terminalOpen = open;
        els.terminalShell.classList.toggle('active', open);
        els.terminalShell.setAttribute('aria-hidden', String(!open));
        els.terminalShell.inert = !open;

        els.terminalToggleBtn.setAttribute('aria-expanded', String(open));
        els.terminalToggleBtn.setAttribute('aria-label', open ? 'Close terminal' : 'Open terminal');
        els.terminalToggleBtn.dataset.tooltip = open ? 'Close terminal' : 'Terminal';

        if (open) {
            if (focus) focusShellInput();
            if (!focusMode) {
                window.setTimeout(keepActionsClear, reduceMotion.matches ? 20 : 480);
            }
        } else if (document.activeElement === els.shellInput) {
            els.shellInput.blur();
        }
    }

    function handleCommand() {
        const raw = els.shellInput.value.trim();
        els.shellInput.value = '';
        if (!raw) return;

        const command = raw.toLowerCase().replace(/\s+/g, ' ');

        if (command === 'clear') {
            els.shellOutput.replaceChildren();
            return;
        }

        appendShellLine(`❯ ${raw}`, 'cmd');

        if (command === 'help') {
            appendShellLine('Available: open projects · open donate · ssh contact · clear · sudo su', 'muted');
        } else if (command === 'open projects') {
            appendShellLine('Opening projects...', 'muted');
            openModal('projectsModal', els.shellInput);
        } else if (command === 'open donate') {
            appendShellLine('Routing funds...', 'muted');
            openModal('donatModal', els.shellInput);
        } else if (command === 'ssh contact') {
            appendShellLine('Connecting via Telegram...', 'ok');
            window.open('https://t.me/teleroot', '_blank', 'noopener,noreferrer');
        } else if (command === 'sudo su' || command === 'yuuki' || command === 'root') {
            appendShellLine('WARNING: root privileges acquired', 'err');
            openModal('secretModal', els.shellInput);
            playAccessSound();
        } else {
            appendShellLine(`bash: ${raw}: command not found`, 'err');
            playErrorSound();
        }
    }

    function enterFocus() {
        if (focusMode) return;

        focusMode = true;
        terminalBeforeFocus = terminalOpen;
        els.body.classList.add('focus-mode');
        els.focusButton.setAttribute('aria-pressed', 'true');
        els.focusButton.setAttribute('aria-label', 'Exit focus mode');
        els.focusButton.dataset.tooltip = 'Exit focus';
        if (matrix) matrix.setPaused(true);

        // Focus mode stays clean: the terminal is hidden while it is active.
        setTerminal(false);
        window.setTimeout(() => {
            if (focusMode) els.focusButton.focus({ preventScroll: true });
        }, reduceMotion.matches ? 0 : 60);
    }

    function exitFocus() {
        if (!focusMode) return;

        focusMode = false;
        els.body.classList.remove('focus-mode');
        els.focusButton.setAttribute('aria-pressed', 'false');
        els.focusButton.setAttribute('aria-label', 'Enter focus mode');
        els.focusButton.dataset.tooltip = 'Focus mode';
        if (matrix) matrix.setPaused(false);

        if (terminalBeforeFocus) {
            setTerminal(true, { focus: true });
        } else {
            setTerminal(false);
            window.setTimeout(() => {
                if (!focusMode) els.focusButton.focus({ preventScroll: true });
            }, reduceMotion.matches ? 0 : 140);
        }
        terminalBeforeFocus = false;
    }

    function initShell() {
        els.terminalShell.inert = true;
        appendShellLine("Archer shell ready. Type 'help' to list commands.", 'muted');

        if (els.terminalToggleBtn) {
            els.terminalToggleBtn.addEventListener('click', () => setTerminal(!terminalOpen));
        }

        if (els.terminalCloseBtn) {
            els.terminalCloseBtn.addEventListener('click', () => {
                if (focusMode) {
                    exitFocus();
                } else {
                    setTerminal(false);
                    els.terminalToggleBtn.focus({ preventScroll: true });
                }
            });
        }

        if (els.focusButton) {
            els.focusButton.addEventListener('click', () => {
                if (focusMode) exitFocus();
                else enterFocus();
            });
        }

        if (els.shellInput) {
            els.shellInput.addEventListener('input', playTypingSound);
            els.shellInput.addEventListener('keydown', (event) => {
                if (event.key === 'Enter') {
                    event.preventDefault();
                    handleCommand();
                }
            });
        }
    }

    /* ---------- Intro / start ---------- */

    function detectOS() {
        const ua = navigator.userAgent || '';
        if (/Android/i.test(ua)) return 'Android';
        if (/iPhone|iPad|iPod/i.test(ua)) return 'iOS';
        if (/Win/i.test(ua)) return 'Windows';
        if (/Mac/i.test(ua)) return 'macOS';
        if (/Linux|X11/i.test(ua)) return 'Linux';
        return 'Unknown';
    }

    function generateScanRows() {
        const randomOctet = () => 1 + Math.floor(Math.random() * 254);
        const route = [randomOctet(), randomOctet(), randomOctet(), randomOctet()].join('.');

        return [
            ['OS', detectOS()],
            ['Display', `${window.screen.width} × ${window.screen.height}`],
            ['Cores', String(navigator.hardwareConcurrency || 'n/a')],
            ['Route', route],
            ['Threat', 'ZERO'],
            ['Status', 'READY', true]
        ];
    }

    function startStatusTyping() {
        if (!els.typingStatus) return;

        if (reduceMotion.matches) {
            els.typingStatus.textContent = 'ARCHER_ONLINE';
            return;
        }

        let statusIndex = 0;
        let charIndex = 0;
        let deleting = false;

        window.clearTimeout(typingTimer);

        function step() {
            if (reduceMotion.matches) {
                els.typingStatus.textContent = 'ARCHER_ONLINE';
                return;
            }

            const current = STATUS_MESSAGES[statusIndex];
            charIndex += deleting ? -1 : 1;

            if (deleting && charIndex <= 1) {
                // Switch messages before the pill becomes empty.
                deleting = false;
                statusIndex = (statusIndex + 1) % STATUS_MESSAGES.length;
                charIndex = 1;
                els.typingStatus.textContent = STATUS_MESSAGES[statusIndex].slice(0, 1);
                typingTimer = window.setTimeout(step, 170);
                return;
            }

            els.typingStatus.textContent = current.slice(0, Math.max(0, charIndex));

            let delay = deleting ? 26 : 62;
            if (!deleting && charIndex >= current.length) {
                delay = 2100;
                deleting = true;
            }

            typingTimer = window.setTimeout(step, delay);
        }

        typingTimer = window.setTimeout(step, 260);
    }

    function initStartExperience() {
        if (!els.startOverlay) {
            els.body.classList.add('is-started');
            if (matrix) matrix.setActive(true);
            startStatusTyping();
            return;
        }

        let scanTimer = 0;
        const alreadyEntered = sessionGet(STORAGE_KEYS.entered) === '1';

        function hidePreloader(immediate) {
            if (!els.preloader) return;
            if (immediate || reduceMotion.matches) {
                els.preloader.hidden = true;
                return;
            }
            els.preloader.classList.add('hidden');
            window.setTimeout(() => {
                if (els.preloader && els.preloader.classList.contains('hidden')) {
                    els.preloader.hidden = true;
                }
            }, 650);
        }

        function renderScanner() {
            if (!els.targetData) return;
            const rows = generateScanRows();
            els.targetData.replaceChildren();
            let index = 0;

            function addRow(row) {
                const [key, value, accent] = row;
                const rowEl = document.createElement('div');
                rowEl.className = 'target-row' + (accent ? ' target-row--accent' : '');

                const keyEl = document.createElement('span');
                keyEl.className = 'target-row__key';
                keyEl.textContent = key;

                const lineEl = document.createElement('span');
                lineEl.className = 'target-row__line';

                const valEl = document.createElement('span');
                valEl.className = 'target-row__val';
                valEl.textContent = value;

                rowEl.append(keyEl, lineEl, valEl);
                els.targetData.appendChild(rowEl);
            }

            if (reduceMotion.matches) {
                rows.forEach(addRow);
                return;
            }

            function addNext() {
                if (index >= rows.length) return;
                addRow(rows[index]);
                index++;
                scanTimer = window.setTimeout(addNext, 85);
            }

            addNext();
        }

        function beginMain(playIntroSound) {
            window.clearTimeout(scanTimer);
            introActive = false;
            introReady = false;
            introStarted = true;
            sessionSet(STORAGE_KEYS.entered, '1');

            els.startOverlay.inert = true;
            els.startOverlay.setAttribute('aria-hidden', 'true');
            els.startOverlay.classList.add('is-leaving');
            window.setTimeout(() => {
                if (els.startOverlay && els.startOverlay.classList.contains('is-leaving')) {
                    els.startOverlay.hidden = true;
                }
            }, reduceMotion.matches ? 30 : 560);

            els.main.inert = false;
            els.floatingActions.inert = false;
            els.body.classList.remove('intro-open');
            els.body.classList.add('is-started');

            if (matrix) matrix.setActive(true);
            startStatusTyping();

            if (playIntroSound && soundEnabled) {
                ensureAudio();
                playStartSound();
            }

            window.setTimeout(() => {
                if (!activeModal && !themeOpen && introStarted) {
                    els.main.focus({ preventScroll: true });
                }
            }, reduceMotion.matches ? 30 : 120);
        }

        finishIntro = () => {
            if (!introReady || introStarted) return;
            beginMain(true);
        };

        if (alreadyEntered) {
            introActive = false;
            introReady = false;
            introStarted = true;
            finishIntro = null;

            hidePreloader(true);
            els.startOverlay.hidden = true;
            els.startOverlay.inert = true;
            els.main.inert = false;
            els.floatingActions.inert = false;
            els.body.classList.remove('intro-open');
            els.body.classList.add('is-started');

            if (matrix) matrix.setActive(true);
            startStatusTyping();
            return;
        }

        els.body.classList.add('intro-open');
        introActive = true;
        introReady = false;
        introStarted = false;
        els.main.inert = true;
        els.floatingActions.inert = true;
        els.startOverlay.hidden = false;
        els.startOverlay.inert = false;

        renderScanner();

        els.startOverlay.addEventListener('click', () => {
            if (introReady && typeof finishIntro === 'function') finishIntro();
        });

        const bootDelay = reduceMotion.matches ? 220 : 640;
        window.setTimeout(() => {
            if (!introActive) return;
            introReady = true;
            hidePreloader(false);
            els.startButton.focus({ preventScroll: true });
        }, bootDelay);
    }

    /* ---------- Global keyboard ---------- */

    function initGlobalEvents() {
        document.addEventListener('keydown', (event) => {
            if (introActive) {
                if (!introReady) return;
                if ((event.key === 'Enter' || event.key === ' ' || event.key === 'Spacebar') && !event.repeat) {
                    event.preventDefault();
                    if (typeof finishIntro === 'function') finishIntro();
                }
                return;
            }

            if (event.key === 'Escape') {
                if (activeModal) {
                    event.preventDefault();
                    closeModal(true);
                    return;
                }
                if (themeOpen) {
                    event.preventDefault();
                    closeTheme(true);
                    return;
                }
                if (focusMode) {
                    event.preventDefault();
                    exitFocus();
                }
                return;
            }

            if (event.key === 'Tab') {
                const dialog = activeModal
                    ? activeModal.querySelector('.modal-content')
                    : (themeOpen ? els.themePanel : null);
                if (dialog) trapFocus(event, dialog);
            }
        });
    }

    /* ---------- Init ---------- */

    function init() {
        reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)');

        els = {
            root: document.documentElement,
            body: document.body,
            main: $('mainContent'),
            floatingActions: $('floatingActions'),
            sysTime: $('sysTime'),
            sysCpu: $('sysCpu'),
            sysRam: $('sysRam'),
            preloader: $('preloader'),
            startOverlay: $('startOverlay'),
            startButton: $('startButton'),
            targetData: $('targetData'),
            soundButton: $('soundButton'),
            themeButton: $('themeMenuButton'),
            themeOverlay: $('themeOverlay'),
            themePanel: $('themePanel'),
            themeCloseButton: $('themeCloseButton'),
            themeList: $('themeList'),
            customColor: $('customColor'),
            customHex: $('customHex'),
            themeResetButton: $('themeResetButton'),
            typingStatus: $('typingStatus'),
            terminalShell: $('terminalShell'),
            terminalToggleBtn: $('terminalToggleBtn'),
            terminalCloseBtn: $('terminalCloseBtn'),
            shellOutput: $('shellOutput'),
            shellInput: $('shellInput'),
            navLinks: document.querySelector('.nav-links'),
            focusButton: $('focusButton'),
            copyWalletBtn: $('copyWalletBtn'),
            walletAddress: $('walletAddress')
        };

        matrix = initMatrix();
        initClock();
        initThemePanel();
        initSound();
        initModals();
        initCopy();
        initShell();
        initGlobalEvents();
        initStartExperience();
    }

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', init);
    } else {
        init();
    }
})();
