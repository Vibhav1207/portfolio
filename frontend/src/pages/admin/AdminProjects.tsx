import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { LuSearch, LuFolder, LuArrowUpRight, LuChevronLeft, LuChevronRight, LuPlus, LuPencil, LuTrash2, LuTriangleAlert, LuLayers } from "react-icons/lu";

import type { Project, Pagination } from "../../types/api";
import { getProjects } from "../../services/portfolio.api";
import { deleteProject } from "../../services/admin.api";
import AdminProjectForm from "../../components/AdminProjectForm";
import AdminProjectFeatures from "../../components/AdminProjectFeatures";
import "../../styles/admin-projects.css";
import "../../styles/admin-confirm.css";

const PAGE_LIMIT = 10;

type FormState =
    | { mode: "create" }
    | { mode: "edit"; project: Project }
    | { mode: "features"; project: Project }
    | null;

export default function AdminProjects() {
    const [projects, setProjects] = useState<Project[]>([]);

    const [pagination, setPagination] =
        useState<Pagination | null>(null);

    const [search, setSearch] = useState("");
    const [page, setPage] = useState(1);

    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");
    const [retry, setRetry] = useState(0);

    const [form, setForm] = useState<FormState>(null);

    const [deleteTarget, setDeleteTarget] =
        useState<Project | null>(null);

    const [deleting, setDeleting] = useState(false);
    const [deleteError, setDeleteError] = useState("");

    const deleteDialogRef = useRef<HTMLDialogElement>(null);

    useEffect(() => {
        if (form) return;

        let active = true;

        setLoading(true);
        setError("");

        const timer = window.setTimeout(async () => {
            try {
                const response = await getProjects({
                    search: search.trim() || undefined,
                    page,
                    limit: PAGE_LIMIT,
                });

                if (active) {
                    setProjects(response.projects);
                    setPagination(response.pagination);
                }
            } catch (err) {
                console.error(err);

                if (active) {
                    setError("Unable to load projects.");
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
    }, [page, search, retry, form]);

    useEffect(() => {
        if (deleteTarget && deleteDialogRef.current && !deleteDialogRef.current.open) {
            deleteDialogRef.current.showModal();
        }
    }, [deleteTarget]);

    function handleSearch(value: string) {
        setSearch(value);
        setPage(1);
    }

    function handleProjectSaved() {
        setSearch("");
        setPage(1);

        setForm(null);

        setRetry(
            (previous) => previous + 1);
    }

    function openDeleteDialog(project: Project) {
        setDeleteError("");
        setDeleteTarget(project);
    }

    function closeDeleteDialog() {
        if (deleting) return;

        deleteDialogRef.current?.close();

        setDeleteTarget(null);
        setDeleteError("");
    }

    async function handleDelete() {
        if (!deleteTarget || deleting) return;

        setDeleting(true);
        setDeleteError("");

        try {
            await deleteProject(deleteTarget.id);

            deleteDialogRef.current?.close();

            setDeleteTarget(null);

            if (projects.length === 1 && page > 1) {
                setPage(
                    (previous) => previous - 1);
            }

            setRetry(
                (previous) => previous + 1);
        } catch (err) {
            console.error(err);

            setDeleteError(err instanceof Error ? err.message : "Unable to delete project.");
        } finally {
            setDeleting(false);
        }
    }

    if (form?.mode === "features") {
        return (
            <AdminProjectFeatures

                key={form.project.id}

                project={form.project}

                onClose={() => setForm(null)}

            />);
    }

    if (form) {
        return (
            <AdminProjectForm

                key={
                    form.mode === "edit" ? form.project.id : "create"}

                project={
                    form.mode === "edit" ? form.project : undefined
                }

                onClose={() => setForm(null)}

                onSaved={handleProjectSaved}

            />);
    }

    return (
        <section className="admin-projects">
            <div className="admin-projects-heading">
                <div>
                    <h1>
                        Manage <span>Projects</span>
                    </h1>

                    <p>View and manage your portfolio projects.</p>
                </div>

                <div className="admin-project-heading-actions">
                    <div className="admin-project-count">
                        <LuFolder />

                        <strong>{pagination?.total ?? "—"}</strong>

                        <span>Projects</span>
                    </div>

                    <button type="button" className="admin-action-button" onClick={() =>
                            setForm({ mode: "create" })
                        }>

                        <LuPlus />

                        Add Project
                    </button>
                </div>
            </div>

            <div className="admin-project-toolbar">
                <div className="admin-project-search">
                    <LuSearch />

                    <input
                        type="search"
                        placeholder="Search projects..."
                        aria-label="Search projects"
                        value={search}
                        onChange={(event) => handleSearch(event.target.value)} />
                </div>
            </div>

            {loading && (<p className="admin-project-state" role="status">Loading projects...</p>)}

            {!loading && error && (
                <div className="admin-project-state" role="alert">

                    <p>{error}</p>

                    <button
                        type="button"
                        className="admin-action-button"
                        onClick={() => setRetry((previous) => previous + 1)}>
                        Retry
                    </button>
                </div>)}

            {!loading &&
                !error &&
                projects.length === 0 && (
                    <div className="admin-project-state">
                        <LuFolder />

                        <h3>No projects found</h3>

                        <p>

                            {search.trim() ? "Try another search." : "Add your first portfolio project."}
                        </p>
                    </div>)}

            {!loading &&
                !error &&
                projects.length > 0 && (
                    <div className="admin-project-table-wrapper">
                        <table className="admin-project-table">
                            <thead>
                                <tr>
                                    <th scope="col">Project</th>
                                    <th scope="col">Technologies</th>
                                    <th scope="col">Status</th>
                                    <th scope="col">Actions</th>
                                </tr>
                            </thead>

                            <tbody>
                                {projects.map((project) => (
                                    <tr key={project.id}>
                                        <td>
                                            <div className="admin-project-info">
                                                <div className="admin-project-thumbnail">
                                                    {project.imageUrl ? (
                                                        <img src={project.imageUrl} alt="" loading="lazy" />
                                                    ) : (
                                                        <LuFolder />)}
                                                </div>

                                                <div className="admin-project-text">
                                                    <strong>{project.title}</strong>

                                                    <p>{project.summary}</p>
                                                </div>
                                            </div>
                                        </td>

                                        <td>
                                            <div className="admin-project-tags">
                                                {project.technologies.length > 0 ? (
                                                    project.technologies.map(
                                                        (technology) => (
                                                            <span key={technology.id} className="admin-project-tag">

                                                                {technology.name}
                                                            </span>
                                                        )
                                                    )
                                                ) : (
                                                    <span className="admin-project-muted">Not assigned</span>)}
                                            </div>
                                        </td>

                                        <td>
                                            <span
                                                className={`admin-project-status ${project.featured ? "is-featured" : ""}`}>

                                                {project.featured ? "Featured" : "Regular"}
                                            </span>
                                        </td>

                                        <td>
                                            <div className="admin-project-heading-actions">
                                                <Link to={`/projects/${encodeURIComponent(project.slug)}`}
                                                    target="_blank" rel="noopener noreferrer"
                                                    className="admin-project-view">

                                                    View

                                                    <LuArrowUpRight />
                                                </Link>

                                                <button type="button" className="admin-action-button" onClick={() =>
                                                        setForm({ mode: "edit", project })
                                                    }>

                                                    <LuPencil />

                                                    Edit
                                                </button>

                                                <button type="button" className="admin-project-view admin-form-cancel" onClick={() =>
                                                        setForm({ mode: "features", project })
                                                    }>

                                                    <LuLayers />

                                                    Features
                                                </button>

                                                <button
                                                    type="button"
                                                    className="admin-delete-trigger"
                                                    aria-label={`Delete ${project.title}`}
                                                    title="Delete project"
                                                    onClick={() => openDeleteDialog(project)}>

                                                    <LuTrash2 />
                                                </button>
                                            </div>
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>)}

            {!loading &&
                !error &&
                pagination &&
                pagination.totalPages > 1 && (
                    <div className="admin-project-pagination">
                        <button
                            type="button"
                            disabled={page <= 1}
                            onClick={() => setPage((previous) => previous - 1)}>

                            <LuChevronLeft />

                            Previous
                        </button>

                        <span>Page {page} of {pagination.totalPages}</span>

                        <button
                            type="button"
                            disabled={page >= pagination.totalPages}
                            onClick={() => setPage((previous) => previous + 1)}>

                            Next

                            <LuChevronRight />
                        </button>
                    </div>)}

            {deleteTarget && (
                <dialog
                    ref={deleteDialogRef}
                    className="admin-confirm-dialog"
                    aria-labelledby="delete-dialog-title"
                    aria-describedby="delete-dialog-description"
                    onCancel={(event) => {
                        event.preventDefault();

                        closeDeleteDialog();
                    }}>

                    <div className="admin-confirm-icon">
                        <LuTriangleAlert />
                    </div>

                    <h2 id="delete-dialog-title">Delete Project?</h2>

                    <p id="delete-dialog-description">
                        Are you sure you want to permanently delete{" "}

                        <strong>{deleteTarget.title}</strong>?
                    </p>

                    <p>This action cannot be undone.</p>

                    {deleteError && (
                        <p className="admin-form-error" role="alert">

                            {deleteError}
                        </p>)}

                    <div className="admin-confirm-actions">
                        <button type="button" className="admin-form-cancel" disabled={deleting} onClick={closeDeleteDialog} autoFocus>Cancel</button>

                        <button type="button" className="admin-action-button" disabled={deleting} onClick={handleDelete}>

                            <LuTrash2 />

                            {deleting ? "Deleting..." : "Delete Project"}
                        </button>
                    </div>
                </dialog>)}
        </section>);
}
