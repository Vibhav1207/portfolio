import type { Project } from "../types/api";

interface ProjectCardProps {
    project: Project;
}

export default function ProjectCard({
    project
}: ProjectCardProps) {
    return (
        <article
            className={`project-card ${project.featured ? "project-card--featured" : ""
                }`}
        >

            <div className="project-image">

                {project.imageUrl ? (
                    <img
                        src={project.imageUrl}
                        alt={`${project.title} preview`}
                        loading="lazy"
                    />
                ) : (
                    <div className="project-image-placeholder">
                        {project.title}
                    </div>
                )}

            </div>

            <div className="project-content">

                <h3>{project.title}</h3>

                <p>{project.summary}</p>

                <div className="project-technologies">

                    {project.technologies.map((technology) => (
                        <span
                            className="project-tech-tag"
                            key={technology.id}
                        >
                            {technology.name}
                        </span>
                    ))}

                </div>

                <div className="project-actions">

                    {project.liveUrl && (
                        <a
                            href={project.liveUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="project-button project-button--primary"
                        >
                            Live Demo ↗
                        </a>
                    )}

                    <a
                        href={`/projects/${encodeURIComponent(project.slug)}`}
                        className="project-button">
                        Details →
                    </a>

                </div>

            </div>

        </article>
    );
}