(() => {
    'use strict';

    const TRACKS = [
        { id: 'arcade', name: 'Arcade Bounce', bpm: 125, vibe: '125 BPM • Chiptune Arcade' },
        { id: 'bossa', name: 'Quirky Bossa', bpm: 110, vibe: '110 BPM • Synth-Bossa' },
        { id: 'marimba', name: 'Marimba Rush', bpm: 120, vibe: '120 BPM • Bright Marimba' },
        { id: 'neon', name: 'Neon Synth', bpm: 118, vibe: '118 BPM • Electronic Arcade' },
        { id: 'off', name: 'SFX Only', bpm: 0, vibe: 'Silent background' },
    ];

    function midiToFreq(midi) {
        return 440 * Math.pow(2, (midi - 69) / 12);
    }

    // 32-step (2-bar, 16th-note) musical patterns per track
    const PATTERNS = {
        arcade: {
            bpm: 125,
            steps: 32,
            // C major / A minor bouncy chiptune-arcade lead (MIDI notes, 0 = rest)
            lead: [
                72, 0, 76, 0, 79, 0, 76, 79,  84, 0, 81, 0, 79, 0, 76, 0,
                77, 0, 81, 0, 79, 0, 76, 0,   74, 76, 79, 0, 76, 0, 74, 0,
            ],
            bass: [
                48, 0, 60, 0, 48, 0, 60, 0,   45, 0, 57, 0, 45, 0, 57, 0,
                53, 0, 65, 0, 55, 0, 67, 0,   48, 0, 55, 0, 48, 0, 55, 0,
            ],
            kick: [1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 1, 0],
            snare: [0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 1],
            hat: [0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 1, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 1],
        },
        bossa: {
            bpm: 110,
            steps: 32,
            // Lighthearted synth-bossa Dm9 -> G13 -> Cmaj9 -> A7
            lead: [
                72, 0, 0, 74, 0, 76, 0, 0,    74, 0, 72, 0, 69, 0, 0, 0,
                71, 0, 0, 72, 0, 74, 0, 0,    76, 0, 74, 0, 72, 0, 0, 0,
            ],
            chords: [
                [62, 65, 69, 72], null, null, [62, 65, 69, 72], null, null, [62, 65, 69, 72], null,
                [67, 71, 74, 76], null, null, [67, 71, 74, 76], null, null, [67, 71, 74, 76], null,
                [60, 64, 67, 71], null, null, [60, 64, 67, 71], null, null, [60, 64, 67, 71], null,
                [57, 61, 64, 67], null, null, [57, 61, 64, 67], null, null, [57, 61, 64, 67], null,
            ],
            bass: [
                50, 0, 0, 57, 0, 0, 50, 0,    43, 0, 0, 50, 0, 0, 43, 0,
                48, 0, 0, 55, 0, 0, 48, 0,    45, 0, 0, 52, 0, 0, 45, 0,
            ],
            kick: [1, 0, 0, 1, 0, 0, 1, 0, 1, 0, 0, 1, 0, 0, 1, 0, 1, 0, 0, 1, 0, 0, 1, 0, 1, 0, 0, 1, 0, 0, 1, 0],
            snare: [0, 0, 1, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 1, 0, 0],
            hat: [1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0],
        },
        marimba: {
            bpm: 120,
            steps: 32,
            // Bright marimba arpeggio with spacious low-end headroom
            lead: [
                72, 76, 79, 76, 84, 79, 76, 79,  74, 77, 81, 77, 86, 81, 77, 81,
                76, 79, 83, 79, 88, 83, 79, 83,  74, 77, 81, 79, 76, 74, 72, 0,
            ],
            bass: [
                48, 0, 0, 0, 55, 0, 0, 0,     50, 0, 0, 0, 57, 0, 0, 0,
                52, 0, 0, 0, 59, 0, 0, 0,     55, 0, 0, 0, 50, 0, 55, 0,
            ],
            kick: [1, 0, 0, 0, 0, 0, 1, 0, 1, 0, 0, 0, 0, 0, 1, 0, 1, 0, 0, 0, 0, 0, 1, 0, 1, 0, 0, 0, 1, 0, 0, 0],
            snare: [0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0],
            hat: [1, 1, 1, 0, 1, 1, 1, 0, 1, 1, 1, 0, 1, 1, 1, 0, 1, 1, 1, 0, 1, 1, 1, 0, 1, 1, 1, 0, 1, 0, 1, 0],
        },
        neon: {
            bpm: 118,
            steps: 32,
            // Crisp electronic arcade loop in A minor / F / G / Em
            lead: [
                69, 0, 72, 76, 0, 76, 72, 0,   65, 0, 69, 72, 0, 72, 69, 0,
                67, 0, 71, 74, 0, 74, 71, 0,   64, 0, 67, 71, 76, 0, 74, 0,
            ],
            arp: [
                57, 64, 69, 64, 57, 64, 69, 64,  53, 60, 65, 60, 53, 60, 65, 60,
                55, 62, 67, 62, 55, 62, 67, 62,  52, 59, 64, 59, 55, 62, 67, 62,
            ],
            bass: [
                45, 45, 0, 45, 45, 0, 45, 0,   41, 41, 0, 41, 41, 0, 41, 0,
                43, 43, 0, 43, 43, 0, 43, 0,   40, 40, 0, 40, 43, 0, 43, 0,
            ],
            kick: [1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 1, 0],
            snare: [0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0],
            hat: [0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 1, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 1, 1, 1],
        },
    };

    let ctx = null;
    let musicBus = null;
    let highpass = null;
    let noiseBuffer = null;
    let currentTrack = 'arcade';
    let isMuted = false;
    let isPlaying = false;
    let timerId = null;
    let nextNoteTime = 0;
    let currentStep = 0;
    const BASE_VOLUME = 0.22;

    function ensureBus(audioCtx) {
        if (!audioCtx) return false;
        if (ctx !== audioCtx) {
            ctx = audioCtx;
            highpass = ctx.createBiquadFilter();
            highpass.type = 'highpass';
            highpass.frequency.value = 115; // Leave low-end headroom for swallow/collapse bass SFX

            musicBus = ctx.createGain();
            musicBus.gain.value = isMuted ? 0 : BASE_VOLUME;

            highpass.connect(musicBus);
            musicBus.connect(ctx.destination);

            // Short white noise buffer for hi-hats & snares
            const len = Math.floor(ctx.sampleRate * 0.2);
            noiseBuffer = ctx.createBuffer(1, len, ctx.sampleRate);
            const data = noiseBuffer.getChannelData(0);
            for (let i = 0; i < len; i++) {
                data[i] = Math.random() * 2 - 1;
            }
        }
        return true;
    }

    function playTone(time, freq, duration, type, gainVal, filterHz = 0) {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = type;
        osc.frequency.setValueAtTime(freq, time);

        gain.gain.setValueAtTime(0.0001, time);
        gain.gain.linearRampToValueAtTime(gainVal, time + 0.012);
        gain.gain.exponentialRampToValueAtTime(0.0001, time + duration);

        if (filterHz > 0) {
            const filt = ctx.createBiquadFilter();
            filt.type = 'lowpass';
            filt.frequency.setValueAtTime(filterHz, time);
            osc.connect(filt);
            filt.connect(gain);
        } else {
            osc.connect(gain);
        }
        gain.connect(highpass);
        osc.start(time);
        osc.stop(time + duration + 0.02);
    }

    function playMarimba(time, freq, duration, gainVal) {
        // Fundamental + gentle 4x harmonic click for realistic woody marimba attack
        playTone(time, freq, duration, 'sine', gainVal, 0);
        playTone(time, freq * 4, Math.min(0.05, duration * 0.3), 'triangle', gainVal * 0.22, 0);
    }

    function playKick(time) {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(145, time);
        osc.frequency.exponentialRampToValueAtTime(58, time + 0.09);
        gain.gain.setValueAtTime(0.26, time);
        gain.gain.exponentialRampToValueAtTime(0.001, time + 0.11);
        osc.connect(gain);
        gain.connect(highpass);
        osc.start(time);
        osc.stop(time + 0.12);
    }

    function playNoiseHit(time, duration, freq, filterType, gainVal) {
        if (!noiseBuffer) return;
        const src = ctx.createBufferSource();
        src.buffer = noiseBuffer;
        const filt = ctx.createBiquadFilter();
        filt.type = filterType;
        filt.frequency.setValueAtTime(freq, time);
        const gain = ctx.createGain();
        gain.gain.setValueAtTime(gainVal, time);
        gain.gain.exponentialRampToValueAtTime(0.0001, time + duration);
        src.connect(filt);
        filt.connect(gain);
        gain.connect(highpass);
        src.start(time);
        src.stop(time + duration + 0.01);
    }

    function scheduleStep(stepIdx, time) {
        const pat = PATTERNS[currentTrack];
        if (!pat || !ctx || isMuted) return;
        const stepSec = 60 / pat.bpm / 4; // 16th note

        const leadNote = pat.lead[stepIdx];
        if (leadNote) {
            const freq = midiToFreq(leadNote);
            if (currentTrack === 'arcade') {
                playTone(time, freq, stepSec * 1.4, 'square', 0.10, 2600);
            } else if (currentTrack === 'bossa') {
                playTone(time, freq, stepSec * 2.1, 'triangle', 0.16, 2200);
            } else if (currentTrack === 'marimba') {
                playMarimba(time, freq, stepSec * 1.6, 0.20);
            } else {
                playTone(time, freq, stepSec * 1.7, 'sawtooth', 0.10, 2800);
            }
        }

        if (pat.chords && pat.chords[stepIdx]) {
            const chord = pat.chords[stepIdx];
            for (let i = 0; i < chord.length; i++) {
                playTone(time, midiToFreq(chord[i]), stepSec * 2.4, 'sine', 0.065, 1800);
            }
        }

        if (pat.arp && pat.arp[stepIdx]) {
            playTone(time, midiToFreq(pat.arp[stepIdx]), stepSec * 0.85, 'triangle', 0.09, 2400);
        }

        const bassNote = pat.bass[stepIdx];
        if (bassNote) {
            playTone(time, midiToFreq(bassNote), stepSec * 1.6, 'triangle', 0.20, 720);
        }

        if (pat.kick[stepIdx]) {
            playKick(time);
        }
        if (pat.snare[stepIdx]) {
            if (currentTrack === 'bossa') {
                playNoiseHit(time, 0.035, 1900, 'bandpass', 0.09);
            } else {
                playNoiseHit(time, 0.09, 1400, 'highpass', 0.11);
            }
        }
        if (pat.hat[stepIdx]) {
            playNoiseHit(time, 0.035, 6200, 'highpass', 0.055);
        }
    }

    function scheduler() {
        if (!isPlaying || !ctx) return;
        const pat = PATTERNS[currentTrack];
        if (!pat) return;
        const stepSec = 60 / pat.bpm / 4;
        while (nextNoteTime < ctx.currentTime + 0.12) {
            scheduleStep(currentStep, nextNoteTime);
            nextNoteTime += stepSec;
            currentStep = (currentStep + 1) % pat.steps;
        }
    }

    window.HoleSoundtrack = {
        TRACKS,
        start(audioCtx, trackId, muted) {
            if (trackId) currentTrack = trackId;
            isMuted = Boolean(muted);
            if (!audioCtx || currentTrack === 'off') {
                this.stop();
                return;
            }
            ensureBus(audioCtx);
            if (musicBus) {
                musicBus.gain.setTargetAtTime(isMuted ? 0 : BASE_VOLUME, ctx.currentTime, 0.05);
            }
            if (!isPlaying) {
                isPlaying = true;
                currentStep = 0;
                nextNoteTime = ctx.currentTime + 0.05;
                timerId = setInterval(scheduler, 25);
            }
        },
        stop() {
            isPlaying = false;
            if (timerId) {
                clearInterval(timerId);
                timerId = null;
            }
        },
        setTrack(audioCtx, trackId, muted) {
            currentTrack = PATTERNS[trackId] || trackId === 'off' ? trackId : 'arcade';
            isMuted = Boolean(muted);
            if (currentTrack === 'off') {
                this.stop();
                return;
            }
            if (audioCtx) {
                currentStep = 0;
                if (isPlaying) {
                    nextNoteTime = audioCtx.currentTime + 0.05;
                } else {
                    this.start(audioCtx, currentTrack, isMuted);
                }
            }
        },
        setMuted(muted) {
            isMuted = Boolean(muted);
            if (musicBus && ctx) {
                musicBus.gain.setTargetAtTime(isMuted ? 0 : BASE_VOLUME, ctx.currentTime, 0.04);
            }
        },
        duck(durationSec = 0.25, depth = 0.45) {
            if (!musicBus || !ctx || isMuted || !isPlaying) return;
            const now = ctx.currentTime;
            musicBus.gain.cancelScheduledValues(now);
            musicBus.gain.setValueAtTime(musicBus.gain.value, now);
            musicBus.gain.linearRampToValueAtTime(BASE_VOLUME * depth, now + 0.025);
            musicBus.gain.linearRampToValueAtTime(BASE_VOLUME, now + durationSec);
        },
    };
})();
