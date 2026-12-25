import { useEffect } from "react";
import { Link } from "react-router-dom";
import { setPageSeo } from "../utils/seo";
import "../styles/error-page.css";

export type ErrorPageType = "404" | "403" | "500" | "502" | "503" | "504" | "network";

interface ErrorConfig {
    code: string;
    title: string;
    message: string;
    image: string;
    primaryLabel: string;
    action: "home" | "retry";
    showHomeSecondary?: boolean;
}

const ERROR_CONFIGS: Record<ErrorPageType, ErrorConfig> = {
    "404": { code: "404", title: "Lost in the Mountains", message: "The page you are looking for has wandered off the path.", image: "/errors/assets/error-404.webp", primaryLabel: "Return Home", action: "home" },
    "403": { code: "403", title: "Beyond Your Reach", message: "You do not have permission to access this page.", image: "/errors/assets/error-403.webp", primaryLabel: "Return Home", action: "home" },
    "500": { code: "500", title: "An Unexpected Encounter", message: "Something went wrong. Please try again.", image: "/errors/assets/error-500.webp", primaryLabel: "Try Again", action: "retry", showHomeSecondary: true },
    "502": { code: "502", title: "The Dojo Is Resting", message: "The website is temporarily unavailable.", image: "/errors/assets/error-502-504.webp", primaryLabel: "Try Again", action: "retry" },
    "503": { code: "503", title: "The Dojo Is Resting", message: "The website is temporarily unavailable.", image: "/errors/assets/error-503.webp", primaryLabel: "Try Again", action: "retry" },
    "504": { code: "504", title: "The Dojo Is Resting", message: "The website is temporarily unavailable.", image: "/errors/assets/error-502-504.webp", primaryLabel: "Try Again", action: "retry" },
    network: { code: "OFF", title: "Connection Lost", message: "Unable to connect. Check your connection and try again.", image: "/errors/assets/error-network.webp", primaryLabel: "Reconnect", action: "retry" },
};

interface ErrorPageProps {
    type: ErrorPageType;
    onRetry?: () => void;
}

export default function ErrorPage({ type, onRetry }: ErrorPageProps) {
    const config = ERROR_CONFIGS[type];

    useEffect(() => {
        setPageSeo({ title: `${config.title} | Vibhav Patel`, description: config.message, robots: "noindex, nofollow" });
    }, [config.title, config.message]);

    function handleRetry() {
        if (onRetry) {
            onRetry();
            return;
        }
        window.location.reload();
    }

    return (
        <main className="error-page" role="alert" style={{ backgroundImage: `url("${config.image}")` }}>
            <div className="error-brand"><span className="error-brand-logo">VP</span><span>Vibhav Patel</span></div>

            <div className="error-page-content">
                <div className={`error-code ${type === "network" ? "error-code--accent" : ""}`} aria-hidden="true">{config.code}</div>
                <div className="error-brush" aria-hidden="true" />
                <h1>{config.title}</h1>
                <p>{config.message}</p>
                <div className="error-actions">
                    {config.action === "home" ? (
                        <Link to="/" className="error-button error-button--primary">↗ {config.primaryLabel}</Link>
                    ) : (
                        <button type="button" className="error-button error-button--primary" onClick={handleRetry}>↻ {config.primaryLabel}</button>)}
                    {config.showHomeSecondary && (<Link to="/" className="error-button">↗ Return Home</Link>)}
                </div>
            </div>
        </main>);
}
