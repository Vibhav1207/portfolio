import { useEffect, useRef, useState } from "react";
import { LuArrowUpRight, LuCalendar, LuMapPin } from "react-icons/lu";
import mapleLeaf from "../assets/maple-leaf.svg";
import { getExperiences } from "../services/portfolio.api";
import type { Experience as ExperienceItem } from "../types/api";
import { formatCertificateDate } from "../utils/certificate-date";
import "../styles/experience.css";

interface ExperienceProps {
    search?: string;
}

function formatRange(item: ExperienceItem): string {
    const start = formatCertificateDate(item.startDate, "month");
    if (item.isCurrent) return `${start} – Present`;
    if (item.endDate) return `${start} – ${formatCertificateDate(item.endDate, "month")}`;
    return start;
}

export default function Experience({ search = "" }: ExperienceProps) {
    const [experiences, setExperiences] = useState<ExperienceItem[]>([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");
    const [activeIndex, setActiveIndex] = useState(0);
    const timelineRef = useRef<HTMLDivElement>(null);
    const trackRef = useRef<HTMLDivElement>(null);
    const progressRef = useRef<HTMLDivElement>(null);
    const dotRef = useRef<HTMLSpanElement>(null);
    const markerRefs = useRef<(HTMLSpanElement | null)[]>([]);
    const rafRef = useRef<number | null>(null);

    useEffect(() => {
        let active = true;

        getExperiences()
            .then((res) => { if (active) setExperiences(res.experiences); })
            .catch((err) => {
                console.error("Unable to load experiences:", err);
                if (active) setError("Unable to load experience timeline.");
            })
            .finally(() => { if (active) setLoading(false); });

        return () => { active = false; };
    }, []);

    const query = search.trim().toLowerCase();
    const filteredExperiences = query
        ? experiences.filter((item) =>
            [item.role, item.organization, item.description, item.location, item.experienceType].some((v) =>
                v?.toLowerCase().includes(query)))
        : experiences;

    useEffect(() => {
        if (filteredExperiences.length === 0) return;

        const updateTimeline = () => {
            rafRef.current = null;
            const timelineEl = timelineRef.current;
            const trackEl = trackRef.current;
            const progressEl = progressRef.current;
            const dotEl = dotRef.current;
            if (!timelineEl || !trackEl || !progressEl || !dotEl) return;

            const markers = markerRefs.current.slice(0, filteredExperiences.length);
            const firstMarker = markers[0];
            const lastMarker = markers[markers.length - 1];
            if (!firstMarker || !lastMarker) return;

            const timelineRect = timelineEl.getBoundingClientRect();
            const firstRect = firstMarker.getBoundingClientRect();
            const lastRect = lastMarker.getBoundingClientRect();

            const trackStart = firstRect.top - timelineRect.top + firstRect.height / 2;
            const trackEnd = lastRect.top - timelineRect.top + lastRect.height / 2;
            const trackLength = Math.max(0, trackEnd - trackStart);

            trackEl.style.top = `${trackStart}px`;
            trackEl.style.height = `${trackLength}px`;

            if (filteredExperiences.length === 1 || trackLength <= 0) {
                progressEl.style.height = "0px";
                dotEl.style.transform = `translate(-50%, ${trackStart}px)`;
                setActiveIndex(0);
                return;
            }

            const prefersReduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
            const triggerY = window.innerHeight * 0.55;
            const rawPx = triggerY - (timelineRect.top + trackStart);
            const clampedPx = prefersReduced
                ? (timelineRect.top < window.innerHeight ? trackLength : 0)
                : Math.min(Math.max(rawPx, 0), trackLength);

            progressEl.style.height = `${clampedPx}px`;
            dotEl.style.transform = `translate(-50%, ${trackStart + clampedPx}px)`;

            let nextActive = 0;
            for (let i = 0; i < markers.length; i++) {
                const marker = markers[i];
                if (!marker) continue;
                const mRect = marker.getBoundingClientRect();
                const mOffset = mRect.top - timelineRect.top + mRect.height / 2 - trackStart;
                if (clampedPx + 4 >= mOffset) nextActive = i;
            }

            setActiveIndex((prev) => (prev === nextActive ? prev : nextActive));
        };

        const scheduleUpdate = () => {
            if (rafRef.current !== null) return;
            rafRef.current = window.requestAnimationFrame(updateTimeline);
        };

        updateTimeline();
        window.addEventListener("scroll", scheduleUpdate, { passive: true });
        window.addEventListener("resize", scheduleUpdate, { passive: true });

        return () => {
            window.removeEventListener("scroll", scheduleUpdate);
            window.removeEventListener("resize", scheduleUpdate);
            if (rafRef.current !== null) {
                window.cancelAnimationFrame(rafRef.current);
                rafRef.current = null;
            }
        };
    }, [filteredExperiences]);

    if (loading) {
        return (<p className="work-message" role="status">Loading experience...</p>);
    }

    if (error) {
        return (<p className="work-message work-error" role="alert">{error}</p>);
    }

    if (filteredExperiences.length === 0) {
        return (
            <p className="work-message">
                {query ? "No matching experience records found." : "No experience entries added yet."}
            </p>);
    }

    const safeActiveIndex = Math.min(activeIndex, filteredExperiences.length - 1);

    return (
        <div ref={timelineRef} className="experience-timeline">
            <div ref={trackRef} className="experience-track" aria-hidden="true">
                <div ref={progressRef} className="experience-line-progress" />
            </div>
            <span ref={dotRef} className="experience-progress-dot" aria-hidden="true" />

            {filteredExperiences.map((item, idx) => {
                const isActive = idx === safeActiveIndex;
                return (
                    <article key={item.id} className={`experience-item${isActive ? " is-active" : ""}`}>
                        <span ref={(el) => { markerRefs.current[idx] = el; }}
                            className={`experience-marker${idx <= safeActiveIndex ? " is-reached" : ""}${isActive ? " is-active" : ""}`}
                            aria-hidden="true" />
                        <div className="experience-card">
                            <img src={mapleLeaf} alt="" aria-hidden="true" className="experience-leaf" loading="lazy" />
                            <div className="experience-card-inner">
                                <div className="experience-top">
                                    <div>
                                        <h3 className="experience-role">{item.role}</h3>
                                        <p className="experience-org">{item.organization}</p>
                                    </div>
                                    <span className="experience-type">{item.experienceType}</span>
                                </div>

                                <div className="experience-meta">
                                    <span><LuCalendar size={14} aria-hidden="true" />{formatRange(item)}</span>
                                    {item.location && (<span><LuMapPin size={14} aria-hidden="true" />{item.location}</span>)}
                                </div>

                                {item.description && (<p className="experience-description">{item.description}</p>)}

                                {item.proofUrl && (
                                    <a href={item.proofUrl} target="_blank" rel="noopener noreferrer" className="experience-proof">
                                        View Reference <LuArrowUpRight size={14} aria-hidden="true" />
                                    </a>)}
                            </div>
                        </div>
                    </article>);
            })}
        </div>);
}
