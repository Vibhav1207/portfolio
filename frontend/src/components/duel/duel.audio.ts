// Lightweight optional Web Audio synth for katana combat SFX (zero external files)
let audioCtx: AudioContext | null = null;

function getCtx(): AudioContext | null {
    if (typeof window === "undefined") return null;
    if (!audioCtx) {
        const Ctor = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
        if (!Ctor) return null;
        audioCtx = new Ctor();
    }
    if (audioCtx.state === "suspended") {
        audioCtx.resume().catch(() => {});
    }
    return audioCtx;
}

export type DuelSound = "slash" | "heavy" | "hit" | "block" | "parry" | "dodge" | "gong";

export function playDuelSound(kind: DuelSound, enabled: boolean): void {
    if (!enabled) return;
    const ctx = getCtx();
    if (!ctx) return;

    const now = ctx.currentTime;
    try {
        if (kind === "slash" || kind === "heavy" || kind === "dodge") {
            const osc = ctx.createOscillator();
            const gain = ctx.createGain();
            osc.type = "triangle";
            const startFreq = kind === "heavy" ? 260 : kind === "dodge" ? 340 : 480;
            osc.frequency.setValueAtTime(startFreq, now);
            osc.frequency.exponentialRampToValueAtTime(75, now + (kind === "heavy" ? 0.16 : 0.09));
            gain.gain.setValueAtTime(kind === "heavy" ? 0.12 : 0.08, now);
            gain.gain.exponentialRampToValueAtTime(0.001, now + (kind === "heavy" ? 0.18 : 0.11));
            osc.connect(gain);
            gain.connect(ctx.destination);
            osc.start(now);
            osc.stop(now + 0.19);
        } else if (kind === "hit") {
            const osc = ctx.createOscillator();
            const gain = ctx.createGain();
            osc.type = "sawtooth";
            osc.frequency.setValueAtTime(150, now);
            osc.frequency.exponentialRampToValueAtTime(42, now + 0.13);
            gain.gain.setValueAtTime(0.14, now);
            gain.gain.exponentialRampToValueAtTime(0.001, now + 0.15);
            osc.connect(gain);
            gain.connect(ctx.destination);
            osc.start(now);
            osc.stop(now + 0.16);
        } else if (kind === "block") {
            const osc = ctx.createOscillator();
            const gain = ctx.createGain();
            osc.type = "square";
            osc.frequency.setValueAtTime(620, now);
            osc.frequency.exponentialRampToValueAtTime(240, now + 0.08);
            gain.gain.setValueAtTime(0.08, now);
            gain.gain.exponentialRampToValueAtTime(0.001, now + 0.1);
            osc.connect(gain);
            gain.connect(ctx.destination);
            osc.start(now);
            osc.stop(now + 0.11);
        } else if (kind === "parry") {
            [980, 1470].forEach((freq, i) => {
                const osc = ctx.createOscillator();
                const gain = ctx.createGain();
                osc.type = "sine";
                osc.frequency.setValueAtTime(freq, now + i * 0.03);
                osc.frequency.exponentialRampToValueAtTime(freq * 1.15, now + 0.35);
                gain.gain.setValueAtTime(0.1, now + i * 0.03);
                gain.gain.exponentialRampToValueAtTime(0.001, now + 0.38);
                osc.connect(gain);
                gain.connect(ctx.destination);
                osc.start(now + i * 0.03);
                osc.stop(now + 0.4);
            });
        } else if (kind === "gong") {
            const osc = ctx.createOscillator();
            const gain = ctx.createGain();
            osc.type = "sine";
            osc.frequency.setValueAtTime(118, now);
            osc.frequency.exponentialRampToValueAtTime(84, now + 0.75);
            gain.gain.setValueAtTime(0.14, now);
            gain.gain.exponentialRampToValueAtTime(0.001, now + 0.8);
            osc.connect(gain);
            gain.connect(ctx.destination);
            osc.start(now);
            osc.stop(now + 0.82);
        }
    } catch {
        // Ignore audio scheduling errors
    }
}
