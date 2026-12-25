import { useEffect, useRef, useState } from "react";
import type { FormEvent } from "react";
import { LuBriefcase, LuPlus, LuPencil, LuTrash2, LuArrowLeft, LuSave, LuTriangleAlert, LuExternalLink } from "react-icons/lu";
import type { CreateExperienceInput, Experience } from "../../types/api";
import { getExperiences } from "../../services/portfolio.api";
import { createExperience, updateExperience, deleteExperience } from "../../services/admin.api";
import { formatCertificateDate } from "../../utils/certificate-date";
import DatePicker from "../../components/DatePicker";
import "../../styles/admin-projects.css";
import "../../styles/admin-project-form.css";
import "../../styles/admin-confirm.css";

interface ExperienceForm {
    role: string;
    organization: string;
    description: string;
    startDate: string;
    endDate: string;
    location: string;
    experienceType: string;
    isCurrent: boolean;
    proofUrl: string;
    displayOrder: number;
}

const emptyForm: ExperienceForm = {
    role: "",
    organization: "",
    description: "",
    startDate: "",
    endDate: "",
    location: "",
    experienceType: "Internship",
    isCurrent: false,
    proofUrl: "",
    displayOrder: 0,
};

export default function AdminExperience() {
    const [experiences, setExperiences] = useState<Experience[]>([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");
    const [success, setSuccess] = useState("");

    const [mode, setMode] = useState<"list" | "create" | "edit">("list");
    const [editing, setEditing] = useState<Experience | null>(null);
    const [form, setForm] = useState<ExperienceForm>(emptyForm);
    const [saving, setSaving] = useState(false);

    const [deleteTarget, setDeleteTarget] = useState<Experience | null>(null);
    const [deleting, setDeleting] = useState(false);
    const dialogRef = useRef<HTMLDialogElement>(null);

    async function loadExperiences() {
        setLoading(true);
        setError("");
        try {
            const res = await getExperiences();
            setExperiences(res.experiences);
        } catch (err) {
            console.error(err);
            setError("Unable to load experiences.");
        } finally {
            setLoading(false);
        }
    }

    useEffect(() => {
        void loadExperiences();
    }, []);

    useEffect(() => {
        const dialog = dialogRef.current;
        if (!dialog) return;
        if (deleteTarget && !dialog.open) dialog.showModal();
        if (!deleteTarget && dialog.open) dialog.close();
    }, [deleteTarget]);

    function updateField<K extends keyof ExperienceForm>(key: K, value: ExperienceForm[K]) {
        setForm((prev) => ({ ...prev, [key]: value }));
    }

    function openCreate() {
        setEditing(null);
        setForm(emptyForm);
        setError("");
        setSuccess("");
        setMode("create");
    }

    function openEdit(item: Experience) {
        setEditing(item);
        setForm({
            role: item.role,
            organization: item.organization,
            description: item.description,
            startDate: item.startDate.slice(0, 10),
            endDate: item.endDate?.slice(0, 10) ?? "",
            location: item.location ?? "",
            experienceType: item.experienceType,
            isCurrent: item.isCurrent,
            proofUrl: item.proofUrl ?? "",
            displayOrder: item.displayOrder,
        });
        setError("");
        setSuccess("");
        setMode("edit");
    }

    async function handleSubmit(event: FormEvent<HTMLFormElement>) {
        event.preventDefault();
        if (saving) return;

        if (!form.isCurrent && form.endDate && form.endDate < form.startDate) {
            setError("End date cannot be earlier than start date.");
            return;
        }

        setSaving(true);
        setError("");
        setSuccess("");

        const payload: CreateExperienceInput = {
            role: form.role.trim(),
            organization: form.organization.trim(),
            description: form.description.trim(),
            startDate: form.startDate,
            endDate: form.isCurrent ? null : form.endDate || null,
            location: form.location.trim() || null,
            experienceType: form.experienceType.trim() || "Internship",
            isCurrent: form.isCurrent,
            proofUrl: form.proofUrl.trim() || null,
            displayOrder: Number(form.displayOrder) || 0,
        };

        try {
            if (mode === "edit" && editing) {
                await updateExperience(editing.id, payload);
                setSuccess("Experience updated successfully.");
            } else {
                await createExperience(payload);
                setSuccess("Experience added successfully.");
            }
            await loadExperiences();
            setMode("list");
            setEditing(null);
        } catch (err) {
            setError(err instanceof Error ? err.message : "Unable to save experience.");
        } finally {
            setSaving(false);
        }
    }

    async function confirmDelete() {
        if (!deleteTarget || deleting) return;
        setDeleting(true);
        setError("");
        try {
            await deleteExperience(deleteTarget.id);
            setSuccess("Experience deleted.");
            setDeleteTarget(null);
            await loadExperiences();
        } catch (err) {
            setError(err instanceof Error ? err.message : "Unable to delete experience.");
        } finally {
            setDeleting(false);
        }
    }

    if (mode !== "list") {
        return (
            <section>
                <button type="button" className="admin-form-back" disabled={saving} onClick={() => setMode("list")}>
                    <LuArrowLeft size={16} /> Back to Experiences
                </button>

                <div className="admin-projects-heading">
                    <div>
                        <h1>{mode === "edit" ? <>Edit <span>Experience</span></> : <>Add <span>Experience</span></>}</h1>
                        <p>{mode === "edit" ? `Update ${editing?.role}.` : "Add a new role, internship, or milestone to your timeline."}</p>
                    </div>
                </div>

                {error && (<p className="admin-form-error" role="alert" style={{ marginBottom: 20 }}>{error}</p>)}

                <form className="admin-project-form" onSubmit={handleSubmit}>
                    <fieldset disabled={saving}>
                        <div className="admin-form-section">
                            <h2>Role Details</h2>
                            <div className="admin-form-grid">
                                <label className="admin-form-field">
                                    Role / Position
                                    <input type="text" value={form.role} onChange={(e) => updateField("role", e.target.value)} required />
                                </label>

                                <label className="admin-form-field">
                                    Organization
                                    <input type="text" value={form.organization} onChange={(e) => updateField("organization", e.target.value)} required />
                                </label>

                                <label className="admin-form-field">
                                    Experience Type
                                    <select value={form.experienceType} onChange={(e) => updateField("experienceType", e.target.value)}>
                                        <option value="Internship">Internship</option>
                                        <option value="Full-time">Full-time</option>
                                        <option value="Part-time">Part-time</option>
                                        <option value="Freelance">Freelance</option>
                                        <option value="Volunteer">Volunteer</option>
                                        <option value="Open Source">Open Source</option>
                                    </select>
                                </label>

                                <label className="admin-form-field">
                                    Location (Optional)
                                    <input type="text" value={form.location} onChange={(e) => updateField("location", e.target.value)} placeholder="Remote / City" />
                                </label>

                                <label className="admin-form-field">
                                    Start Date
                                    <DatePicker value={form.startDate} onChange={(val) => updateField("startDate", val)} ariaLabel="Start Date" required />
                                </label>

                                <label className="admin-form-field">
                                    End Date (Optional)
                                    <DatePicker value={form.endDate} min={form.startDate || undefined} disabled={form.isCurrent} onChange={(val) => updateField("endDate", val)} ariaLabel="End Date" />
                                </label>

                                <label className="admin-form-checkbox">
                                    <input type="checkbox" checked={form.isCurrent} onChange={(e) => { updateField("isCurrent", e.target.checked); if (e.target.checked) updateField("endDate", ""); }} />
                                    Currently working here (ongoing)
                                </label>

                                <label className="admin-form-field">
                                    Display Order
                                    <input type="number" min={0} value={form.displayOrder} onChange={(e) => updateField("displayOrder", Number(e.target.value))} />
                                </label>

                                <label className="admin-form-field admin-form-field--full">
                                    Proof / Reference URL (Optional)
                                    <input type="url" value={form.proofUrl} onChange={(e) => updateField("proofUrl", e.target.value)} placeholder="https://..." />
                                </label>

                                <label className="admin-form-field admin-form-field--full">
                                    Description
                                    <textarea rows={5} value={form.description} onChange={(e) => updateField("description", e.target.value)} placeholder="Describe your responsibilities and impact..." />
                                </label>
                            </div>
                        </div>

                        <div className="admin-form-actions">
                            <button type="button" className="admin-form-cancel" onClick={() => setMode("list")}>Cancel</button>
                            <button type="submit" className="admin-submit" style={{ width: "auto", marginTop: 0, padding: "12px 24px" }}>
                                <LuSave size={16} /> {saving ? "Saving..." : mode === "edit" ? "Save Changes" : "Create Experience"}
                            </button>
                        </div>
                    </fieldset>
                </form>
            </section>);
    }

    return (
        <section>
            <div className="admin-projects-heading">
                <div>
                    <h1>Experience <span>Timeline</span></h1>
                    <p>Manage roles, internships, and milestones displayed in your portfolio.</p>
                </div>

                <div className="admin-project-heading-actions">
                    <div className="admin-project-count">
                        <LuBriefcase size={20} />
                        <strong>{experiences.length}</strong>
                        <span>Total</span>
                    </div>

                    <button type="button" className="admin-submit" style={{ width: "auto", marginTop: 0, padding: "12px 20px" }} onClick={openCreate}>
                        <LuPlus size={18} /> Add Experience
                    </button>
                </div>
            </div>

            {success && (<p className="admin-form-success" role="status">{success}</p>)}
            {error && (<p className="admin-form-error" role="alert" style={{ marginBottom: 18 }}>{error}</p>)}

            {loading ? (
                <div className="admin-project-state" role="status">
                    <LuBriefcase />
                    <p>Loading experiences...</p>
                </div>
            ) : experiences.length === 0 ? (
                <div className="admin-project-state">
                    <LuBriefcase />
                    <p>No experiences added yet. Add your first role to build your timeline.</p>
                </div>
            ) : (
                <div className="admin-project-table-wrapper">
                    <table className="admin-project-table">
                        <thead>
                            <tr>
                                <th>Role &amp; Organization</th>
                                <th>Type</th>
                                <th>Dates</th>
                                <th>Status</th>
                                <th>Order</th>
                                <th>Actions</th>
                            </tr>
                        </thead>
                        <tbody>
                            {experiences.map((item) => (
                                <tr key={item.id}>
                                    <td>
                                        <div className="admin-project-text">
                                            <strong>{item.role}</strong>
                                            <p>{item.organization}{item.location ? ` · ${item.location}` : ""}</p>
                                        </div>
                                    </td>
                                    <td><span className="admin-project-tag">{item.experienceType}</span></td>
                                    <td className="admin-project-muted">
                                        {formatCertificateDate(item.startDate, "month")} –{" "}
                                        {item.isCurrent ? "Present" : item.endDate ? formatCertificateDate(item.endDate, "month") : "—"}
                                    </td>
                                    <td>
                                        <span className={`admin-project-status${item.isCurrent ? " is-featured" : ""}`}>
                                            {item.isCurrent ? "Ongoing" : "Completed"}
                                        </span>
                                    </td>
                                    <td className="admin-project-muted">{item.displayOrder}</td>
                                    <td>
                                        <div className="admin-project-tags">
                                            {item.proofUrl && (
                                                <a href={item.proofUrl} target="_blank" rel="noopener noreferrer" className="admin-project-view" aria-label={`Open reference for ${item.role}`}>
                                                    <LuExternalLink />
                                                </a>)}
                                            <button type="button" className="admin-project-view" onClick={() => openEdit(item)} aria-label={`Edit ${item.role}`}>
                                                <LuPencil /> Edit
                                            </button>
                                            <button type="button" className="admin-delete-trigger" onClick={() => setDeleteTarget(item)} aria-label={`Delete ${item.role}`}>
                                                <LuTrash2 />
                                            </button>
                                        </div>
                                    </td>
                                </tr>))}
                        </tbody>
                    </table>
                </div>)}

            <dialog ref={dialogRef} className="admin-confirm-dialog" onCancel={(e) => { e.preventDefault(); if (!deleting) setDeleteTarget(null); }}>
                {deleteTarget && (<>
                    <div className="admin-confirm-icon"><LuTriangleAlert /></div>
                    <h2>Delete Experience?</h2>
                    <p>Remove <strong>{deleteTarget.role}</strong> at <strong>{deleteTarget.organization}</strong>? This action cannot be undone.</p>
                    <div className="admin-confirm-actions">
                        <button type="button" className="admin-form-cancel" disabled={deleting} onClick={() => setDeleteTarget(null)}>Cancel</button>
                        <button type="button" className="admin-submit" style={{ width: "auto", marginTop: 0, padding: "12px 24px" }} disabled={deleting} onClick={confirmDelete}>
                            {deleting ? "Deleting..." : "Delete"}
                        </button>
                    </div>
                </>)}
            </dialog>
        </section>);
}
