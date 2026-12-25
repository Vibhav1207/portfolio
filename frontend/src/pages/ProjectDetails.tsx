import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { LuArrowLeft, LuArrowUpRight, LuGithub } from "react-icons/lu";
import type { ProjectDetail } from "../types/api";
import { getProjectBySlug } from "../services/portfolio.api";
import { ApiError } from "../services/http";
import { setPageSeo } from "../utils/seo";
import TechnologyIcon from "../components/TechnologyIcon";
import ErrorPage from "../components/ErrorPage";
import type { ErrorPageType } from "../components/ErrorPage";
import "../styles/project-details.css";

function resolveErrorType(err: unknown): ErrorPageType {
    if (err instanceof ApiError) {
        if (err.status === 404) return "404";
        if (err.status === 403) return "403";
        if (err.status === 503) return "503";
        return "500";
    }
    if (err instanceof TypeError) return "network";
    return "500";
}

export default function ProjectDetails() {
    const { slug } = useParams<{ slug: string }>();

    const [project, setProject] = useState<ProjectDetail | null>(null);
    const [loading, setLoading] = useState(true);
    const [errorType, setErrorType] = useState<ErrorPageType | null>(null);
    const [retry, setRetry] = useState(0);

    useEffect(() => {
        let active = true;

        window.scrollTo(0, 0);

        async function loadProject() {
            setLoading(true);
            setErrorType(null);
            setProject(null);

            try {
                if (!slug) {
                    if (active) setErrorType("404");
                    return;
                }

                const response = await getProjectBySlug(slug);

                if (active) {
                    setProject(response.project);
                    setPageSeo({ title: `${response.project.title} | Vibhav Patel`, description: response.project.summary });
                }
            } catch (err) {
                console.error(err);
                if (active) setErrorType(resolveErrorType(err));
            } finally {
                if (active) setLoading(false);
            }
        }

        loadProject();

    return () => { active = false; };
}, [slug, retry]);

if (loading) {
    return (<main className="project-details-state" role="status">Loading project...</main>);
}

    if (errorType || !project) {
        return (<ErrorPage type={errorType || "404"} onRetry={() => setRetry((v) => v + 1)} />);
    }

    return (
        <main className="project-details">
            <section className="details-hero">
                <div className="details-container">
                    <Link to="/#work" className="details-back">
                        <LuArrowLeft />
                        Back to Projects
                    </Link>

                    <div className="details-hero-grid">
                        <div className="details-hero-content">
                            <span className="details-label">Selected Work</span>

                            <h1>{project.title}</h1>

                            <p>{project.summary}</p>

                            <div className="details-actions">
                                {project.liveUrl && (
                                    <a href={project.liveUrl} target="_blank" rel="noopener noreferrer" className="details-button details-button--primary">
                                        Live Demo
                                        <LuArrowUpRight />
                                    </a>)}

                                {project.githubUrl && (
                                    <a href={project.githubUrl} target="_blank" rel="noopener noreferrer" className="details-button">
                                        <LuGithub />
                                        Source Code
                                    </a>)}
                            </div>
                        </div>

                        <div className="details-preview">
                            {project.imageUrl ? (
                                <img src={project.imageUrl} alt={`${project.title} preview`} />
                            ) : (
                                <div className="details-placeholder">{project.title}</div>)}
                        </div>
                    </div>
                </div>
            </section>

            <section className="details-overview">
                <div className="details-container">
                    <div className="details-overview-grid">
                        <article className="details-description">
                            <h2>
                                Project <span>Overview</span>
                            </h2>

                            <p>{project.description}</p>
                        </article>

                        {project.technologies.length > 0 && (
                            <aside className="details-tech">
                                <h3>
                                    Technology <span>Stack</span>
                                </h3>

                                <div className="details-tech-list">
                                    {project.technologies.map((technology) => (
                                        <div className="details-tech-item" key={technology.id}>

                                            <TechnologyIcon technology={technology} size={25} />

                                            <span>{technology.name}</span>
                                        </div>
                                    ))}
                                </div>
                            </aside>)}
                    </div>
                </div>
            </section>

            {project.features.length > 0 && (
                <section className="details-features">
                    <div className="details-container">
                        <h2>
                            Key <span>Features</span>
                        </h2>

                        <div className="details-features-grid">
                            {project.features.map((feature) => (
                                <article className="details-feature-card" key={feature.id}>

                                    {feature.imageUrl && (<img src={feature.imageUrl} alt={feature.title} loading="lazy" className="details-feature-image" />)}

                                    <div className="details-feature-content">
                                        <h3>{feature.title}</h3>

                                        <p>{feature.description}</p>
                                    </div>
                                </article>
                            ))}
                        </div>
                    </div>
                </section>)}

            <footer className="details-footer">
                <Link to="/#work" className="details-button">
                    <LuArrowLeft />
                    Explore Other Projects
                </Link>
            </footer>
        </main>);
}
