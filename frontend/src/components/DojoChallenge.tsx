import { lazy, Suspense } from "react";
import "../styles/dojo.css";

const SamuraiDuelArena = lazy(() => import("./duel/SamuraiDuelArena"));

export default function DojoChallenge() {
    return (
        <section className="dojo" id="dojo">
            <div className="dojo-container">
                <Suspense fallback={<div className="duel-loading-shell" role="status">Entering the Dojo...</div>}>
                    <SamuraiDuelArena />
                </Suspense>
            </div>
        </section>);
}
