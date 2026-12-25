import { useEffect, useRef, useState } from "react";
import type { PortfolioProfile } from "../types/api";
import "../styles/about.css";

interface AboutProps {
    profile: PortfolioProfile | null;
}

export default function About({ profile }: AboutProps) {
    const contentRef = useRef<HTMLDivElement>(null);

    const [isVisible, setIsVisible] = useState(false);

    const fullName =
        profile?.fullName?.trim() || "Vibhav Patel";

    const bio =
        profile?.bio?.trim() ||
        "I am a passionate Computer Science undergraduate with a strong foundation in software engineering and a drive for innovation. My expertise spans full-stack development, building scalable community systems, and creating seamless user experiences with modern web technologies.";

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

    return (
        <section className="about" id="about">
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
