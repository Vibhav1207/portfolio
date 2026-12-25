import { useEffect, useState } from "react";
import { LuPlay, LuCrown, LuTarget, LuZap, LuTrophy, LuClock } from "react-icons/lu";
import "../styles/dojo.css";

const GAME_DURATION = 30;
const ROUND_DURATION = 4000;
const POINTS_PER_HIT = 10;
const STORAGE_KEY = "crimson-blade-dojo-best";

type GameStatus = "idle" | "playing" | "finished";

interface Ember {
    number: number;
    x: number;
    y: number;
}

interface HitEffect {
    id: string;
    x: number;
    y: number;
}

interface GameState {
    status: GameStatus;
    score: number;
    round: number;
    nextNumber: number;
    targets: Ember[];
    hits: HitEffect[];
    endsAt: number;
    roundEndsAt: number;
}

const previewTargets: Ember[] = [
    { number: 2, x: 25, y: 25 },
    { number: 3, x: 75, y: 40 },
    { number: 1, x: 48, y: 75 },
];

function generateTargets(): Ember[] {
    const positions = [20, 50, 80].map((x) => ({
        x: x + Math.random() * 8 - 4,
        y: 18 + Math.random() * 64,
    }));

    for (let i = positions.length - 1; i > 0; i--) {
        const randomIndex = Math.floor(
            Math.random() * (i + 1));

        [positions[i], positions[randomIndex]] =
            [positions[randomIndex], positions[i]];
    }

    return positions.map((position, index) => ({
        number: index + 1,
        x: position.x,
        y: position.y,
    }));
}

function readBestScore(): number {
    try {
        const value = Number(
            localStorage.getItem(STORAGE_KEY) || 0);

        return Number.isFinite(value) ? Math.max(0, value) : 0;
    } catch {
        return 0;
    }
}

export default function DojoChallenge() {
    const [game, setGame] = useState<GameState>({
        status: "idle",
        score: 0,
        round: 0,
        nextNumber: 1,
        targets: previewTargets,
        hits: [],
        endsAt: 0,
        roundEndsAt: 0,
    });

    const [timeLeft, setTimeLeft] = useState(GAME_DURATION);

    const [savedBest, setSavedBest] = useState(readBestScore);

    const bestScore = Math.max(savedBest, game.score);

    const isPlaying = game.status === "playing";

    useEffect(() => {
        try {
            localStorage.setItem(STORAGE_KEY, String(bestScore));
        } catch {
        }
    }, [bestScore]);

    function startGame() {
        const now = Date.now();
        const targets = generateTargets();

        setSavedBest(bestScore);
        setTimeLeft(GAME_DURATION);

        setGame((previous) => ({
            status: "playing",
            score: 0,
            round: previous.round + 1,
            nextNumber: 1,
            targets,
            hits: [],
            endsAt: now + GAME_DURATION * 1000,
            roundEndsAt: now + ROUND_DURATION,
        }));
    }

    useEffect(() => {
        if (!isPlaying) return;

        const timer = window.setInterval(() => {
            const remaining = Math.max(
                0,
                Math.ceil(
                    (game.endsAt - Date.now()) / 1000
                ));

            setTimeLeft(remaining);

            if (remaining === 0) {
                setGame((previous) => {
                    if (previous.endsAt !== game.endsAt) {
                        return previous;
                    }

                    return { ...previous, status: "finished", targets: [] };
                });
            }
        }, 100);

        return () => window.clearInterval(timer);
    }, [isPlaying, game.endsAt]);

    useEffect(() => {
        if (!isPlaying) return;

        const timer = window.setTimeout(() => {
            const now = Date.now();
            const newTargets = generateTargets();

            setGame((previous) => {
                if (previous.status !== "playing" || previous.round !== game.round) {
                    return previous;
                }

                if (now >= previous.endsAt) {
                    return { ...previous, status: "finished", targets: [] };
                }

                return { ...previous, round: previous.round + 1, nextNumber: 1, targets: newTargets, roundEndsAt: now + ROUND_DURATION };
            });
        }, Math.max(0, game.roundEndsAt - Date.now()));

        return () => window.clearTimeout(timer);
    }, [
        isPlaying,
        game.round,
        game.roundEndsAt,
    ]);

    function hitEmber(number: number) {
        const now = Date.now();
        const newTargets = generateTargets();

        setGame((previous) => {
            if (
                previous.status !== "playing" ||
                previous.round !== game.round ||
                now >= previous.endsAt ||
                now >= previous.roundEndsAt
            ) {
                return previous;
            }

            if (number !== previous.nextNumber) {
                return previous;
            }

            const target = previous.targets.find(
                (item) => item.number === number);

            if (!target) return previous;

            const hit: HitEffect = {
                id: `${previous.round}-${number}`,
                x: target.x,
                y: target.y,
            };

            const hits = [
                ...previous.hits,
                hit,
            ].slice(-6);

            const newScore =
                previous.score + POINTS_PER_HIT;

            if (number === 3) {
                return {
                    ...previous,
                    score: newScore,
                    hits,
                    round: previous.round + 1,
                    nextNumber: 1,
                    targets: newTargets,
                    roundEndsAt: now + ROUND_DURATION,
                };
            }

            return { ...previous, score: newScore, hits, nextNumber: previous.nextNumber + 1 };
        });
    }

    return (
        <section className="dojo" id="dojo">
            <div className="dojo-container">
                <div className="dojo-heading">
                    <h2>
                        Dojo <span>Challenge</span>
                    </h2>

                    <p>Test your reflexes.</p>
                </div>

                <div className="dojo-grid">
                    <div className="dojo-arena">
                        <div className="dojo-hud">
                            <div className="dojo-counter">
                                <span>Score</span>
                                <strong>{game.score}</strong>
                            </div>

                            <h3 className="dojo-game-title">Ember Slash</h3>

                            <div className="dojo-counter">
                                <LuCrown />
                                <span>Best</span>
                                <strong>{bestScore}</strong>
                            </div>
                        </div>

                        <div
                            className={`dojo-timer ${isPlaying && timeLeft <= 5 ? "dojo-timer--urgent" : ""}`}>
                            <LuClock />

                            <span>{game.status === "finished" ? 0 : timeLeft}s</span>
                        </div>

                        <div className="dojo-playfield">
                            {game.status === "idle" && (
                                previewTargets.map((target) => (
                                    <span key={target.number} className="dojo-ember dojo-ember--preview"
                                        aria-hidden="true" style={{ left: `${target.x}%`,
                                        top: `${target.y}%`, }}>
                                        {target.number}
                                    </span>)))}

                            {isPlaying && (
                                game.targets

                                    .filter(
                                        (target) =>
                                            target.number >= game.nextNumber
                                    )

                                    .map((target) => (
                                        <button
                                            type="button"
                                            key={`${game.round}-${target.number}`}
                                            className="dojo-ember dojo-ember--active"
                                            aria-label={`Ember ${target.number}`}
                                            style={{
                                                left: `${target.x}%`,
                                                top: `${target.y}%`,
                                            }}
                                            onClick={() => hitEmber(target.number)}>
                                            {target.number}
                                        </button>)))}

                            {game.hits.map((hit) => (
                                <div key={hit.id} className="dojo-hit-effect" aria-hidden="true" style={{ left: `${hit.x}%`, top: `${hit.y}%`, }}>

                                    <span className="dojo-slash" />

                                    {Array.from(
                                        { length: 6 },
                                        (_, index) => (
                                            <span className="dojo-spark" key={index} />))}

                                    <span className="dojo-hit-points">+10</span>
                                </div>
                            ))}

                            {game.status === "finished" && (
                                <div className="dojo-result" role="status">

                                    <LuTrophy />

                                    <h3>Challenge Complete</h3>

                                    <span>Final Score</span>

                                    <strong>{game.score}</strong>
                                </div>)}
                        </div>

                        <div className="dojo-controls">
                            {!isPlaying && (
                                <button type="button" className="dojo-start" onClick={startGame}>

                                    <LuPlay />

                                    {game.status === "finished" ? "Play Again" : "Start Challenge"}
                                </button>)}

                            <p role="status">
                                {game.status === "idle" &&
                                    "Tap the embers before they fade."}

                                {game.status === "playing" &&
                                    `Hit ember ${game.nextNumber} next.`}

                                {game.status === "finished" &&
                                    "Keep training. Beat your best."}
                            </p>
                        </div>
                    </div>

                    <aside className="dojo-instructions">
                        <h3>How to Play</h3>

                        <ul>
                            <li>
                                <LuTarget />

                                <span>
                                    Click or tap the glowing
                                    embers in order.
                                </span>
                            </li>

                            <li>
                                <LuZap />

                                <span>
                                    You have 30 seconds total, and
                                    each wave lasts 4 seconds. Be quick!
                                </span>
                            </li>

                            <li>
                                <LuTrophy />

                                <span>
                                    Beat your best score and
                                    sharpen your reflexes.
                                </span>
                            </li>
                        </ul>

                        <div className="dojo-instruction-art" aria-hidden="true" />
                    </aside>
                </div>
            </div>
        </section>);
}
