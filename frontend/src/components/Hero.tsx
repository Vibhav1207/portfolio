import "../styles/hero.css";
import mapleLeaf from "../assets/maple-leaf.svg";

export default function Hero() {
    return (
        <section className="hero" id="home">

            <div className="hero-leaves" aria-hidden="true">
                {Array.from({ length: 8 }, (_, index) => (
                    <img
                        src={mapleLeaf}
                        className="hero-leaf"
                        key={index}
                        alt=""
                    />
                ))}
            </div>

            <div className="hero-brand">
                <span className="brand-logo">VP</span>
                <span>Vibhav Patel</span>
            </div>

            <div className="hero-content">
                <h1>
                    Frontend
                    <span>Developer</span>
                </h1>

                <p>
                    Creating modern websites with a clean,
                    responsive, and elegant approach.
                </p>

                <div className="hero-actions">
                    <a href="#work" className="hero-button hero-button--primary">↗ Explore Work </a>
                    <a href="#contact" className="hero-button hero-button--secondary"> ✉ Contact </a>
                </div>
            </div>

        </section>
    );
}