import "../styles/hero.css";
import type { PortfolioProfile } from "../types/api";

interface HeroProps {
    profile: PortfolioProfile | null;
}

export default function Hero({ profile }: HeroProps) {
    const fullName =
        profile?.fullName?.trim() || "Vibhav Patel";

    const headline =
        profile?.headline?.trim() || "Frontend Developer";

    const tagline =
        profile?.tagline?.trim() ||
        "Creating modern websites with a clean, responsive, and elegant approach.";

    const headlineWords = headline.split(/\s+/);

    const highlightedWord =
        headlineWords.length > 1 ? headlineWords.pop() : undefined;

    const mainHeadline = headlineWords.join(" ");

    return (
        <section className="hero" id="home">
            <div className="hero-brand">
                <span className="brand-logo">VP</span>
                <span>{fullName}</span>
            </div>

            <div className="hero-content">
                <h1>
                    {mainHeadline}

                    {highlightedWord && (<span>{highlightedWord}</span>)}
                </h1>

                <p>{tagline}</p>

                <div className="hero-actions">
                    <a href="#work" className="hero-button hero-button--primary">↗ Explore Work</a>

                    <a href="#contact" className="hero-button hero-button--secondary">✉ Contact</a>
                </div>
            </div>
        </section>);
}
