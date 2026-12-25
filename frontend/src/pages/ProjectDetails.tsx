import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";

import {
    LuArrowLeft,
    LuArrowUpRight,
    LuGithub,
} from "react-icons/lu";

import type { ProjectDetail } from "../types/api";

import { getProjectBySlug } from "../services/portfolio.api";

import TechnologyIcon from "../components/TechnologyIcon";

import "../styles/project-details.css";

export default function ProjectDetails() {

    const { slug } = useParams<{ slug: string }>();

    const [project, setProject] = useState<ProjectDetail | null>(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");

    useEffect(() => {

        let active = true;

        window.scrollTo(0, 0);

        async function loadProject() {

            setLoading(true);
            setError("");
            setProject(null);

            try {

                if (!slug) {
                    throw new Error("Missing project slug");
                }

                const response = await getProjectBySlug(slug);

                if (active) {
                    setProject(response.project);
                }

            } catch (err) {

                console.error(err);

                if (active) {
                    setError("Unable to load this project.");
                }

            } finally {

                if (active) {
                    setLoading(false);
                }

            }

        }

        loadProject();

        return () => {
            active = false;
        };

    }, [slug]);

    if (loading) {
        return (
            <main className="project-details-state" role="status">
                Loading project...
            </main>
        );
    }

    if (error || !project) {
        return (
            <main className="project-details-state">

                <h2>{error || "Project not found."}</h2>

                <Link to="/#work">
                    ← Back to Projects
                </Link>

            </main>
        );
    }

    return (
        <main className="project-details">

            {/* Project Hero */}

            <section className="details-hero">

                <div className="details-container">

                    <Link
                        to="/#work"
                        className="details-back"
                    >
                        <LuArrowLeft />
                        Back to Projects
                    </Link>

                    <div className="details-hero-grid">

                        <div className="details-hero-content">

                            <span className="details-label">
                                Selected Work
                            </span>

                            <h1>{project.title}</h1>

                            <p>{project.summary}</p>

                            <div className="details-actions">

                                {project.liveUrl && (
                                    <a
                                        href={project.liveUrl}
                                        target="_blank"
                                        rel="noopener noreferrer"
                                        className="details-button details-button--primary"
                                    >
                                        Live Demo
                                        <LuArrowUpRight />
                                    </a>
                                )}

                                {project.githubUrl && (
                                    <a
                                        href={project.githubUrl}
                                        target="_blank"
                                        rel="noopener noreferrer"
                                        className="details-button"
                                    >
                                        <LuGithub />
                                        Source Code
                                    </a>
                                )}

                            </div>

                        </div>

                        <div className="details-preview">

                            {project.imageUrl ? (

                                <img
                                    src={project.imageUrl}
                                    alt={`${project.title} preview`}
                                />

                            ) : (

                                <div className="details-placeholder">
                                    {project.title}
                                </div>

                            )}

                        </div>

                    </div>

                </div>

            </section>

            {/* Project Overview */}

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

                                        <div
                                            className="details-tech-item"
                                            key={technology.id}
                                        >

                                            <TechnologyIcon
                                                technology={technology}
                                                size={25}
                                            />

                                            <span>{technology.name}</span>

                                        </div>

                                    ))}

                                </div>

                            </aside>

                        )}

                    </div>

                </div>

            </section>

            {/* Project Features */}

            {project.features.length > 0 && (

                <section className="details-features">

                    <div className="details-container">

                        <h2>
                            Key <span>Features</span>
                        </h2>

                        <div className="details-features-grid">

                            {project.features.map((feature) => (

                                <article
                                    className="details-feature-card"
                                    key={feature.id}
                                >

                                    {feature.imageUrl && (
                                        <img
                                            src={feature.imageUrl}
                                            alt={feature.title}
                                            loading="lazy"
                                            className="details-feature-image"
                                        />
                                    )}

                                    <div className="details-feature-content">

                                        <h3>{feature.title}</h3>

                                        <p>{feature.description}</p>

                                    </div>

                                </article>

                            ))}

                        </div>

                    </div>

                </section>

            )}

            {/* Bottom Navigation */}

            <footer className="details-footer">

                <Link
                    to="/#work"
                    className="details-button"
                >
                    <LuArrowLeft />
                    Explore Other Projects
                </Link>

            </footer>

        </main>
    );
}