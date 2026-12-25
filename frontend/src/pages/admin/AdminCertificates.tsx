import { useEffect, useRef, useState } from "react";
import type { FormEvent } from "react";
import { LuAward, LuPlus, LuSearch, LuPencil, LuTrash2, LuArrowLeft, LuSave, LuImagePlus, LuTriangleAlert } from "react-icons/lu";

import type { Certificate, CreateCertificateInput, DatePrecision } from "../../types/api";
import { formatCertificateDate, normalizeIssueDate, toInputIssueDate } from "../../utils/certificate-date";
import { getCertificates } from "../../services/portfolio.api";
import { createCertificate, updateCertificate, deleteCertificate, uploadCertificateImage } from "../../services/admin.api";

import "../../styles/admin-projects.css";
import "../../styles/admin-project-form.css";
import "../../styles/admin-confirm.css";

interface CertificateForm {
    title: string;
    issuer: string;
    issueDate: string;
    issueDatePrecision: DatePrecision;
    expiryDate: string;
    credentialId: string;
    credentialUrl: string;
    description: string;
    featured: boolean;
    displayOrder: number;
}

const emptyForm: CertificateForm = {
    title: "",
    issuer: "",
    issueDate: "",
    issueDatePrecision: "day",
    expiryDate: "",
    credentialId: "",
    credentialUrl: "",
    description: "",
    featured: false,
    displayOrder: 0,
};

export default function AdminCertificates() {
    const [certificates, setCertificates] =
        useState<Certificate[]>([]);

    const [search, setSearch] = useState("");
    const [loading, setLoading] = useState(true);
    const [loadError, setLoadError] = useState("");
    const [retry, setRetry] = useState(0);

    const [formOpen, setFormOpen] = useState(false);

    const [editing, setEditing] =
        useState<Certificate | null>(null);

    const [form, setForm] =
        useState<CertificateForm>(emptyForm);

    const [image, setImage] =
        useState<File | null>(null);

    const [savedId, setSavedId] =
        useState<number | null>(null);

    const [saving, setSaving] = useState(false);
    const [error, setError] = useState("");

    const [deleteTarget, setDeleteTarget] =
        useState<Certificate | null>(null);

    const [deleting, setDeleting] = useState(false);
    const [deleteError, setDeleteError] = useState("");

    const dialogRef = useRef<HTMLDialogElement>(null);

    useEffect(() => {
        if (formOpen) return;

        let active = true;

        setLoading(true);
        setLoadError("");

        async function loadCertificates() {
            try {
                const response = await getCertificates();

                if (active) {
                    setCertificates(response.certificates);
                }
            } catch (err) {
                console.error(err);

                if (active) {
                    setLoadError("Unable to load certificates.");
                }
            } finally {
                if (active) {
                    setLoading(false);
                }
            }
        }

        loadCertificates();

        return () => {
            active = false;
        };
    }, [retry, formOpen]);

    const filteredCertificates = certificates.filter(
        (certificate) => {
            const query = search.trim().toLowerCase();

            return [

                certificate.title,
                certificate.issuer,
                certificate.description,
                certificate.credentialId,

            ].some(
                (value) =>
                    value?.toLowerCase().includes(query));
        });

    function updateField<K extends keyof CertificateForm>(
        field: K,
        value: CertificateForm[K]
    ) {
        setForm((previous) => ({
            ...previous,
            [field]: value,
        }));
    }

    function openCreateForm() {
        setEditing(null);
        setForm({ ...emptyForm });
        setImage(null);
        setSavedId(null);
        setError("");

        setFormOpen(true);
    }

    function openEditForm(certificate: Certificate) {
        setEditing(certificate);

        setForm({
            title: certificate.title,
            issuer: certificate.issuer,

            issueDate: toInputIssueDate(certificate.issueDate, certificate.issueDatePrecision ?? "day"),

            issueDatePrecision: certificate.issueDatePrecision ?? "day",

            expiryDate:
                certificate.expiryDate?.slice(0, 10) ?? "",

            credentialId:
                certificate.credentialId ?? "",

            credentialUrl:
                certificate.credentialUrl ?? "",

            description:
                certificate.description ?? "",

            featured: certificate.featured,

            displayOrder: certificate.displayOrder,
        });

        setImage(null);
        setSavedId(null);
        setError("");

        setFormOpen(true);
    }

    async function handleSave(event: FormEvent<HTMLFormElement>) {
        event.preventDefault();

        if (saving) return;

        setSaving(true);
        setError("");

        let certificateId = savedId;

        try {
            if (certificateId === null) {
                const input: CreateCertificateInput = {
                    title: form.title.trim(),
                    issuer: form.issuer.trim(),

                    issueDate: normalizeIssueDate(form.issueDate, form.issueDatePrecision),

                    issueDatePrecision: form.issueDatePrecision,

                    expiryDate: form.expiryDate || null,

                    credentialId:
                        form.credentialId.trim() || null,

                    credentialUrl:
                        form.credentialUrl.trim() || null,

                    description:
                        form.description.trim() || null,

                    featured: form.featured,

                    displayOrder: form.displayOrder,
                };

                const response = editing

                    ? await updateCertificate(
                        editing.id,
                        input
                    )

                    : await createCertificate(input);

                certificateId = response.certificate.id;

                setSavedId(certificateId);
            }

            if (image) {
                await uploadCertificateImage(
                    certificateId,
                    image);
            }

            setFormOpen(false);
            setSearch("");

            setRetry(
                (previous) => previous + 1);
        } catch (err) {
            console.error(err);

            const message =
                err instanceof Error ? err.message : "Unable to save certificate.";

            setError(
                certificateId !== null ? `Certificate saved, but image upload failed. ${message}` : message);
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
            await deleteCertificate(deleteTarget.id);

            dialogRef.current?.close();

            setDeleteTarget(null);

            setRetry(
                (previous) => previous + 1);
        } catch (err) {
            console.error(err);

            setDeleteError(err instanceof Error ? err.message : "Unable to delete certificate.");
        } finally {
            setDeleting(false);
        }
    }

    if (formOpen) {
        return (
            <section className="admin-project-form-page">
                <button
                    type="button"
                    className="admin-form-back"
                    disabled={saving}
                    onClick={() => setFormOpen(false)}>

                    <LuArrowLeft />

                    Back to Certificates
                </button>

                <div className="admin-projects-heading">
                    <h1>
                        {editing ? "Edit" : "Add"}{" "}

                        <span>Certificate</span>
                    </h1>
                </div>

                <form className="admin-project-form" onSubmit={handleSave}>

                    <fieldset disabled={saving || savedId !== null}>
                        <div className="admin-form-section">
                            <h2>Certificate Information</h2>

                            <div className="admin-form-grid">
                                <label className="admin-form-field">
                                    Certificate Title

                                    <input type="text" value={form.title} placeholder="Certificate name" onChange={(event) =>
                                            updateField("title", event.target.value)
                                        }
                                        required />
                                </label>

                                <label className="admin-form-field">
                                    Issuing Organization

                                    <input type="text" value={form.issuer} placeholder="Google, AWS, Microsoft..." onChange={(event) =>
                                            updateField("issuer", event.target.value)
                                        }
                                        required />
                                </label>

                                <label className="admin-form-field">
                                    Date Precision
                                    <select
                                        value={form.issueDatePrecision}
                                        onChange={(event) => {
                                            const nextPrecision = event.target.value as DatePrecision;
                                            const canonical = normalizeIssueDate(form.issueDate, form.issueDatePrecision);
                                            updateField("issueDatePrecision", nextPrecision);
                                            updateField("issueDate", canonical ? toInputIssueDate(canonical, nextPrecision) : "");
                                        }}>
                                        <option value="day">Full date</option>
                                        <option value="month">Month and year</option>
                                        <option value="year">Year only</option>
                                    </select>
                                </label>

                                <label className="admin-form-field">
                                    Issue Date
                                    {form.issueDatePrecision === "year" ? (
                                        <input type="number" min={1900} max={2100} step={1} placeholder="YYYY" value={form.issueDate} onChange={(event) => updateField("issueDate", event.target.value)} required />
                                    ) : form.issueDatePrecision === "month" ? (
                                        <input type="month" value={form.issueDate} onChange={(event) => updateField("issueDate", event.target.value)} required />
                                    ) : (
                                        <input type="date" value={form.issueDate} onChange={(event) => updateField("issueDate", event.target.value)} required />)}
                                </label>

                                <label className="admin-form-field">
                                    Expiry Date (Optional)

                                    <input type="date" value={form.expiryDate} min={normalizeIssueDate(form.issueDate, form.issueDatePrecision) || undefined} onChange={(event) =>
                                            updateField("expiryDate", event.target.value)
                                        } />
                                </label>

                                <label className="admin-form-field admin-form-field--full">
                                    Description

                                    <textarea rows={5} value={form.description} onChange={(event) =>
                                            updateField("description", event.target.value)
                                        } />
                                </label>
                            </div>
                        </div>

                        <div className="admin-form-section">
                            <h2>Credential Verification</h2>

                            <div className="admin-form-grid">
                                <label className="admin-form-field">
                                    Credential ID

                                    <input type="text" value={form.credentialId} onChange={(event) =>
                                            updateField("credentialId", event.target.value)
                                        } />
                                </label>

                                <label className="admin-form-field">
                                    Verification URL

                                    <input
                                        type="url"
                                        value={form.credentialUrl}
                                        placeholder="https://..."
                                        onChange={(event) =>
                                            updateField("credentialUrl", event.target.value)
                                        } />
                                </label>
                            </div>
                        </div>

                        <div className="admin-form-section">
                            <h2>Display Settings</h2>

                            <div className="admin-form-grid">
                                <label className="admin-form-checkbox">
                                    <input type="checkbox" checked={form.featured} onChange={(event) =>
                                            updateField("featured", event.target.checked)
                                        } />

                                    Featured Certificate
                                </label>

                                <label className="admin-form-field">
                                    Display Order

                                    <input type="number" min={0} step={1} value={form.displayOrder} onChange={(event) =>
                                            updateField("displayOrder", Number(event.target.value))
                                        }
                                        required />
                                </label>
                            </div>
                        </div>
                    </fieldset>

                    <div className="admin-form-section">
                        <h2>Certificate Image</h2>

                        {editing?.imageUrl && !image && (
                            <div className="admin-project-info">
                                <div className="admin-project-thumbnail">
                                    <img src={editing.imageUrl} alt="Current certificate" />
                                </div>

                                <span>Current image</span>
                            </div>)}

                        <label className="admin-image-upload">
                            <LuImagePlus />

                            <strong>{image ? image.name : "Choose Certificate Image"}</strong>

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

                            {savedId !== null ? "Finish Without Image" : "Cancel"}
                        </button>

                        <button type="submit" className="admin-action-button" disabled={saving}>

                            <LuSave />

                            {saving ? "Saving..." : savedId !== null
                                    ? "Retry Image Upload"
                                    : editing ? "Save Changes" : "Add Certificate"}
                        </button>
                    </div>
                </form>
            </section>);
    }

    return (
        <section className="admin-certificates">
            <div className="admin-projects-heading">
                <div>
                    <h1>
                        Manage <span>Certificates</span>
                    </h1>

                    <p>Manage your certifications and credentials.</p>
                </div>

                <button type="button" className="admin-action-button" onClick={openCreateForm}>

                    <LuPlus />

                    Add Certificate
                </button>
            </div>

            <div className="admin-project-toolbar">
                <div className="admin-project-search">
                    <LuSearch />

                    <input
                        type="search"
                        value={search}
                        aria-label="Search certificates"
                        placeholder="Search certificates..."
                        onChange={(event) => setSearch(event.target.value)} />
                </div>
            </div>

            {loading && (<p className="admin-project-state" role="status">Loading certificates...</p>)}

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
                filteredCertificates.length === 0 && (
                    <div className="admin-project-state">
                        <LuAward />

                        <h3>No certificates found</h3>
                    </div>)}

            {!loading &&
                !loadError &&
                filteredCertificates.length > 0 && (
                    <div className="admin-project-table-wrapper">
                        <table className="admin-project-table">
                            <thead>
                                <tr>
                                    <th>Certificate</th>
                                    <th>Issued</th>
                                    <th>Featured</th>
                                    <th>Actions</th>
                                </tr>
                            </thead>

                            <tbody>
                                {filteredCertificates.map(
                                    (certificate) => (
                                        <tr key={certificate.id}>
                                            <td>
                                                <div className="admin-project-info">
                                                    <div className="admin-project-thumbnail">
                                                        {certificate.imageUrl ? (
                                                            <img src={certificate.imageUrl} alt="" loading="lazy" />
                                                        ) : (
                                                            <LuAward />)}
                                                    </div>

                                                    <div className="admin-project-text">
                                                        <strong>{certificate.title}</strong>

                                                        <p>{certificate.issuer}</p>
                                                    </div>
                                                </div>
                                            </td>

                                            <td>{formatCertificateDate(certificate.issueDate, certificate.issueDatePrecision)}</td>

                                            <td>
                                                <span
                                                    className={`admin-project-status ${certificate.featured ? "is-featured" : ""}`}>

                                                    {certificate.featured ? "Yes" : "No"}
                                                </span>
                                            </td>

                                            <td>
                                                <div className="admin-project-heading-actions">
                                                    <button
                                                        type="button"
                                                        className="admin-action-button"
                                                        onClick={() => openEditForm(certificate)}>

                                                        <LuPencil />

                                                        Edit
                                                    </button>

                                                    <button
                                                        type="button"
                                                        className="admin-delete-trigger"
                                                        aria-label={`Delete ${certificate.title}`}
                                                        onClick={() => {
                                                            setDeleteError("");
                                                            setDeleteTarget(certificate);
                                                        }}>

                                                        <LuTrash2 />
                                                    </button>
                                                </div>
                                            </td>
                                        </tr>))}
                            </tbody>
                        </table>
                    </div>)}

            {deleteTarget && (
                <dialog
                    ref={dialogRef}
                    className="admin-confirm-dialog"
                    aria-labelledby="delete-certificate-title"
                    onCancel={(event) => {
                        event.preventDefault();
                        closeDeleteDialog();
                    }}>

                    <div className="admin-confirm-icon">
                        <LuTriangleAlert />
                    </div>

                    <h2 id="delete-certificate-title">Delete Certificate?</h2>

                    <p>

                        Permanently delete{" "}

                        <strong>{deleteTarget.title}</strong>?
                    </p>

                    <p>This action cannot be undone.</p>

                    {deleteError && (<p role="alert">{deleteError}</p>)}

                    <div className="admin-confirm-actions">
                        <button type="button" className="admin-form-cancel" disabled={deleting} onClick={closeDeleteDialog} autoFocus>

                            Cancel
                        </button>

                        <button type="button" className="admin-action-button" disabled={deleting} onClick={handleDelete}>

                            <LuTrash2 />

                            {deleting ? "Deleting..." : "Delete Certificate"}
                        </button>
                    </div>
                </dialog>)}
        </section>);
}
