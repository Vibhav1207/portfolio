import { useEffect, useRef, useState } from "react";
import { LuFolder, LuAward } from "react-icons/lu";
import { getStats, getTechnologies } from "../services/portfolio.api";
import type { PortfolioStats, Technology } from "../types/api";
import TechnologyIcon from "./TechnologyIcon";
import "../styles/toolkit.css";

interface ToolkitProps {
    onViewAllTechnologies: () => void;
}

export default function Toolkit({ onViewAllTechnologies }: ToolkitProps) {
    const [technologies, setTechnologies] =
        useState<Technology[]>([]);

    const [stats, setStats] =
        useState<PortfolioStats | null>(null);

    const [techLoading, setTechLoading] =
        useState(true);

    const [techError, setTechError] =
        useState("");

    const trackRef = useRef<HTMLDivElement>(null);

    const [canScrollLeft, setCanScrollLeft] =
        useState(false);

    const [canScrollRight, setCanScrollRight] =
        useState(false);

    useEffect(() => {
        let active = true;

        getTechnologies({ featured: true })
            .then((response) => {
                if (active) {
                    const sortedTechnologies =
                        [...response.technologies].sort(
                            (a, b) =>
                                a.displayOrder - b.displayOrder);

                    setTechnologies(sortedTechnologies);
                    setTechError("");
                }
            })
            .catch((err) => {
                console.error("Unable to load technologies:", err);

                if (active) {
                    setTechError("Unable to load technologies.");
                }
            })
            .finally(() => {
                if (active) {
                    setTechLoading(false);
                }
            });

        return () => {
            active = false;
        };
    }, []);

    useEffect(() => {
        let active = true;

        getStats()
            .then((response) => {
                if (active) {
                    setStats(response.stats);
                }
            })
            .catch((err) => {
                console.error("Unable to load portfolio stats:", err);
            });

        return () => {
            active = false;
        };
    }, []);

    useEffect(() => {
        const track = trackRef.current;

        if (!track) return;

        const updateArrows = () => {
            setCanScrollLeft(track.scrollLeft > 2);

            setCanScrollRight(track.scrollLeft + track.clientWidth < track.scrollWidth - 2);
        };

        updateArrows();

        track.addEventListener("scroll", updateArrows);

        const observer = new ResizeObserver(updateArrows);

        observer.observe(track);

        return () => {
            track.removeEventListener("scroll", updateArrows);

            observer.disconnect();
        };
    }, [technologies.length]);

    const scrollTechnologies = (direction: number) => {
        const track = trackRef.current;

        if (!track) return;

        const card = track.firstElementChild;

        if (!card) return;

        const gap =
            parseFloat(
                getComputedStyle(track).columnGap
            ) || 0;

        const cardWidth =
            card.getBoundingClientRect().width;

        const reduceMotion = window.matchMedia(
            "(prefers-reduced-motion: reduce)"
        ).matches;

        track.scrollBy({ left: direction * (cardWidth + gap), behavior: reduceMotion ? "instant" : "smooth" });
    };

    return (
        <section className="toolkit" id="toolkit">
            <div className="toolkit-container">
                <div className="toolkit-main">
                    <h2>
                        Developer <span>Toolkit</span>
                    </h2>

                    <p className="toolkit-description">
                        Technologies I use to build fast, modern
                        and scalable web experiences.
                    </p>

                    {techLoading && (<p className="toolkit-message" role="status">Loading technologies...</p>)}

                    {techError && (<p className="toolkit-message" role="alert">{techError}</p>)}

                    {!techLoading &&
                        !techError &&
                        technologies.length === 0 && (
                            <p className="toolkit-message">No featured technologies yet.</p>)}

                    <div className="toolkit-carousel">
                        <div className="toolkit-katana" aria-hidden="true" />

                        <div className="toolkit-track" ref={trackRef} tabIndex={0} role="region" aria-label="Developer technologies" aria-busy={techLoading}>

                            {technologies.map((technology) => (
                                <div className="technology-item" key={technology.id}>

                                    <div className="technology-rope" aria-hidden="true" />

                                    <div className="technology-card">
                                        <TechnologyIcon technology={technology} className="technology-icon" size={38} />

                                        <span>{technology.name}</span>
                                    </div>
                                </div>
                            ))}
                        </div>

                        <button
                            type="button"
                            className="toolkit-arrow toolkit-arrow--left"
                            onClick={() => scrollTechnologies(-1)}
                            disabled={!canScrollLeft}
                            aria-label="Previous technologies">
                            ‹
                        </button>

                        <button
                            type="button"
                            className="toolkit-arrow toolkit-arrow--right"
                            onClick={() => scrollTechnologies(1)}
                            disabled={!canScrollRight}
                            aria-label="Next technologies">
                            ›
                        </button>
                    </div>

                    <div className="toolkit-actions">
                        <button type="button" onClick={onViewAllTechnologies}>

                            View All Technologies →
                        </button>
                    </div>
                </div>

                <aside className="portfolio-stats">
                    <h3>
                        Portfolio <span>at a Glance</span>
                    </h3>

                    <div className="stat-card">
                        <span className="stat-label">
                            <LuFolder size={24} aria-hidden="true" />

                            Projects
                        </span>

                        <strong>{stats?.totalProjects ?? "—"}</strong>
                    </div>

                    <div className="stat-card">
                        <span className="stat-label">
                            <LuAward size={24} aria-hidden="true" />

                            Certificates
                        </span>

                        <strong>{stats?.totalCertificates ?? "—"}</strong>
                    </div>
                </aside>
            </div>
        </section>);
}
