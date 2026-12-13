(() => {
    'use strict';

    const skins = JSON.parse(document.getElementById('skins-data').textContent);
    const difficulties = JSON.parse(document.getElementById('difficulties-data').textContent);
    const arenaMaps = JSON.parse(document.getElementById('arena-maps-data').textContent);
    const initialLeaderboard = JSON.parse(document.getElementById('initial-leaderboard-data').textContent);
    const initialAuth = JSON.parse(document.getElementById('initial-auth-data').textContent);

    const SKIN_MAP = Object.fromEntries(skins.map((s) => [s.id, s]));
    const DIFFICULTY_MAP = Object.fromEntries(difficulties.map((d) => [d.id, d]));
    const ARENA_MAP = Object.fromEntries(arenaMaps.map((m) => [m.id, m]));
    const WORLD_SIZE = 3200;
    const BLOCK_SIZE = 400;
    const ROAD_WIDTH = 92;
    const GRID_CELL = 160;
    const BASE_RADIUS = 24;
    const MAX_RADIUS = 420; // Up to 17.5m (Titan Tier 6 = 13.1m+)

    const MODE_DURATION = {
        classic: 120,
        blitz: 60,
        endless: 0,
    };

    const TIERS = [
        { tier: 1, minScore: 0, nextScore: 150, name: 'Alley', rimColor: '#22d3ee', fov: 0.78 },
        { tier: 2, minScore: 150, nextScore: 800, name: 'Street', rimColor: '#10b981', fov: 0.82 },
        { tier: 3, minScore: 800, nextScore: 3000, name: 'District', rimColor: '#a855f7', fov: 0.87 },
        { tier: 4, minScore: 3000, nextScore: null, name: 'Metropolis (Titan)', rimColor: '#ec4899', fov: 0.94 },
    ];

    const BOT_NAMES = [
        'CraterKing', 'Vortex99', 'AbyssBot', 'Sinkhole',
        'BlackStar', 'GravityX', 'ChompZilla', 'VoidRunner',
        'NullMaw', 'EventHorizon', 'DarkCore', 'TitanPull',
    ];

    // DOM refs
    const canvas = document.getElementById('game-canvas');
    const overlayCanvas = document.getElementById('overlay-canvas');
    const overlayCtx = overlayCanvas.getContext('2d');
    const engine3d = window.HoleEngine3D ? window.HoleEngine3D.create(canvas) : null;
    const minimapCanvas = document.getElementById('minimap-canvas');
    const minimapCtx = minimapCanvas.getContext('2d');

    const hudEl = document.getElementById('hud');
    const lobbyOverlay = document.getElementById('lobby-overlay');
    const pauseOverlay = document.getElementById('pause-overlay');
    const gameoverOverlay = document.getElementById('gameover-overlay');
    const authOverlay = document.getElementById('auth-overlay');

    const accountDot = document.getElementById('account-dot');
    const accountAvatar = document.getElementById('account-avatar');
    const accountStatusText = document.getElementById('account-status-text');
    const accountSubText = document.getElementById('account-sub-text');
    const accountStats = document.getElementById('account-stats');
    const userStatMatches = document.getElementById('user-stat-matches');
    const userStatBest = document.getElementById('user-stat-best');
    const userStatWins = document.getElementById('user-stat-wins');
    const accountGuestActions = document.getElementById('account-guest-actions');
    const accountUserActions = document.getElementById('account-user-actions');
    const btnBarGoogle = document.getElementById('btn-bar-google');
    const btnOpenSignin = document.getElementById('btn-open-signin');
    const btnOpenSignup = document.getElementById('btn-open-signup');
    const btnSignout = document.getElementById('btn-signout');

    const tabSignin = document.getElementById('tab-signin');
    const tabSignup = document.getElementById('tab-signup');
    const btnCloseAuth = document.getElementById('btn-close-auth');
    const btnModalGoogle = document.getElementById('btn-modal-google');
    const btnModalGoogleLabel = document.getElementById('btn-modal-google-label');
    const authForm = document.getElementById('auth-form');
    const authUsername = document.getElementById('auth-username');
    const authEmailGroup = document.getElementById('auth-email-group');
    const authEmail = document.getElementById('auth-email');
    const authPassword = document.getElementById('auth-password');
    const authConfirmGroup = document.getElementById('auth-confirm-group');
    const authPasswordConfirm = document.getElementById('auth-password-confirm');
    const authError = document.getElementById('auth-error');
    const btnAuthSubmit = document.getElementById('btn-auth-submit');

    const playerNameInput = document.getElementById('player-name');
    const modeSelector = document.getElementById('mode-selector');
    const difficultySelector = document.getElementById('difficulty-selector');
    const difficultyDesc = document.getElementById('difficulty-desc');
    const skinSelector = document.getElementById('skin-selector');
    const mapSelector = document.getElementById('map-selector');
    const mapDesc = document.getElementById('map-desc');
    const trackSelector = document.getElementById('track-selector');
    const trackDesc = document.getElementById('track-desc');
    const btnPlay = document.getElementById('btn-play');
    const btnPlayAgain = document.getElementById('btn-play-again');
    const btnBackLobby = document.getElementById('btn-back-lobby');
    const btnMute = document.getElementById('btn-mute');
    const btnMusic = document.getElementById('btn-music');
    const btnPause = document.getElementById('btn-pause');
    const btnEndMatch = document.getElementById('btn-end-match');
    const btnResume = document.getElementById('btn-resume');
    const btnRestartPaused = document.getElementById('btn-restart-paused');
    const btnQuitLobby = document.getElementById('btn-quit-lobby');
    const pauseScoreEl = document.getElementById('pause-score');
    const pauseSizeEl = document.getElementById('pause-size');
    const pauseTimeEl = document.getElementById('pause-time');
    const hudDiffBadge = document.getElementById('hud-diff-badge');
    const hudMapBadge = document.getElementById('hud-map-badge');
    const hudRoomBadge = document.getElementById('hud-room-badge');
    const leaderboardFilterBadge = document.getElementById('leaderboard-filter-badge');

    const playtypeSoloBtn = document.getElementById('playtype-solo');
    const playtypeMpBtn = document.getElementById('playtype-multiplayer');
    const multiplayerPanel = document.getElementById('multiplayer-panel');
    const mpBrowserView = document.getElementById('mp-browser-view');
    const mpRoomView = document.getElementById('mp-room-view');
    const mpFillBotsInput = document.getElementById('mp-fill-bots');
    const btnMpCreate = document.getElementById('btn-mp-create');
    const mpJoinCodeInput = document.getElementById('mp-join-code');
    const btnMpJoin = document.getElementById('btn-mp-join');
    const btnMpRefresh = document.getElementById('btn-mp-refresh');
    const mpRoomsList = document.getElementById('mp-rooms-list');
    const mpRoomCodeDisplay = document.getElementById('mp-room-code-display');
    const btnMpCopy = document.getElementById('btn-mp-copy');
    const btnMpLeave = document.getElementById('btn-mp-leave');
    const mpRoomMeta = document.getElementById('mp-room-meta');
    const mpPlayerList = document.getElementById('mp-player-list');
    const btnMpStart = document.getElementById('btn-mp-start');
    const btnMpReady = document.getElementById('btn-mp-ready');
    const mpWaitHint = document.getElementById('mp-wait-hint');
    const mpError = document.getElementById('mp-error');
    const mpStandingsWrap = document.getElementById('mp-standings-wrap');
    const mpStandingsList = document.getElementById('mp-standings-list');

    const hudPlayerName = document.getElementById('hud-player-name');
    const hudScore = document.getElementById('hud-score');
    const hudTarget = document.getElementById('hud-target');
    const hudSize = document.getElementById('hud-size');
    const hudTierSegs = [
        document.getElementById('hud-tier-seg-0'),
        document.getElementById('hud-tier-seg-1'),
        document.getElementById('hud-tier-seg-2'),
        document.getElementById('hud-tier-seg-3'),
    ];
    const hudTierName = document.getElementById('hud-tier-name');
    const hudTimer = document.getElementById('hud-timer');
    const hudToast = document.getElementById('hud-toast');
    const liveLeaderboard = document.getElementById('live-leaderboard');

    const globalLeaderboardBody = document.getElementById('global-leaderboard-body');
    const statTotalMatches = document.getElementById('stat-total-matches');
    const statHighScore = document.getElementById('stat-high-score');
    const statAvgScore = document.getElementById('stat-avg-score');

    const gameoverBadge = document.getElementById('gameover-badge');
    const gameoverTitle = document.getElementById('gameover-title');
    const gameoverSubtitle = document.getElementById('gameover-subtitle');
    const resScore = document.getElementById('res-score');
    const resObjects = document.getElementById('res-objects');
    const resRivals = document.getElementById('res-rivals');
    const resSize = document.getElementById('res-size');
    const saveStatus = document.getElementById('save-status');

    // Persisted preferences & auth state
    let authState = initialAuth;
    let authModalMode = 'signin'; // 'signin' | 'signup'
    let playType = 'solo'; // 'solo' | 'multiplayer'
    let mpClientId = sessionStorage.getItem('hole_mp_client_id');
    if (!mpClientId) {
        mpClientId = (window.crypto && window.crypto.randomUUID)
            ? window.crypto.randomUUID()
            : `cid-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
        sessionStorage.setItem('hole_mp_client_id', mpClientId);
    }
    const mpState = {
        active: false,
        room: null,
        pollTimer: null,
        syncTimer: null,
        syncInFlight: false,
        lastEventSeq: 0,
        pendingEatenIds: [],
        pendingEliminations: [],
        lastElimToastAt: 0,
    };
    let selectedMode = 'classic';
    let selectedDifficulty = localStorage.getItem('hole_difficulty') || 'normal';
    if (!DIFFICULTY_MAP[selectedDifficulty]) selectedDifficulty = 'normal';
    let selectedSkin = localStorage.getItem('hole_skin') || 'cyan';
    if (!SKIN_MAP[selectedSkin]) selectedSkin = 'cyan';
    let selectedMap = localStorage.getItem('hole_map') || 'metro';
    if (!ARENA_MAP[selectedMap]) selectedMap = 'metro';
    const TRACKS = (window.HoleSoundtrack && window.HoleSoundtrack.TRACKS) || [
        { id: 'arcade', name: 'Arcade Bounce', bpm: 125, vibe: '125 BPM • Chiptune Arcade' },
    ];
    const TRACK_MAP = Object.fromEntries(TRACKS.map((t) => [t.id, t]));
    let selectedTrack = localStorage.getItem('hole_track') || 'arcade';
    if (!TRACK_MAP[selectedTrack]) selectedTrack = 'arcade';
    playerNameInput.value = localStorage.getItem('hole_name') || '';
    let isMuted = localStorage.getItem('hole_muted') === '1';

    // Audio synthesizer (Web Audio API)
    let audioCtx = null;
    function ensureAudio() {
        if (isMuted) return null;
        if (!audioCtx) {
            const Ctx = window.AudioContext || window.webkitAudioContext;
            if (Ctx) audioCtx = new Ctx();
        }
        if (audioCtx && audioCtx.state === 'suspended') {
            audioCtx.resume().catch(() => {});
        }
        return audioCtx;
    }

    function playSwallowSound(objRadius) {
        const ac = ensureAudio();
        if (!ac) return;
        const now = ac.currentTime;
        const osc = ac.createOscillator();
        const gain = ac.createGain();
        const baseFreq = Math.max(110, 520 - objRadius * 4.5);
        osc.type = 'sine';
        osc.frequency.setValueAtTime(baseFreq, now);
        osc.frequency.exponentialRampToValueAtTime(baseFreq * 0.45, now + 0.09);
        gain.gain.setValueAtTime(0.08, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.095);
        osc.connect(gain);
        gain.connect(ac.destination);
        osc.start(now);
        osc.stop(now + 0.1);

        // Punchy low-end collapse rumble + heavy metallic impact for big buildings
        if (objRadius >= 20) {
            const sub = ac.createOscillator();
            const subGain = ac.createGain();
            sub.type = 'triangle';
            sub.frequency.setValueAtTime(objRadius >= 40 ? 78 : 96, now);
            sub.frequency.exponentialRampToValueAtTime(34, now + 0.18);
            subGain.gain.setValueAtTime(objRadius >= 40 ? 0.14 : 0.09, now);
            subGain.gain.exponentialRampToValueAtTime(0.001, now + 0.19);
            sub.connect(subGain);
            subGain.connect(ac.destination);
            sub.start(now);
            sub.stop(now + 0.2);

            if (objRadius >= 52) {
                playEliminationSound('heavy_smash');
            } else if (objRadius >= 35 && window.HoleSoundtrack) {
                window.HoleSoundtrack.duck(0.24, 0.45);
            }
        }
    }

    function playOscTone(ac, startTime, freqStart, freqEnd, dur, type, peakGain, filterHz = 0) {
        const osc = ac.createOscillator();
        const gain = ac.createGain();
        osc.type = type;
        osc.frequency.setValueAtTime(freqStart, startTime);
        if (freqEnd !== freqStart) {
            osc.frequency.exponentialRampToValueAtTime(Math.max(20, freqEnd), startTime + dur);
        }
        gain.gain.setValueAtTime(0.0001, startTime);
        gain.gain.linearRampToValueAtTime(peakGain, startTime + 0.01);
        gain.gain.exponentialRampToValueAtTime(0.0001, startTime + dur);

        if (filterHz > 0) {
            const filt = ac.createBiquadFilter();
            filt.type = 'lowpass';
            filt.frequency.setValueAtTime(filterHz, startTime);
            osc.connect(filt);
            filt.connect(gain);
        } else {
            osc.connect(gain);
        }
        gain.connect(ac.destination);
        osc.start(startTime);
        osc.stop(startTime + dur + 0.02);
    }

    function playEliminationSound(kind) {
        const ac = ensureAudio();
        if (!ac) return;
        const now = ac.currentTime;

        if (kind === 'rival_kill') {
            // Cut through soundtrack immediately: ascending 3-note arcade synth + heavy metallic KO gong
            if (window.HoleSoundtrack) window.HoleSoundtrack.duck(0.55, 0.16);
            const notes = [523.25, 659.25, 783.99, 1046.5];
            notes.forEach((freq, idx) => {
                const t = now + idx * 0.048;
                const dur = idx === notes.length - 1 ? 0.24 : 0.085;
                playOscTone(ac, t, freq, freq * 1.02, dur, 'square', 0.12, 3600);
                playOscTone(ac, t, freq * 0.5, freq * 0.5, dur, 'triangle', 0.10, 0);
            });
            // Heavy metallic KO bell/thud
            playOscTone(ac, now, 118, 44, 0.28, 'sine', 0.22, 0);
            playOscTone(ac, now, 186, 174, 0.30, 'triangle', 0.11, 1200);
            playOscTone(ac, now, 285, 260, 0.24, 'sine', 0.07, 0);
        } else if (kind === 'player_down') {
            // Dramatic descending phaser sweep + KO sub thud + low two-tone buzz
            if (window.HoleSoundtrack) window.HoleSoundtrack.duck(0.65, 0.14);
            playOscTone(ac, now, 420, 58, 0.42, 'sawtooth', 0.14, 1800);
            playOscTone(ac, now, 210, 42, 0.44, 'triangle', 0.18, 0);
            playOscTone(ac, now, 95, 28, 0.26, 'sine', 0.22, 0);
            // Minimalist low two-tone tail
            playOscTone(ac, now + 0.24, 185, 185, 0.09, 'square', 0.08, 700);
            playOscTone(ac, now + 0.35, 142, 142, 0.16, 'square', 0.09, 650);
        } else if (kind === 'heavy_smash') {
            // Deep metallic bell/gong thud for skyscraper / giant object smash
            if (window.HoleSoundtrack) window.HoleSoundtrack.duck(0.32, 0.35);
            playOscTone(ac, now, 124, 34, 0.26, 'sine', 0.18, 0);
            playOscTone(ac, now, 198, 184, 0.24, 'triangle', 0.09, 1100);
        } else if (kind === 'ui_popout') {
            // Short, non-fatiguing low two-tone pop-out buzz
            if (window.HoleSoundtrack) window.HoleSoundtrack.duck(0.30, 0.30);
            playOscTone(ac, now, 210, 210, 0.08, 'triangle', 0.13, 900);
            playOscTone(ac, now + 0.09, 152, 152, 0.14, 'triangle', 0.14, 800);
        } else if (kind === 'victory') {
            const fanfare = [523.25, 659.25, 783.99, 1046.5];
            fanfare.forEach((freq, idx) => {
                const t = now + idx * 0.085;
                playOscTone(ac, t, freq, freq, idx === 3 ? 0.38 : 0.14, 'triangle', 0.15, 3200);
                playOscTone(ac, t, freq, freq, idx === 3 ? 0.38 : 0.12, 'square', 0.06, 2200);
            });
        }
    }

    // Cookie helper for Django CSRF
    function getCookie(name) {
        const cookies = document.cookie ? document.cookie.split('; ') : [];
        for (const cookie of cookies) {
            const idx = cookie.indexOf('=');
            if (idx > -1 && cookie.slice(0, idx) === name) {
                return decodeURIComponent(cookie.slice(idx + 1));
            }
        }
        return '';
    }

    // UI setup
    function renderSkinButtons() {
        skinSelector.innerHTML = '';
        for (const skin of skins) {
            const btn = document.createElement('button');
            btn.type = 'button';
            btn.className = `skin-btn ${skin.id === selectedSkin ? 'active' : ''}`;
            btn.dataset.skin = skin.id;

            const swatch = document.createElement('span');
            swatch.className = 'skin-swatch';
            swatch.style.border = `3px solid ${skin.ring}`;
            swatch.style.boxShadow = `0 0 10px ${skin.glow}`;

            const label = document.createElement('span');
            label.textContent = skin.name.split(' ')[0];

            btn.append(swatch, label);
            btn.addEventListener('click', () => {
                selectedSkin = skin.id;
                localStorage.setItem('hole_skin', selectedSkin);
                renderSkinButtons();
            });
            skinSelector.appendChild(btn);
        }
    }

    function renderGlobalLeaderboard(data) {
        const stats = data.stats || {};
        statTotalMatches.textContent = (stats.total_matches ?? 0).toLocaleString();
        statHighScore.textContent = (stats.high_score ?? 0).toLocaleString();
        statAvgScore.textContent = (stats.avg_score ?? 0).toLocaleString();

        const entries = data.entries || [];
        globalLeaderboardBody.innerHTML = '';
        if (entries.length === 0) {
            const tr = document.createElement('tr');
            const td = document.createElement('td');
            td.colSpan = 5;
            td.className = 'empty-cell';
            td.textContent = 'No matches recorded yet for this mode.';
            tr.appendChild(td);
            globalLeaderboardBody.appendChild(tr);
            return;
        }

        entries.forEach((entry, idx) => {
            const tr = document.createElement('tr');
            const cells = [
                `#${idx + 1}`,
                entry.player_name,
                entry.score.toLocaleString(),
                entry.objects_eaten.toLocaleString(),
                `${(entry.max_radius / BASE_RADIUS).toFixed(1)}m`,
            ];
            cells.forEach((text) => {
                const td = document.createElement('td');
                td.textContent = text;
                tr.appendChild(td);
            });
            globalLeaderboardBody.appendChild(tr);
        });
    }

    function updateLeaderboardFilterLabel() {
        const modeLabel = selectedMode.charAt(0).toUpperCase() + selectedMode.slice(1);
        const diffLabel = DIFFICULTY_MAP[selectedDifficulty]?.name || 'Normal';
        if (leaderboardFilterBadge) {
            leaderboardFilterBadge.textContent = `${modeLabel} • ${diffLabel}`;
        }
    }

    function updateDifficultyUI() {
        difficultySelector.querySelectorAll('.diff-btn').forEach((btn) => {
            btn.classList.toggle('active', btn.dataset.difficulty === selectedDifficulty);
        });
        const cfg = DIFFICULTY_MAP[selectedDifficulty] || DIFFICULTY_MAP.normal;
        if (difficultyDesc) {
            difficultyDesc.textContent = cfg.desc;
        }
        updateLeaderboardFilterLabel();
    }

    async function fetchLeaderboard(mode, difficulty) {
        try {
            const params = new URLSearchParams({ mode, difficulty });
            const res = await fetch(`/api/leaderboard/?${params.toString()}`);
            if (!res.ok) return;
            const data = await res.json();
            renderGlobalLeaderboard(data);
        } catch (err) {
            console.warn('Leaderboard fetch failed:', err);
        }
    }

    function updateMuteButton() {
        btnMute.textContent = isMuted ? '🔇' : '🔊';
    }

    function updateTrackUI() {
        const track = TRACK_MAP[selectedTrack] || TRACKS[0];
        if (trackSelector) {
            trackSelector.querySelectorAll('.track-btn').forEach((btn) => {
                btn.classList.toggle('active', btn.dataset.track === selectedTrack);
            });
        }
        if (trackDesc) {
            trackDesc.textContent = track.vibe;
        }
        if (btnMusic) {
            const shortName = track.id === 'off' ? 'Off' : track.name.split(' ')[0];
            btnMusic.textContent = `🎵 ${shortName}`;
        }
    }

    function updateMapUI() {
        const mapCfg = ARENA_MAP[selectedMap] || arenaMaps[0];
        if (mapSelector) {
            mapSelector.querySelectorAll('.map-btn').forEach((btn) => {
                btn.classList.toggle('active', btn.dataset.map === selectedMap);
            });
        }
        if (mapDesc && mapCfg) {
            mapDesc.textContent = mapCfg.desc;
        }
    }

    if (mapSelector) {
        mapSelector.querySelectorAll('.map-btn').forEach((btn) => {
            btn.addEventListener('click', () => {
                selectedMap = btn.dataset.map;
                localStorage.setItem('hole_map', selectedMap);
                updateMapUI();
                if (state.phase === 'lobby') {
                    setupAttractBackground();
                }
            });
        });
    }

    function renderTrackButtons() {
        if (!trackSelector) return;
        trackSelector.innerHTML = '';
        for (const track of TRACKS) {
            const btn = document.createElement('button');
            btn.type = 'button';
            btn.className = `track-btn ${track.id === selectedTrack ? 'active' : ''}`;
            btn.dataset.track = track.id;
            btn.textContent = track.id === 'off' ? 'Off' : track.name.split(' ')[0];
            btn.addEventListener('click', () => {
                selectedTrack = track.id;
                localStorage.setItem('hole_track', selectedTrack);
                updateTrackUI();
                if (window.HoleSoundtrack && state.phase === 'playing') {
                    window.HoleSoundtrack.setTrack(ensureAudio(), selectedTrack, isMuted);
                }
            });
            trackSelector.appendChild(btn);
        }
        updateTrackUI();
    }

    // Mode buttons
    modeSelector.querySelectorAll('.mode-btn').forEach((btn) => {
        btn.addEventListener('click', () => {
            modeSelector.querySelectorAll('.mode-btn').forEach((b) => b.classList.remove('active'));
            btn.classList.add('active');
            selectedMode = btn.dataset.mode;
            updateLeaderboardFilterLabel();
            fetchLeaderboard(selectedMode, selectedDifficulty);
        });
    });

    // Difficulty buttons
    difficultySelector.querySelectorAll('.diff-btn').forEach((btn) => {
        btn.addEventListener('click', () => {
            selectedDifficulty = btn.dataset.difficulty;
            localStorage.setItem('hole_difficulty', selectedDifficulty);
            updateDifficultyUI();
            fetchLeaderboard(selectedMode, selectedDifficulty);
        });
    });

    btnMute.addEventListener('click', () => {
        isMuted = !isMuted;
        localStorage.setItem('hole_muted', isMuted ? '1' : '0');
        updateMuteButton();
        if (window.HoleSoundtrack) {
            if (!isMuted && state.phase === 'playing') {
                window.HoleSoundtrack.start(ensureAudio(), selectedTrack, false);
            } else {
                window.HoleSoundtrack.setMuted(isMuted);
            }
        }
    });

    if (btnMusic) {
        btnMusic.addEventListener('click', () => {
            const idx = TRACKS.findIndex((t) => t.id === selectedTrack);
            const next = TRACKS[(idx + 1) % TRACKS.length];
            selectedTrack = next.id;
            localStorage.setItem('hole_track', selectedTrack);
            updateTrackUI();
            if (window.HoleSoundtrack) {
                window.HoleSoundtrack.setTrack(ensureAudio(), selectedTrack, isMuted);
            }
            showToast(`Soundtrack: ${next.name} (${next.vibe})`, 1800);
        });
    }

    // Resize handling
    let viewW = window.innerWidth;
    let viewH = window.innerHeight;
    function handleResize() {
        const dpr = Math.min(window.devicePixelRatio || 1, 2);
        viewW = window.innerWidth;
        viewH = window.innerHeight;
        overlayCanvas.width = Math.floor(viewW * dpr);
        overlayCanvas.height = Math.floor(viewH * dpr);
        overlayCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
        if (engine3d) {
            engine3d.resize(viewW, viewH, dpr);
        } else {
            canvas.width = Math.floor(viewW * dpr);
            canvas.height = Math.floor(viewH * dpr);
        }
    }
    window.addEventListener('resize', handleResize);
    window.addEventListener('orientationchange', () => {
        handleResize();
        setTimeout(handleResize, 120);
    });
    if (window.visualViewport) {
        window.visualViewport.addEventListener('resize', handleResize);
    }
    handleResize();

    const parkBlocks = new Set();

    function buildCityGround() {
        parkBlocks.clear();
        const blockCount = WORLD_SIZE / BLOCK_SIZE;
        const mapId = state.mapId || selectedMap || 'metro';
        for (let gy = 0; gy < blockCount; gy++) {
            for (let gx = 0; gx < blockCount; gx++) {
                let isPark = false;
                if (mapId === 'metro') {
                    // Central park around center + classic corner parks
                    isPark = (gx >= 3 && gx <= 4 && gy >= 3 && gy <= 4) || ((gx + gy) % 3 === 0);
                } else if (mapId === 'desert') {
                    // Oasis pockets on outer quadrants
                    isPark = (gx === 1 && gy === 1) || (gx === 6 && gy === 1) || (gx === 1 && gy === 6) || (gx === 6 && gy === 6);
                } else if (mapId === 'dockyard') {
                    // Harbor water slips along top/bottom piers
                    isPark = (gy === 0 && gx % 2 === 1) || (gy === 7 && gx % 2 === 0);
                } else {
                    isPark = ((gx + gy) % 3 === 0);
                }
                if (isPark) parkBlocks.add(`${gx},${gy}`);
            }
        }
        if (engine3d) {
            engine3d.buildCityGround(WORLD_SIZE, BLOCK_SIZE, ROAD_WIDTH, parkBlocks, mapId);
        }
    }

    // Object definitions & spawner (calibrated to 4-tier score & physical radius clearance)
    const OBJECT_DEFS = {
        // Tier 1: Alley (0 – 149 pts)
        person: { r: 7, minRadius: 16, requiredTier: 1, mass: 4, points: 12, height: 10 },
        cone: { r: 8, minRadius: 18, requiredTier: 1, mass: 5, points: 16, height: 12 },
        hydrant: { r: 9, minRadius: 19, requiredTier: 1, mass: 6, points: 20, height: 14 },
        barrel: { r: 10, minRadius: 20, requiredTier: 1, mass: 7, points: 22, height: 15 },
        fence: { r: 11, minRadius: 21, requiredTier: 1, mass: 7, points: 24, height: 12 },
        trash: { r: 11, minRadius: 21, requiredTier: 1, mass: 8, points: 26, height: 16 },
        drone: { r: 15, minRadius: 22, requiredTier: 1, mass: 12, points: 42, height: 18 },
        cart: { r: 16, minRadius: 23, requiredTier: 1, mass: 12, points: 44, height: 16 },
        // Tier 2: Street (150 – 799 pts)
        bench: { r: 14, minRadius: 34, requiredTier: 2, mass: 14, points: 46, height: 14 },
        lamp: { r: 15, minRadius: 35, requiredTier: 2, mass: 15, points: 50, height: 26 },
        bush: { r: 17, minRadius: 35, requiredTier: 2, mass: 16, points: 54, height: 16 },
        car: { r: 22, minRadius: 36, requiredTier: 2, mass: 26, points: 95, height: 18 },
        forklift: { r: 21, minRadius: 36, requiredTier: 2, mass: 24, points: 92, height: 22 },
        tree: { r: 25, minRadius: 38, requiredTier: 2, mass: 30, points: 110, height: 34 },
        palm: { r: 25, minRadius: 38, requiredTier: 2, mass: 30, points: 115, height: 36 },
        stall: { r: 27, minRadius: 40, requiredTier: 2, mass: 34, points: 130, height: 26 },
        tent: { r: 28, minRadius: 40, requiredTier: 2, mass: 36, points: 140, height: 28 },
        // Tier 3: District (800 – 2,999 pts)
        bus: { r: 34, minRadius: 68, requiredTier: 3, mass: 55, points: 210, height: 26 },
        container: { r: 38, minRadius: 70, requiredTier: 3, mass: 75, points: 280, height: 24 },
        billboard: { r: 40, minRadius: 70, requiredTier: 3, mass: 85, points: 320, height: 42 },
        ruin: { r: 44, minRadius: 72, requiredTier: 3, mass: 105, points: 380, height: 34 },
        house: { r: 46, minRadius: 72, requiredTier: 3, mass: 115, points: 420, height: 42 },
        shop: { r: 54, minRadius: 76, requiredTier: 3, mass: 155, points: 560, height: 48 },
        watchtower: { r: 58, minRadius: 80, requiredTier: 3, mass: 190, points: 680, height: 72 },
        warehouse: { r: 66, minRadius: 86, requiredTier: 3, mass: 240, points: 860, height: 52 },
        // Tier 4: Metropolis (Titan) (3,000+ pts)
        apartment: { r: 74, minRadius: 126, requiredTier: 4, mass: 310, points: 1080, height: 78 },
        pyramid: { r: 84, minRadius: 130, requiredTier: 4, mass: 390, points: 1380, height: 74 },
        crane: { r: 90, minRadius: 132, requiredTier: 4, mass: 450, points: 1600, height: 105 },
        tower: { r: 96, minRadius: 134, requiredTier: 4, mass: 540, points: 1950, height: 112 },
        cargo_ship: { r: 118, minRadius: 140, requiredTier: 4, mass: 820, points: 2800, height: 68 },
        clock_tower: { r: 168, minRadius: 155, requiredTier: 4, mass: 1800, points: 5500, height: 170 },
        cyber_spire: { r: 168, minRadius: 155, requiredTier: 4, mass: 1800, points: 5500, height: 180 },
        great_pyramid: { r: 168, minRadius: 155, requiredTier: 4, mass: 1800, points: 5500, height: 150 },
        castle_keep: { r: 168, minRadius: 155, requiredTier: 4, mass: 1800, points: 5500, height: 155 },
        gantry_crane: { r: 168, minRadius: 155, requiredTier: 4, mass: 1800, points: 5500, height: 165 },
    };

    const CAR_COLORS = ['#ff1e38', '#0088ff', '#00e65b', '#ffe600', '#00f0ff', '#ff22cc', '#ff7700', '#a855f7'];
    const BUILDING_PALETTES = [
        { wall: '#ff4d6d', roof: '#ff8fa3' },
        { wall: '#2563eb', roof: '#60a5fa' },
        { wall: '#10b981', roof: '#6ee7b7' },
        { wall: '#f59e0b', roof: '#fde047' },
        { wall: '#8b5cf6', roof: '#c4b5fd' },
        { wall: '#06b6d4', roof: '#67e8f9' },
        { wall: '#ec4899', roof: '#f9a8d4' },
    ];

    let nextObjId = 1;
    let activeWorldRng = null;

    function worldRand() {
        return activeWorldRng ? activeWorldRng() : Math.random();
    }

    function createSeededRng(seed) {
        let a = (seed >>> 0) || 1;
        return function () {
            a = (a + 0x6D2B79F5) >>> 0;
            let t = Math.imul(a ^ (a >>> 15), 1 | a);
            t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
            return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
        };
    }

    function createWorldObject(type, x, y, extra = {}) {
        const def = OBJECT_DEFS[type] || OBJECT_DEFS.trash;
        const isVehicle = type === 'car' || type === 'bus';
        let variant = extra.variant || (type === 'bus' ? 'bus' : 'sedan');
        if (type === 'car' && !extra.variant) {
            const roll = worldRand();
            if (roll < 0.14) variant = 'police';
            else if (roll < 0.34) variant = 'sport';
        }
        return {
            id: nextObjId++,
            type,
            variant,
            x,
            y,
            zBase: extra.zBase ?? 2.0,
            stackedOnId: extra.stackedOnId || null,
            r: def.r * (extra.scale || 1),
            minRadius: (def.minRadius ?? def.r * 1.15) * (extra.scale || 1),
            requiredTier: def.requiredTier || 1,
            mass: def.mass * (extra.scale || 1),
            points: Math.round(def.points * (extra.scale || 1)),
            height: def.height * (extra.scale || 1),
            angle: extra.angle ?? worldRand() * Math.PI * 2,
            color: variant === 'police' ? '#1e293b' : (extra.color || '#cbd5e1'),
            roofColor: extra.roofColor || '#e2e8f0',
            vx: extra.vx || 0,
            vy: extra.vy || 0,
            baseVx: extra.vx || 0,
            baseVy: extra.vy || 0,
            moving: Boolean(extra.moving),
            wheelPhase: isVehicle ? worldRand() * Math.PI * 2 : 0,
            bouncePhase: worldRand() * Math.PI * 2,
            steerAngle: 0,
            braking: false,
            panicking: false,
            exhaustTimer: worldRand() * 0.18,
            skidTimer: 0,
            fallingTo: null,
            fallProgress: 0,
            fallSpin: 0,
        };
    }

    // Spatial Grid for fast lookup
    class SpatialGrid {
        constructor(size, cellSize) {
            this.cellSize = cellSize;
            this.cols = Math.ceil(size / cellSize);
            this.cells = new Map();
        }
        clear() {
            this.cells.clear();
        }
        _key(cx, cy) {
            return cx + cy * this.cols;
        }
        insert(obj) {
            const cx = Math.floor(obj.x / this.cellSize);
            const cy = Math.floor(obj.y / this.cellSize);
            const k = this._key(cx, cy);
            let bucket = this.cells.get(k);
            if (!bucket) {
                bucket = [];
                this.cells.set(k, bucket);
            }
            bucket.push(obj);
        }
        queryRect(x1, y1, x2, y2) {
            const minX = Math.max(0, Math.floor(x1 / this.cellSize));
            const minY = Math.max(0, Math.floor(y1 / this.cellSize));
            const maxX = Math.min(this.cols - 1, Math.floor(x2 / this.cellSize));
            const maxY = Math.min(this.cols - 1, Math.floor(y2 / this.cellSize));
            const out = [];
            for (let cy = minY; cy <= maxY; cy++) {
                for (let cx = minX; cx <= maxX; cx++) {
                    const bucket = this.cells.get(this._key(cx, cy));
                    if (bucket) {
                        for (let i = 0; i < bucket.length; i++) out.push(bucket[i]);
                    }
                }
            }
            return out;
        }
    }

    // Game State
    const state = {
        phase: 'lobby', // 'lobby' | 'playing' | 'gameover'
        mode: 'classic',
        timeRemaining: 120,
        elapsed: 0,
        animTime: 0,
        objects: [],
        outerObjects: [],
        falling: [],
        particles: [],
        skidMarks: [],
        shockwaves: [],
        popups: [],
        holes: [],
        player: null,
        grid: new SpatialGrid(WORLD_SIZE, GRID_CELL),
        camera: {
            x: WORLD_SIZE / 2,
            y: WORLD_SIZE / 2,
            zoom: 1.15,
            zoomOffset: 1.0,
            fov: 0.78,
            shakeIntensity: 0,
            shakeX: 0,
            shakeY: 0,
            yaw: 0,
            pitch: 0.90,
            fwdX: 0,
            fwdY: 1,
            rightX: 1,
            rightY: 0,
            frame: null,
        },
        mapId: 'metro',
        mapConfig: ARENA_MAP.metro || arenaMaps[0],
        comboCount: 0,
        comboTimer: 0,
        input: {
            mouseX: viewW / 2,
            mouseY: viewH / 2,
            mouseActive: false,
            keys: new Set(),
            touchActive: false,
            pointerMode: 'mouse',
            lastTouchTime: 0,
            pinchDist: 0,
            pinchAngle: 0,
            orbitDragging: false,
            lastOrbitX: 0,
            lastOrbitY: 0,
        },
        toastTimeout: null,
        lastFrameTime: performance.now(),
        lastSecondChime: -1,
    };

    const MAX_PARTICLES = 260;
    const MAX_SKID_MARKS = 180;

    function isNearViewport(wx, wy, margin = 220) {
        const aspectFactor = viewH > viewW ? Math.min(1.6, viewH / Math.max(1, viewW)) : 1;
        const halfW = (viewW * aspectFactor) / (2 * state.camera.zoom) + margin;
        const halfH = (viewH * aspectFactor) / (2 * state.camera.zoom) + margin;
        return Math.abs(wx - state.camera.x) <= halfW && Math.abs(wy - state.camera.y) <= halfH;
    }

    function spawnParticle(p) {
        if (state.particles.length >= MAX_PARTICLES) {
            state.particles.shift();
        }
        state.particles.push({
            x: p.x,
            y: p.y,
            z: p.z || 4,
            vx: p.vx || 0,
            vy: p.vy || 0,
            vz: p.vz || 14,
            size: p.size || 4,
            grow: p.grow || 8,
            life: p.life || 0.6,
            maxLife: p.life || 0.6,
            color: p.color || '#cbd5e1',
            alpha: p.alpha ?? 0.72,
            emissive: Boolean(p.emissive),
            gravity: p.gravity || 0,
        });
    }

    function spawnSkidMark(x1, y1, x2, y2, width = 3) {
        if (state.skidMarks.length >= MAX_SKID_MARKS) {
            state.skidMarks.shift();
        }
        state.skidMarks.push({ x1, y1, x2, y2, width, life: 2.2, maxLife: 2.2 });
    }

    function spawnShockwave(x, y, maxRadius, color) {
        state.shockwaves.push({ x, y, radius: maxRadius * 0.35, maxRadius, color, life: 0.45, maxLife: 0.45 });
    }

    function showToast(text, durationMs = 2000) {
        hudToast.textContent = text;
        hudToast.classList.remove('hidden');
        if (state.toastTimeout) clearTimeout(state.toastTimeout);
        state.toastTimeout = setTimeout(() => {
            hudToast.classList.add('hidden');
        }, durationMs);
    }

    const BOT_GROWTH_MULT = {
        easy: 0.42,
        normal: 0.52,
        hard: 0.62,
        extreme: 0.72,
    };

    function radiusFromProgress(score, mass) {
        const effective = Math.max(0, score) * 0.55 + Math.max(0, mass) * 1.1;
        return Math.min(MAX_RADIUS, Math.sqrt(BASE_RADIUS * BASE_RADIUS + effective * 6.5));
    }

    /**
     * Apply mass and score gains to a hole, scaling bot progression slower so
     * rivals take longer to increase in size.
     */
    function applyHoleGain(hole, rawMass, rawPoints, diffCfg, announce = true) {
        const isPlaying = state.phase === 'playing';
        const growthMult = hole.isPlayer
            ? 1
            : (isPlaying ? (BOT_GROWTH_MULT[diffCfg.id] ?? 0.52) : 1);
        const scoreMult = (hole.isPlayer && isPlaying)
            ? (diffCfg.scoreMult || 1)
            : growthMult;
        const gainedPts = rawPoints > 0 ? Math.max(1, Math.round(rawPoints * scoreMult)) : 0;
        hole.mass += rawMass * growthMult;
        hole.score += gainedPts;
        hole.targetRadius = radiusFromProgress(hole.score, hole.mass);
        syncHoleTier(hole, announce);
        return gainedPts;
    }

    function getTierIndexFromScore(score) {
        let idx = 0;
        for (let i = 0; i < TIERS.length; i++) {
            if (score >= TIERS[i].minScore) idx = i;
        }
        return idx;
    }

    function syncHoleTier(hole, announcePlayer = false) {
        const newTier = getTierIndexFromScore(hole.score);
        const tierInfo = TIERS[newTier];
        const leveledUp = newTier > hole.tierIndex;
        hole.tierIndex = newTier;
        hole.rimColor = tierInfo.rimColor;
        hole.isTitan = newTier >= TIERS.length - 1;
        if (leveledUp && announcePlayer && hole.isPlayer && state.phase === 'playing') {
            showToast(`TIER ${tierInfo.tier} UNLOCKED: ${tierInfo.name.toUpperCase()}!`, 2400);
            spawnShockwave(hole.x, hole.y, hole.radius * 1.65, tierInfo.rimColor);
            triggerCameraShake(newTier >= 2 ? 10 : 5);
        }
    }

    function canSwallow(hole, obj) {
        return (hole.tierIndex + 1) >= obj.requiredTier && hole.radius >= obj.minRadius;
    }

    function triggerCameraShake(amount) {
        state.camera.shakeIntensity = Math.min(22, Math.max(state.camera.shakeIntensity || 0, amount));
    }

    function spawnEarlyCluster(cx, cy, mapId) {
        const clusterMap = {
            metro: ['cone', 'trash', 'hydrant', 'fence', 'bush', 'person'],
            cyberpunk: ['cone', 'trash', 'fence', 'lamp', 'drone', 'person'],
            desert: ['barrel', 'fence', 'bush', 'person', 'palm', 'tent'],
            medieval: ['barrel', 'fence', 'cart', 'person', 'bush', 'stall'],
            dockyard: ['cone', 'barrel', 'fence', 'trash', 'person', 'lamp'],
        };
        const pool = clusterMap[mapId] || clusterMap.metro;
        const count = mapId === 'medieval' ? 16 : 12;
        for (let i = 0; i < count; i++) {
            const ang = (i / count) * Math.PI * 2 + worldRand() * 0.35;
            const dist = 95 + worldRand() * 95;
            const px = Math.max(60, Math.min(WORLD_SIZE - 60, cx + Math.cos(ang) * dist));
            const py = Math.max(60, Math.min(WORLD_SIZE - 60, cy + Math.sin(ang) * dist));
            const pType = pool[i % pool.length];
            state.objects.push(createWorldObject(pType, px, py, {
                color: CAR_COLORS[Math.floor(worldRand() * CAR_COLORS.length)],
            }));
        }
    }

    function isOuterParkBlock(gx, gy) {
        return ((((gx + gy) % 3) + 3) % 3) === 0;
    }

    function populateNaturalOuterObjects(mapId) {
        const pushOuter = (type, x, y, opts = {}) => {
            state.outerObjects.push(createWorldObject(type, x, y, { zBase: -1.8, ...opts }));
        };
        const scatterAroundSides = (countPerSide, minOff, maxOff, fn) => {
            for (let side = 0; side < 4; side++) {
                for (let i = 0; i < countPerSide; i++) {
                    const t = (i + 0.2 + worldRand() * 0.6) / countPerSide;
                    const along = -420 + t * (WORLD_SIZE + 840);
                    const off = minOff + worldRand() * (maxOff - minOff);
                    let x = 0, y = 0;
                    if (side === 0) { x = along; y = -off; }
                    else if (side === 1) { x = along; y = WORLD_SIZE + off; }
                    else if (side === 2) { x = -off; y = along; }
                    else { x = WORLD_SIZE + off; y = along; }
                    fn(x, y, side, i);
                }
            }
        };

        if (mapId === 'desert') {
            // Outer pyramids & monumental great pyramids on the sand
            scatterAroundSides(6, 220, 960, (x, y, side, i) => {
                const isGreat = i % 3 === 1;
                pushOuter(isGreat ? 'great_pyramid' : 'pyramid', x, y, {
                    angle: 0,
                    scale: isGreat ? 0.95 + worldRand() * 0.35 : 1.05 + worldRand() * 0.45,
                    color: '#eab308',
                    roofColor: '#fef08a',
                });
            });
            // Scattered sandstone ruins, desert palms & nomad tents
            scatterAroundSides(9, 130, 760, (x, y, side, i) => {
                const roll = i % 3;
                if (roll === 0) {
                    pushOuter('ruin', x, y, { angle: worldRand() * Math.PI * 2 });
                } else if (roll === 1) {
                    pushOuter('palm', x, y, { scale: 1.0 + worldRand() * 0.45 });
                } else {
                    pushOuter('tent', x, y, {
                        color: CAR_COLORS[i % CAR_COLORS.length],
                        roofColor: '#fef08a',
                    });
                }
            });
        } else if (mapId === 'medieval') {
            // Countryside trees, cottages, stalls & outer stone watchtowers beyond the moat
            scatterAroundSides(14, 340, 940, (x, y, side, i) => {
                if (i % 5 === 0) {
                    pushOuter('watchtower', x, y, { angle: 0, color: '#94a3b8', roofColor: '#ef4444' });
                } else if (i % 4 === 1) {
                    const pal = BUILDING_PALETTES[i % BUILDING_PALETTES.length];
                    pushOuter('house', x, y, { angle: 0, color: pal.wall, roofColor: pal.roof });
                } else if (i % 4 === 2) {
                    pushOuter('stall', x, y, { color: CAR_COLORS[i % CAR_COLORS.length] });
                } else {
                    pushOuter('tree', x, y, { scale: 1.0 + worldRand() * 0.55 });
                }
            });
        } else if (mapId === 'dockyard') {
            // Moored cargo ships out on the harbor ocean
            scatterAroundSides(5, 290, 920, (x, y, side) => {
                const mid = WORLD_SIZE * 0.5;
                if (Math.abs(x - mid) < 160 || Math.abs(y - mid) < 160) return;
                pushOuter('cargo_ship', x, y, {
                    angle: side < 2 ? 0 : Math.PI / 2,
                    zBase: -2.0,
                });
            });
            // Cranes & stacked containers along the 4 breakwater piers
            const mid = WORLD_SIZE * 0.5;
            const pierSpots = [
                [mid, -340, 0], [mid, -680, 0],
                [mid, WORLD_SIZE + 340, 0], [mid, WORLD_SIZE + 680, 0],
                [-340, mid, Math.PI / 2], [-680, mid, Math.PI / 2],
                [WORLD_SIZE + 340, mid, Math.PI / 2], [WORLD_SIZE + 680, mid, Math.PI / 2],
            ];
            pierSpots.forEach(([px, py, ang], idx) => {
                if (idx % 2 === 0) {
                    pushOuter('crane', px, py, { angle: ang, color: '#f59e0b', roofColor: '#ef4444', zBase: 1.0 });
                } else {
                    pushOuter('container', px, py, { angle: ang, color: CAR_COLORS[idx % CAR_COLORS.length], zBase: 1.0 });
                    pushOuter('container', px, py, { angle: ang, color: CAR_COLORS[(idx + 2) % CAR_COLORS.length], zBase: 33.0 });
                }
            });
        }
    }

    function populateBlockObjects(targetList, gx, gy, mapId, blockCount, center, isPark, isOuterRing, isDecorOnly) {
        const bx = gx * BLOCK_SIZE + ROAD_WIDTH / 2;
        const by = gy * BLOCK_SIZE + ROAD_WIDTH / 2;
        const bw = BLOCK_SIZE - ROAD_WIDTH;
        const cx = bx + bw / 2;
        const cy = by + bw / 2;
        const isCenterQuad = !isDecorOnly && Math.hypot(cx - center, cy - center) < 260;

        if (mapId === 'cyberpunk') {
            if (isPark) {
                for (let i = 0; i < 4; i++) {
                    targetList.push(createWorldObject('billboard', bx + 55 + worldRand() * (bw - 110), by + 55 + worldRand() * (bw - 110), {
                        color: i % 2 === 0 ? '#00f0ff' : '#ff22cc',
                    }));
                }
                for (let i = 0; i < (isDecorOnly ? 2 : 4); i++) {
                    targetList.push(createWorldObject('drone', bx + 40 + worldRand() * (bw - 80), by + 40 + worldRand() * (bw - 80), {
                        color: i % 2 === 0 ? '#00f0ff' : '#a855f7',
                        moving: !isDecorOnly,
                        vx: isDecorOnly ? 0 : (worldRand() - 0.5) * 65,
                        vy: isDecorOnly ? 0 : (worldRand() - 0.5) * 65,
                    }));
                }
            } else if (!isCenterQuad) {
                const offsets = isOuterRing ? [[0, 0]] : [[-68, -68], [68, 68]];
                for (const [ox, oy] of offsets) {
                    const bType = isOuterRing ? 'tower' : (worldRand() < 0.6 ? 'apartment' : 'shop');
                    targetList.push(createWorldObject(bType, cx + ox, cy + oy, {
                        angle: 0,
                        color: worldRand() < 0.5 ? '#1e293b' : '#312e81',
                        roofColor: worldRand() < 0.5 ? '#00f0ff' : '#ff22cc',
                    }));
                }
                targetList.push(createWorldObject('billboard', cx + 78, cy - 78, { color: '#ff22cc' }));
            }
        } else if (mapId === 'desert') {
            if (isPark) {
                for (let i = 0; i < 6; i++) {
                    targetList.push(createWorldObject('palm', bx + 38 + worldRand() * (bw - 76), by + 38 + worldRand() * (bw - 76)));
                }
                for (let i = 0; i < 4; i++) {
                    targetList.push(createWorldObject('tent', bx + 48 + worldRand() * (bw - 96), by + 48 + worldRand() * (bw - 96), {
                        color: CAR_COLORS[i % CAR_COLORS.length],
                        roofColor: '#ffffff',
                    }));
                }
            } else if (!isCenterQuad) {
                const roll = worldRand();
                if (isOuterRing && roll < 0.55) {
                    targetList.push(createWorldObject('pyramid', cx, cy, { angle: 0, color: '#eab308', roofColor: '#fef08a' }));
                } else if (roll < 0.6) {
                    for (const [ox, oy] of [[-68, -68], [68, 68]]) {
                        targetList.push(createWorldObject('ruin', cx + ox, cy + oy));
                    }
                } else {
                    for (const [ox, oy] of [[-70, -70], [70, -70], [-70, 70], [70, 70]]) {
                        targetList.push(createWorldObject(worldRand() < 0.5 ? 'tent' : 'palm', cx + ox, cy + oy, {
                            color: CAR_COLORS[Math.floor(worldRand() * CAR_COLORS.length)],
                            roofColor: '#fef08a',
                        }));
                    }
                }
            }
        } else if (mapId === 'medieval') {
            if (isPark) {
                for (let i = 0; i < 7; i++) {
                    targetList.push(createWorldObject('tree', bx + 38 + worldRand() * (bw - 76), by + 38 + worldRand() * (bw - 76)));
                }
                for (let i = 0; i < 6; i++) {
                    targetList.push(createWorldObject('stall', bx + 42 + worldRand() * (bw - 84), by + 42 + worldRand() * (bw - 84), {
                        color: CAR_COLORS[i % CAR_COLORS.length],
                    }));
                }
            } else if (!isCenterQuad) {
                const roll = worldRand();
                if (isOuterRing && roll < 0.45) {
                    targetList.push(createWorldObject('watchtower', cx, cy, { angle: 0, color: '#94a3b8', roofColor: '#ef4444' }));
                } else {
                    for (const [ox, oy] of [[-72, -72], [72, -72], [-72, 72], [72, 72]]) {
                        const bType = worldRand() < 0.45 ? 'house' : 'stall';
                        const pal = BUILDING_PALETTES[Math.floor(worldRand() * BUILDING_PALETTES.length)];
                        targetList.push(createWorldObject(bType, cx + ox, cy + oy, {
                            angle: 0,
                            color: pal.wall,
                            roofColor: pal.roof,
                        }));
                    }
                }
                for (let b = 0; b < (isDecorOnly ? 3 : 5); b++) {
                    targetList.push(createWorldObject(b % 2 === 0 ? 'barrel' : 'cart', bx + 26 + worldRand() * (bw - 52), by + 26 + worldRand() * (bw - 52), {
                        color: '#b45309',
                    }));
                }
            }
        } else if (mapId === 'dockyard') {
            if (isPark) {
                targetList.push(createWorldObject('cargo_ship', cx, cy, { angle: 0 }));
            } else if (!isCenterQuad) {
                const roll = worldRand();
                if (isOuterRing && roll < 0.42) {
                    targetList.push(createWorldObject('crane', cx, cy, { angle: 0, color: '#f59e0b', roofColor: '#ef4444' }));
                } else if (roll < 0.38) {
                    targetList.push(createWorldObject('warehouse', cx, cy, { angle: 0, color: '#475569', roofColor: '#94a3b8' }));
                } else {
                    for (const rowY of [-62, 62]) {
                        const colBot = CAR_COLORS[Math.floor(worldRand() * CAR_COLORS.length)];
                        const colTop = CAR_COLORS[Math.floor(worldRand() * CAR_COLORS.length)];
                        const bottom = createWorldObject('container', cx, cy + rowY, { angle: 0, color: colBot, zBase: 2.0 });
                        const top = createWorldObject('container', cx, cy + rowY, {
                            angle: 0,
                            color: colTop,
                            zBase: 34.0,
                            stackedOnId: isDecorOnly ? null : bottom.id,
                        });
                        targetList.push(bottom, top);
                    }
                }
            }
        } else {
            // Classic Metro
            if (isPark) {
                for (let i = 0; i < 6; i++) {
                    targetList.push(createWorldObject('tree', bx + 38 + worldRand() * (bw - 76), by + 38 + worldRand() * (bw - 76), {
                        scale: 0.9 + worldRand() * 0.3,
                        color: '#15803d',
                    }));
                }
                for (let i = 0; i < 5; i++) {
                    targetList.push(createWorldObject('bush', bx + 26 + worldRand() * (bw - 52), by + 26 + worldRand() * (bw - 52), {
                        color: '#22c55e',
                    }));
                }
                for (let i = 0; i < 3; i++) {
                    targetList.push(createWorldObject('bench', bx + 40 + worldRand() * (bw - 80), by + 40 + worldRand() * (bw - 80), {
                        color: '#b45309',
                    }));
                }
            } else if (!isCenterQuad) {
                const roll = worldRand();
                if (isOuterRing && roll < 0.45) {
                    const pal = BUILDING_PALETTES[Math.floor(worldRand() * BUILDING_PALETTES.length)];
                    targetList.push(createWorldObject('tower', cx, cy, { angle: 0, color: pal.wall, roofColor: pal.roof }));
                } else if (roll < 0.55) {
                    for (const [ox, oy] of [[-68, -68], [68, 68]]) {
                        const pal = BUILDING_PALETTES[Math.floor(worldRand() * BUILDING_PALETTES.length)];
                        targetList.push(createWorldObject('apartment', cx + ox, cy + oy, { angle: 0, color: pal.wall, roofColor: pal.roof }));
                    }
                } else {
                    for (const [ox, oy] of [[-75, -75], [75, -75], [-75, 75], [75, 75]]) {
                        const pal = BUILDING_PALETTES[Math.floor(worldRand() * BUILDING_PALETTES.length)];
                        const bType = worldRand() < 0.55 ? 'house' : 'shop';
                        targetList.push(createWorldObject(bType, cx + ox, cy + oy, { angle: 0, color: pal.wall, roofColor: pal.roof }));
                    }
                }
            }
        }

        // Sidewalk perimeter props
        const perimeterByMap = {
            metro: ['person', 'person', 'cone', 'hydrant', 'trash', 'lamp', 'fence'],
            cyberpunk: ['person', 'drone', 'cone', 'trash', 'lamp', 'fence'],
            desert: ['person', 'barrel', 'fence', 'palm', 'bush'],
            medieval: ['person', 'barrel', 'barrel', 'cart', 'fence', 'lamp'],
            dockyard: ['person', 'barrel', 'cone', 'fence', 'lamp', 'trash'],
        };
        const props = perimeterByMap[mapId] || perimeterByMap.metro;
        const propLimit = isDecorOnly ? 3 : props.length;
        for (let pi = 0; pi < propLimit; pi++) {
            const pType = props[pi];
            const edge = Math.floor(worldRand() * 4);
            let px = bx + 10 + worldRand() * (bw - 20);
            let py = by + 10 + worldRand() * (bw - 20);
            if (edge === 0) py = by + 10;
            else if (edge === 1) py = by + bw - 10;
            else if (edge === 2) px = bx + 10;
            else px = bx + bw - 10;

            const isPerson = pType === 'person';
            targetList.push(createWorldObject(pType, px, py, {
                color: CAR_COLORS[Math.floor(worldRand() * CAR_COLORS.length)],
                moving: !isDecorOnly && isPerson,
                vx: (!isDecorOnly && isPerson) ? (worldRand() - 0.5) * 28 : 0,
                vy: (!isDecorOnly && isPerson) ? (worldRand() - 0.5) * 28 : 0,
            }));
        }
    }

    function populateCityObjects(seed = null) {
        nextObjId = 1;
        activeWorldRng = seed ? createSeededRng(seed) : null;
        state.objects = [];
        state.outerObjects = [];
        state.falling = [];
        const blockCount = WORLD_SIZE / BLOCK_SIZE;
        const mapId = state.mapId || selectedMap || 'metro';
        const center = WORLD_SIZE / 2;

        // Center-Map High-Value Landmark (requires Tier 5 Metropolis >= 8.1m)
        const landmarkByMap = {
            metro: { type: 'clock_tower', color: '#e2e8f0', roofColor: '#10b981' },
            cyberpunk: { type: 'cyber_spire', color: '#00f0ff', roofColor: '#ff22cc' },
            desert: { type: 'great_pyramid', color: '#eab308', roofColor: '#fde047' },
            medieval: { type: 'castle_keep', color: '#94a3b8', roofColor: '#ef4444' },
            dockyard: { type: 'gantry_crane', color: '#f59e0b', roofColor: '#ef4444' },
        };
        const lm = landmarkByMap[mapId] || landmarkByMap.metro;
        state.objects.push(createWorldObject(lm.type, center, center, {
            angle: 0,
            color: lm.color,
            roofColor: lm.roofColor,
        }));

        // Playable city blocks inside the arena
        for (let gy = 0; gy < blockCount; gy++) {
            for (let gx = 0; gx < blockCount; gx++) {
                const isPark = parkBlocks.has(`${gx},${gy}`);
                const isOuterRing = gx === 0 || gx === blockCount - 1 || gy === 0 || gy === blockCount - 1;
                populateBlockObjects(state.objects, gx, gy, mapId, blockCount, center, isPark, isOuterRing, false);
            }
        }

        // Matching non-eatable teaser scenery outside the arena walls
        if (mapId === 'metro' || mapId === 'cyberpunk') {
            for (let gy = -2; gy <= blockCount + 1; gy++) {
                for (let gx = -2; gx <= blockCount + 1; gx++) {
                    if (gx >= 0 && gx < blockCount && gy >= 0 && gy < blockCount) continue;
                    const isPark = isOuterParkBlock(gx, gy);
                    const isOuterRing = (gx + gy) % 2 === 0;
                    populateBlockObjects(state.outerObjects, gx, gy, mapId, blockCount, center, isPark, isOuterRing, true);
                }
            }
        } else {
            populateNaturalOuterObjects(mapId);
        }

        // Moving traffic / caravans / forklifts along avenues
        for (let i = 1; i < blockCount; i++) {
            const roadCenter = i * BLOCK_SIZE;
            for (let k = 0; k < 5; k++) {
                const dir = worldRand() < 0.5 ? 1 : -1;
                const laneOffset = dir * 20;
                const horizontal = worldRand() < 0.5;
                let vType = worldRand() < 0.22 ? 'bus' : 'car';
                if (mapId === 'desert') vType = worldRand() < 0.45 ? 'cart' : 'car';
                else if (mapId === 'medieval') vType = 'cart';
                else if (mapId === 'dockyard') vType = worldRand() < 0.55 ? 'forklift' : 'car';

                const speed = (vType === 'bus' ? 65 : vType === 'cart' ? 52 : 95) * dir;
                const color = vType === 'bus' || vType === 'forklift' ? '#f59e0b' : CAR_COLORS[Math.floor(worldRand() * CAR_COLORS.length)];
                if (horizontal) {
                    state.objects.push(createWorldObject(vType, worldRand() * WORLD_SIZE, roadCenter + laneOffset, {
                        angle: dir > 0 ? 0 : Math.PI,
                        vx: speed,
                        vy: 0,
                        moving: true,
                        color,
                    }));
                } else {
                    state.objects.push(createWorldObject(vType, roadCenter + laneOffset, worldRand() * WORLD_SIZE, {
                        angle: dir > 0 ? Math.PI / 2 : -Math.PI / 2,
                        vx: 0,
                        vy: speed,
                        moving: true,
                        color,
                    }));
                }
            }
        }
        activeWorldRng = null;
        nextObjId = Math.max(nextObjId, 1000000);
    }

    function spawnAmbientProp() {
        const mapId = state.mapId || selectedMap || 'metro';
        const poolByMap = {
            metro: ['person', 'cone', 'hydrant', 'trash', 'bench', 'bush', 'car', 'tree'],
            cyberpunk: ['person', 'cone', 'trash', 'fence', 'drone', 'car'],
            desert: ['person', 'barrel', 'fence', 'palm', 'bush', 'cart'],
            medieval: ['person', 'barrel', 'cart', 'fence', 'bush', 'stall', 'tree'],
            dockyard: ['person', 'barrel', 'cone', 'fence', 'trash', 'forklift'],
        };
        const types = poolByMap[mapId] || poolByMap.metro;
        const type = types[Math.floor(Math.random() * types.length)];
        const blockCount = WORLD_SIZE / BLOCK_SIZE;
        let gx = Math.floor(Math.random() * blockCount);
        let gy = Math.floor(Math.random() * blockCount);
        // Prioritize outer catch-up pockets 45% of the time so respawned holes rebuild quickly
        if (Math.random() < 0.45) {
            if (Math.random() < 0.5) gx = Math.random() < 0.5 ? 0 : blockCount - 1;
            else gy = Math.random() < 0.5 ? 0 : blockCount - 1;
        }
        const x = gx * BLOCK_SIZE + 40 + Math.random() * (BLOCK_SIZE - 80);
        const y = gy * BLOCK_SIZE + 40 + Math.random() * (BLOCK_SIZE - 80);
        state.objects.push(createWorldObject(type, x, y, {
            color: CAR_COLORS[Math.floor(Math.random() * CAR_COLORS.length)],
        }));
    }

    function createHole({ id, name, skinId, isPlayer, isBot = false, isRemote = false, x, y }) {
        const skin = SKIN_MAP[skinId] || skins[0];
        return {
            id,
            name,
            skin,
            isPlayer,
            isBot,
            isRemote,
            x,
            y,
            netTargetX: x,
            netTargetY: y,
            netExtrapAge: 0,
            vx: 0,
            vy: 0,
            mass: 0,
            radius: BASE_RADIUS,
            targetRadius: BASE_RADIUS,
            maxRadius: BASE_RADIUS,
            tierIndex: 0,
            rimColor: TIERS[0].rimColor,
            isTitan: false,
            score: 0,
            objectsEaten: 0,
            holesEaten: 0,
            respawnTimer: 0,
            alive: true,
            aiTargetX: x,
            aiTargetY: y,
            aiTimer: 0,
        };
    }

    function findSafeSpawn(minDist = 220) {
        for (let attempt = 0; attempt < 25; attempt++) {
            const x = 140 + Math.random() * (WORLD_SIZE - 280);
            const y = 140 + Math.random() * (WORLD_SIZE - 280);
            if (Math.hypot(x - WORLD_SIZE / 2, y - WORLD_SIZE / 2) < 230) continue;
            let safe = true;
            for (const h of state.holes) {
                if (h.alive && Math.hypot(h.x - x, h.y - y) < minDist + h.radius) {
                    safe = false;
                    break;
                }
            }
            if (safe) return { x, y };
        }
        return { x: WORLD_SIZE / 2 - 340, y: WORLD_SIZE / 2 - 340 };
    }

    function startMatch() {
        stopMultiplayerSync();
        mpState.active = false;
        if (hudRoomBadge) hudRoomBadge.classList.add('hidden');
        if (mpStandingsWrap) mpStandingsWrap.classList.add('hidden');

        const ac = ensureAudio();
        if (window.HoleSoundtrack) {
            window.HoleSoundtrack.start(ac, selectedTrack, isMuted);
        }
        const playerName = (playerNameInput.value || '').trim().slice(0, 24) || 'Void Walker';
        localStorage.setItem('hole_name', playerName);

        const diffCfg = DIFFICULTY_MAP[selectedDifficulty] || DIFFICULTY_MAP.normal;
        const mapCfg = ARENA_MAP[selectedMap] || arenaMaps[0];
        state.mode = selectedMode;
        state.difficulty = selectedDifficulty;
        state.difficultyConfig = diffCfg;
        state.mapId = mapCfg.id;
        state.mapConfig = mapCfg;
        state.comboCount = 0;
        state.comboTimer = 0;
        state.timeRemaining = MODE_DURATION[selectedMode] || 0;
        state.elapsed = 0;
        state.lastSecondChime = -1;
        state.particles = [];
        state.skidMarks = [];
        state.shockwaves = [];
        state.popups = [];
        state.holes = [];

        buildCityGround();
        populateCityObjects();

        const pPos = { x: WORLD_SIZE * 0.5 - 260, y: WORLD_SIZE * 0.5 + 220 };
        state.player = createHole({
            id: 'player',
            name: playerName,
            skinId: selectedSkin,
            isPlayer: true,
            x: pPos.x,
            y: pPos.y,
        });
        state.holes.push(state.player);
        spawnEarlyCluster(pPos.x, pPos.y, state.mapId);

        // Spawn AI rivals scaled by difficulty
        for (let idx = 0; idx < diffCfg.botCount; idx++) {
            const botName = BOT_NAMES[idx % BOT_NAMES.length];
            const pos = findSafeSpawn(260);
            const skinObj = skins[(idx + 1) % skins.length];
            const bot = createHole({
                id: `bot-${idx}`,
                name: botName,
                skinId: skinObj.id,
                isPlayer: false,
                isBot: true,
                x: pos.x,
                y: pos.y,
            });
            if (diffCfg.botStartMassMax > 0) {
                const startMass = diffCfg.botStartMassMin + Math.random() * (diffCfg.botStartMassMax - diffCfg.botStartMassMin);
                bot.mass = startMass;
                bot.score = Math.round(startMass * 2.8);
                bot.targetRadius = radiusFromProgress(bot.score, bot.mass);
                bot.radius = bot.targetRadius;
                bot.maxRadius = bot.radius;
                syncHoleTier(bot, false);
            }
            state.holes.push(bot);
            spawnEarlyCluster(pos.x, pos.y, state.mapId);
        }

        state.camera.x = state.player.x;
        state.camera.y = state.player.y;
        state.camera.zoom = 1.15;
        state.camera.fov = TIERS[0].fov;
        state.camera.shakeIntensity = 0;
        state.camera.shakeX = 0;
        state.camera.shakeY = 0;
        state.camera.yaw = 0;
        state.camera.pitch = 0.90;
        state.camera.zoomOffset = 1.0;

        state.input.touchActive = false;
        state.input.mouseActive = false;
        state.input.orbitDragging = false;
        state.input.pinchDist = 0;
        state.input.keys.clear();

        state.phase = 'playing';
        lobbyOverlay.classList.add('hidden');
        if (pauseOverlay) pauseOverlay.classList.add('hidden');
        gameoverOverlay.classList.add('hidden');
        hudEl.classList.remove('hidden');
        hudTimer.classList.remove('urgent');
        hudToast.classList.add('hidden');
        if (btnPause) {
            btnPause.classList.remove('hidden');
            btnPause.textContent = '⏸ Pause';
        }
        if (hudDiffBadge) {
            hudDiffBadge.textContent = diffCfg.name;
            hudDiffBadge.className = `diff-badge diff-${diffCfg.id}`;
        }
        if (hudMapBadge) {
            hudMapBadge.textContent = `${mapCfg.icon} ${mapCfg.short}`;
        }
        updateMuteButton();
        btnEndMatch.textContent = state.mode === 'endless' ? '⏹ Finish' : '⏹ Quit';
    }

    function startMultiplayerMatch(room) {
        stopRoomPolling();
        stopMultiplayerSync();

        mpState.active = true;
        mpState.room = room;
        mpState.lastEventSeq = (room.elapsed && room.elapsed > 0.5) ? 0 : (room.event_seq || 0);
        mpState.pendingEatenIds = [];
        mpState.pendingEliminations = [];
        mpState.syncInFlight = false;
        mpState.lastElimToastAt = 0;

        const ac = ensureAudio();
        if (window.HoleSoundtrack) {
            window.HoleSoundtrack.start(ac, selectedTrack, isMuted);
        }

        const diffCfg = DIFFICULTY_MAP[room.difficulty] || DIFFICULTY_MAP.normal;
        const mapCfg = ARENA_MAP[room.map_id] || arenaMaps[0];
        state.mode = room.mode;
        state.difficulty = room.difficulty;
        state.difficultyConfig = diffCfg;
        state.mapId = mapCfg.id;
        state.mapConfig = mapCfg;
        state.comboCount = 0;
        state.comboTimer = 0;
        state.timeRemaining = room.time_remaining ?? (MODE_DURATIONS_SAFE(room.mode));
        state.elapsed = room.elapsed || 0;
        state.lastSecondChime = -1;
        state.particles = [];
        state.skidMarks = [];
        state.shockwaves = [];
        state.popups = [];
        state.holes = [];

        buildCityGround();
        populateCityObjects(room.seed);

        const totalPlayers = Math.max(2, room.players.length);
        const me = room.players.find((p) => p.id === mpClientId) || room.players[0];

        // Deterministic early clusters around the multiplayer spawn ring
        const ringRng = createSeededRng((room.seed || 1) + 7);
        for (let idx = 0; idx < room.players.length; idx++) {
            const rp = room.players[idx];
            const ang = ((rp.spawn_index ?? idx) * Math.PI * 2) / totalPlayers;
            const sx = WORLD_SIZE * 0.5 + Math.cos(ang) * 440;
            const sy = WORLD_SIZE * 0.5 + Math.sin(ang) * 440;
            if (rp.id === me.id) {
                state.player = createHole({
                    id: rp.id,
                    name: rp.name,
                    skinId: rp.skin,
                    isPlayer: true,
                    isBot: false,
                    isRemote: false,
                    x: sx,
                    y: sy,
                });
                state.holes.push(state.player);
            } else {
                const remote = createHole({
                    id: rp.id,
                    name: rp.name,
                    skinId: rp.skin,
                    isPlayer: false,
                    isBot: false,
                    isRemote: true,
                    x: rp.score > 0 ? rp.x : sx,
                    y: rp.score > 0 ? rp.y : sy,
                });
                state.holes.push(remote);
            }
            // Spawn shared small props around each spawn ring slot
            for (let c = 0; c < 8; c++) {
                const cAng = (c / 8) * Math.PI * 2 + ringRng() * 0.2;
                const cDist = 90 + ringRng() * 85;
                state.objects.push(createWorldObject(c % 2 === 0 ? 'cone' : 'hydrant', sx + Math.cos(cAng) * cDist, sy + Math.sin(cAng) * cDist, {
                    color: CAR_COLORS[c % CAR_COLORS.length],
                }));
            }
        }

        if (room.fill_bots) {
            const isHost = room.host_id === mpClientId;
            if (isHost) {
                const botCount = Math.min(6, diffCfg.botCount);
                for (let idx = 0; idx < botCount; idx++) {
                    const botName = BOT_NAMES[idx % BOT_NAMES.length];
                    const pos = findSafeSpawn(260);
                    const skinObj = skins[(idx + 1) % skins.length];
                    const bot = createHole({
                        id: `bot-${idx}`,
                        name: botName,
                        skinId: skinObj.id,
                        isPlayer: false,
                        isBot: true,
                        isRemote: false,
                        x: pos.x,
                        y: pos.y,
                    });
                    state.holes.push(bot);
                }
            } else if (Array.isArray(room.bots)) {
                for (const b of room.bots) {
                    const remoteBot = createHole({
                        id: b.id,
                        name: b.name,
                        skinId: b.skin,
                        isPlayer: false,
                        isBot: true,
                        isRemote: true,
                        x: b.x,
                        y: b.y,
                    });
                    state.holes.push(remoteBot);
                }
            }
        }

        state.camera.x = state.player.x;
        state.camera.y = state.player.y;
        state.camera.zoom = 1.15;
        state.camera.fov = TIERS[0].fov;
        state.camera.shakeIntensity = 0;
        state.camera.shakeX = 0;
        state.camera.shakeY = 0;
        state.camera.yaw = 0;
        state.camera.pitch = 0.90;
        state.camera.zoomOffset = 1.0;

        state.input.touchActive = false;
        state.input.mouseActive = false;
        state.input.orbitDragging = false;
        state.input.pinchDist = 0;
        state.input.keys.clear();

        state.phase = 'playing';
        lobbyOverlay.classList.add('hidden');
        if (pauseOverlay) pauseOverlay.classList.add('hidden');
        gameoverOverlay.classList.add('hidden');
        if (mpStandingsWrap) mpStandingsWrap.classList.add('hidden');
        hudEl.classList.remove('hidden');
        hudTimer.classList.remove('urgent');
        hudToast.classList.add('hidden');
        if (btnPause) btnPause.classList.add('hidden');
        if (hudRoomBadge) {
            hudRoomBadge.textContent = `🌐 ${room.code} • ${room.players.length}P`;
            hudRoomBadge.classList.remove('hidden');
        }
        if (hudDiffBadge) {
            hudDiffBadge.textContent = diffCfg.name;
            hudDiffBadge.className = `diff-badge diff-${diffCfg.id}`;
        }
        if (hudMapBadge) {
            hudMapBadge.textContent = `${mapCfg.icon} ${mapCfg.short}`;
        }
        updateMuteButton();
        btnEndMatch.textContent = '⏹ Leave';
        showToast(`Multiplayer Match Started! Room ${room.code}`, 2400);

        startMultiplayerSync();
    }

    function MODE_DURATIONS_SAFE(mode) {
        return MODE_DURATION[mode] || 0;
    }

    function setupAttractBackground() {
        state.mapId = selectedMap || 'metro';
        state.mapConfig = ARENA_MAP[state.mapId] || arenaMaps[0];
        buildCityGround();
        populateCityObjects();
        state.particles = [];
        state.skidMarks = [];
        state.shockwaves = [];
        state.holes = [];
        for (let i = 0; i < 6; i++) {
            const skinObj = skins[i % skins.length];
            const hole = createHole({
                id: `attract-${i}`,
                name: BOT_NAMES[i],
                skinId: skinObj.id,
                isPlayer: false,
                x: 400 + Math.random() * (WORLD_SIZE - 800),
                y: 400 + Math.random() * (WORLD_SIZE - 800),
            });
            hole.mass = 200 + Math.random() * 1400;
            hole.score = Math.round(hole.mass * 2.4);
            hole.targetRadius = radiusFromProgress(hole.score, hole.mass);
            hole.radius = hole.targetRadius;
            syncHoleTier(hole, false);
            state.holes.push(hole);
        }
        state.camera.x = WORLD_SIZE / 2;
        state.camera.y = WORLD_SIZE / 2;
        state.camera.zoom = 0.85;
    }

    // Input listeners (steering + 3D camera orbit/zoom)
    canvas.addEventListener('contextmenu', (e) => e.preventDefault());

    canvas.addEventListener('mousedown', (e) => {
        if (e.button === 2) {
            state.input.orbitDragging = true;
            state.input.lastOrbitX = e.clientX;
            state.input.lastOrbitY = e.clientY;
        }
    });

    window.addEventListener('mouseup', (e) => {
        if (e.button === 2) state.input.orbitDragging = false;
    });

    window.addEventListener('mousemove', (e) => {
        if (state.input.orbitDragging && state.phase === 'playing') {
            const dx = e.clientX - state.input.lastOrbitX;
            const dy = e.clientY - state.input.lastOrbitY;
            state.input.lastOrbitX = e.clientX;
            state.input.lastOrbitY = e.clientY;
            state.camera.yaw += dx * 0.008;
            state.camera.pitch = Math.max(0.42, Math.min(1.32, state.camera.pitch + dy * 0.006));
            return;
        }
        // Ignore synthetic mousemove fired by mobile browsers right after touch events
        if (performance.now() - state.input.lastTouchTime < 600) return;
        state.input.pointerMode = 'mouse';
        state.input.mouseX = e.clientX;
        state.input.mouseY = e.clientY;
        state.input.mouseActive = true;
    });

    canvas.addEventListener('wheel', (e) => {
        if (state.phase !== 'playing') return;
        e.preventDefault();
        const factor = e.deltaY > 0 ? 0.92 : 1.08;
        state.camera.zoomOffset = Math.max(0.62, Math.min(1.65, state.camera.zoomOffset * factor));
    }, { passive: false });

    function getTouchMetrics(t0, t1) {
        const dx = t1.clientX - t0.clientX;
        const dy = t1.clientY - t0.clientY;
        return {
            dist: Math.hypot(dx, dy),
            angle: Math.atan2(dy, dx),
        };
    }

    canvas.addEventListener('touchstart', (e) => {
        if (state.phase === 'playing') e.preventDefault();
        state.input.lastTouchTime = performance.now();
        state.input.pointerMode = 'touch';
        if (e.touches.length === 1) {
            state.input.mouseX = e.touches[0].clientX;
            state.input.mouseY = e.touches[0].clientY;
            state.input.touchActive = true;
            state.input.mouseActive = true;
            state.input.pinchDist = 0;
        } else if (e.touches.length >= 2) {
            const metrics = getTouchMetrics(e.touches[0], e.touches[1]);
            state.input.pinchDist = metrics.dist;
            state.input.pinchAngle = metrics.angle;
            state.input.touchActive = false;
            state.input.mouseActive = false;
        }
    }, { passive: false });

    canvas.addEventListener('touchmove', (e) => {
        if (state.phase === 'playing') e.preventDefault();
        state.input.lastTouchTime = performance.now();
        state.input.pointerMode = 'touch';
        if (e.touches.length === 1) {
            state.input.mouseX = e.touches[0].clientX;
            state.input.mouseY = e.touches[0].clientY;
            state.input.touchActive = true;
            state.input.mouseActive = true;
        } else if (e.touches.length >= 2 && state.phase === 'playing') {
            const metrics = getTouchMetrics(e.touches[0], e.touches[1]);
            if (state.input.pinchDist > 10) {
                const scale = metrics.dist / state.input.pinchDist;
                state.camera.zoomOffset = Math.max(0.62, Math.min(1.65, state.camera.zoomOffset * scale));
                let dAng = metrics.angle - state.input.pinchAngle;
                while (dAng > Math.PI) dAng -= Math.PI * 2;
                while (dAng < -Math.PI) dAng += Math.PI * 2;
                state.camera.yaw -= dAng;
            }
            state.input.pinchDist = metrics.dist;
            state.input.pinchAngle = metrics.angle;
            state.input.touchActive = false;
            state.input.mouseActive = false;
        }
    }, { passive: false });

    function handleTouchRelease(e) {
        state.input.lastTouchTime = performance.now();
        if (e.touches.length === 0) {
            state.input.touchActive = false;
            state.input.pinchDist = 0;
            if (state.input.pointerMode === 'touch') {
                state.input.mouseActive = false;
            }
        } else if (e.touches.length === 1) {
            state.input.pinchDist = 0;
            state.input.mouseX = e.touches[0].clientX;
            state.input.mouseY = e.touches[0].clientY;
            state.input.touchActive = true;
            state.input.mouseActive = true;
        }
    }

    window.addEventListener('touchend', handleTouchRelease);
    window.addEventListener('touchcancel', handleTouchRelease);

    window.addEventListener('keydown', (e) => {
        if (e.key === 'Escape' || e.key === 'p' || e.key === 'P') {
            if (state.phase === 'playing') {
                e.preventDefault();
                pauseMatch();
                return;
            }
            if (state.phase === 'paused') {
                e.preventDefault();
                resumeMatch();
                return;
            }
        }
        if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'w', 'a', 's', 'd', 'W', 'A', 'S', 'D', 'q', 'e', 'Q', 'E'].includes(e.key)) {
            state.input.keys.add(e.key.toLowerCase());
        }
    });
    window.addEventListener('keyup', (e) => {
        state.input.keys.delete(e.key.toLowerCase());
    });

    function updatePlayerSteering(dt) {
        const p = state.player;
        if (!p || !p.alive) return;

        // 3D camera yaw rotation with Q/E
        const keys = state.input.keys;
        if (keys.has('q')) state.camera.yaw -= dt * 1.8;
        if (keys.has('e')) state.camera.yaw += dt * 1.8;

        let forwardInput = 0;
        let rightInput = 0;
        if (keys.has('w') || keys.has('arrowup')) forwardInput += 1;
        if (keys.has('s') || keys.has('arrowdown')) forwardInput -= 1;
        if (keys.has('a') || keys.has('arrowleft')) rightInput -= 1;
        if (keys.has('d') || keys.has('arrowright')) rightInput += 1;

        let dx = 0;
        let dy = 0;
        let speedFactor = 1;
        if (forwardInput !== 0 || rightInput !== 0) {
            const len = Math.hypot(forwardInput, rightInput);
            const f = forwardInput / len;
            const r = rightInput / len;
            dx = state.camera.fwdX * f + state.camera.rightX * r;
            dy = state.camera.fwdY * f + state.camera.rightY * r;
        } else if (state.input.mouseActive) {
            let worldMouseX = state.camera.x;
            let worldMouseY = state.camera.y;
            const groundHit = state.camera.frame && state.camera.frame.screenToGround(state.input.mouseX, state.input.mouseY);
            if (groundHit) {
                worldMouseX = groundHit.x;
                worldMouseY = groundHit.y;
            }
            const mdx = worldMouseX - p.x;
            const mdy = worldMouseY - p.y;
            const dist = Math.hypot(mdx, mdy);
            if (dist > 10) {
                dx = mdx / dist;
                dy = mdy / dist;
                speedFactor = Math.min(1, dist / 90);
            }
        }

        const playerMult = (state.difficultyConfig && state.difficultyConfig.playerSpeedMult) || 1;
        const mapMult = (state.mapConfig && state.mapConfig.speedMult) || 1;
        const baseSpeed = Math.max(165, 285 - p.radius * 0.34) * playerMult * mapMult;
        const targetVx = dx * baseSpeed * speedFactor;
        const targetVy = dy * baseSpeed * speedFactor;
        const blend = Math.min(1, dt * 10);
        p.vx += (targetVx - p.vx) * blend;
        p.vy += (targetVy - p.vy) * blend;
    }

    function updateBotAI(hole, dt) {
        if (!hole.alive) return;
        const diffCfg = state.difficultyConfig || DIFFICULTY_MAP.normal;
        hole.aiTimer -= dt;
        if (hole.aiTimer <= 0) {
            hole.aiTimer = diffCfg.aiReactMin + Math.random() * 0.16;

            // Check threats or prey among other holes
            let fleeHole = null;
            let bestFleeDist = diffCfg.fleeRange + hole.radius;
            let chaseHole = null;
            let bestChaseDist = diffCfg.chaseRange + hole.radius;

            for (const other of state.holes) {
                if (other === hole || !other.alive) continue;
                const d = Math.hypot(other.x - hole.x, other.y - hole.y);
                if (other.radius > hole.radius * 1.15 && d < bestFleeDist) {
                    bestFleeDist = d;
                    fleeHole = other;
                } else if (hole.radius > other.radius * 1.18 && d < bestChaseDist) {
                    bestChaseDist = d;
                    chaseHole = other;
                }
            }

            if (fleeHole) {
                const ang = Math.atan2(hole.y - fleeHole.y, hole.x - fleeHole.x);
                hole.aiTargetX = Math.max(80, Math.min(WORLD_SIZE - 80, hole.x + Math.cos(ang) * 260));
                hole.aiTargetY = Math.max(80, Math.min(WORLD_SIZE - 80, hole.y + Math.sin(ang) * 260));
            } else if (chaseHole) {
                hole.aiTargetX = chaseHole.x;
                hole.aiTargetY = chaseHole.y;
            } else {
                const searchR = 380 + hole.radius * 2;
                const candidates = state.grid.queryRect(
                    hole.x - searchR,
                    hole.y - searchR,
                    hole.x + searchR,
                    hole.y + searchR
                );
                let bestScore = -1;
                let bestObj = null;
                for (const obj of candidates) {
                    if (!canSwallow(hole, obj)) continue;
                    const d = Math.hypot(obj.x - hole.x, obj.y - hole.y) + 25;
                    const utility = (obj.mass * 12) / d;
                    if (utility > bestScore) {
                        bestScore = utility;
                        bestObj = obj;
                    }
                }
                if (bestObj) {
                    hole.aiTargetX = bestObj.x;
                    hole.aiTargetY = bestObj.y;
                } else {
                    hole.aiTargetX = 160 + Math.random() * (WORLD_SIZE - 320);
                    hole.aiTargetY = 160 + Math.random() * (WORLD_SIZE - 320);
                }
            }
        }

        const dx = hole.aiTargetX - hole.x;
        const dy = hole.aiTargetY - hole.y;
        const dist = Math.hypot(dx, dy);
        const botMult = state.phase === 'playing' ? diffCfg.botSpeedMult : 1;
        const mapMult = (state.mapConfig && state.mapConfig.speedMult) || 1;
        const baseSpeed = Math.max(145, 252 - hole.radius * 0.34) * botMult * mapMult;
        if (dist > 8) {
            const targetVx = (dx / dist) * baseSpeed;
            const targetVy = (dy / dist) * baseSpeed;
            const blend = Math.min(1, dt * 8);
            hole.vx += (targetVx - hole.vx) * blend;
            hole.vy += (targetVy - hole.vy) * blend;
        }
    }

    function updateSimulation(dt) {
        state.animTime += dt;

        // Timer update
        if (state.phase === 'playing') {
            state.elapsed += dt;
            if (state.mode !== 'endless') {
                state.timeRemaining -= dt;
                const secsLeft = Math.ceil(state.timeRemaining);
                if (secsLeft <= 5 && secsLeft > 0 && secsLeft !== state.lastSecondChime) {
                    state.lastSecondChime = secsLeft;
                    hudTimer.classList.add('urgent');
                }
                if (state.timeRemaining <= 0) {
                    state.timeRemaining = 0;
                    if (!mpState.active) {
                        endMatch('Time\'s Up!');
                        return;
                    }
                }
            }
        }

        // Update moving objects (cars, buses, people) with 3D car physics & effects
        for (let i = 0; i < state.objects.length; i++) {
            const obj = state.objects[i];
            if (!obj.moving) continue;

            if (obj.type === 'car' || obj.type === 'bus') {
                const prevX = obj.x;
                const prevY = obj.y;
                let threatHole = null;
                let threatDist = Infinity;

                for (let h = 0; h < state.holes.length; h++) {
                    const hole = state.holes[h];
                    if (!hole.alive || !canSwallow(hole, obj)) continue;
                    const d = Math.hypot(hole.x - obj.x, hole.y - obj.y);
                    if (d < hole.radius * 2.25 && d < threatDist) {
                        threatDist = d;
                        threatHole = hole;
                    }
                }

                if (threatHole) {
                    obj.panicking = true;
                    const pullZone = threatHole.radius * 1.45;
                    if (threatDist < pullZone) {
                        // Gravity pull toward rim + spin out
                        obj.braking = true;
                        const pullAngle = Math.atan2(threatHole.y - obj.y, threatHole.x - obj.x);
                        const pullStrength = (1 - threatDist / pullZone) * 260;
                        obj.vx += Math.cos(pullAngle) * pullStrength * dt;
                        obj.vy += Math.sin(pullAngle) * pullStrength * dt;
                        obj.steerAngle = Math.sin(state.animTime * 18 + obj.id) * 0.42;
                    } else {
                        // Emergency brake & slight swerve away from hole
                        obj.braking = true;
                        const awayAngle = Math.atan2(obj.y - threatHole.y, obj.x - threatHole.x);
                        const targetVx = obj.baseVx * 0.28 + Math.cos(awayAngle) * 32;
                        const targetVy = obj.baseVy * 0.28 + Math.sin(awayAngle) * 32;
                        obj.vx += (targetVx - obj.vx) * Math.min(1, dt * 7);
                        obj.vy += (targetVy - obj.vy) * Math.min(1, dt * 7);
                        const desiredAngle = Math.atan2(obj.vy, obj.vx);
                        let diff = desiredAngle - obj.angle;
                        while (diff > Math.PI) diff -= Math.PI * 2;
                        while (diff < -Math.PI) diff += Math.PI * 2;
                        obj.steerAngle = Math.max(-0.45, Math.min(0.45, diff * 1.6));
                    }
                } else {
                    obj.panicking = false;
                    obj.braking = false;
                    obj.vx += (obj.baseVx - obj.vx) * Math.min(1, dt * 3.5);
                    obj.vy += (obj.baseVy - obj.vy) * Math.min(1, dt * 3.5);
                    obj.steerAngle *= Math.max(0, 1 - dt * 8);
                }

                obj.x += obj.vx * dt;
                obj.y += obj.vy * dt;

                const speed = Math.hypot(obj.vx, obj.vy);
                if (speed > 8) {
                    const targetAng = Math.atan2(obj.vy, obj.vx);
                    let angDiff = targetAng - obj.angle;
                    while (angDiff > Math.PI) angDiff -= Math.PI * 2;
                    while (angDiff < -Math.PI) angDiff += Math.PI * 2;
                    obj.angle += angDiff * Math.min(1, dt * 6);
                }
                obj.wheelPhase += speed * dt * 0.22;
                obj.bouncePhase += (speed * 0.08 + 4) * dt;

                // Wrap vehicles cleanly around avenues
                let wrapped = false;
                if (obj.x < -60) { obj.x = WORLD_SIZE + 50; wrapped = true; }
                else if (obj.x > WORLD_SIZE + 60) { obj.x = -50; wrapped = true; }
                if (obj.y < -60) { obj.y = WORLD_SIZE + 50; wrapped = true; }
                else if (obj.y > WORLD_SIZE + 60) { obj.y = -50; wrapped = true; }

                // Car visual effects near camera (skid marks, tire smoke, exhaust puffs)
                if (!wrapped && isNearViewport(obj.x, obj.y, 180)) {
                    const cos = Math.cos(obj.angle);
                    const sin = Math.sin(obj.angle);
                    const halfLen = obj.type === 'bus' ? obj.r * 0.85 : obj.r * 0.72;
                    const halfWid = obj.type === 'bus' ? obj.r * 0.34 : obj.r * 0.32;

                    if (obj.braking && speed > 16) {
                        obj.skidTimer -= dt;
                        if (obj.skidTimer <= 0) {
                            obj.skidTimer = 0.045;
                            const rx = -cos * halfLen * 0.65;
                            const ry = -sin * halfLen * 0.65;
                            const px = -sin * halfWid;
                            const py = cos * halfWid;
                            const dx = obj.x - prevX;
                            const dy = obj.y - prevY;
                            spawnSkidMark(prevX + rx + px, prevY + ry + py, obj.x + rx + px + dx * 0.2, obj.y + ry + py + dy * 0.2, 2.5);
                            spawnSkidMark(prevX + rx - px, prevY + ry - py, obj.x + rx - px + dx * 0.2, obj.y + ry - py + dy * 0.2, 2.5);
                            spawnParticle({
                                x: obj.x + rx + (Math.random() - 0.5) * 8,
                                y: obj.y + ry + (Math.random() - 0.5) * 8,
                                z: 2,
                                vx: (Math.random() - 0.5) * 18,
                                vy: (Math.random() - 0.5) * 18,
                                vz: 18 + Math.random() * 14,
                                size: 3.2,
                                grow: 14,
                                life: 0.42,
                                color: '#e2e8f0',
                                alpha: 0.55,
                            });
                        }
                    }

                    obj.exhaustTimer -= dt;
                    if (obj.exhaustTimer <= 0 && speed > 14) {
                        obj.exhaustTimer = obj.type === 'bus' ? 0.09 : 0.14;
                        spawnParticle({
                            x: obj.x - cos * (halfLen + 2) - sin * (halfWid * 0.55),
                            y: obj.y - sin * (halfLen + 2) + cos * (halfWid * 0.55),
                            z: 3,
                            vx: -cos * 16 + (Math.random() - 0.5) * 10,
                            vy: -sin * 16 + (Math.random() - 0.5) * 10,
                            vz: 14 + Math.random() * 10,
                            size: obj.type === 'bus' ? 3.8 : 2.6,
                            grow: 10,
                            life: 0.48,
                            color: obj.type === 'bus' ? '#94a3b8' : '#cbd5e1',
                            alpha: obj.type === 'bus' ? 0.45 : 0.35,
                        });
                    }
                }
            } else {
                obj.x += obj.vx * dt;
                obj.y += obj.vy * dt;
                obj.bouncePhase += dt * 7;
                if (obj.type === 'person') {
                    if (obj.x < 30 || obj.x > WORLD_SIZE - 30) obj.vx *= -1;
                    if (obj.y < 30 || obj.y > WORLD_SIZE - 30) obj.vy *= -1;
                }
            }
        }

        // Rebuild spatial grid
        state.grid.clear();
        for (let i = 0; i < state.objects.length; i++) {
            state.grid.insert(state.objects[i]);
        }

        // Update holes movement & respawn
        const diffCfg = state.difficultyConfig || DIFFICULTY_MAP.normal;
        const mapCfg = state.mapConfig || arenaMaps[0];
        if (state.comboTimer > 0) {
            state.comboTimer -= dt;
            if (state.comboTimer <= 0) state.comboCount = 0;
        }
        for (const hole of state.holes) {
            if (hole.isRemote) {
                if (hole.alive) {
                    const extrapAge = hole.netExtrapAge || 0;
                    if (extrapAge < 0.25) {
                        const stepDt = Math.min(dt, 0.25 - extrapAge);
                        hole.netTargetX = Math.max(hole.radius, Math.min(WORLD_SIZE - hole.radius, hole.netTargetX + hole.vx * stepDt));
                        hole.netTargetY = Math.max(hole.radius, Math.min(WORLD_SIZE - hole.radius, hole.netTargetY + hole.vy * stepDt));
                        hole.netExtrapAge = extrapAge + stepDt;
                    }
                    const dx = hole.netTargetX - hole.x;
                    const dy = hole.netTargetY - hole.y;
                    if ((dx * dx + dy * dy) > (360 * 360)) {
                        hole.x = hole.netTargetX;
                        hole.y = hole.netTargetY;
                    } else {
                        const smooth = 1 - Math.exp(-18 * dt);
                        hole.x = Math.max(hole.radius, Math.min(WORLD_SIZE - hole.radius, hole.x + dx * smooth));
                        hole.y = Math.max(hole.radius, Math.min(WORLD_SIZE - hole.radius, hole.y + dy * smooth));
                    }
                }
                const rSmooth = 1 - Math.exp(-12 * dt);
                hole.radius += (hole.targetRadius - hole.radius) * rSmooth;
                if (hole.radius > hole.maxRadius) hole.maxRadius = hole.radius;
                syncHoleTier(hole, false);
                continue;
            }

            if (!hole.alive) {
                hole.respawnTimer -= dt;
                if (hole.respawnTimer <= 0) {
                    const pos = findSafeSpawn(250);
                    hole.x = pos.x;
                    hole.y = pos.y;
                    hole.vx = 0;
                    hole.vy = 0;
                    const keepRatio = hole.isPlayer ? diffCfg.playerKeepMass : 0.7;
                    hole.mass = Math.max(0, hole.mass * keepRatio);
                    hole.targetRadius = radiusFromProgress(hole.score, hole.mass);
                    hole.radius = hole.targetRadius;
                    syncHoleTier(hole, false);
                    hole.alive = true;
                    if (hole.isPlayer) showToast('Back in the arena!', 1500);
                }
                continue;
            }

            if (hole.isPlayer && state.phase === 'playing') {
                updatePlayerSteering(dt);
            } else {
                updateBotAI(hole, dt);
            }

            hole.x = Math.max(hole.radius, Math.min(WORLD_SIZE - hole.radius, hole.x + hole.vx * dt));
            hole.y = Math.max(hole.radius, Math.min(WORLD_SIZE - hole.radius, hole.y + hole.vy * dt));
            const radiusLerp = hole.isPlayer ? 8 : 4;
            hole.radius += (hole.targetRadius - hole.radius) * Math.min(1, dt * radiusLerp);
            if (hole.radius > hole.maxRadius) hole.maxRadius = hole.radius;
            syncHoleTier(hole, true);
        }

        // Check object swallowing (+ Physics-driven clearance & Dockyard chain-reaction)
        const eatenIds = new Set();
        const chainTriggers = [];
        for (const hole of state.holes) {
            if (!hole.alive || hole.isRemote) continue;
            const reach = hole.radius * 0.94;
            const near = state.grid.queryRect(hole.x - reach, hole.y - reach, hole.x + reach, hole.y + reach);
            for (const obj of near) {
                if (eatenIds.has(obj.id)) continue;
                if (!canSwallow(hole, obj)) continue;
                const d = Math.hypot(obj.x - hole.x, obj.y - hole.y);
                if (d < reach + obj.r * 0.15) {
                    eatenIds.add(obj.id);
                    if (mpState.active && obj.id < 1000000) {
                        mpState.pendingEatenIds.push(obj.id);
                    }
                    obj.fallingTo = hole;
                    obj.fallProgress = 0;
                    obj.fallSpin = (Math.random() < 0.5 ? 1 : -1) * (3.8 + Math.random() * 4.2);
                    obj.fallTiltX = (Math.random() - 0.5) * 1.6;
                    obj.fallTiltY = (Math.random() - 0.5) * 1.6;
                    state.falling.push(obj);
                    chainTriggers.push({ parentId: obj.id, hole });

                    if (isNearViewport(obj.x, obj.y, 200)) {
                        const burstCount = (obj.type === 'car' || obj.type === 'bus') ? 7 : (obj.r >= 40 ? 9 : 3);
                        for (let p = 0; p < burstCount; p++) {
                            const ang = Math.random() * Math.PI * 2;
                            const spd = 24 + Math.random() * 56;
                            const isSpark = (obj.type === 'car' || obj.type === 'bus') && p % 2 === 0;
                            spawnParticle({
                                x: obj.x + (Math.random() - 0.5) * obj.r * 0.5,
                                y: obj.y + (Math.random() - 0.5) * obj.r * 0.5,
                                z: 5 + Math.random() * 8,
                                vx: Math.cos(ang) * spd,
                                vy: Math.sin(ang) * spd,
                                vz: 32 + Math.random() * 40,
                                gravity: 110,
                                size: (obj.type === 'car' || obj.type === 'bus') ? 3.2 : 2.6,
                                grow: 2,
                                life: 0.45 + Math.random() * 0.2,
                                color: isSpark ? '#facc15' : obj.color,
                                alpha: 0.9,
                                emissive: isSpark,
                            });
                        }
                        if (obj.r >= 30) {
                            spawnShockwave(hole.x, hole.y, hole.radius * 1.35, hole.rimColor || hole.skin.ring);
                        }
                    }

                    hole.objectsEaten += 1;
                    const pts = applyHoleGain(hole, obj.mass, obj.points, diffCfg, true);

                    if (hole.isPlayer && state.phase === 'playing') {
                        playSwallowSound(obj.r);
                        if (obj.type === 'car' || obj.type === 'bus') {
                            state.comboCount += 1;
                            state.comboTimer = 1.4;
                            if (state.comboCount >= 2) {
                                triggerCameraShake(Math.min(10, 3 + state.comboCount * 1.5));
                            }
                        }
                        if (obj.r >= 70) {
                            triggerCameraShake(11);
                        }
                        if (obj.r >= 150) {
                            showToast('MEGA LANDMARK DEVOURED!', 2500);
                            triggerCameraShake(16);
                        }
                        state.popups.push({
                            x: hole.x + (Math.random() - 0.5) * 20,
                            y: hole.y,
                            z: 24,
                            text: `+${pts}`,
                            life: 0.75,
                            color: hole.rimColor || hole.skin.ring,
                        });
                    }
                }
            }
        }

        // Trigger Dockyard stacked container chain-reaction collapses
        if (chainTriggers.length > 0 && state.mapId === 'dockyard') {
            const triggerMap = new Map(chainTriggers.map((c) => [c.parentId, c.hole]));
            for (const obj of state.objects) {
                if (eatenIds.has(obj.id) || !obj.stackedOnId) continue;
                const hole = triggerMap.get(obj.stackedOnId);
                if (!hole) continue;
                eatenIds.add(obj.id);
                if (mpState.active && obj.id < 1000000) {
                    mpState.pendingEatenIds.push(obj.id);
                }
                obj.fallingTo = hole;
                obj.fallProgress = 0;
                obj.fallSpin = 6.5;
                obj.fallTiltX = 1.2;
                obj.fallTiltY = -0.9;
                state.falling.push(obj);
                hole.objectsEaten += 1;
                const bonus = applyHoleGain(hole, obj.mass, obj.points * 1.5, diffCfg, true);
                if (hole.isPlayer && state.phase === 'playing') {
                    playEliminationSound('heavy_smash');
                    triggerCameraShake(8);
                    state.popups.push({
                        x: hole.x,
                        y: hole.y,
                        z: 42,
                        text: `CHAIN +${bonus}!`,
                        life: 1.0,
                        color: '#facc15',
                    });
                }
            }
        }

        if (eatenIds.size > 0) {
            state.objects = state.objects.filter((obj) => !eatenIds.has(obj.id));
        }

        // Replenish small props so arena stays lively (scaled by map prop density)
        const minObjects = Math.round((diffCfg.minObjects || 560) * (mapCfg.propBoost || 1));
        while (state.objects.length < minObjects) {
            spawnAmbientProp();
        }

        // Hole vs Hole swallowing
        for (let i = 0; i < state.holes.length; i++) {
            const a = state.holes[i];
            if (!a.alive) continue;
            for (let j = i + 1; j < state.holes.length; j++) {
                const b = state.holes[j];
                if (!b.alive) continue;
                const d = Math.hypot(a.x - b.x, a.y - b.y);
                let predator = null;
                let prey = null;
                if (a.radius > b.radius * 1.15 && d < a.radius * 0.72) {
                    predator = a;
                    prey = b;
                } else if (b.radius > a.radius * 1.15 && d < b.radius * 0.72) {
                    predator = b;
                    prey = a;
                }

                if (predator && prey) {
                    if (mpState.active && predator.isRemote && prey.isRemote) {
                        continue;
                    }
                    const bonusMass = Math.max(45, prey.mass * 0.45);
                    const rawBonus = 250 + Math.round(prey.radius * 6);
                    predator.holesEaten += 1;
                    const bonusScore = applyHoleGain(predator, bonusMass, rawBonus, diffCfg, true);

                    prey.alive = false;
                    prey.respawnTimer = prey.isPlayer ? 2.2 : diffCfg.botRespawnSec;

                    if (mpState.active && predator.isPlayer && !prey.isBot) {
                        mpState.pendingEliminations.push({ target_id: prey.id });
                    }

                    if (state.phase === 'playing') {
                        if (predator.isPlayer) {
                            playEliminationSound('rival_kill');
                            showToast(`Swallowed ${prey.name}! +${bonusScore}`, 2200);
                            state.popups.push({
                                x: predator.x,
                                y: predator.y,
                                z: 36,
                                text: `+${bonusScore} RIVAL!`,
                                life: 1.1,
                                color: '#facc15',
                            });
                            spawnShockwave(predator.x, predator.y, predator.radius * 1.8, '#facc15');
                        } else if (prey.isPlayer) {
                            playEliminationSound('player_down');
                            if (state.mode === 'endless') {
                                endMatch(`Swallowed by ${predator.name}!`, true);
                                return;
                            }
                            showToast(`Swallowed by ${predator.name}! Respawning...`, 2000);
                        }
                    }
                }
            }
        }

        // Update falling animations (3D spiral tumble into the void)
        for (let i = state.falling.length - 1; i >= 0; i--) {
            const obj = state.falling[i];
            obj.fallProgress += dt * 3.4;
            obj.angle += (obj.fallSpin || 4) * dt;
            if (obj.fallingTo) {
                const dx = obj.fallingTo.x - obj.x;
                const dy = obj.fallingTo.y - obj.y;
                // Inward pull + subtle orbital swirl
                const swirl = 1.65;
                obj.x += (dx * 9 - dy * swirl) * dt;
                obj.y += (dy * 9 + dx * swirl) * dt;
            }
            if (obj.fallProgress >= 1) {
                state.falling.splice(i, 1);
            }
        }

        // Update 3D particles
        for (let i = state.particles.length - 1; i >= 0; i--) {
            const p = state.particles[i];
            p.life -= dt;
            if (p.life <= 0) {
                state.particles.splice(i, 1);
                continue;
            }
            p.x += p.vx * dt;
            p.y += p.vy * dt;
            p.vz -= p.gravity * dt;
            p.z = Math.max(0, p.z + p.vz * dt);
            p.vx *= Math.max(0, 1 - dt * 2.5);
            p.vy *= Math.max(0, 1 - dt * 2.5);
        }

        // Update tire skid marks
        for (let i = state.skidMarks.length - 1; i >= 0; i--) {
            state.skidMarks[i].life -= dt;
            if (state.skidMarks[i].life <= 0) state.skidMarks.splice(i, 1);
        }

        // Update shockwaves
        for (let i = state.shockwaves.length - 1; i >= 0; i--) {
            const sw = state.shockwaves[i];
            sw.life -= dt;
            if (sw.life <= 0) {
                state.shockwaves.splice(i, 1);
            } else {
                const p = 1 - sw.life / sw.maxLife;
                sw.radius = sw.maxRadius * (0.4 + p * 0.9);
            }
        }

        // Update floating score popups in 3D +Z
        for (let i = state.popups.length - 1; i >= 0; i--) {
            const pop = state.popups[i];
            pop.z = (pop.z || 20) + dt * 42;
            pop.life -= dt;
            if (pop.life <= 0) state.popups.splice(i, 1);
        }

        // 3D Camera follow, zoom, FOV & rumble shake
        if (state.camera.shakeIntensity > 0.1) {
            state.camera.shakeX = (Math.random() - 0.5) * 2 * state.camera.shakeIntensity;
            state.camera.shakeY = (Math.random() - 0.5) * 2 * state.camera.shakeIntensity;
            state.camera.shakeIntensity *= Math.max(0, 1 - dt * 7);
        } else {
            state.camera.shakeIntensity = 0;
            state.camera.shakeX = 0;
            state.camera.shakeY = 0;
        }

        if (state.phase === 'playing' && state.player) {
            state.camera.x += (state.player.x - state.camera.x) * Math.min(1, dt * 8);
            state.camera.y += (state.player.y - state.camera.y) * Math.min(1, dt * 8);
            const baseZoom = Math.max(0.24, Math.min(1.18, 32 / (state.player.radius + 4)));
            const targetZoom = baseZoom * (state.camera.zoomOffset || 1.0);
            state.camera.zoom += (targetZoom - state.camera.zoom) * Math.min(1, dt * 3.5);
            const targetFov = TIERS[state.player.tierIndex]?.fov || 0.80;
            state.camera.fov += (targetFov - state.camera.fov) * Math.min(1, dt * 2.5);
        } else if (state.phase === 'lobby') {
            const t = performance.now() * 0.00018;
            state.camera.x = WORLD_SIZE / 2 + Math.cos(t) * 520;
            state.camera.y = WORLD_SIZE / 2 + Math.sin(t * 0.8) * 520;
            state.camera.yaw = t * 0.65;
            state.camera.pitch = 0.72;
            state.camera.fov = 0.82;
        }
    }

    function render() {
        overlayCtx.clearRect(0, 0, viewW, viewH);

        if (!engine3d) {
            overlayCtx.fillStyle = '#090d16';
            overlayCtx.fillRect(0, 0, viewW, viewH);
            overlayCtx.fillStyle = '#f8fafc';
            overlayCtx.font = '700 18px Inter, sans-serif';
            overlayCtx.textAlign = 'center';
            overlayCtx.fillText('WebGL 3D is required to render this arena.', viewW / 2, viewH / 2);
            return;
        }

        const frame = engine3d.beginFrame(state.camera, viewW, viewH);
        state.camera.frame = frame;
        state.camera.fwdX = frame.fwdX;
        state.camera.fwdY = frame.fwdY;
        state.camera.rightX = frame.rightX;
        state.camera.rightY = frame.rightY;

        const aspectFactor = viewH > viewW ? Math.min(1.6, viewH / Math.max(1, viewW)) : 1;
        const span = (1150 * aspectFactor) / Math.max(0.32, state.camera.zoom);
        const visible = state.grid.queryRect(
            state.camera.x - span,
            state.camera.y - span,
            state.camera.x + span,
            state.camera.y + span
        );

        let allVisible = visible;
        if (
            state.outerObjects.length > 0 &&
            (state.camera.x - span < 0 ||
                state.camera.x + span > WORLD_SIZE ||
                state.camera.y - span < 0 ||
                state.camera.y + span > WORLD_SIZE)
        ) {
            allVisible = visible.slice();
            for (let i = 0; i < state.outerObjects.length; i++) {
                const obj = state.outerObjects[i];
                if (
                    Math.abs(obj.x - state.camera.x) <= span &&
                    Math.abs(obj.y - state.camera.y) <= span
                ) {
                    allVisible.push(obj);
                }
            }
        }

        const sortedHoles = [...state.holes].sort((a, b) => a.radius - b.radius);

        // 1. Stencil-cut holes + 3D city ground + skid marks + shadows + deep pit shafts
        engine3d.drawArenaBase(sortedHoles, state.skidMarks, allVisible, state.animTime);

        // 2. Objects tumbling in 3D into pit shafts
        for (let i = 0; i < state.falling.length; i++) {
            const obj = state.falling[i];
            engine3d.drawObject(obj, obj.fallProgress, state.animTime);
        }

        // 3. 3D neon rims on holes (+ Titan golden outer aura)
        engine3d.drawHoleRims(sortedHoles, state.animTime);

        // 4. All visible 3D city buildings, cars, buses, trees & props (inside + matching outer teaser)
        for (let i = 0; i < allVisible.length; i++) {
            engine3d.drawObject(allVisible[i], 0, state.animTime);
        }

        // 5. 3D headlight beams, police strobes, shockwaves & 3D smoke/debris particles
        engine3d.drawEffects(allVisible, state.particles, state.shockwaves, state.animTime);

        // 6. Crisp 3D-projected nameplates & floating score popups on overlay canvas
        overlayCtx.textAlign = 'center';
        overlayCtx.font = '700 13px Inter, sans-serif';
        for (let i = 0; i < sortedHoles.length; i++) {
            const hole = sortedHoles[i];
            if (!hole.alive) continue;
            const pt = frame.worldToScreen(hole.x, hole.y, Math.min(48, hole.radius * 0.35 + 18));
            if (!pt) continue;
            const label = hole.isTitan ? `👑 ${hole.name}` : hole.name;
            overlayCtx.fillStyle = 'rgba(2, 6, 23, 0.78)';
            overlayCtx.fillText(label, pt.x + 1, pt.y + 1);
            overlayCtx.fillStyle = hole.isTitan ? '#facc15' : '#f8fafc';
            overlayCtx.fillText(label, pt.x, pt.y);
        }

        overlayCtx.font = '900 17px Inter, sans-serif';
        for (let i = 0; i < state.popups.length; i++) {
            const pop = state.popups[i];
            const pt = frame.worldToScreen(pop.x, pop.y, pop.z || 24);
            if (!pt) continue;
            overlayCtx.save();
            overlayCtx.globalAlpha = Math.max(0, pop.life);
            overlayCtx.fillStyle = 'rgba(2, 6, 23, 0.75)';
            overlayCtx.fillText(pop.text, pt.x + 1, pt.y + 1);
            overlayCtx.fillStyle = pop.color;
            overlayCtx.fillText(pop.text, pt.x, pt.y);
            overlayCtx.restore();
        }
    }

    function updateHUD() {
        if (state.phase !== 'playing' || !state.player) return;

        const p = state.player;
        if (hudPlayerName) hudPlayerName.textContent = p.name;
        hudScore.textContent = p.score.toLocaleString();
        hudSize.textContent = `${(p.radius / BASE_RADIUS).toFixed(1)}m`;

        // 4-Tier Dynamic Size-Tier Bar & Target readout
        const tierIdx = getTierIndexFromScore(p.score);
        const tierInfo = TIERS[tierIdx];
        if (hudTarget) {
            hudTarget.textContent = tierInfo.nextScore
                ? `/ Target ${tierInfo.nextScore.toLocaleString()}`
                : '/ Level Max';
        }
        hudTierName.textContent = p.isTitan ? `👑 ${tierInfo.name}` : `T${tierInfo.tier} ${tierInfo.name}`;
        hudTierName.className = `tier-badge tier-${tierInfo.tier}${p.isTitan ? ' tier-titan' : ''}`;

        for (let i = 0; i < hudTierSegs.length; i++) {
            const seg = hudTierSegs[i];
            if (!seg) continue;
            let pct = 0;
            if (i < tierIdx) {
                pct = 100;
            } else if (i === tierIdx) {
                if (tierInfo.nextScore) {
                    pct = ((p.score - tierInfo.minScore) / Math.max(1, tierInfo.nextScore - tierInfo.minScore)) * 100;
                } else {
                    pct = 25 + Math.min(75, ((p.score - tierInfo.minScore) / 4500) * 75);
                }
            }
            seg.style.width = `${Math.max(0, Math.min(100, pct)).toFixed(1)}%`;
        }

        // Timer display
        const seconds = state.mode === 'endless' ? Math.floor(state.elapsed) : Math.ceil(state.timeRemaining);
        const mins = Math.floor(seconds / 60);
        const rem = seconds % 60;
        hudTimer.textContent = `${String(mins).padStart(2, '0')}:${String(rem).padStart(2, '0')}`;

        // Live Leaderboard (Top 6, plus pinned player rank if outside Top 6)
        const ranked = [...state.holes].sort((a, b) => b.score - a.score);
        liveLeaderboard.innerHTML = '';
        const rowsToShow = ranked.slice(0, 6).map((hole, idx) => ({ hole, rank: idx + 1 }));
        const playerIdx = ranked.findIndex((h) => h.isPlayer);
        if (playerIdx >= 6) {
            rowsToShow.push({ hole: ranked[playerIdx], rank: playerIdx + 1 });
        }
        rowsToShow.forEach(({ hole, rank }) => {
            const li = document.createElement('li');
            li.className = `live-board-item ${hole.isPlayer ? 'is-player' : ''}`;

            const left = document.createElement('div');
            left.className = 'live-board-left';

            const rankSpan = document.createElement('span');
            rankSpan.textContent = `${rank}.`;

            const dot = document.createElement('span');
            dot.className = 'color-dot';
            dot.style.background = hole.rimColor || hole.skin.ring;

            const nameSpan = document.createElement('span');
            nameSpan.className = 'live-name';
            const prefix = hole.isTitan ? '👑 ' : (mpState.active && !hole.isBot ? '👤 ' : '');
            nameSpan.textContent = `${prefix}${hole.name}`;

            left.append(rankSpan, dot, nameSpan);

            const scoreSpan = document.createElement('span');
            scoreSpan.textContent = hole.score.toLocaleString();

            li.append(left, scoreSpan);
            liveLeaderboard.appendChild(li);
        });

        // Minimap
        const mw = minimapCanvas.width;
        const mh = minimapCanvas.height;
        minimapCtx.clearRect(0, 0, mw, mh);
        minimapCtx.fillStyle = 'rgba(15, 23, 42, 0.9)';
        minimapCtx.fillRect(0, 0, mw, mh);

        minimapCtx.strokeStyle = 'rgba(148, 163, 184, 0.14)';
        minimapCtx.lineWidth = 1;
        const step = (BLOCK_SIZE / WORLD_SIZE) * mw;
        for (let pos = step; pos < mw; pos += step) {
            minimapCtx.beginPath();
            minimapCtx.moveTo(pos, 0);
            minimapCtx.lineTo(pos, mh);
            minimapCtx.stroke();
            minimapCtx.beginPath();
            minimapCtx.moveTo(0, pos);
            minimapCtx.lineTo(mw, pos);
            minimapCtx.stroke();
        }

        for (const hole of state.holes) {
            if (!hole.alive) continue;
            const mx = (hole.x / WORLD_SIZE) * mw;
            const my = mh - (hole.y / WORLD_SIZE) * mh;
            const mr = Math.max(2.5, (hole.radius / WORLD_SIZE) * mw * 1.4);
            minimapCtx.fillStyle = hole.isPlayer ? '#ffffff' : (hole.rimColor || hole.skin.ring);
            minimapCtx.beginPath();
            minimapCtx.arc(mx, my, mr, 0, Math.PI * 2);
            minimapCtx.fill();
            if (hole.isPlayer) {
                minimapCtx.strokeStyle = hole.rimColor || hole.skin.ring;
                minimapCtx.lineWidth = 2;
                minimapCtx.stroke();
            }
        }
    }

    async function endMatch(reasonTitle, skipEndSound = false) {
        if (state.phase !== 'playing' && state.phase !== 'paused') return;
        const wasMultiplayer = mpState.active;
        stopMultiplayerSync();
        mpState.active = false;
        state.phase = 'gameover';
        if (pauseOverlay) pauseOverlay.classList.add('hidden');
        if (btnPause) btnPause.textContent = '⏸ Pause';
        if (window.HoleSoundtrack) window.HoleSoundtrack.stop();

        const ranked = [...state.holes].sort((a, b) => b.score - a.score);
        const playerRank = ranked.findIndex((h) => h.isPlayer) + 1;
        if (!skipEndSound) {
            playEliminationSound(playerRank === 1 ? 'victory' : 'ui_popout');
        }
        const p = state.player;

        hudEl.classList.add('hidden');
        gameoverOverlay.classList.remove('hidden');

        if (wasMultiplayer && mpStandingsWrap && mpStandingsList) {
            mpStandingsList.innerHTML = '';
            const humansRanked = ranked.filter((h) => !h.isBot);
            humansRanked.forEach((hole, idx) => {
                const li = document.createElement('li');
                li.className = `mp-standings-item ${hole.isPlayer ? 'is-me' : ''}`;
                const left = document.createElement('span');
                left.textContent = `${idx + 1}. ${hole.name}${hole.isPlayer ? ' (You)' : ''}`;
                const right = document.createElement('span');
                right.textContent = `${hole.score.toLocaleString()} pts`;
                li.append(left, right);
                mpStandingsList.appendChild(li);
            });
            mpStandingsWrap.classList.remove('hidden');
            btnPlayAgain.textContent = mpState.room && mpState.room.host_id === mpClientId
                ? 'REMATCH IN ROOM'
                : 'RETURN TO ROOM';
            btnBackLobby.textContent = 'LEAVE ROOM';
        } else {
            if (mpStandingsWrap) mpStandingsWrap.classList.add('hidden');
            btnPlayAgain.textContent = 'PLAY AGAIN';
            btnBackLobby.textContent = 'LOBBY';
        }

        gameoverBadge.textContent = playerRank === 1 ? '#1 VICTORY' : `#${playerRank} FINISH`;
        gameoverTitle.textContent = reasonTitle;
        gameoverSubtitle.textContent = playerRank === 1
            ? 'You dominated the entire city!'
            : `Finished behind ${ranked[0].name} (${ranked[0].score.toLocaleString()} pts).`;

        resScore.textContent = p.score.toLocaleString();
        resObjects.textContent = p.objectsEaten.toLocaleString();
        resRivals.textContent = p.holesEaten.toLocaleString();
        resSize.textContent = `${(p.maxRadius / BASE_RADIUS).toFixed(1)}m`;

        if (wasMultiplayer && mpState.room) {
            fetch(`/api/multiplayer/rooms/${encodeURIComponent(mpState.room.code)}/finish/`, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'X-CSRFToken': getCookie('csrftoken'),
                },
                body: JSON.stringify({ client_id: mpClientId }),
            }).catch(() => {});
        }

        saveStatus.textContent = 'Saving score to Django leaderboard...';
        try {
            const res = await fetch('/api/scores/', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'X-CSRFToken': getCookie('csrftoken'),
                },
                body: JSON.stringify({
                    player_name: p.name,
                    skin: p.skin.id,
                    mode: state.mode,
                    difficulty: state.difficulty || selectedDifficulty,
                    score: p.score,
                    objects_eaten: p.objectsEaten,
                    holes_eaten: p.holesEaten,
                    max_radius: Number(p.maxRadius.toFixed(1)),
                    rank: playerRank,
                    duration_seconds: Math.max(1, Math.round(state.elapsed)),
                }),
            });
            if (res.ok) {
                const payload = await res.json();
                const diffName = DIFFICULTY_MAP[state.difficulty]?.name || 'Normal';
                saveStatus.textContent = `Saved! Global rank #${payload.global_rank} in ${state.mode} (${diffName}).`;
                if (payload.leaderboard) {
                    renderGlobalLeaderboard(payload.leaderboard);
                }
                if (payload.auth) {
                    applyAuthState(payload.auth);
                }
            } else {
                saveStatus.textContent = 'Could not save score to server.';
            }
        } catch (err) {
            saveStatus.textContent = 'Network error saving score.';
        }
    }

    // Auth UI helpers & handlers
    const AUTH_ERROR_MESSAGES = {
        google_not_configured: 'Google Sign-In is not configured yet. Set GOOGLE_OAUTH_CLIENT_ID and GOOGLE_OAUTH_CLIENT_SECRET on the server.',
        google_cancelled: 'Google sign-in was cancelled.',
        google_state_invalid: 'Google sign-in session expired. Please try again.',
        google_unverified_email: 'Your Google account email must be verified to sign in.',
        google_failed: 'Could not complete Google sign-in. Please try again.',
    };

    function applyAuthState(auth) {
        authState = auth || { authenticated: false, username: null, stats: null };
        if (authState.authenticated && authState.username) {
            accountDot.classList.add('online');
            if (authState.avatar_url) {
                accountAvatar.src = authState.avatar_url;
                accountAvatar.classList.remove('hidden');
                accountDot.classList.add('hidden');
            } else {
                accountAvatar.removeAttribute('src');
                accountAvatar.classList.add('hidden');
                accountDot.classList.remove('hidden');
            }
            accountStatusText.textContent = `Signed in as ${authState.username}`;
            accountSubText.textContent = authState.auth_provider === 'google'
                ? 'Signed in with Google • Scores & career stats saved'
                : 'Scores & career stats saved to your account';
            accountGuestActions.classList.add('hidden');
            accountUserActions.classList.remove('hidden');
            accountStats.classList.remove('hidden');
            userStatMatches.textContent = (authState.stats?.matches ?? 0).toLocaleString();
            userStatBest.textContent = (authState.stats?.best_score ?? 0).toLocaleString();
            userStatWins.textContent = (authState.stats?.wins ?? 0).toLocaleString();

            playerNameInput.value = authState.username;
            playerNameInput.readOnly = true;
            playerNameInput.title = 'Signed-in username is used on the leaderboard';
        } else {
            accountAvatar.removeAttribute('src');
            accountAvatar.classList.add('hidden');
            accountDot.classList.remove('hidden');
            accountDot.classList.remove('online');
            accountStatusText.textContent = 'Playing as Guest';
            accountSubText.textContent = 'Sign in to track your career stats & wins';
            accountGuestActions.classList.remove('hidden');
            accountUserActions.classList.add('hidden');
            accountStats.classList.add('hidden');

            playerNameInput.readOnly = false;
            playerNameInput.title = '';
            playerNameInput.value = localStorage.getItem('hole_name') || '';
        }
    }

    function setAuthModalMode(mode) {
        authModalMode = mode;
        const isSignup = mode === 'signup';
        tabSignin.classList.toggle('active', !isSignup);
        tabSignup.classList.toggle('active', isSignup);
        authEmailGroup.classList.toggle('hidden', !isSignup);
        authConfirmGroup.classList.toggle('hidden', !isSignup);
        authPassword.setAttribute('autocomplete', isSignup ? 'new-password' : 'current-password');
        btnAuthSubmit.textContent = isSignup ? 'CREATE ACCOUNT' : 'SIGN IN';
        btnModalGoogleLabel.textContent = isSignup ? 'Sign up with Google' : 'Sign in with Google';
        authError.classList.add('hidden');
        authError.textContent = '';
    }

    function showAuthError(message) {
        authError.textContent = message;
        authError.classList.remove('hidden');
    }

    function startGoogleAuth() {
        if (!authState.google_oauth_enabled) {
            if (authOverlay.classList.contains('hidden')) {
                openAuthModal('signin');
            }
            showAuthError(AUTH_ERROR_MESSAGES.google_not_configured);
            return;
        }
        window.location.assign('/auth/google/login/');
    }

    function openAuthModal(mode) {
        setAuthModalMode(mode);
        authOverlay.classList.remove('hidden');
        authUsername.focus();
    }

    function closeAuthModal() {
        authOverlay.classList.add('hidden');
        authPassword.value = '';
        authPasswordConfirm.value = '';
        authError.classList.add('hidden');
    }

    btnBarGoogle.addEventListener('click', startGoogleAuth);
    btnModalGoogle.addEventListener('click', startGoogleAuth);
    btnOpenSignin.addEventListener('click', () => openAuthModal('signin'));
    btnOpenSignup.addEventListener('click', () => openAuthModal('signup'));
    btnCloseAuth.addEventListener('click', closeAuthModal);
    tabSignin.addEventListener('click', () => setAuthModalMode('signin'));
    tabSignup.addEventListener('click', () => setAuthModalMode('signup'));

    const urlParams = new URLSearchParams(window.location.search);
    const initialAuthError = urlParams.get('auth_error');
    if (initialAuthError) {
        openAuthModal('signin');
        showAuthError(AUTH_ERROR_MESSAGES[initialAuthError] || AUTH_ERROR_MESSAGES.google_failed);
        urlParams.delete('auth_error');
        const cleanedSearch = urlParams.toString();
        const cleanedUrl = window.location.pathname + (cleanedSearch ? `?${cleanedSearch}` : '') + window.location.hash;
        window.history.replaceState({}, '', cleanedUrl);
    }

    authOverlay.addEventListener('click', (e) => {
        if (e.target === authOverlay) closeAuthModal();
    });

    authForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        authError.classList.add('hidden');

        const username = authUsername.value.trim();
        const password = authPassword.value;
        const isSignup = authModalMode === 'signup';
        const endpoint = isSignup ? '/api/auth/signup/' : '/api/auth/login/';

        const body = { username, password };
        if (isSignup) {
            body.email = authEmail.value.trim();
            body.password_confirm = authPasswordConfirm.value;
        }

        btnAuthSubmit.disabled = true;
        try {
            const res = await fetch(endpoint, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'X-CSRFToken': getCookie('csrftoken'),
                },
                body: JSON.stringify(body),
            });
            const data = await res.json();
            if (!res.ok) {
                authError.textContent = data.error || 'Authentication failed.';
                authError.classList.remove('hidden');
                return;
            }
            applyAuthState(data);
            closeAuthModal();
        } catch (err) {
            authError.textContent = 'Network error. Please try again.';
            authError.classList.remove('hidden');
        } finally {
            btnAuthSubmit.disabled = false;
        }
    });

    btnSignout.addEventListener('click', async () => {
        try {
            const res = await fetch('/api/auth/logout/', {
                method: 'POST',
                headers: {
                    'X-CSRFToken': getCookie('csrftoken'),
                },
            });
            if (res.ok) {
                const data = await res.json();
                applyAuthState(data);
            }
        } catch (err) {
            console.warn('Logout failed:', err);
        }
    });

    function pauseMatch() {
        if (state.phase !== 'playing') return;
        state.phase = 'paused';
        state.input.touchActive = false;
        state.input.mouseActive = false;
        state.input.orbitDragging = false;
        state.input.pinchDist = 0;
        state.input.keys.clear();
        if (window.HoleSoundtrack) window.HoleSoundtrack.stop();

        const p = state.player;
        if (p) {
            if (pauseScoreEl) pauseScoreEl.textContent = p.score.toLocaleString();
            if (pauseSizeEl) pauseSizeEl.textContent = `${(p.radius / BASE_RADIUS).toFixed(1)}m`;
        }
        if (pauseTimeEl) pauseTimeEl.textContent = hudTimer.textContent;
        if (btnPause) btnPause.textContent = '▶ Resume';
        if (pauseOverlay) pauseOverlay.classList.remove('hidden');
    }

    function resumeMatch() {
        if (state.phase !== 'paused') return;
        state.phase = 'playing';
        state.lastFrameTime = performance.now();
        if (pauseOverlay) pauseOverlay.classList.add('hidden');
        if (btnPause) btnPause.textContent = '⏸ Pause';
        if (window.HoleSoundtrack && !isMuted) {
            window.HoleSoundtrack.start(ensureAudio(), selectedTrack, isMuted);
        }
    }

    // Multiplayer lobby & live room sync
    function showMpError(msg) {
        if (!mpError) return;
        if (!msg) {
            mpError.classList.add('hidden');
            mpError.textContent = '';
            return;
        }
        mpError.textContent = msg;
        mpError.classList.remove('hidden');
    }

    function setPlayType(nextType) {
        playType = nextType === 'multiplayer' ? 'multiplayer' : 'solo';
        const isMp = playType === 'multiplayer';
        if (playtypeSoloBtn) playtypeSoloBtn.classList.toggle('active', !isMp);
        if (playtypeMpBtn) playtypeMpBtn.classList.toggle('active', isMp);
        if (multiplayerPanel) multiplayerPanel.classList.toggle('hidden', !isMp);
        if (btnPlay) btnPlay.classList.toggle('hidden', isMp);
        showMpError('');

        if (isMp) {
            if (mpState.room) {
                renderMpRoomView(mpState.room);
                startRoomPolling();
            } else {
                fetchOpenRooms();
                startRoomPolling();
            }
        } else {
            stopRoomPolling();
        }
    }

    async function mpPost(url, body = {}) {
        const res = await fetch(url, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'X-CSRFToken': getCookie('csrftoken'),
            },
            body: JSON.stringify({ client_id: mpClientId, ...body }),
        });
        const data = await res.json();
        if (!res.ok) {
            throw new Error(data.error || 'Multiplayer request failed.');
        }
        return data;
    }

    function renderOpenRooms(rooms) {
        if (!mpRoomsList) return;
        mpRoomsList.innerHTML = '';
        if (!rooms || rooms.length === 0) {
            const empty = document.createElement('div');
            empty.className = 'mp-empty';
            empty.textContent = 'No open rooms yet. Create one to invite friends!';
            mpRoomsList.appendChild(empty);
            return;
        }
        rooms.forEach((rm) => {
            const row = document.createElement('div');
            row.className = 'mp-room-item';

            const info = document.createElement('div');
            info.className = 'mp-room-item-info';

            const title = document.createElement('div');
            title.className = 'mp-room-item-title';
            title.textContent = `${rm.code} • ${rm.host_name}`;

            const sub = document.createElement('div');
            sub.className = 'mp-room-item-sub';
            const mapName = ARENA_MAP[rm.map_id]?.short || rm.map_id;
            sub.textContent = `${rm.mode.toUpperCase()} • ${mapName} • ${rm.player_count}/${rm.max_players} players`;

            info.append(title, sub);

            const joinBtn = document.createElement('button');
            joinBtn.type = 'button';
            joinBtn.className = 'auth-btn primary';
            joinBtn.textContent = 'Join';
            joinBtn.addEventListener('click', () => joinMpRoom(rm.code));

            row.append(info, joinBtn);
            mpRoomsList.appendChild(row);
        });
    }

    async function fetchOpenRooms() {
        try {
            const res = await fetch('/api/multiplayer/rooms/');
            if (!res.ok) return;
            const data = await res.json();
            renderOpenRooms(data.rooms || []);
        } catch (err) {
            // Ignore transient polling errors
        }
    }

    function renderMpRoomView(room) {
        mpState.room = room;
        if (!mpBrowserView || !mpRoomView) return;
        mpBrowserView.classList.add('hidden');
        mpRoomView.classList.remove('hidden');

        mpRoomCodeDisplay.textContent = room.code;
        const mapCfg = ARENA_MAP[room.map_id] || arenaMaps[0];
        const diffName = DIFFICULTY_MAP[room.difficulty]?.name || room.difficulty;
        mpRoomMeta.innerHTML = '';
        [
            `${mapCfg.icon} ${mapCfg.short}`,
            room.mode.toUpperCase(),
            diffName,
            room.fill_bots ? 'AI Bots: ON' : 'PvP Only',
            `${room.players.length}/${room.max_players} Players`,
        ].forEach((label) => {
            const pill = document.createElement('span');
            pill.className = 'mp-meta-pill';
            pill.textContent = label;
            mpRoomMeta.appendChild(pill);
        });

        mpPlayerList.innerHTML = '';
        const isHost = room.host_id === mpClientId;
        const me = room.players.find((p) => p.id === mpClientId);

        room.players.forEach((pl) => {
            const li = document.createElement('li');
            li.className = 'mp-player-row';

            const left = document.createElement('div');
            left.className = 'mp-player-left';

            const dot = document.createElement('span');
            dot.className = 'mp-skin-dot';
            dot.style.background = (SKIN_MAP[pl.skin] || skins[0]).ring;

            const name = document.createElement('span');
            name.className = 'mp-player-name';
            name.textContent = pl.id === mpClientId ? `${pl.name} (You)` : pl.name;

            left.append(dot, name);

            const badge = document.createElement('span');
            if (pl.is_host) {
                badge.className = 'mp-badge host';
                badge.textContent = 'HOST';
            } else if (pl.ready) {
                badge.className = 'mp-badge ready';
                badge.textContent = 'READY';
            } else {
                badge.className = 'mp-badge waiting';
                badge.textContent = 'WAITING';
            }

            li.append(left, badge);
            mpPlayerList.appendChild(li);
        });

        if (isHost) {
            btnMpStart.classList.remove('hidden');
            btnMpReady.classList.add('hidden');
            mpWaitHint.classList.add('hidden');
        } else {
            btnMpStart.classList.add('hidden');
            btnMpReady.classList.remove('hidden');
            btnMpReady.textContent = me && me.ready ? 'NOT READY' : 'READY UP';
            mpWaitHint.classList.remove('hidden');
        }
    }

    function clearMpRoomView() {
        mpState.room = null;
        if (mpRoomView) mpRoomView.classList.add('hidden');
        if (mpBrowserView) mpBrowserView.classList.remove('hidden');
    }

    function startRoomPolling() {
        stopRoomPolling();
        mpState.pollTimer = setInterval(async () => {
            if (playType !== 'multiplayer' || state.phase !== 'lobby') return;
            if (mpState.room) {
                try {
                    const res = await fetch(
                        `/api/multiplayer/rooms/${encodeURIComponent(mpState.room.code)}/?client_id=${encodeURIComponent(mpClientId)}`
                    );
                    if (!res.ok) {
                        clearMpRoomView();
                        fetchOpenRooms();
                        return;
                    }
                    const data = await res.json();
                    const room = data.room;
                    renderMpRoomView(room);
                    if (room.status === 'playing') {
                        startMultiplayerMatch(room);
                    }
                } catch (err) {
                    // Ignore transient network poll error
                }
            } else {
                fetchOpenRooms();
            }
        }, 420);
    }

    function stopRoomPolling() {
        if (mpState.pollTimer) {
            clearInterval(mpState.pollTimer);
            mpState.pollTimer = null;
        }
    }

    const MP_TARGET_SYNC_MS = 45;

    function startMultiplayerSync() {
        stopMultiplayerSync();
        syncMultiplayerTick();
    }

    function stopMultiplayerSync() {
        if (mpState.syncTimer) {
            clearTimeout(mpState.syncTimer);
            mpState.syncTimer = null;
        }
        mpState.syncInFlight = false;
    }

    function scheduleNextMultiplayerSync(elapsedMs) {
        if (!mpState.active || state.phase !== 'playing') return;
        const delay = Math.max(8, MP_TARGET_SYNC_MS - elapsedMs);
        mpState.syncTimer = setTimeout(syncMultiplayerTick, delay);
    }

    async function syncMultiplayerTick() {
        if (!mpState.active || !mpState.room || state.phase !== 'playing' || mpState.syncInFlight) {
            return;
        }
        mpState.syncInFlight = true;
        const syncStartedAt = performance.now();
        const p = state.player;
        const eatenBatch = mpState.pendingEatenIds.splice(0, 150);
        const elimBatch = mpState.pendingEliminations.splice(0, 10);

        const body = {
            x: p.x,
            y: p.y,
            vx: p.vx,
            vy: p.vy,
            mass: p.mass,
            radius: p.radius,
            max_radius: p.maxRadius,
            score: p.score,
            objects_eaten: p.objectsEaten,
            holes_eaten: p.holesEaten,
            alive: p.alive,
            is_titan: p.isTitan,
            newly_eaten_ids: eatenBatch,
            eliminations: elimBatch,
            since_seq: mpState.lastEventSeq,
        };

        if (mpState.room.host_id === mpClientId && mpState.room.fill_bots) {
            body.bots = state.holes
                .filter((h) => h.isBot && !h.isRemote)
                .map((b) => ({
                    id: b.id,
                    name: b.name,
                    skin: b.skin.id,
                    x: b.x,
                    y: b.y,
                    vx: b.vx,
                    vy: b.vy,
                    radius: b.radius,
                    score: b.score,
                    alive: b.alive,
                    is_titan: b.isTitan,
                }));
        }

        try {
            const data = await mpPost(
                `/api/multiplayer/rooms/${encodeURIComponent(mpState.room.code)}/sync/`,
                body
            );
            const rttMs = performance.now() - syncStartedAt;
            const halfRttSec = Math.min(0.15, rttMs * 0.0005);
            const room = data.room;
            mpState.room = room;
            mpState.lastEventSeq = room.event_seq || mpState.lastEventSeq;

            if (room.mode !== 'endless' && typeof room.time_remaining === 'number') {
                state.timeRemaining = room.time_remaining;
            }
            if (hudRoomBadge) {
                hudRoomBadge.textContent = `🌐 ${room.code} • ${room.players.length}P`;
            }

            // Apply eaten objects from other players
            if (Array.isArray(room.eaten_delta) && room.eaten_delta.length > 0) {
                const remoteEaten = new Set();
                for (const ev of room.eaten_delta) {
                    if (ev.by !== mpClientId) {
                        remoteEaten.add(ev.obj_id);
                    }
                }
                if (remoteEaten.size > 0) {
                    state.objects = state.objects.filter((obj) => !remoteEaten.has(obj.id));
                }
            }

            // Handle remote elimination against this client
            if (Array.isArray(room.eliminations)) {
                for (const ev of room.eliminations) {
                    if (ev.target_id === mpClientId && state.player.alive) {
                        const now = performance.now();
                        if (now - mpState.lastElimToastAt > 1200) {
                            mpState.lastElimToastAt = now;
                            state.player.alive = false;
                            state.player.respawnTimer = 2.2;
                            playEliminationSound('player_down');
                            if (state.mode === 'endless') {
                                endMatch(`Swallowed by ${ev.killer_name || 'Rival'}!`, true);
                                return;
                            }
                            showToast(`Swallowed by ${ev.killer_name || 'Rival'}! Respawning...`, 2000);
                        }
                    }
                }
            }

            // Sync remote human players with latency-compensated dead-reckoning
            const activeIds = new Set([mpClientId]);
            for (const rp of room.players) {
                if (rp.id === mpClientId) continue;
                activeIds.add(rp.id);
                const leadSec = Math.min(0.24, Math.max(0, (rp.age_ms || 0) * 0.001 + halfRttSec));
                const predX = Math.max(rp.radius, Math.min(WORLD_SIZE - rp.radius, rp.x + rp.vx * leadSec));
                const predY = Math.max(rp.radius, Math.min(WORLD_SIZE - rp.radius, rp.y + rp.vy * leadSec));

                let hole = state.holes.find((h) => h.id === rp.id);
                if (!hole) {
                    hole = createHole({
                        id: rp.id,
                        name: rp.name,
                        skinId: rp.skin,
                        isPlayer: false,
                        isBot: false,
                        isRemote: true,
                        x: predX,
                        y: predY,
                    });
                    state.holes.push(hole);
                }
                const wasAlive = hole.alive;
                hole.name = rp.name;
                hole.skin = SKIN_MAP[rp.skin] || hole.skin;
                hole.vx = rp.vx;
                hole.vy = rp.vy;
                hole.netTargetX = predX;
                hole.netTargetY = predY;
                hole.netExtrapAge = 0;
                if ((!wasAlive && rp.alive) || Math.hypot(predX - hole.x, predY - hole.y) > 360) {
                    hole.x = predX;
                    hole.y = predY;
                }
                hole.mass = rp.mass;
                hole.targetRadius = rp.radius;
                hole.maxRadius = Math.max(hole.maxRadius, rp.max_radius || rp.radius);
                hole.score = rp.score;
                hole.objectsEaten = rp.objects_eaten;
                hole.holesEaten = rp.holes_eaten;
                hole.alive = rp.alive;
                hole.isTitan = rp.is_titan;
            }

            // Sync bots if host vs non-host
            const isHost = room.host_id === mpClientId;
            if (room.fill_bots) {
                if (!isHost && Array.isArray(room.bots)) {
                    const botLeadSec = Math.min(0.24, Math.max(0, (room.bots_age_ms || 0) * 0.001 + halfRttSec));
                    for (const rb of room.bots) {
                        activeIds.add(rb.id);
                        const predBotX = Math.max(rb.radius, Math.min(WORLD_SIZE - rb.radius, rb.x + rb.vx * botLeadSec));
                        const predBotY = Math.max(rb.radius, Math.min(WORLD_SIZE - rb.radius, rb.y + rb.vy * botLeadSec));

                        let botHole = state.holes.find((h) => h.id === rb.id);
                        if (!botHole) {
                            botHole = createHole({
                                id: rb.id,
                                name: rb.name,
                                skinId: rb.skin,
                                isPlayer: false,
                                isBot: true,
                                isRemote: true,
                                x: predBotX,
                                y: predBotY,
                            });
                            state.holes.push(botHole);
                        }
                        const wasBotAlive = botHole.alive;
                        botHole.isRemote = true;
                        botHole.vx = rb.vx;
                        botHole.vy = rb.vy;
                        botHole.netTargetX = predBotX;
                        botHole.netTargetY = predBotY;
                        botHole.netExtrapAge = 0;
                        if ((!wasBotAlive && rb.alive) || Math.hypot(predBotX - botHole.x, predBotY - botHole.y) > 360) {
                            botHole.x = predBotX;
                            botHole.y = predBotY;
                        }
                        botHole.targetRadius = rb.radius;
                        botHole.score = rb.score;
                        botHole.alive = rb.alive;
                        botHole.isTitan = rb.is_titan;
                    }
                } else if (isHost) {
                    // In case we were just promoted to host mid-match, take over local simulation for bots
                    state.holes.forEach((h) => {
                        if (h.isBot) {
                            activeIds.add(h.id);
                            h.isRemote = false;
                        }
                    });
                }
            }

            // Remove disconnected human players who left the room
            state.holes = state.holes.filter((h) => h.isPlayer || h.isBot || activeIds.has(h.id));

            if (room.status === 'finished') {
                endMatch("Time's Up!");
                return;
            }
        } catch (err) {
            // Re-queue unsent eaten IDs if request failed transiently
            if (eatenBatch.length > 0) {
                mpState.pendingEatenIds = eatenBatch.concat(mpState.pendingEatenIds).slice(0, 300);
            }
        } finally {
            mpState.syncInFlight = false;
            scheduleNextMultiplayerSync(performance.now() - syncStartedAt);
        }
    }

    async function createMpRoom() {
        showMpError('');
        const playerName = (playerNameInput.value || '').trim().slice(0, 24) || 'Void Walker';
        localStorage.setItem('hole_name', playerName);
        btnMpCreate.disabled = true;
        try {
            const data = await mpPost('/api/multiplayer/rooms/create/', {
                player_name: playerName,
                skin: selectedSkin,
                mode: selectedMode,
                difficulty: selectedDifficulty,
                map_id: selectedMap,
                fill_bots: mpFillBotsInput ? mpFillBotsInput.checked : true,
            });
            renderMpRoomView(data.room);
            startRoomPolling();
        } catch (err) {
            showMpError(err.message);
        } finally {
            btnMpCreate.disabled = false;
        }
    }

    async function joinMpRoom(rawCode) {
        const code = (rawCode || '').trim().toUpperCase();
        if (code.length < 4) {
            showMpError('Enter a valid 6-character room code.');
            return;
        }
        showMpError('');
        const playerName = (playerNameInput.value || '').trim().slice(0, 24) || 'Void Walker';
        localStorage.setItem('hole_name', playerName);
        if (btnMpJoin) btnMpJoin.disabled = true;
        try {
            const data = await mpPost(`/api/multiplayer/rooms/${encodeURIComponent(code)}/join/`, {
                player_name: playerName,
                skin: selectedSkin,
            });
            if (mpJoinCodeInput) mpJoinCodeInput.value = '';
            renderMpRoomView(data.room);
            if (data.room.status === 'playing') {
                startMultiplayerMatch(data.room);
            } else {
                startRoomPolling();
            }
        } catch (err) {
            showMpError(err.message);
        } finally {
            if (btnMpJoin) btnMpJoin.disabled = false;
        }
    }

    async function leaveMpRoom() {
        const room = mpState.room;
        clearMpRoomView();
        if (!room) return;
        try {
            await mpPost(`/api/multiplayer/rooms/${encodeURIComponent(room.code)}/leave/`);
        } catch (err) {
            // Ignore leave errors
        }
        fetchOpenRooms();
    }

    if (playtypeSoloBtn) playtypeSoloBtn.addEventListener('click', () => setPlayType('solo'));
    if (playtypeMpBtn) playtypeMpBtn.addEventListener('click', () => setPlayType('multiplayer'));
    if (btnMpCreate) btnMpCreate.addEventListener('click', createMpRoom);
    if (btnMpJoin) btnMpJoin.addEventListener('click', () => joinMpRoom(mpJoinCodeInput.value));
    if (mpJoinCodeInput) {
        mpJoinCodeInput.addEventListener('keydown', (e) => {
            if (e.key === 'Enter') joinMpRoom(mpJoinCodeInput.value);
        });
    }
    if (btnMpRefresh) btnMpRefresh.addEventListener('click', fetchOpenRooms);
    if (btnMpLeave) btnMpLeave.addEventListener('click', leaveMpRoom);
    if (btnMpCopy) {
        btnMpCopy.addEventListener('click', async () => {
            if (!mpState.room) return;
            const inviteUrl = `${window.location.origin}/?room=${mpState.room.code}`;
            try {
                await navigator.clipboard.writeText(inviteUrl);
                btnMpCopy.textContent = 'Copied!';
                setTimeout(() => { btnMpCopy.textContent = 'Copy Invite'; }, 1500);
            } catch (err) {
                btnMpCopy.textContent = mpState.room.code;
            }
        });
    }
    if (btnMpReady) {
        btnMpReady.addEventListener('click', async () => {
            if (!mpState.room) return;
            try {
                const data = await mpPost(`/api/multiplayer/rooms/${encodeURIComponent(mpState.room.code)}/ready/`);
                renderMpRoomView(data.room);
            } catch (err) {
                showMpError(err.message);
            }
        });
    }
    if (btnMpStart) {
        btnMpStart.addEventListener('click', async () => {
            if (!mpState.room) return;
            showMpError('');
            btnMpStart.disabled = true;
            try {
                const data = await mpPost(`/api/multiplayer/rooms/${encodeURIComponent(mpState.room.code)}/start/`);
                startMultiplayerMatch(data.room);
            } catch (err) {
                showMpError(err.message);
            } finally {
                btnMpStart.disabled = false;
            }
        });
    }

    // Button actions
    btnPlay.addEventListener('click', startMatch);
    btnPlayAgain.addEventListener('click', async () => {
        if (playType === 'multiplayer' && mpState.room) {
            if (mpState.room.host_id === mpClientId) {
                try {
                    const data = await mpPost(`/api/multiplayer/rooms/${encodeURIComponent(mpState.room.code)}/start/`);
                    startMultiplayerMatch(data.room);
                    return;
                } catch (err) {
                    showMpError(err.message);
                }
            }
            gameoverOverlay.classList.add('hidden');
            lobbyOverlay.classList.remove('hidden');
            setupAttractBackground();
            renderMpRoomView(mpState.room);
            startRoomPolling();
            return;
        }
        startMatch();
    });
    btnBackLobby.addEventListener('click', async () => {
        if (window.HoleSoundtrack) window.HoleSoundtrack.stop();
        gameoverOverlay.classList.add('hidden');
        lobbyOverlay.classList.remove('hidden');
        if (playType === 'multiplayer' && mpState.room) {
            await leaveMpRoom();
            startRoomPolling();
        }
        setupAttractBackground();
        fetchLeaderboard(selectedMode, selectedDifficulty);
    });
    if (btnPause) {
        btnPause.addEventListener('click', () => {
            if (mpState.active) return;
            if (state.phase === 'playing') pauseMatch();
            else if (state.phase === 'paused') resumeMatch();
        });
    }
    if (btnResume) btnResume.addEventListener('click', resumeMatch);
    if (btnRestartPaused) {
        btnRestartPaused.addEventListener('click', () => {
            if (pauseOverlay) pauseOverlay.classList.add('hidden');
            startMatch();
        });
    }
    if (btnQuitLobby) {
        btnQuitLobby.addEventListener('click', () => {
            if (window.HoleSoundtrack) window.HoleSoundtrack.stop();
            state.phase = 'lobby';
            if (pauseOverlay) pauseOverlay.classList.add('hidden');
            hudEl.classList.add('hidden');
            lobbyOverlay.classList.remove('hidden');
            setupAttractBackground();
            fetchLeaderboard(selectedMode, selectedDifficulty);
        });
    }
    document.addEventListener('visibilitychange', () => {
        if (document.hidden && state.phase === 'playing' && !mpState.active) {
            pauseMatch();
        }
    });
    btnEndMatch.addEventListener('click', async () => {
        if (mpState.active) {
            const roomCode = mpState.room ? mpState.room.code : null;
            stopMultiplayerSync();
            mpState.active = false;
            state.phase = 'lobby';
            if (window.HoleSoundtrack) window.HoleSoundtrack.stop();
            hudEl.classList.add('hidden');
            lobbyOverlay.classList.remove('hidden');
            if (roomCode) {
                await leaveMpRoom();
                startRoomPolling();
            }
            setupAttractBackground();
            return;
        }
        endMatch(state.mode === 'endless' ? 'Run Completed!' : 'Match Ended');
    });

    playerNameInput.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' && state.phase === 'lobby' && playType === 'solo') {
            startMatch();
        }
    });

    // Main loop
    function loop(now) {
        const dt = Math.min(0.05, Math.max(0.001, (now - state.lastFrameTime) / 1000));
        state.lastFrameTime = now;

        if (state.phase === 'playing' || state.phase === 'lobby') {
            updateSimulation(dt);
        }
        render();
        updateHUD();
        requestAnimationFrame(loop);
    }

    // Initialize
    applyAuthState(initialAuth);
    renderSkinButtons();
    renderTrackButtons();
    updateDifficultyUI();
    updateMapUI();
    renderGlobalLeaderboard(initialLeaderboard);
    if (selectedDifficulty !== 'normal') {
        fetchLeaderboard(selectedMode, selectedDifficulty);
    }
    updateMuteButton();
    setupAttractBackground();

    const inviteRoomCode = new URLSearchParams(window.location.search).get('room');
    if (inviteRoomCode) {
        setPlayType('multiplayer');
        if (mpJoinCodeInput) mpJoinCodeInput.value = inviteRoomCode.toUpperCase();
        joinMpRoom(inviteRoomCode);
        const cleanedParams = new URLSearchParams(window.location.search);
        cleanedParams.delete('room');
        const cleanedQuery = cleanedParams.toString();
        window.history.replaceState(
            {},
            '',
            window.location.pathname + (cleanedQuery ? `?${cleanedQuery}` : '') + window.location.hash
        );
    }

    requestAnimationFrame(loop);
})();
