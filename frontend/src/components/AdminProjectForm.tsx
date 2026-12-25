import { useEffect, useState } from "react";
import type { FormEvent } from "react";
import { LuArrowLeft, LuImagePlus, LuSave } from "react-icons/lu";
import type { Project, Technology, CreateProjectInput } from "../types/api";
import { createProject, updateProject, uploadProjectImage } from "../services/admin.api";
import { getTechnologies } from "../services/portfolio.api";
import "../styles/admin-project-form.css";

interface AdminProjectFormProps {
    project?: Project;
    onClose: () => void;
    onSaved: () => void;
}

function generateSlug(title: string): string {
    return title
        .toLowerCase()
        .trim()
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-+|-+$/g, "");
}

export default function AdminProjectForm({ project, onClose, onSaved, }: AdminProjectFormProps) {
    const isEditing = Boolean(project);

    const [title, setTitle] =
        useState(project?.title ?? "");

    const [slug, setSlug] =
        useState(project?.slug ?? "");

    const [slugEdited, setSlugEdited] =
        useState(isEditing);

    const [summary, setSummary] =
        useState(project?.summary ?? "");

    const [description, setDescription] =
        useState(project?.description ?? "");

    const [liveUrl, setLiveUrl] =
        useState(project?.liveUrl ?? "");

    const [githubUrl, setGithubUrl] =
        useState(project?.githubUrl ?? "");

    const [featured, setFeatured] =
        useState(project?.featured ?? false);

    const [displayOrder, setDisplayOrder] =
        useState(project?.displayOrder ?? 0);

    const [image, setImage] =
        useState<File | null>(null);

    const [technologies, setTechnologies] =
        useState<Technology[]>([]);

    const [technologyIds, setTechnologyIds] =
        useState<number[]>(
            project?.technologies.map(
                (technology) => technology.id
            ) ?? []);

    const [loadingTechnologies, setLoadingTechnologies] =
        useState(true);

    const [technologyError, setTechnologyError] =
        useState("");

    const [saving, setSaving] = useState(false);
    const [error, setError] = useState("");

    const [savedId, setSavedId] =
        useState<number | null>(null);

    useEffect(() => {
        let active = true;

        async function loadTechnologies() {
            try {
                const response = await getTechnologies();

                if (active) {
                    setTechnologies(response.technologies);
                }
            } catch (err) {
                console.error(err);

                if (active) {
                    setTechnologyError("Unable to load technologies.");
                }
            } finally {
                if (active) {
                    setLoadingTechnologies(false);
                }
            }
        }

        loadTechnologies();

        return () => {
            active = false;
        };
    }, []);

    function handleTitle(value: string) {
        setTitle(value);

        if (!slugEdited) {
            setSlug(generateSlug(value));
        }
    }

    function toggleTechnology(id: number) {
        setTechnologyIds((previous) =>

            previous.includes(id)

                ? previous.filter(
                    (technologyId) => technologyId !== id
                )

                : [...previous, id]);
    }

    async function handleSubmit(event: FormEvent<HTMLFormElement>) {
        event.preventDefault();

        if (saving) return;

        setSaving(true);
        setError("");

        let projectId = savedId;

        try {
            if (projectId === null) {
                const input: CreateProjectInput = {
                    title: title.trim(),
                    slug: slug.trim(),

                    summary: summary.trim(),
                    description: description.trim(),

                    liveUrl: liveUrl.trim() || null,

                    githubUrl: githubUrl.trim() || null,

                    featured,
                    displayOrder,
                    technologyIds,
                };

                const response = project

                    ? await updateProject(
                        project.id,
                        input
                    )

                    : await createProject(input);

                projectId = response.project.id;

                setSavedId(projectId);
            }

            if (image) {
                await uploadProjectImage(
                    projectId,
                    image);
            }

            onSaved();
        } catch (err) {
            console.error(err);

            const message =
                err instanceof Error ? err.message : "Something went wrong.";

            if (projectId !== null) {
                setError(
                    `Project details were saved, but image upload failed. ${message}`);
            } else {
                setError(message);
            }
        } finally {
            setSaving(false);
        }
    }

    return (
        <section className="admin-project-form-page">
            <button type="button" className="admin-form-back" disabled={saving} onClick={ savedId !== null ? onSaved : onClose }>

                <LuArrowLeft />

                Back to Projects
            </button>

            <div className="admin-projects-heading">
                <div>
                    <h1>
                        {isEditing ? "Edit" : "Add"}{" "}
                        <span>Project</span>
                    </h1>

                    <p>
                        {isEditing
                            ? `Update ${project?.title}.`
                            : "Create a new project for your portfolio."}
                    </p>
                </div>
            </div>

            <form className="admin-project-form" onSubmit={handleSubmit}>

                <fieldset disabled={saving || savedId !== null}>
                    <div className="admin-form-section">
                        <h2>Basic Information</h2>

                        <div className="admin-form-grid">
                            <label className="admin-form-field">
                                Project Title

                                <input
                                    type="text"
                                    value={title}
                                    maxLength={150}
                                    placeholder="Project title"
                                    onChange={(event) => handleTitle(event.target.value)}
                                    required />
                            </label>

                            <label className="admin-form-field">
                                Project Slug

                                <input
                                    type="text"
                                    value={slug}
                                    pattern="[a-z0-9]+(-[a-z0-9]+)*"
                                    maxLength={150}
                                    onChange={(event) => {
                                        setSlugEdited(true);
                                        setSlug(event.target.value);
                                    }}
                                    required />
                            </label>

                            <label className="admin-form-field admin-form-field--full">
                                Summary

                                <textarea
                                    rows={3}
                                    value={summary}
                                    placeholder="Short project summary"
                                    onChange={(event) => setSummary(event.target.value)}
                                    required />
                            </label>

                            <label className="admin-form-field admin-form-field--full">
                                Full Description

                                <textarea
                                    rows={7}
                                    value={description}
                                    placeholder="Full project description"
                                    onChange={(event) => setDescription(event.target.value)}
                                    required />
                            </label>
                        </div>
                    </div>

                    <div className="admin-form-section">
                        <h2>Project Links</h2>

                        <div className="admin-form-grid">
                            <label className="admin-form-field">
                                Live Demo URL

                                <input
                                    type="url"
                                    value={liveUrl}
                                    placeholder="https://example.com"
                                    onChange={(event) => setLiveUrl(event.target.value)} />
                            </label>

                            <label className="admin-form-field">
                                GitHub URL

                                <input
                                    type="url"
                                    value={githubUrl}
                                    placeholder="https://github.com/..."
                                    onChange={(event) => setGithubUrl(event.target.value)} />
                            </label>
                        </div>
                    </div>

                    <div className="admin-form-section">
                        <h2>Technology Stack</h2>

                        {loadingTechnologies && (<p>Loading technologies...</p>)}

                        {technologyError && (<p role="alert">{technologyError}</p>)}

                        {!loadingTechnologies &&
                            !technologyError &&
                            technologies.length === 0 && (
                                <p>No technologies available yet.</p>)}

                        <div className="admin-technology-options">
                            {technologies.map((technology) => (
                                <label key={technology.id} className={`admin-technology-option ${technologyIds.includes( technology.id ) ? "is-selected" : ""}`}>

                                    <input
                                        type="checkbox"
                                        checked={
                                            technologyIds.includes(technology.id)
                                        }
                                        onChange={() => toggleTechnology(technology.id)} />

                                    <span>{technology.name}</span>
                                </label>
                            ))}
                        </div>
                    </div>

                    <div className="admin-form-section">
                        <h2>Display Settings</h2>

                        <div className="admin-form-grid">
                            <label className="admin-form-checkbox">
                                <input
                                    type="checkbox"
                                    checked={featured}
                                    onChange={(event) => setFeatured(event.target.checked)} />

                                Feature this project
                            </label>

                            <label className="admin-form-field">
                                Display Order

                                <input type="number" min={0} step={1} value={displayOrder} onChange={(event) =>
                                        setDisplayOrder(
                                            Number(event.target.value)
                                        )
                                    }
                                    required />
                            </label>
                        </div>
                    </div>
                </fieldset>

                <div className="admin-form-section">
                    <h2>Project Thumbnail</h2>

                    {project?.imageUrl && !image && (
                        <div className="admin-project-info">
                            <div className="admin-project-thumbnail">
                                <img src={project.imageUrl} alt="Current project thumbnail" />
                            </div>

                            <span>Current thumbnail</span>
                        </div>)}

                    <label className="admin-image-upload">
                        <LuImagePlus />

                        <strong>
                            {image
                                ? image.name
                                : project?.imageUrl
                                    ? "Replace Project Image"
                                    : "Choose Project Image"}
                        </strong>

                        <span>PNG, JPG or WebP</span>

                        <input
                            type="file"
                            accept="image/png,image/jpeg,image/webp"
                            disabled={saving}
                            onChange={(event) => setImage(event.target.files?.[0] || null)} />
                    </label>
                </div>

                {error && (<p className="admin-form-error" role="alert">{error}</p>)}

                <div className="admin-form-actions">
                    <button type="button" className="admin-form-cancel" disabled={saving} onClick={ savedId !== null ? onSaved : onClose }>

                        {savedId !== null ? "Finish Without Uploading Image" : "Cancel"}
                    </button>

                    <button type="submit" className="admin-action-button" disabled={saving}>

                        <LuSave />

                        {saving ? "Saving..." : savedId !== null
                                ? "Retry Image Upload"
                                : isEditing ? "Save Changes" : "Create Project"}
                    </button>
                </div>
            </form>
        </section>);
}
