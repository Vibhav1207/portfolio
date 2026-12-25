import { useEffect, useRef, useState } from "react";
import type { FormEvent } from "react";
import { LuArrowLeft, LuPlus, LuPencil, LuTrash2, LuSave, LuImagePlus, LuLayers, LuTriangleAlert } from "react-icons/lu";

import type { Project, ProjectFeature, CreateFeatureInput } from "../types/api";
import { getProjectBySlug } from "../services/portfolio.api";
import { createProjectFeature, updateProjectFeature, deleteProjectFeature, uploadFeatureImage } from "../services/admin.api";

import "../styles/admin-project-form.css";
import "../styles/admin-confirm.css";
import "../styles/admin-features.css";

interface AdminProjectFeaturesProps {
    project: Project;
    onClose: () => void;
}

export default function AdminProjectFeatures({ project, onClose, }: AdminProjectFeaturesProps) {
    const [features, setFeatures] =
        useState<ProjectFeature[]>([]);

    const [loading, setLoading] = useState(true);
    const [loadError, setLoadError] = useState("");
    const [retry, setRetry] = useState(0);

    const [formOpen, setFormOpen] = useState(false);

    const [editingFeature, setEditingFeature] =
        useState<ProjectFeature | null>(null);

    const [title, setTitle] = useState("");
    const [description, setDescription] = useState("");
    const [displayOrder, setDisplayOrder] = useState(0);

    const [image, setImage] =
        useState<File | null>(null);

    const [saving, setSaving] = useState(false);
    const [error, setError] = useState("");

    const [savedFeatureId, setSavedFeatureId] =
        useState<number | null>(null);

    const [deleteTarget, setDeleteTarget] =
        useState<ProjectFeature | null>(null);

    const [deleting, setDeleting] = useState(false);
    const [deleteError, setDeleteError] = useState("");

    const dialogRef = useRef<HTMLDialogElement>(null);

    useEffect(() => {
        let active = true;

        async function loadFeatures() {
            try {
                const response = await getProjectBySlug(
                    project.slug);

                if (active) {
                    setFeatures(
                        [...response.project.features].sort(
                            (a, b) =>
                                a.displayOrder - b.displayOrder ||
                                a.id - b.id
                        ));
                }
            } catch (err) {
                console.error(err);

                if (active) {
                    setLoadError("Unable to load project features.");
                }
            } finally {
                if (active) {
                    setLoading(false);
                }
            }
        }

        loadFeatures();

        return () => {
            active = false;
        };
    }, [project.slug, retry]);

    function upsertFeature(feature: ProjectFeature) {
        setFeatures((previous) => {
            const updated = [

                ...previous.filter(
                    (item) => item.id !== feature.id
                ),

                feature,

            ];

            return updated.sort(
                (a, b) =>
                    a.displayOrder - b.displayOrder ||
                    a.id - b.id);
        });
    }

    function openCreateForm() {
        setEditingFeature(null);

        setTitle("");
        setDescription("");

        setDisplayOrder(
            features.length > 0
                ? Math.max(
                    ...features.map(
                        (feature) => feature.displayOrder
                    )
                ) + 1
                : 0);

        setImage(null);
        setSavedFeatureId(null);
        setError("");

        setFormOpen(true);
    }

    function openEditForm(feature: ProjectFeature) {
        setEditingFeature(feature);

        setTitle(feature.title);
        setDescription(feature.description);
        setDisplayOrder(feature.displayOrder);

        setImage(null);
        setSavedFeatureId(null);
        setError("");

        setFormOpen(true);
    }

    async function handleSave(event: FormEvent<HTMLFormElement>) {
        event.preventDefault();

        if (saving) return;

        setSaving(true);
        setError("");

        let featureId = savedFeatureId;

        try {
            if (featureId === null) {
                const input: CreateFeatureInput = { title: title.trim(), description: description.trim(), displayOrder };

                const response = editingFeature

                    ? await updateProjectFeature(
                        project.id,
                        editingFeature.id,
                        input
                    )

                    : await createProjectFeature(
                        project.id,
                        input);

                featureId = response.feature.id;

                setSavedFeatureId(featureId);

                upsertFeature(response.feature);
            }

            if (image) {
                const response = await uploadFeatureImage(
                    project.id,
                    featureId,
                    image);

                upsertFeature(response.feature);
            }

            setFormOpen(false);
        } catch (err) {
            console.error(err);

            const message =
                err instanceof Error ? err.message : "Unable to save feature.";

            setError(
                featureId !== null ? `Feature saved, but image upload failed. ${message}` : message);
        } finally {
            setSaving(false);
        }
    }

    useEffect(() => {
        if (deleteTarget && dialogRef.current && !dialogRef.current.open) {
            dialogRef.current.showModal();
        }
    }, [deleteTarget]);

    function closeDeleteDialog() {
        if (deleting) return;

        dialogRef.current?.close();

        setDeleteTarget(null);
        setDeleteError("");
    }

    async function handleDelete() {
        if (!deleteTarget || deleting) return;

        setDeleting(true);
        setDeleteError("");

        try {
            await deleteProjectFeature(
                project.id,
                deleteTarget.id);

            setFeatures((previous) =>

                previous.filter((feature) => feature.id !== deleteTarget.id));

            dialogRef.current?.close();

            setDeleteTarget(null);
        } catch (err) {
            console.error(err);

            setDeleteError(err instanceof Error ? err.message : "Unable to delete feature.");
        } finally {
            setDeleting(false);
        }
    }

    return (
        <section className="admin-features">
            <button type="button" className="admin-form-back" disabled={saving || deleting} onClick={onClose}>

                <LuArrowLeft />

                Back to Projects
            </button>

            <div className="admin-projects-heading">
                <div>
                    <h1>
                        Project <span>Features</span>
                    </h1>

                    <p>{project.title}</p>
                </div>

                {!formOpen && !loading && !loadError && (
                    <button type="button" className="admin-action-button" onClick={openCreateForm}>
                        <LuPlus />
                        Add Feature
                    </button>)}
            </div>

            {loading && (<p className="admin-project-state" role="status">Loading features...</p>)}

            {!loading && loadError && (
                <div className="admin-project-state">
                    <p role="alert">{loadError}</p>

                    <button
                        type="button"
                        className="admin-action-button"
                        onClick={() => {
                            setLoading(true);
                            setLoadError("");

                            setRetry(
                                (previous) => previous + 1);
                        }}>
                        Retry
                    </button>
                </div>)}

            {formOpen && (
                <form className="admin-project-form" onSubmit={handleSave}>

                    <div className="admin-form-section">
                        <h2>{editingFeature ? "Edit Feature" : "Add Feature"}</h2>

                        <fieldset disabled={saving || savedFeatureId !== null}>
                            <div className="admin-form-grid">
                                <label className="admin-form-field">
                                    Feature Title

                                    <input
                                        type="text"
                                        value={title}
                                        onChange={(event) => setTitle(event.target.value)}
                                        required />
                                </label>

                                <label className="admin-form-field">
                                    Display Order

                                    <input type="number" value={displayOrder} min={0} step={1} onChange={(event) =>
                                            setDisplayOrder(
                                                Number(event.target.value)
                                            )
                                        }
                                        required />
                                </label>

                                <label className="admin-form-field admin-form-field--full">
                                    Feature Description

                                    <textarea
                                        rows={6}
                                        value={description}
                                        onChange={(event) => setDescription(event.target.value)}
                                        required />
                                </label>
                            </div>
                        </fieldset>
                    </div>

                    <div className="admin-form-section">
                        <h2>Feature Screenshot</h2>

                        {editingFeature?.imageUrl && !image && (
                            <img className="admin-feature-current-image" src={editingFeature.imageUrl} alt="Current feature screenshot" />)}

                        <label className="admin-image-upload">
                            <LuImagePlus />

                            <strong>{image ? image.name : "Choose Feature Image"}</strong>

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
                        <button
                            type="button"
                            className="admin-form-cancel"
                            disabled={saving}
                            onClick={() => setFormOpen(false)}>

                            {savedFeatureId !== null ? "Finish Without Image" : "Cancel"}
                        </button>

                        <button type="submit" className="admin-action-button" disabled={saving}>

                            <LuSave />

                            {saving ? "Saving..." : savedFeatureId !== null
                                    ? "Retry Image Upload"
                                    : editingFeature ? "Save Changes" : "Create Feature"}
                        </button>
                    </div>
                </form>)}

            {!formOpen &&
                !loading &&
                !loadError &&
                features.length === 0 && (
                    <div className="admin-project-state">
                        <LuLayers />

                        <h3>No features added</h3>

                        <p>Add feature cards for this project.</p>
                    </div>)}

            {!formOpen && !loading && !loadError && (
                <div className="admin-feature-grid">
                    {features.map((feature) => (
                        <article key={feature.id} className="admin-feature-card">

                            <div className="admin-feature-preview">
                                {feature.imageUrl ? (
                                    <img src={feature.imageUrl} alt={feature.title} loading="lazy" />
                                ) : (
                                    <LuLayers />)}
                            </div>

                            <div className="admin-feature-body">
                                <h3>{feature.title}</h3>

                                <p>{feature.description}</p>

                                <span className="admin-project-muted">Display order: {feature.displayOrder}</span>

                                <div className="admin-feature-actions">
                                    <button
                                        type="button"
                                        className="admin-action-button"
                                        onClick={() => openEditForm(feature)}>
                                        <LuPencil />
                                        Edit
                                    </button>

                                    <button
                                        type="button"
                                        className="admin-delete-trigger"
                                        aria-label={`Delete ${feature.title}`}
                                        onClick={() => {
                                            setDeleteError("");
                                            setDeleteTarget(feature);
                                        }}>
                                        <LuTrash2 />
                                    </button>
                                </div>
                            </div>
                        </article>
                    ))}
                </div>)}

            {deleteTarget && (
                <dialog
                    ref={dialogRef}
                    className="admin-confirm-dialog"
                    aria-labelledby="delete-feature-title"
                    onCancel={(event) => {
                        event.preventDefault();
                        closeDeleteDialog();
                    }}>

                    <div className="admin-confirm-icon">
                        <LuTriangleAlert />
                    </div>

                    <h2 id="delete-feature-title">Delete Feature?</h2>

                    <p>

                        Permanently delete{" "}
                        <strong>{deleteTarget.title}</strong>?
                    </p>

                    <p>This action cannot be undone.</p>

                    {deleteError && (<p role="alert">{deleteError}</p>)}

                    <div className="admin-confirm-actions">
                        <button type="button" className="admin-form-cancel" disabled={deleting} onClick={closeDeleteDialog} autoFocus>Cancel</button>

                        <button type="button" className="admin-action-button" disabled={deleting} onClick={handleDelete}>

                            <LuTrash2 />

                            {deleting ? "Deleting..." : "Delete Feature"}
                        </button>
                    </div>
                </dialog>)}
        </section>);
}
