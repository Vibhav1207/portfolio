import { useCallback, useEffect, useRef, useState } from "react";
import {
    LuPause,
    LuPlay,
    LuRotateCcw,
    LuTrophy,
    LuVolume2,
    LuVolumeX,
} from "react-icons/lu";
import arenaBg from "../../assets/duel-arena.webp";
import playerReady from "../../assets/duel/player-ready.webp";
import playerAttack from "../../assets/duel/player-attack.webp";
import playerGuard from "../../assets/duel/player-guard.webp";
import playerHit from "../../assets/duel/player-hit.webp";
import enemyReady from "../../assets/duel/enemy-ready.webp";
import enemyAttack from "../../assets/duel/enemy-attack.webp";
import enemyGuard from "../../assets/duel/enemy-guard.webp";
import enemyHit from "../../assets/duel/enemy-hit.webp";
import { submitDuelScore } from "../../services/portfolio.api";
import type { DuelDifficulty } from "../../types/api";
import { playDuelSound } from "./duel.audio";
import {
    createDuelState,
    FIXED_DT,
    getHudSnapshot,
    MAX_HP,
    MAX_STAMINA,
    startNewMatch,
    stepDuel,
    WORLD_W,
    type DuelEngineState,
    type DuelHudSnapshot,
    type DuelInputs,
    type FighterPose,
    type FighterState,
} from "./duel.engine";
import DuelLeaderboardModal from "./DuelLeaderboardModal";

const VISITOR_KEY = "crimson-blade-duel-visitor";
const NAME_KEY = "crimson-blade-duel-name";
const BEST_KEY = "crimson-blade-duel-best";

function getVisitorId(): string {
    try {
        let id = localStorage.getItem(VISITOR_KEY);
        if (!id || id.length < 8) {
            id = typeof crypto !== "undefined" && typeof crypto.randomUUID === "function"
                ? crypto.randomUUID()
                : `duel-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
            localStorage.setItem(VISITOR_KEY, id);
        }
        return id;
    } catch {
        return `duel-${Date.now()}`;
    }
}

function readLocalBest(): number {
    try {
        const val = Number(localStorage.getItem(BEST_KEY) || 0);
        return Number.isFinite(val) ? Math.max(0, val) : 0;
    } catch {
        return 0;
    }
}

const SPRITE_URLS: Record<"player" | "enemy", Record<FighterPose, string>> = {
    player: { ready: playerReady, attack: playerAttack, guard: playerGuard, hit: playerHit },
    enemy: { ready: enemyReady, attack: enemyAttack, guard: enemyGuard, hit: enemyHit },
};

const WORLD_H = 520;
const GROUND_Y = 468;
const SPRITE_DRAW_H = 310;

export default function SamuraiDuelArena() {
    const sectionRef = useRef<HTMLDivElement>(null);
    const canvasRef = useRef<HTMLCanvasElement>(null);
    const spritesRef = useRef<Record<"player" | "enemy", Partial<Record<FighterPose, HTMLImageElement>>>>({
        player: {},
        enemy: {},
    });
    const bgImgRef = useRef<HTMLImageElement | null>(null);
    const [assetsReady, setAssetsReady] = useState(false);

    const [difficulty, setDifficulty] = useState<DuelDifficulty>("normal");
    const [soundEnabled, setSoundEnabled] = useState(true);
    const soundRef = useRef(true);
    soundRef.current = soundEnabled;

    const [reducedMotion, setReducedMotion] = useState(false);
    const [bestScore, setBestScore] = useState(readLocalBest);
    const [showLeaderboard, setShowLeaderboard] = useState(false);
    const [playerName, setPlayerName] = useState(() => {
        try { return localStorage.getItem(NAME_KEY) || ""; } catch { return ""; }
    });
    const [submitState, setSubmitState] = useState<"idle" | "saving" | "saved" | "error">("idle");
    const [submitMsg, setSubmitMsg] = useState("");

    const engineRef = useRef<DuelEngineState>(
        createDuelState("normal", false, (kind) => playDuelSound(kind, soundRef.current))
    );
    const [hud, setHud] = useState<DuelHudSnapshot>(() => getHudSnapshot(engineRef.current));

    const heldRef = useRef({ left: false, right: false, block: false });
    const touchRef = useRef({ left: false, right: false, block: false });
    const queueRef = useRef({ quick: false, heavy: false, dodge: false });
    const rafRef = useRef<number | null>(null);

    // Preload arena + all 8 fighter sprites cleanly
    useEffect(() => {
        let cancelled = false;
        let loaded = 0;
        const total = 9;
        const onLoad = () => {
            loaded += 1;
            if (!cancelled && loaded >= total) setAssetsReady(true);
        };

        const bg = new Image();
        bg.onload = onLoad;
        bg.onerror = onLoad;
        bg.src = arenaBg;
        bgImgRef.current = bg;

        (["player", "enemy"] as const).forEach((role) => {
            (["ready", "attack", "guard", "hit"] as FighterPose[]).forEach((pose) => {
                const img = new Image();
                img.onload = onLoad;
                img.onerror = onLoad;
                img.src = SPRITE_URLS[role][pose];
                spritesRef.current[role][pose] = img;
            });
        });

        return () => { cancelled = true; };
    }, []);

    useEffect(() => {
        const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
        setReducedMotion(mq.matches);
        engineRef.current.reducedMotion = mq.matches;
        const onChange = () => {
            setReducedMotion(mq.matches);
            engineRef.current.reducedMotion = mq.matches;
        };
        mq.addEventListener("change", onChange);
        return () => mq.removeEventListener("change", onChange);
    }, []);

    const syncHud = useCallback(() => {
        const snap = getHudSnapshot(engineRef.current);
        setHud(snap);
        if (snap.phase === "match_over" && snap.finalScore > bestScore) {
            setBestScore(snap.finalScore);
            try { localStorage.setItem(BEST_KEY, String(snap.finalScore)); } catch {}
        }
    }, [bestScore]);

    const startDuel = useCallback(() => {
        setSubmitState("idle");
        setSubmitMsg("");
        startNewMatch(engineRef.current, difficulty);
        heldRef.current = { left: false, right: false, block: false };
        queueRef.current = { quick: false, heavy: false, dodge: false };
        syncHud();
    }, [difficulty, syncHud]);

    const togglePause = useCallback(() => {
        const st = engineRef.current;
        if (st.phase === "fighting") st.phase = "paused";
        else if (st.phase === "paused") st.phase = "fighting";
        syncHud();
    }, [syncHud]);

    const pauseIfActive = useCallback(() => {
        const st = engineRef.current;
        if (st.phase === "fighting" || st.phase === "countdown") {
            st.phase = "paused";
            heldRef.current = { left: false, right: false, block: false };
            touchRef.current = { left: false, right: false, block: false };
            syncHud();
        }
    }, [syncHud]);

    // Capture gameplay keys only while the arena is active (never block normal page scrolling outside)
    useEffect(() => {
        const onKeyDown = (e: KeyboardEvent) => {
            const st = engineRef.current;
            if (e.code === "Escape") {
                if (st.phase === "fighting" || st.phase === "paused") {
                    e.preventDefault();
                    togglePause();
                }
                return;
            }
            if (st.phase !== "fighting" && st.phase !== "countdown") return;
            const target = e.target as HTMLElement | null;
            if (target && (target.tagName === "INPUT" || target.tagName === "TEXTAREA")) return;

            if (e.code === "KeyA" || e.code === "ArrowLeft") { e.preventDefault(); heldRef.current.left = true; }
            else if (e.code === "KeyD" || e.code === "ArrowRight") { e.preventDefault(); heldRef.current.right = true; }
            else if (e.code === "KeyL") { e.preventDefault(); heldRef.current.block = true; }
            else if (e.code === "KeyJ" && !e.repeat) { e.preventDefault(); queueRef.current.quick = true; }
            else if (e.code === "KeyK" && !e.repeat) { e.preventDefault(); queueRef.current.heavy = true; }
            else if ((e.code === "ShiftLeft" || e.code === "ShiftRight") && !e.repeat) { e.preventDefault(); queueRef.current.dodge = true; }
        };

        const onKeyUp = (e: KeyboardEvent) => {
            if (e.code === "KeyA" || e.code === "ArrowLeft") heldRef.current.left = false;
            else if (e.code === "KeyD" || e.code === "ArrowRight") heldRef.current.right = false;
            else if (e.code === "KeyL") heldRef.current.block = false;
        };

        window.addEventListener("keydown", onKeyDown);
        window.addEventListener("keyup", onKeyUp);
        return () => {
            window.removeEventListener("keydown", onKeyDown);
            window.removeEventListener("keyup", onKeyUp);
        };
    }, [togglePause]);

    // Auto-pause on hidden tab or scrolled out of viewport
    useEffect(() => {
        const onVis = () => { if (document.hidden) pauseIfActive(); };
        document.addEventListener("visibilitychange", onVis);
        const el = sectionRef.current;
        const observer = el ? new IntersectionObserver(
            (entries) => { if (entries[0] && !entries[0].isIntersecting) pauseIfActive(); },
            { threshold: 0.1 }
        ) : null;
        if (el && observer) observer.observe(el);
        return () => {
            document.removeEventListener("visibilitychange", onVis);
            observer?.disconnect();
        };
    }, [pauseIfActive]);

    // Fixed-timestep simulation + requestAnimationFrame Canvas renderer
    useEffect(() => {
        const canvas = canvasRef.current;
        if (!canvas) return;
        const ctx = canvas.getContext("2d");
        if (!ctx) return;

        let accumulator = 0;
        let lastTime = performance.now();
        let hudThrottle = 0;

        const drawFighter = (f: FighterState, now: number) => {
            const img = spritesRef.current[f.id][f.pose];
            const bob = f.pose === "ready" && !reducedMotion ? Math.sin(now * 0.004 + (f.id === "enemy" ? 1.8 : 0)) * 3.5 : 0;

            // Ground shadow
            ctx.save();
            ctx.fillStyle = "rgba(8, 5, 3, 0.48)";
            ctx.beginPath();
            ctx.ellipse(f.x, GROUND_Y + 2, 58, 13, 0, 0, Math.PI * 2);
            ctx.fill();
            ctx.restore();

            // Telegraph ring during heavy attack windup
            if (f.action === "attack_windup" && f.attackKind === "heavy") {
                ctx.save();
                ctx.strokeStyle = "#f5b342";
                ctx.lineWidth = 4;
                ctx.globalAlpha = 0.78;
                ctx.beginPath();
                ctx.arc(f.x + f.facing * 24, GROUND_Y - 175, 42, 0, Math.PI * 2);
                ctx.stroke();
                ctx.restore();
            }

            // Golden counteraura when player nails a Perfect Parry
            if (f.counterWindow > 0) {
                ctx.save();
                ctx.strokeStyle = "rgba(245, 216, 140, 0.75)";
                ctx.lineWidth = 3;
                ctx.beginPath();
                ctx.ellipse(f.x, GROUND_Y - 140, 72, 132, 0, 0, Math.PI * 2);
                ctx.stroke();
                ctx.restore();
            }

            ctx.save();
            ctx.translate(f.x, GROUND_Y + bob);
            // Flip horizontally if facing swapped relative to native artwork direction
            const nativeFacing = f.id === "player" ? 1 : -1;
            if (f.facing !== nativeFacing) ctx.scale(-1, 1);
            if (f.action === "dodge") ctx.globalAlpha = 0.65;
            if (f.flashTimer > 0) ctx.filter = "brightness(1.75) sepia(0.45)";

            if (img && img.complete && img.naturalWidth > 0) {
                const scale = SPRITE_DRAW_H / img.naturalHeight;
                const drawW = img.naturalWidth * scale;
                const drawH = SPRITE_DRAW_H;
                ctx.drawImage(img, -drawW / 2, -drawH, drawW, drawH);
            }
            ctx.restore();
        };

        const render = (now: number) => {
            const rawDt = Math.min(0.05, (now - lastTime) / 1000);
            lastTime = now;
            const st = engineRef.current;

            if (st.phase !== "paused") {
                accumulator += rawDt;
                while (accumulator >= FIXED_DT) {
                    const inputs: DuelInputs = {
                        left: heldRef.current.left || touchRef.current.left,
                        right: heldRef.current.right || touchRef.current.right,
                        block: heldRef.current.block || touchRef.current.block,
                        quickPressed: queueRef.current.quick,
                        heavyPressed: queueRef.current.heavy,
                        dodgePressed: queueRef.current.dodge,
                    };
                    queueRef.current.quick = false;
                    queueRef.current.heavy = false;
                    queueRef.current.dodge = false;
                    stepDuel(st, inputs, FIXED_DT);
                    accumulator -= FIXED_DT;
                }
            }

            hudThrottle += rawDt;
            if (hudThrottle >= 0.06) {
                hudThrottle = 0;
                const snap = getHudSnapshot(st);
                setHud((prev) => (
                    prev.phase === snap.phase &&
                    prev.playerHp === snap.playerHp &&
                    prev.enemyHp === snap.enemyHp &&
                    prev.playerStamina === snap.playerStamina &&
                    prev.enemyStamina === snap.enemyStamina &&
                    prev.roundTimer === snap.roundTimer &&
                    prev.countdown === snap.countdown &&
                    prev.playerWins === snap.playerWins &&
                    prev.enemyWins === snap.enemyWins &&
                    prev.playerCounterReady === snap.playerCounterReady
                        ? prev
                        : snap
                ));
                if (snap.phase === "match_over") {
                    setBestScore((prev) => {
                        if (snap.finalScore > prev) {
                            try { localStorage.setItem(BEST_KEY, String(snap.finalScore)); } catch {}
                            return snap.finalScore;
                        }
                        return prev;
                    });
                }
            }

            // Draw world
            ctx.save();
            ctx.clearRect(0, 0, WORLD_W, WORLD_H);

            if (st.shake > 0.2 && !reducedMotion) {
                const sx = (Math.random() - 0.5) * st.shake * 1.4;
                const sy = (Math.random() - 0.5) * st.shake * 1.1;
                ctx.translate(sx, sy);
            }

            const bg = bgImgRef.current;
            if (bg && bg.complete && bg.naturalWidth > 0) {
                ctx.drawImage(bg, 0, 0, WORLD_W, WORLD_H);
            } else {
                ctx.fillStyle = "#17120e";
                ctx.fillRect(0, 0, WORLD_W, WORLD_H);
            }

            drawFighter(st.enemy, now);
            drawFighter(st.player, now);

            // Katana slash arcs
            for (const s of st.slashes) {
                const t = s.life / s.maxLife;
                ctx.save();
                ctx.translate(s.x, GROUND_Y - 165);
                ctx.scale(s.dir, 1);
                ctx.globalAlpha = t;
                ctx.strokeStyle = s.heavy ? "#ff683c" : "#fff1d0";
                ctx.lineWidth = s.heavy ? 18 * t : 10 * t;
                ctx.lineCap = "round";
                ctx.beginPath();
                ctx.arc(-28, 12, s.heavy ? 92 : 72, -1.15, 0.72);
                ctx.stroke();
                ctx.restore();
            }

            // Impact sparks
            for (const sp of st.sparks) {
                ctx.save();
                ctx.globalAlpha = Math.max(0, sp.life * 2.4);
                ctx.fillStyle = sp.color;
                ctx.beginPath();
                ctx.arc(sp.x, GROUND_Y - 300 + sp.y, sp.size, 0, Math.PI * 2);
                ctx.fill();
                ctx.restore();
            }

            // Floating callouts
            for (const c of st.callouts) {
                ctx.save();
                ctx.globalAlpha = Math.min(1, c.life * 2);
                ctx.font = "italic 700 22px Georgia, serif";
                ctx.textAlign = "center";
                ctx.fillStyle = "rgba(0,0,0,0.65)";
                ctx.fillText(c.text, c.x + 1.5, GROUND_Y - 310 + c.y + 1.5);
                ctx.fillStyle = c.color;
                ctx.fillText(c.text, c.x, GROUND_Y - 310 + c.y);
                ctx.restore();
            }

            ctx.restore();
            rafRef.current = window.requestAnimationFrame(render);
        };

        rafRef.current = window.requestAnimationFrame(render);
        return () => {
            if (rafRef.current !== null) window.cancelAnimationFrame(rafRef.current);
        };
    }, [reducedMotion]);

    const handleSubmitScore = async (e: React.FormEvent) => {
        e.preventDefault();
        const trimmed = playerName.trim();
        if (trimmed.length < 2) {
            setSubmitState("error");
            setSubmitMsg("Enter at least 2 characters.");
            return;
        }
        setSubmitState("saving");
        setSubmitMsg("");
        try {
            await submitDuelScore({
                playerName: trimmed,
                difficulty,
                won: hud.wonMatch,
                roundsWon: hud.playerWins,
                roundsLost: hud.enemyWins,
                perfectParries: hud.perfectParries,
                damageDealt: hud.damageDealt,
                durationMs: Math.max(3000, hud.totalDurationMs),
                score: hud.finalScore,
                visitorId: getVisitorId(),
            });
            try { localStorage.setItem(NAME_KEY, trimmed); } catch {}
            setSubmitState("saved");
            setSubmitMsg("Duel result recorded!");
        } catch {
            setSubmitState("error");
            setSubmitMsg("Could not submit score right now.");
        }
    };

    const isActiveMatch = hud.phase === "fighting" || hud.phase === "countdown" || hud.phase === "round_over";

    return (
        <div ref={sectionRef} className="duel-wrapper">
            <div className="duel-topbar">
                <div className="duel-heading">
                    <h2>Samurai <span>Duel</span></h2>
                    <p>The Crimson Blade</p>
                </div>

                <div className="duel-topbar-actions">
                    <div className="duel-diff-group" role="group" aria-label="AI difficulty">
                        {(["easy", "normal", "hard"] as DuelDifficulty[]).map((d) => (
                            <button key={d} type="button"
                                className={`duel-diff-btn${difficulty === d ? " is-active" : ""}`}
                                disabled={isActiveMatch}
                                onClick={() => setDifficulty(d)}>
                                {d.charAt(0).toUpperCase() + d.slice(1)}
                            </button>))}
                    </div>

                    <button type="button" className="duel-icon-btn"
                        aria-label={soundEnabled ? "Mute sound" : "Enable sound"}
                        onClick={() => setSoundEnabled((s) => !s)}>
                        {soundEnabled ? <LuVolume2 size={18} /> : <LuVolumeX size={18} />}
                    </button>

                    <button type="button" className="duel-secondary-btn" onClick={() => setShowLeaderboard(true)}>
                        <LuTrophy size={15} /> Leaderboard
                    </button>
                </div>
            </div>

            <div className="duel-stage-frame">
                {/* Top Combat HUD */}
                <div className="duel-hud">
                    <div className="duel-fighter-hud">
                        <div className="duel-fighter-label">
                            <span>Crimson Ronin</span>
                            <div className="duel-round-pips" aria-label={`Player rounds won: ${hud.playerWins}`}>
                                {[0, 1].map((i) => (
                                    <span key={i} className={`duel-pip${hud.playerWins > i ? " is-won" : ""}`} />))}
                            </div>
                        </div>
                        <div className="duel-bar duel-bar--hp">
                            <div className="duel-bar-fill duel-bar-fill--player" style={{ width: `${(hud.playerHp / MAX_HP) * 100}%` }} />
                        </div>
                        <div className="duel-bar duel-bar--stamina">
                            <div className="duel-bar-fill duel-bar-fill--stamina" style={{ width: `${(hud.playerStamina / MAX_STAMINA) * 100}%` }} />
                        </div>
                    </div>

                    <div className="duel-center-hud">
                        <div className={`duel-timer${hud.phase === "fighting" && hud.roundTimer <= 10 ? " is-urgent" : ""}`}>
                            {hud.roundTimer}
                        </div>
                        <small>Round {hud.round}</small>
                    </div>

                    <div className="duel-fighter-hud is-enemy">
                        <div className="duel-fighter-label">
                            <div className="duel-round-pips" aria-label={`Opponent rounds won: ${hud.enemyWins}`}>
                                {[0, 1].map((i) => (
                                    <span key={i} className={`duel-pip${hud.enemyWins > i ? " is-won" : ""}`} />))}
                            </div>
                            <span>Shadow Hatamoto</span>
                        </div>
                        <div className="duel-bar duel-bar--hp">
                            <div className="duel-bar-fill duel-bar-fill--enemy" style={{ width: `${(hud.enemyHp / MAX_HP) * 100}%` }} />
                        </div>
                        <div className="duel-bar duel-bar--stamina">
                            <div className="duel-bar-fill duel-bar-fill--stamina" style={{ width: `${(hud.enemyStamina / MAX_STAMINA) * 100}%` }} />
                        </div>
                    </div>
                </div>

                {/* Main 2D Canvas Arena */}
                <div className="duel-canvas-wrap">
                    <canvas ref={canvasRef} width={WORLD_W} height={WORLD_H} className="duel-canvas" />

                    {!assetsReady && (
                        <div className="duel-overlay" role="status">
                            <p className="duel-banner-sub">Preparing the dojo...</p>
                        </div>)}

                    {assetsReady && hud.phase === "idle" && (
                        <div className="duel-overlay duel-overlay--soft">
                            <h3 className="duel-banner-title">The Crimson Blade</h3>
                            <p className="duel-banner-sub">Best of three rounds · 45s each · Perfect parry to counter</p>
                            <button type="button" className="duel-brush-btn" onClick={startDuel}>
                                <LuPlay size={17} /> Start Duel
                            </button>
                            {bestScore > 0 && (<span className="duel-best-badge">Personal Best: {bestScore}</span>)}
                        </div>)}

                    {hud.phase === "countdown" && (
                        <div className="duel-overlay duel-overlay--clear" role="status">
                            <span className="duel-round-tag">{hud.bannerText}</span>
                            <span className="duel-countdown-num">{hud.countdown > 0 ? hud.countdown : "DUEL!"}</span>
                        </div>)}

                    {hud.phase === "round_over" && (
                        <div className="duel-overlay duel-overlay--clear" role="status">
                            <h3 className="duel-banner-title">{hud.bannerText}</h3>
                        </div>)}

                    {hud.phase === "paused" && (
                        <div className="duel-overlay" role="status">
                            <h3 className="duel-banner-title">Paused</h3>
                            <div className="duel-overlay-actions">
                                <button type="button" className="duel-brush-btn" onClick={togglePause}>
                                    <LuPlay size={16} /> Resume
                                </button>
                                <button type="button" className="duel-secondary-btn" onClick={startDuel}>
                                    <LuRotateCcw size={15} /> Restart
                                </button>
                            </div>
                        </div>)}

                    {hud.phase === "match_over" && (
                        <div className="duel-overlay" role="status">
                            <LuTrophy className="duel-result-icon" aria-hidden="true" />
                            <h3 className="duel-banner-title">{hud.bannerText}</h3>
                            <div className="duel-result-stats">
                                <span><strong>{hud.playerWins}–{hud.enemyWins}</strong> Rounds</span>
                                <span><strong>{hud.perfectParries}</strong> Parries</span>
                                <span><strong>{hud.damageDealt}</strong> Damage</span>
                                <span><strong>{hud.finalScore}</strong> Score</span>
                            </div>

                            {submitState !== "saved" && (
                                <form className="duel-submit-form" onSubmit={handleSubmitScore}>
                                    <input type="text" maxLength={40} placeholder="Your samurai name"
                                        value={playerName} onChange={(e) => setPlayerName(e.target.value)}
                                        aria-label="Samurai display name" />
                                    <button type="submit" className="duel-secondary-btn" disabled={submitState === "saving"}>
                                        {submitState === "saving" ? "Saving..." : "Save Score"}
                                    </button>
                                </form>)}
                            {submitMsg && (
                                <p className={`duel-submit-msg${submitState === "error" ? " is-error" : ""}`}>
                                    {submitMsg}
                                </p>)}

                            <div className="duel-overlay-actions">
                                <button type="button" className="duel-brush-btn" onClick={startDuel}>
                                    <LuRotateCcw size={15} /> Rematch
                                </button>
                                <button type="button" className="duel-secondary-btn" onClick={() => setShowLeaderboard(true)}>
                                    View Leaderboard
                                </button>
                            </div>
                        </div>)}

                    {hud.playerCounterReady && hud.phase === "fighting" && (
                        <div className="duel-counter-pill" role="status">COUNTER READY</div>)}
                </div>

                {/* Controls Legend & Active Actions */}
                <div className="duel-footer-bar">
                    <div className="duel-controls-legend" aria-label="Keyboard controls">
                        <span><kbd>A</kbd>/<kbd>D</kbd> Move</span>
                        <span><kbd>J</kbd> Quick</span>
                        <span><kbd>K</kbd> Heavy</span>
                        <span><kbd>L</kbd> Block / Parry</span>
                        <span><kbd>Shift</kbd> Dodge</span>
                        <span><kbd>Esc</kbd> Pause</span>
                    </div>

                    {hud.phase === "fighting" && (
                        <div className="duel-footer-actions">
                            <button type="button" className="duel-secondary-btn" onClick={togglePause}>
                                <LuPause size={14} /> Pause
                            </button>
                            <button type="button" className="duel-secondary-btn" onClick={startDuel}>
                                <LuRotateCcw size={14} /> Restart
                            </button>
                        </div>)}
                </div>
            </div>

            {/* Multitouch Mobile Controls */}
            <div className="duel-touch-controls" aria-label="Touch controls">
                <div className="duel-touch-group">
                    <button type="button" className="duel-touch-btn"
                        onPointerDown={() => { touchRef.current.left = true; }}
                        onPointerUp={() => { touchRef.current.left = false; }}
                        onPointerLeave={() => { touchRef.current.left = false; }}
                        onPointerCancel={() => { touchRef.current.left = false; }}>
                        ◀
                    </button>
                    <button type="button" className="duel-touch-btn"
                        onPointerDown={() => { touchRef.current.right = true; }}
                        onPointerUp={() => { touchRef.current.right = false; }}
                        onPointerLeave={() => { touchRef.current.right = false; }}
                        onPointerCancel={() => { touchRef.current.right = false; }}>
                        ▶
                    </button>
                </div>
                <div className="duel-touch-group">
                    <button type="button" className="duel-touch-btn is-attack"
                        onPointerDown={() => { queueRef.current.quick = true; }}>
                        Quick
                    </button>
                    <button type="button" className="duel-touch-btn is-heavy"
                        onPointerDown={() => { queueRef.current.heavy = true; }}>
                        Heavy
                    </button>
                    <button type="button" className="duel-touch-btn"
                        onPointerDown={() => { touchRef.current.block = true; }}
                        onPointerUp={() => { touchRef.current.block = false; }}
                        onPointerLeave={() => { touchRef.current.block = false; }}
                        onPointerCancel={() => { touchRef.current.block = false; }}>
                        Block
                    </button>
                    <button type="button" className="duel-touch-btn"
                        onPointerDown={() => { queueRef.current.dodge = true; }}>
                        Dodge
                    </button>
                </div>
            </div>

            <DuelLeaderboardModal open={showLeaderboard} initialDifficulty={difficulty}
                onClose={() => setShowLeaderboard(false)} />
        </div>);
}
