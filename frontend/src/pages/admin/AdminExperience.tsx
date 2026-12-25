import { useEffect, useState } from "react";
import type { FormEvent } from "react";
import { LuBriefcase, LuPlus, LuPencil, LuTrash2, LuArrowLeft, LuSave, LuTriangleAlert } from "react-icons/lu";
import type { CreateExperienceInput, Experience } from "../../types/api";
import { getExperiences } from "../../services/portfolio.api";
import { createExperience, updateExperience, deleteExperience } from "../../services/admin.api";
import { formatCertificateDate } from "../../utils/certificate-date";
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
                setSuccess("Experience updated.");
            } else {
                await createExperience(payload);
                setSuccess("Experience added.");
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
            <section className="admin-projects">
                <div className="admin-projects-header">
                    <div>
                        <button type="button" className="admin-button" onClick={() => setMode("list")}><LuArrowLeft />Back</button>
                        <h2>{mode === "edit" ? "Edit Experience" : "Add Experience"}</h2>
                    </div>
                </div>

                {error && (<p className="admin-message admin-error" role="alert">{error}</p>)}

                <form className="admin-form" onSubmit={handleSubmit}>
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
                            Type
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
                            <input type="date" value={form.startDate} onChange={(e) => updateField("startDate", e.target.value)} required />
                        </label>

                        <label className="admin-form-field">
                            End Date (Optional)
                            <input type="date" value={form.endDate} min={form.startDate || undefined} disabled={form.isCurrent} onChange={(e) => updateField("endDate", e.target.value)} />
                        </label>

                        <label className="admin-form-checkbox">
                            <input type="checkbox" checked={form.isCurrent} onChange={(e) => { updateField("isCurrent", e.target.checked); if (e.target.checked) updateField("endDate", ""); }} />
                            Currently working here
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
                            <textarea rows={4} value={form.description} onChange={(e) => updateField("description", e.target.value)} />
                        </label>
                    </div>

                    <div className="admin-form-actions">
                        <button type="submit" className="admin-button admin-button--primary" disabled={saving}>
                            <LuSave />{saving ? "Saving..." : mode === "edit" ? "Save Changes" : "Create Experience"}
                        </button>
                    </div>
                </form>
            </section>);
    }

    return (
        <section className="admin-projects">
            <div className="admin-projects-header">
                <div>
                    <h2><LuBriefcase /> Experience</h2>
                    <p>Manage your career and internship timeline.</p>
                </div>
                <button type="button" className="admin-button admin-button--primary" onClick={openCreate}><LuPlus />Add Experience</button>
            </div>

            {success && (<p className="admin-message" role="status">{success}</p>)}
            {error && (<p className="admin-message admin-error" role="alert">{error}</p>)}

            {loading ? (
                <p className="admin-message" role="status">Loading experiences...</p>
            ) : experiences.length === 0 ? (
                <p className="admin-message">No experiences added yet.</p>
            ) : (
                <div className="admin-table-wrapper">
                    <table className="admin-table">
                        <thead>
                            <tr>
                                <th>Role</th>
                                <th>Organization</th>
                                <th>Type</th>
                                <th>Dates</th>
                                <th>Order</th>
                                <th>Actions</th>
                            </tr>
                        </thead>
                        <tbody>
                            {experiences.map((item) => (
                                <tr key={item.id}>
                                    <td><strong>{item.role}</strong></td>
                                    <td>{item.organization}</td>
                                    <td>{item.experienceType}</td>
                                    <td>
                                        {formatCertificateDate(item.startDate, "month")} –{" "}
                                        {item.isCurrent ? "Present" : item.endDate ? formatCertificateDate(item.endDate, "month") : "—"}
                                    </td>
                                    <td>{item.displayOrder}</td>
                                    <td>
                                        <div className="admin-table-actions">
                                            <button type="button" className="admin-icon-button" aria-label={`Edit ${item.role}`} onClick={() => openEdit(item)}><LuPencil /></button>
                                            <button type="button" className="admin-icon-button is-danger" aria-label={`Delete ${item.role}`} onClick={() => setDeleteTarget(item)}><LuTrash2 /></button>
                                        </div>
                                    </td>
                                </tr>))}
                        </tbody>
                    </table>
                </div>)}

            {deleteTarget && (
                <div className="admin-confirm-overlay" role="dialog" aria-modal="true" aria-label="Confirm delete experience">
                    <div className="admin-confirm-card">
                        <LuTriangleAlert />
                        <h3>Delete Experience?</h3>
                        <p>Remove <strong>{deleteTarget.role}</strong> at {deleteTarget.organization}?</p>
                        <div className="admin-confirm-actions">
                            <button type="button" className="admin-button" disabled={deleting} onClick={() => setDeleteTarget(null)}>Cancel</button>
                            <button type="button" className="admin-button admin-button--danger" disabled={deleting} onClick={confirmDelete}>{deleting ? "Deleting..." : "Delete"}</button>
                        </div>
                    </div>
                </div>)}
        </section>);
}
