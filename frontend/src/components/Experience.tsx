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
    const [visibleIds, setVisibleIds] = useState<Set<number>>(() => new Set());
    const itemRefs = useRef<Record<number, HTMLElement | null>>({});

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
            { threshold: 0.1 });

        for (const exp of filteredExperiences) {
            const el = itemRefs.current[exp.id];
            if (el) observer.observe(el);
        }

        return () => observer.disconnect();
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

    return (
        <div className="experience-timeline">
            {filteredExperiences.map((item) => (
                <article
                    key={item.id}
                    ref={(el) => { itemRefs.current[item.id] = el; }}
                    data-exp-id={item.id}
                    className={`experience-item${visibleIds.has(item.id) ? " is-visible" : ""}`}>
                    <span className="experience-marker" aria-hidden="true" />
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
                </article>))}
        </div>);
}
