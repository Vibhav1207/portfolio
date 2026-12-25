import "../styles/animations.css";

interface PageLoaderProps {
    label?: string;
    fullScreen?: boolean;
}

export default function PageLoader({ label = "Loading", fullScreen = false, }: PageLoaderProps) {
    return (
        <div className={`page-loader ${fullScreen ? "page-loader--fullscreen" : ""}`} role="status">

            <div className="loader-content">
                <div className="loader-logo" aria-hidden="true">VP</div>

                <div className="loader-brush" aria-hidden="true" />

                <p>{label}</p>
            </div>
        </div>);
}
