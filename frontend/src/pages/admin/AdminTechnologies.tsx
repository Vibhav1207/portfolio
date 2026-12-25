import { useEffect, useRef, useState } from "react";
import type { FormEvent } from "react";
import { LuPlus, LuSearch, LuPencil, LuTrash2, LuSave, LuArrowLeft, LuCode, LuTriangleAlert, LuImagePlus } from "react-icons/lu";

import type { Technology, CreateTechnologyInput } from "../../types/api";
import { getTechnologies } from "../../services/portfolio.api";
import { createTechnology, updateTechnology, deleteTechnology, uploadTechnologyIcon } from "../../services/admin.api";
import TechnologyIcon from "../../components/TechnologyIcon";
import "../../styles/admin-projects.css";
import "../../styles/admin-project-form.css";
import "../../styles/admin-confirm.css";

interface TechnologyForm {
    name: string;
    slug: string;
    category: string;
    iconUrl: string;
    description: string;
    featured: boolean;
    displayOrder: number;
}

const emptyForm: TechnologyForm = {
    name: "",
    slug: "",
    category: "",
    iconUrl: "",
    description: "",
    featured: false,
    displayOrder: 0,
};

const MAX_ICON_SIZE = 1024 * 1024;

const ALLOWED_ICON_TYPES = [
    "image/png",
    "image/jpeg",
    "image/webp",
];

const defaultCategories = [
    "Frontend",
    "Backend",
    "Languages",
    "Database",
    "Tools",
    "Cloud",
    "DevOps",
];

function generateSlug(value: string) {
    return value
        .toLowerCase()
        .trim()
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-+|-+$/g, "");
}

export default function AdminTechnologies() {
    const [technologies, setTechnologies] =
        useState<Technology[]>([]);

    const [search, setSearch] = useState("");
    const [loading, setLoading] = useState(true);
    const [loadError, setLoadError] = useState("");
    const [retry, setRetry] = useState(0);

    const [formOpen, setFormOpen] = useState(false);

    const [editing, setEditing] =
        useState<Technology | null>(null);

    const [form, setForm] =
        useState<TechnologyForm>(emptyForm);

    const [slugEdited, setSlugEdited] = useState(false);
    const [saving, setSaving] = useState(false);
    const [error, setError] = useState("");

    const [iconFile, setIconFile] =
        useState<File | null>(null);

    const [iconPreview, setIconPreview] =
        useState<string | null>(null);

    const [uploadingIcon, setUploadingIcon] =
        useState(false);

    const [savedTechnology, setSavedTechnology] =
        useState<Technology | null>(null);

    const [deleteTarget, setDeleteTarget] =
        useState<Technology | null>(null);

    const [deleting, setDeleting] = useState(false);
    const [deleteError, setDeleteError] = useState("");

    const dialogRef = useRef<HTMLDialogElement>(null);

    const categories = [
        ...new Set([
            ...defaultCategories,
            ...technologies.map((item) => item.category),
        ]),
    ];

    useEffect(() => {
        if (formOpen) return;

        let active = true;

        setLoading(true);
        setLoadError("");

        const timer = window.setTimeout(async () => {
            try {
                const response = await getTechnologies({
                    search: search.trim() || undefined,
                });

                if (active) {
                    setTechnologies(response.technologies);
                }
            } catch (err) {
                if (active) {
                    setLoadError(err instanceof Error ? err.message : "Unable to load technologies.");
                }
            } finally {
                if (active) {
                    setLoading(false);
                }
            }
        }, 300);

        return () => {
            active = false;
            window.clearTimeout(timer);
        };
    }, [search, retry, formOpen]);

    useEffect(() => {
        if (!iconFile) {
            setIconPreview(null);
            return;
        }

        const previewUrl = URL.createObjectURL(iconFile);

        setIconPreview(previewUrl);

        return () => {
            URL.revokeObjectURL(previewUrl);
        };
    }, [iconFile]);

    function updateField<K extends keyof TechnologyForm>(
        field: K,
        value: TechnologyForm[K]
    ) {
        setForm((previous) => ({
            ...previous,
            [field]: value,
        }));
    }

    function resetIconState() {
        setIconFile(null);
        setSavedTechnology(null);
        setError("");
    }

    function openCreateForm() {
        setEditing(null);
        setSlugEdited(false);
        resetIconState();

        setForm({ ...emptyForm });

        setFormOpen(true);
    }

    function openEditForm(technology: Technology) {
        setEditing(technology);
        setSlugEdited(true);
        resetIconState();

        setForm({
            name: technology.name,
            slug: technology.slug,
            category: technology.category,
            iconUrl: technology.iconUrl ?? "",
            description: technology.description ?? "",
            featured: technology.featured,
            displayOrder: technology.displayOrder,
        });

        setFormOpen(true);
    }

    function selectIcon(file: File | null) {
        setError("");
        setIconFile(null);

        if (!file) return;

        if (!ALLOWED_ICON_TYPES.includes(file.type)) {
            setError("Only PNG, JPEG and WebP icons are allowed.");

            return;
        }

        if (file.size > MAX_ICON_SIZE) {
            setError("Technology icon must not exceed 1 MB.");

            return;
        }

        setIconFile(file);
    }

    function closeForm() {
        resetIconState();
        setFormOpen(false);
        setRetry((previous) => previous + 1);
    }

    async function handleSave(event: FormEvent<HTMLFormElement>) {
        event.preventDefault();

        if (saving) return;

        setSaving(true);
        setError("");

        try {
            let technology = savedTechnology;

            if (!technology) {
                const input: CreateTechnologyInput = {
                    name: form.name.trim(),
                    slug: form.slug.trim(),
                    category: form.category.trim(),
                    description: form.description.trim() || null,
                    featured: form.featured,
                    displayOrder: form.displayOrder,
                };

                const nextIconUrl = form.iconUrl.trim();

                const previousIconUrl =
                    editing?.iconUrl ?? "";

                if (
                    !iconFile &&
                    (!editing || nextIconUrl !== previousIconUrl)
                ) {
                    input.iconUrl = nextIconUrl || null;
                }

                const response = editing ? await updateTechnology(editing.id, input) : await createTechnology(input);

                technology = response.technology;

                setSavedTechnology(technology);
            }

            if (iconFile) {
                setUploadingIcon(true);

                await uploadTechnologyIcon(
                    technology.id,
                    iconFile);
            }

            closeForm();
            setSearch("");
        } catch (err) {
            setError(err instanceof Error ? err.message : "Unable to save technology.");
        } finally {
            setUploadingIcon(false);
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
            await deleteTechnology(deleteTarget.id);

            dialogRef.current?.close();

            setDeleteTarget(null);

            setRetry((previous) => previous + 1);
        } catch (err) {
            setDeleteError(err instanceof Error ? err.message : "Unable to delete technology.");
        } finally {
            setDeleting(false);
        }
    }

    if (formOpen) {
        const currentTechnology =
            savedTechnology ?? editing;

        return (
            <section className="admin-project-form-page">
                <button type="button" className="admin-form-back" disabled={saving} onClick={closeForm}>
                    <LuArrowLeft />
                    Back to Technologies
                </button>

                <div className="admin-projects-heading">
                    <div>
                        <h1>
                            {editing ? "Edit" : "Add"}{" "}
                            <span>Technology</span>
                        </h1>
                    </div>
                </div>

                <form className="admin-project-form" onSubmit={handleSave}>

                    <fieldset disabled={ saving || savedTechnology !== null }>

                        <div className="admin-form-section">
                            <h2>Technology Information</h2>

                            <div className="admin-form-grid">
                                <label className="admin-form-field">
                                    Name

                                    <input
                                        type="text"
                                        value={form.name}
                                        placeholder="PostgreSQL"
                                        required
                                        onChange={(event) => {
                                            const name =
                                                event.target.value;

                                            setForm((previous) => ({
                                                ...previous,
                                                name,
                                                slug: slugEdited ? previous.slug : generateSlug(name),
                                            }));
                                        }} />
                                </label>

                                <label className="admin-form-field">
                                    Slug

                                    <input
                                        type="text"
                                        value={form.slug}
                                        pattern="[a-z0-9]+(-[a-z0-9]+)*"
                                        required
                                        onChange={(event) => {
                                            setSlugEdited(true);

                                            updateField("slug", event.target.value);
                                        }} />
                                </label>

                                <label className="admin-form-field">
                                    Category

                                    <input type="text" list="technology-categories" value={form.category} placeholder="Database" required onChange={(event) =>
                                            updateField("category", event.target.value)
                                        } />

                                    <datalist id="technology-categories">
                                        {categories.map((category) => (
                                            <option key={category} value={category} />
                                        ))}
                                    </datalist>
                                </label>

                                <label className="admin-form-field">
                                    Icon URL (Optional)

                                    <input
                                        type="text"
                                        value={form.iconUrl}
                                        placeholder="https://example.com/icon.png"
                                        onChange={(event) =>
                                            updateField("iconUrl", event.target.value)
                                        } />
                                </label>

                                <label className="admin-form-field admin-form-field--full">
                                    Description

                                    <textarea rows={4} value={form.description} onChange={(event) =>
                                            updateField("description", event.target.value)
                                        } />
                                </label>
                            </div>
                        </div>

                        <div className="admin-form-section">
                            <h2>Developer Toolkit Settings</h2>

                            <div className="admin-form-grid">
                                <label className="admin-form-checkbox">
                                    <input type="checkbox" checked={form.featured} onChange={(event) =>
                                            updateField("featured", event.target.checked)
                                        } />

                                    Display on Katana Toolkit
                                </label>

                                <label className="admin-form-field">
                                    Display Order

                                    <input type="number" min={0} step={1} value={form.displayOrder} required onChange={(event) =>
                                            updateField("displayOrder", Number(event.target.value))
                                        } />
                                </label>
                            </div>
                        </div>
                    </fieldset>

                    <div className="admin-form-section">
                        <h2>Technology Icon</h2>

                        {currentTechnology && !iconFile && (
                            <div className="admin-project-info">
                                <div className="admin-project-thumbnail">
                                    <TechnologyIcon technology={currentTechnology} size={40} />
                                </div>

                                <div className="admin-project-text">
                                    <strong>Current Icon</strong>

                                    <p>{currentTechnology.iconUrl ? "Custom icon" : "Built-in or default icon"}</p>
                                </div>
                            </div>)}

                        <label className="admin-image-upload">
                            {iconPreview ? (
                                <img src={iconPreview} alt="Selected technology icon" width={72} height={72} style={{ objectFit: "contain", }} />
                            ) : (
                                <LuImagePlus />)}

                            <strong>{iconFile ? iconFile.name : "Choose Technology Icon"}</strong>

                            <span>
                                {iconFile
                                    ? `${(
                                        iconFile.size / 1024
                                    ).toFixed(1)} KB`
                                    : "PNG, JPG or WebP · Maximum 1 MB"}
                            </span>

                            <input
                                type="file"
                                accept="image/png,image/jpeg,image/webp"
                                disabled={saving}
                                onChange={(event) => {
                                    selectIcon(event.target.files?.[0] || null);

                                    event.target.value = "";
                                }} />
                        </label>

                        {iconFile && (
                            <button
                                type="button"
                                className="admin-form-cancel"
                                disabled={saving}
                                onClick={() => selectIcon(null)}>
                                Remove Selected Icon
                            </button>)}

                        {savedTechnology && (
                            <p role="status">
                                Technology details saved.
                                Finish uploading the icon or continue
                                without an icon upload.
                            </p>)}
                    </div>

                    {error && (<p className="admin-form-error" role="alert">{error}</p>)}

                    <div className="admin-form-actions">
                        <button type="button" className="admin-form-cancel" disabled={saving} onClick={closeForm}>

                            {savedTechnology ? "Finish Without Icon Upload" : "Cancel"}
                        </button>

                        <button type="submit" className="admin-action-button" disabled={saving}>

                            <LuSave />

                            {uploadingIcon ? "Uploading Icon..." : saving
                                    ? "Saving..."
                                    : savedTechnology
                                        ? iconFile
                                            ? "Retry Icon Upload"
                                            : "Finish"
                                        : editing ? "Save Changes" : "Add Technology"}
                        </button>
                    </div>
                </form>
            </section>);
    }

    return (
        <section className="admin-technologies">
            <div className="admin-projects-heading">
                <div>
                    <h1>
                        Manage <span>Technologies</span>
                    </h1>

                    <p>
                        Manage your technology stack
                        and Katana Toolkit.
                    </p>
                </div>

                <button type="button" className="admin-action-button" onClick={openCreateForm}>
                    <LuPlus />
                    Add Technology
                </button>
            </div>

            <div className="admin-project-toolbar">
                <div className="admin-project-search">
                    <LuSearch />

                    <input
                        type="search"
                        placeholder="Search technologies..."
                        aria-label="Search technologies"
                        value={search}
                        onChange={(event) => setSearch(event.target.value)} />
                </div>
            </div>

            {loading && (<p className="admin-project-state" role="status">Loading technologies...</p>)}

            {!loading && loadError && (
                <div className="admin-project-state">
                    <p role="alert">{loadError}</p>

                    <button
                        type="button"
                        className="admin-action-button"
                        onClick={() => setRetry((previous) => previous + 1)}>
                        Retry
                    </button>
                </div>)}

            {!loading &&
                !loadError &&
                technologies.length === 0 && (
                    <div className="admin-project-state">
                        <LuCode />

                        <h3>No technologies found</h3>
                    </div>)}

            {!loading &&
                !loadError &&
                technologies.length > 0 && (
                    <div className="admin-project-table-wrapper">
                        <table className="admin-project-table">
                            <thead>
                                <tr>
                                    <th>Technology</th>
                                    <th>Category</th>
                                    <th>Toolkit</th>
                                    <th>Order</th>
                                    <th>Actions</th>
                                </tr>
                            </thead>

                            <tbody>
                                {technologies.map((technology) => (
                                    <tr key={technology.id}>
                                        <td>
                                            <div className="admin-project-info">
                                                <TechnologyIcon technology={technology} size={32} />

                                                <div className="admin-project-text">
                                                    <strong>{technology.name}</strong>

                                                    <p>{technology.slug}</p>
                                                </div>
                                            </div>
                                        </td>

                                        <td>{technology.category}</td>

                                        <td>
                                            <span
                                                className={`admin-project-status ${technology.featured ? "is-featured" : ""}`}>

                                                {technology.featured ? "Featured" : "Regular"}
                                            </span>
                                        </td>

                                        <td>{technology.displayOrder}</td>

                                        <td>
                                            <div className="admin-project-heading-actions">
                                                <button
                                                    type="button"
                                                    className="admin-action-button"
                                                    onClick={() => openEditForm(technology)}>
                                                    <LuPencil />
                                                    Edit
                                                </button>

                                                <button
                                                    type="button"
                                                    className="admin-delete-trigger"
                                                    aria-label={`Delete ${technology.name}`}
                                                    onClick={() => {
                                                        setDeleteError("");

                                                        setDeleteTarget(technology);
                                                    }}>
                                                    <LuTrash2 />
                                                </button>
                                            </div>
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>)}

            {deleteTarget && (
                <dialog
                    ref={dialogRef}
                    className="admin-confirm-dialog"
                    aria-labelledby="delete-technology-title"
                    onCancel={(event) => {
                        event.preventDefault();

                        closeDeleteDialog();
                    }}>

                    <div className="admin-confirm-icon">
                        <LuTriangleAlert />
                    </div>

                    <h2 id="delete-technology-title">Delete Technology?</h2>

                    <p>

                        Permanently delete{" "}

                        <strong>{deleteTarget.name}</strong>?
                    </p>

                    <p>
                        This may affect projects linked
                        to this technology.
                    </p>

                    {deleteError && (<p role="alert">{deleteError}</p>)}

                    <div className="admin-confirm-actions">
                        <button type="button" className="admin-form-cancel" disabled={deleting} autoFocus onClick={closeDeleteDialog}>Cancel</button>

                        <button type="button" className="admin-action-button" disabled={deleting} onClick={handleDelete}>

                            <LuTrash2 />

                            {deleting ? "Deleting..." : "Delete Technology"}
                        </button>
                    </div>
                </dialog>)}
        </section>);
}
