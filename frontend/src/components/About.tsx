import { useEffect, useRef, useState } from "react";
import "../styles/about.css";

export default function About() {
    const contentRef = useRef<HTMLDivElement>(null);
    const [isVisible, setIsVisible] = useState(false);

    useEffect(() => {
        const element = contentRef.current;

        if (!element) return;

        const observer = new IntersectionObserver(
            ([entry]) => {
                if (entry.isIntersecting) {
                    setIsVisible(true);
                    observer.disconnect();
                }
            },
            { threshold: 0.15 }
        );

        observer.observe(element);

        return () => observer.disconnect();
    }, []);

    return (
        <section className="about" id="about">
            <div className="about-container">

                <div className="about-artwork" aria-hidden="true" />

                <div
                    ref={contentRef}
                    className={`about-content ${isVisible ? "is-visible" : ""}`}
                >
                    <div className="about-label">
                        About Me
                    </div>

                    <h2>
                        Vibhav <span>Patel</span>
                    </h2>

                    <p>
                        I am a passionate Computer Science undergraduate
                        with a strong foundation in software engineering
                        and a drive for innovation. My expertise spans
                        full-stack development, building scalable community
                        systems, and creating seamless user experiences
                        with modern web technologies.
                    </p>

                    <div className="about-actions">
                        <a href="/cv.pdf" className="about-button" download>
                            ↓ Download CV
                        </a>

                        <a
                            href="#work"
                            className="about-button about-button--primary"
                        >
                            ↗ View Work
                        </a>
                    </div>
                </div>

            </div>
        </section>
    );
}