import { useCallback, useEffect, useRef, useState, type KeyboardEvent } from "react";
import { LuArrowUpRight, LuCalendar, LuChevronDown, LuChevronUp, LuMapPin } from "react-icons/lu";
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
    const [visibleIds, setVisibleIds] = useState<Set<number>>(() => new Set());
    const viewportRef = useRef<HTMLDivElement>(null);
    const itemRefs = useRef<Record<number, HTMLElement | null>>({});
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
        setActiveIndex(0);
        if (viewportRef.current) viewportRef.current.scrollTop = 0;
    }, [query]);

    useEffect(() => {
        if (filteredExperiences.length === 0) return;

        const root = viewportRef.current;
        const observer = new IntersectionObserver(
            (entries) => {
                const newlyVisible: number[] = [];
                for (const entry of entries) {
                    if (entry.isIntersecting) {
                        const id = Number(entry.target.getAttribute("data-exp-id"));
                        if (Number.isFinite(id)) newlyVisible.push(id);
                        observer.unobserve(entry.target);
                    }
                }
                if (newlyVisible.length > 0) {
                    setVisibleIds((prev) => {
                        const next = new Set(prev);
                        newlyVisible.forEach((id) => next.add(id));
                        return next;
                    });
                }
            },
            { root, threshold: 0.1 });

        for (const exp of filteredExperiences) {
            const el = itemRefs.current[exp.id];
            if (el) observer.observe(el);
        }

        return () => observer.disconnect();
    }, [filteredExperiences]);

    const scrollToIndex = useCallback((index: number) => {
        const viewport = viewportRef.current;
        const item = filteredExperiences[index];
        if (!viewport || !item) return;

        const el = itemRefs.current[item.id];
        if (!el) return;

        const prefersReduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
        viewport.scrollTo({ top: el.offsetTop, behavior: prefersReduced ? "auto" : "smooth" });
        setActiveIndex(index);
    }, [filteredExperiences]);

    const handleScroll = useCallback(() => {
        if (rafRef.current !== null) return;
        rafRef.current = window.requestAnimationFrame(() => {
            rafRef.current = null;
            const viewport = viewportRef.current;
            if (!viewport || filteredExperiences.length === 0) return;

            const currentTop = viewport.scrollTop;
            let closestIdx = 0;
            let minDistance = Infinity;

            filteredExperiences.forEach((exp, idx) => {
                const el = itemRefs.current[exp.id];
                if (!el) return;
                const dist = Math.abs(el.offsetTop - currentTop);
                if (dist < minDistance) {
                    minDistance = dist;
                    closestIdx = idx;
                }
            });

            setActiveIndex(closestIdx);
        });
    }, [filteredExperiences]);

    useEffect(() => () => {
        if (rafRef.current !== null) window.cancelAnimationFrame(rafRef.current);
    }, []);

    const handleKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
        if (filteredExperiences.length <= 1) return;
        if (event.key === "ArrowDown" && activeIndex < filteredExperiences.length - 1) {
            event.preventDefault();
            scrollToIndex(activeIndex + 1);
        } else if (event.key === "ArrowUp" && activeIndex > 0) {
            event.preventDefault();
            scrollToIndex(activeIndex - 1);
        } else if (event.key === "Home") {
            event.preventDefault();
            scrollToIndex(0);
        } else if (event.key === "End") {
            event.preventDefault();
            scrollToIndex(filteredExperiences.length - 1);
        }
    };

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

    const total = filteredExperiences.length;
    const safeActiveIndex = Math.min(activeIndex, total - 1);

    return (
        <div className="experience-scroll-wrap">
            {total > 1 && (
                <div className="experience-nav" aria-label="Timeline controls">
                    <span className="experience-counter" aria-live="polite">
                        {safeActiveIndex + 1} / {total}
                    </span>
                    <div className="experience-nav-buttons">
                        <button type="button" className="experience-nav-btn" aria-label="Previous experience"
                            disabled={safeActiveIndex <= 0} onClick={() => scrollToIndex(safeActiveIndex - 1)}>
                            <LuChevronUp size={16} aria-hidden="true" />
                        </button>
                        <button type="button" className="experience-nav-btn" aria-label="Next experience"
                            disabled={safeActiveIndex >= total - 1} onClick={() => scrollToIndex(safeActiveIndex + 1)}>
                            <LuChevronDown size={16} aria-hidden="true" />
                        </button>
                    </div>
                </div>)}

            <div ref={viewportRef} className={`experience-viewport${total > 1 ? " is-scrollable" : ""}`}
                tabIndex={0} role="region" aria-label="Experience timeline"
                onScroll={handleScroll} onKeyDown={handleKeyDown}>
                <div className="experience-timeline">
                    {filteredExperiences.map((item, idx) => {
                        const isActive = idx === safeActiveIndex;
                        const isVisible = isActive || visibleIds.has(item.id);
                        return (
                            <article key={item.id} ref={(el) => { itemRefs.current[item.id] = el; }}
                                data-exp-id={item.id}
                                className={`experience-item${isVisible ? " is-visible" : ""}${isActive ? " is-active" : ""}`}>
                                <span className={`experience-marker${isActive ? " is-active" : ""}`} aria-hidden="true" />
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
                </div>
            </div>
        </div>);
}
