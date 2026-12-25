import { useCallback, useEffect, useRef, useState } from "react";
import loaderWebm from "../assets/Crimson_Ronin_Loader.webm";
import loaderMp4 from "../assets/Crimson_Ronin_Loader.mp4";
import "../styles/animations.css";

interface CrimsonRoninLoaderProps {
    heroReady: boolean;
    onRevealStart: () => void;
    onComplete: () => void;
}

const MAX_LOADER_MS = 6500;
const REVEAL_LEAD_SECONDS = 0.6;
const REVEAL_DURATION_MS = 700;

export default function CrimsonRoninLoader({ heroReady, onRevealStart, onComplete }: CrimsonRoninLoaderProps) {
    const videoRef = useRef<HTMLVideoElement>(null);
    const [phase, setPhase] = useState<"playing" | "waiting" | "revealing">("playing");
    const videoFinishedRef = useRef(false);
    const heroReadyRef = useRef(heroReady);
    const revealStartedRef = useRef(false);
    const completeTimerRef = useRef<number | undefined>(undefined);

    heroReadyRef.current = heroReady;

    const finishImmediately = useCallback(() => {
        if (completeTimerRef.current) window.clearTimeout(completeTimerRef.current);
        onComplete();
    }, [onComplete]);

    const startReveal = useCallback(() => {
        if (revealStartedRef.current) return;
        revealStartedRef.current = true;
        setPhase("revealing");
        onRevealStart();
        completeTimerRef.current = window.setTimeout(finishImmediately, REVEAL_DURATION_MS);
    }, [finishImmediately, onRevealStart]);

    const tryFinish = useCallback(() => {
        if (revealStartedRef.current) return;
        if (heroReadyRef.current) {
            startReveal();
        } else {
            setPhase("waiting");
        }
    }, [startReveal]);

    useEffect(() => {
        if (phase === "waiting" && heroReady) {
            startReveal();
        }
    }, [phase, heroReady, startReveal]);

    useEffect(() => {
        const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
        if (reducedMotion) {
            finishImmediately();
            return;
        }

        const prevHtmlOverflow = document.documentElement.style.overflow;
        const prevBodyOverflow = document.body.style.overflow;
        document.documentElement.style.overflow = "hidden";
        document.body.style.overflow = "hidden";

        const safetyTimer = window.setTimeout(() => {
            startReveal();
        }, MAX_LOADER_MS);

        const video = videoRef.current;
        if (video) {
            const playPromise = video.play();
            if (playPromise && typeof playPromise.catch === "function") {
                playPromise.catch(() => finishImmediately());
            }
        }

        return () => {
            window.clearTimeout(safetyTimer);
            if (completeTimerRef.current) window.clearTimeout(completeTimerRef.current);
            document.documentElement.style.overflow = prevHtmlOverflow;
            document.body.style.overflow = prevBodyOverflow;
        };
    }, [finishImmediately, startReveal]);

    function handleTimeUpdate() {
        const video = videoRef.current;
        if (!video || revealStartedRef.current || !Number.isFinite(video.duration) || video.duration <= 0) return;
        if (video.currentTime >= video.duration - REVEAL_LEAD_SECONDS && heroReadyRef.current) {
            startReveal();
        }
    }

    function handleEnded() {
        videoFinishedRef.current = true;
        tryFinish();
    }

    function handleError() {
        finishImmediately();
    }

    return (
        <div className={`ronin-loader ${phase === "revealing" ? "is-revealing" : ""}`} role="status" aria-label="Loading portfolio">
            <video
                ref={videoRef}
                className="ronin-loader-video"
                autoPlay
                muted
                playsInline
                preload="auto"
                onTimeUpdate={handleTimeUpdate}
                onEnded={handleEnded}
                onError={handleError}>
                <source src={loaderWebm} type="video/webm" />
                <source src={loaderMp4} type="video/mp4" />
            </video>
        </div>);
}
