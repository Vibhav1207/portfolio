import { useEffect, useRef, useState } from "react";
import type { PortfolioProfile } from "../types/api";
import ensoCircle from "../assets/enso-circle.webp";
import "../styles/about.css";

interface AboutProps {
    profile: PortfolioProfile | null;
}

export default function About({ profile }: AboutProps) {
    const sectionRef = useRef<HTMLElement>(null);
    const contentRef = useRef<HTMLDivElement>(null);

    const [isVisible, setIsVisible] = useState(false);
    const [inViewport, setInViewport] = useState(false);

    const fullName =
        profile?.fullName?.trim() || "Vibhav Patel";

    const bio =
        profile?.bio?.trim() ||
        "I am a Computer Science undergraduate and web developer focused on building responsive, performant, and scalable web applications. My work spans frontend development, backend engineering, database integration, and real-world digital solutions.";

    const resumeUrl = profile?.resumeUrl?.trim();

    const nameWords = fullName.split(/\s+/);

    const lastName =
        nameWords.length > 1 ? nameWords.pop() : undefined;

    const firstName = nameWords.join(" ");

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
            { threshold: 0.15 });

        observer.observe(element);

        return () => observer.disconnect();
    }, []);

    useEffect(() => {
        const section = sectionRef.current;
        if (!section) return;

        const observer = new IntersectionObserver(
            ([entry]) => setInViewport(entry.isIntersecting),
            { threshold: 0.01 });

        observer.observe(section);
        return () => observer.disconnect();
    }, []);

    return (
        <section ref={sectionRef} className="about" id="about">
            <div className="about-enso-anchor" aria-hidden="true">
                <img src={ensoCircle} alt="" className={`about-enso${inViewport ? " is-rotating" : ""}`} decoding="async" />
            </div>

            <div className="about-container">
                <div className="about-artwork" aria-hidden="true" />

                <div ref={contentRef} className={`about-content ${isVisible ? "is-visible" : ""}`}>

                    <div className="about-label">About Me</div>

                    <h2>
                        {firstName}

                        {lastName && (<> <span>{lastName}</span></>)}
                    </h2>

                    <p>{bio}</p>

                    <div className="about-actions">
                        {resumeUrl && (<a href={resumeUrl} className="about-button" target="_blank" rel="noopener noreferrer" download>↓ Download CV</a>)}

                        <a href="#work" className="about-button about-button--primary">↗ View Work</a>
                    </div>
                </div>
            </div>
        </section>);
}
