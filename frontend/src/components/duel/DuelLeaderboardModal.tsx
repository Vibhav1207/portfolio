import { useEffect, useRef, useState } from "react";
import { LuTrophy, LuX } from "react-icons/lu";
import { getDuelLeaderboard } from "../../services/portfolio.api";
import type { DuelDifficulty, DuelLeaderboardEntry } from "../../types/api";

interface DuelLeaderboardModalProps {
    open: boolean;
    initialDifficulty: "all" | DuelDifficulty;
    onClose: () => void;
}

const TABS: Array<{ id: "all" | DuelDifficulty; label: string }> = [
    { id: "all", label: "All" },
    { id: "easy", label: "Easy" },
    { id: "normal", label: "Normal" },
    { id: "hard", label: "Hard" },
];

export default function DuelLeaderboardModal({ open, initialDifficulty, onClose }: DuelLeaderboardModalProps) {
    const dialogRef = useRef<HTMLDialogElement>(null);
    const [tab, setTab] = useState<"all" | DuelDifficulty>(initialDifficulty);
    const [entries, setEntries] = useState<DuelLeaderboardEntry[]>([]);
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState("");

    useEffect(() => { setTab(initialDifficulty); }, [initialDifficulty, open]);

    useEffect(() => {
        const dialog = dialogRef.current;
        if (!dialog) return;
        if (open && !dialog.open) dialog.showModal();
        else if (!open && dialog.open) dialog.close();
    }, [open]);

    useEffect(() => {
        if (!open) return;
        let active = true;
        setLoading(true);
        setError("");

        getDuelLeaderboard(tab, 15)
            .then((res) => { if (active) setEntries(res.entries); })
            .catch(() => { if (active) setError("Unable to load duel rankings right now."); })
            .finally(() => { if (active) setLoading(false); });

        return () => { active = false; };
    }, [open, tab]);

    return (
        <dialog ref={dialogRef} className="duel-modal" onCancel={onClose}
            onClick={(e) => { if (e.target === dialogRef.current) onClose(); }}>
            <div className="duel-modal-inner">
                <div className="duel-modal-header">
                    <div className="duel-modal-title">
                        <LuTrophy aria-hidden="true" />
                        <h3>Duel Leaderboard</h3>
                    </div>
                    <button type="button" className="duel-modal-close" aria-label="Close leaderboard" onClick={onClose}>
                        <LuX size={18} />
                    </button>
                </div>

                <div className="duel-lb-tabs" role="tablist" aria-label="Difficulty filter">
                    {TABS.map((t) => (
                        <button key={t.id} type="button" role="tab" aria-selected={tab === t.id}
                            className={`duel-lb-tab${tab === t.id ? " is-active" : ""}`}
                            onClick={() => setTab(t.id)}>
                            {t.label}
                        </button>))}
                </div>

                <p className="duel-lb-note">
                    Score = (Round Wins × 200 + HP Left × 2 + Parries × 60 + Damage + Victory Bonus + Time Bonus) × Difficulty Multiplier.
                </p>

                <div className="duel-lb-body">
                    {loading && (<p className="duel-lb-state" role="status">Loading rankings...</p>)}
                    {error && (<p className="duel-lb-state is-error" role="alert">{error}</p>)}
                    {!loading && !error && entries.length === 0 && (
                        <p className="duel-lb-state">No duels recorded yet. Claim the first victory.</p>)}
                    {!loading && !error && entries.length > 0 && (
                        <table className="duel-lb-table">
                            <thead>
                                <tr>
                                    <th>#</th>
                                    <th>Samurai</th>
                                    <th>Mode</th>
                                    <th>Parries</th>
                                    <th>Score</th>
                                </tr>
                            </thead>
                            <tbody>
                                {entries.map((e, i) => (
                                    <tr key={e.id}>
                                        <td className="duel-lb-rank">{i + 1}</td>
                                        <td>{e.playerName}</td>
                                        <td className="duel-lb-diff">{e.difficulty}</td>
                                        <td>{e.perfectParries}</td>
                                        <td className="duel-lb-score">{e.score}</td>
                                    </tr>))}
                            </tbody>
                        </table>)}
                </div>
            </div>
        </dialog>);
}
