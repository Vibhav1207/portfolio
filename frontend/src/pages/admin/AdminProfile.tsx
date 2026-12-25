import { useEffect, useRef, useState } from "react";
import type { FormEvent } from "react";
import { LuPlus, LuTrash2, LuSave, LuUpload, LuDownload, LuFileText, LuCheck } from "react-icons/lu";
import type { SocialLink, UpdateProfileInput, PortfolioProfile } from "../../types/api";
import { getProfile } from "../../services/portfolio.api";
import { updateProfile, uploadProfileResume } from "../../services/admin.api";
import "../../styles/admin-projects.css";
import "../../styles/admin-project-form.css";
import "../../styles/admin-confirm.css";
import "../../styles/admin-profile.css";

interface ProfileForm {
    fullName: string;
    headline: string;
    tagline: string;
    bio: string;
    location: string;
    email: string;
    availabilityStatus: string;
    resumeUrl: string;
    socialLinks: SocialLink[];
}

const emptyForm: ProfileForm = {
    fullName: "",
    headline: "",
    tagline: "",
    bio: "",
    location: "",
    email: "",
    availabilityStatus: "",
    resumeUrl: "",
    socialLinks: [],
};

const MAX_RESUME_SIZE = 5 * 1024 * 1024;

function toProfileForm(profile: PortfolioProfile): ProfileForm {
    return {
        fullName: profile.fullName,
        headline: profile.headline,
        tagline: profile.tagline ?? "",
        bio: profile.bio,
        location: profile.location ?? "",
        email: profile.email ?? "",
        availabilityStatus:
            profile.availabilityStatus ?? "",
        resumeUrl: profile.resumeUrl ?? "",
        socialLinks: [...profile.socialLinks].sort(
            (a, b) => a.displayOrder - b.displayOrder
        ),
    };
}

function safeResumeLink(value: string): string | null {
    if (!value) return null;

    try {
        const url = new URL(
            value,
            window.location.origin);

        return ["http:", "https:"].includes(url.protocol) ? url.href : null;
    } catch {
        return null;
    }
}

export default function AdminProfile() {
    const [form, setForm] =
        useState<ProfileForm>(emptyForm);

    const [loading, setLoading] = useState(true);

    const [loadError, setLoadError] = useState("");

    const [retry, setRetry] = useState(0);

    const [saving, setSaving] = useState(false);

    const [success, setSuccess] = useState("");

    const [error, setError] = useState("");

    const [resumeFile, setResumeFile] =
        useState<File | null>(null);

    const [savedResumeUrl, setSavedResumeUrl] =
        useState("");

    const [uploadingResume, setUploadingResume] =
        useState(false);

    const [resumeError, setResumeError] =
        useState("");

    const [resumeSuccess, setResumeSuccess] =
        useState("");

    const resumeInputRef =
        useRef<HTMLInputElement>(null);

    const busy = saving || uploadingResume;

    const currentResumeLink =
        safeResumeLink(savedResumeUrl);

    useEffect(() => {
        let active = true;

        async function loadProfile() {
            setLoading(true);
            setLoadError("");

            try {
                const response = await getProfile();

                if (active) {
                    setForm(toProfileForm(response.profile));

                    setSavedResumeUrl(response.profile.resumeUrl ?? "");
                }
            } catch (err) {
                if (active) {
                    setLoadError(err instanceof Error ? err.message : "Unable to load profile.");
                }
            } finally {
                if (active) {
                    setLoading(false);
                }
            }
        }

        void loadProfile();

        return () => {
            active = false;
        };
    }, [retry]);

    function updateField<K extends keyof ProfileForm>(
        field: K,
        value: ProfileForm[K]
    ) {
        setForm((previous) => ({
            ...previous,
            [field]: value,
        }));

        setSuccess("");
    }

    function addSocialLink() {
        setForm((previous) => ({
            ...previous,

            socialLinks: [

                ...previous.socialLinks,

                {
                    platform: "",
                    label: "",
                    url: "",
                    displayOrder:
                        Math.max(
                            -1,
                            ...previous.socialLinks.map(
                                (item) => item.displayOrder
                            )
                        ) + 1,
                },

            ],
        }));

        setSuccess("");
    }

    function updateSocialLink<K extends keyof SocialLink>(
        index: number,
        field: K,
        value: SocialLink[K]
    ) {
        setForm((previous) => ({
            ...previous,

            socialLinks: previous.socialLinks.map(
                (link, currentIndex) =>
                    currentIndex === index
                        ? { ...link, [field]: value }
                        : link
            ),
        }));

        setSuccess("");
    }

    function removeSocialLink(index: number) {
        setForm((previous) => ({
            ...previous,

            socialLinks: previous.socialLinks.filter(
                (_, currentIndex) =>
                    currentIndex !== index
            ),
        }));

        setSuccess("");
    }

    function selectResume(file: File | null) {
        setResumeError("");
        setResumeSuccess("");
        setResumeFile(null);

        if (!file) {
            if (resumeInputRef.current) {
                resumeInputRef.current.value = "";
            }
            return;
        }

        if (
            !file.name.toLowerCase().endsWith(".pdf") ||
            (file.type && file.type !== "application/pdf")
        ) {
            setResumeError("Please select a PDF file.");

            if (resumeInputRef.current) {
                resumeInputRef.current.value = "";
            }

            return;
        }

        if (file.size > MAX_RESUME_SIZE) {
            setResumeError("Resume must be smaller than or equal to 5 MB.");

            if (resumeInputRef.current) {
                resumeInputRef.current.value = "";
            }

            return;
        }

        setResumeFile(file);
    }

    async function handleResumeUpload() {
        if (!resumeFile || busy) return;

        setUploadingResume(true);
        setResumeError("");
        setResumeSuccess("");

        try {
            const response =
                await uploadProfileResume(resumeFile);

            setSavedResumeUrl(response.resumeUrl);

            setForm((previous) => ({
                ...previous,
                resumeUrl: response.resumeUrl,
            }));

            setResumeFile(null);

            if (resumeInputRef.current) {
                resumeInputRef.current.value = "";
            }

            setResumeSuccess("Resume uploaded and published successfully.");
        } catch (err) {
            setResumeError(err instanceof Error ? err.message : "Unable to upload resume.");
        } finally {
            setUploadingResume(false);
        }
    }

    async function handleSave(event: FormEvent<HTMLFormElement>) {
        event.preventDefault();

        if (busy) return;

        setSaving(true);
        setSuccess("");
        setError("");

        try {
            const input: UpdateProfileInput = {
                fullName: form.fullName.trim(),
                headline: form.headline.trim(),
                tagline: form.tagline.trim() || null,
                bio: form.bio.trim(),
                location: form.location.trim() || null,
                email: form.email.trim() || null,

                availabilityStatus:
                    form.availabilityStatus.trim() || null,

                socialLinks: form.socialLinks.map(
                    (link) => ({
                        platform:
                            link.platform.trim().toLowerCase(),
                        label: link.label.trim(),
                        url: link.url.trim(),
                        displayOrder: link.displayOrder,
                        icon: link.icon ?? null,
                    })
                ),
            };

            const nextResumeUrl = form.resumeUrl.trim();

            if (nextResumeUrl !== savedResumeUrl) {
                if (nextResumeUrl) {
                    let validUrl = false;

                    try {
                        const url = new URL(nextResumeUrl);

                        validUrl = [
                            "http:",
                            "https:",
                        ].includes(url.protocol);
                    } catch {
                        validUrl = false;
                    }

                    if (!validUrl) {
                        throw new Error(
                            "Enter a valid HTTP or HTTPS resume URL, or upload a PDF.");
                    }
                }

                input.resumeUrl =
                    nextResumeUrl || null;
            }

            const response = await updateProfile(input);

            setForm(toProfileForm(response.profile));

            setSavedResumeUrl(response.profile.resumeUrl ?? "");

            setSuccess("Profile successfully updated.");
        } catch (err) {
            setError(err instanceof Error ? err.message : "Unable to save profile.");
        } finally {
            setSaving(false);
        }
    }

    return (
        <section className="admin-profile">
            <div className="admin-projects-heading">
                <div>
                    <h1>
                        Manage <span>Profile</span>
                    </h1>

                    <p>
                        Manage your personal information,
                        resume and social links.
                    </p>
                </div>
            </div>

            {loading && (<p className="admin-project-state" role="status">Loading profile...</p>)}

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

            {!loading && !loadError && (
                <form className="admin-project-form" onSubmit={handleSave}>

                    <fieldset disabled={busy}>
                        <div className="admin-form-section">
                            <h2>Personal Information</h2>

                            <div className="admin-form-grid">
                                <label className="admin-form-field">
                                    Full Name

                                    <input type="text" value={form.fullName} required onChange={(event) =>
                                            updateField("fullName", event.target.value)
                                        } />
                                </label>

                                <label className="admin-form-field">
                                    Professional Headline

                                    <input type="text" value={form.headline} placeholder="Frontend Developer" required onChange={(event) =>
                                            updateField("headline", event.target.value)
                                        } />
                                </label>

                                <label className="admin-form-field admin-form-field--full">
                                    Hero Tagline

                                    <textarea rows={3} value={form.tagline} onChange={(event) =>
                                            updateField("tagline", event.target.value)
                                        } />
                                </label>

                                <label className="admin-form-field admin-form-field--full">
                                    About Me / Bio

                                    <textarea rows={6} value={form.bio} required onChange={(event) =>
                                            updateField("bio", event.target.value)
                                        } />
                                </label>
                            </div>
                        </div>

                        <div className="admin-form-section">
                            <h2>Contact Information</h2>

                            <div className="admin-form-grid">
                                <label className="admin-form-field">
                                    Location

                                    <input type="text" value={form.location} placeholder="Pune, India" onChange={(event) =>
                                            updateField("location", event.target.value)
                                        } />
                                </label>

                                <label className="admin-form-field">
                                    Public Email

                                    <input type="email" value={form.email} placeholder="you@example.com" onChange={(event) =>
                                            updateField("email", event.target.value)
                                        } />
                                </label>

                                <label className="admin-form-field admin-form-field--full">
                                    Availability Status

                                    <input type="text" value={form.availabilityStatus} placeholder="Open to opportunities" onChange={(event) =>
                                            updateField("availabilityStatus", event.target.value)
                                        } />
                                </label>
                            </div>
                        </div>

                        <div className="admin-form-section">
                            <h2>Resume / CV</h2>

                            {currentResumeLink && (
                                <div className="admin-resume-current">
                                    <LuFileText />

                                    <div>
                                        <strong>Current Resume</strong>

                                        <span>Published on portfolio</span>
                                    </div>

                                    <a href={currentResumeLink} className="admin-resume-download" target="_blank" rel="noopener noreferrer" download>

                                        <LuDownload />
                                        Download
                                    </a>
                                </div>)}

                            <label className="admin-image-upload">
                                <LuFileText />

                                <strong>
                                    {resumeFile ? resumeFile.name : currentResumeLink
                                            ? "Choose Replacement PDF"
                                            : "Choose Resume PDF"}
                                </strong>

                                <span>
                                    {resumeFile
                                        ? `${(
                                            resumeFile.size /
                                            (1024 * 1024)
                                        ).toFixed(2)} MB`
                                        : "PDF only · Maximum 5 MB"}
                                </span>

                                <input ref={resumeInputRef} type="file" accept=".pdf,application/pdf" onChange={(event) =>
                                        selectResume(event.target.files?.[0] || null)
                                    } />
                            </label>

                            <div className="admin-resume-actions">
                                <button type="button" className="admin-action-button" disabled={!resumeFile || busy} onClick={handleResumeUpload}>

                                    <LuUpload />

                                    {uploadingResume ? "Uploading..." : currentResumeLink
                                            ? "Replace Resume"
                                            : "Upload Resume"}
                                </button>

                                {resumeFile && (
                                    <button
                                        type="button"
                                        className="admin-form-cancel"
                                        disabled={busy}
                                        onClick={() => selectResume(null)}>
                                        Cancel Selection
                                    </button>)}
                            </div>

                            {resumeSuccess && (
                                <p className="admin-resume-success" role="status">

                                    <LuCheck />
                                    {resumeSuccess}
                                </p>)}

                            {resumeError && (
                                <p className="admin-form-error" role="alert">

                                    {resumeError}
                                </p>)}

                            <div className="admin-resume-divider" />

                            <label className="admin-form-field">
                                Public Resume URL

                                <input
                                    type="text"
                                    value={form.resumeUrl}
                                    placeholder="https://example.com/resume.pdf"
                                    onChange={(event) =>
                                        updateField("resumeUrl", event.target.value)
                                    } />
                            </label>

                            <p className="admin-resume-hint">
                                Upload a PDF to publish it immediately,
                                or enter an external resume link and
                                save the profile.
                            </p>
                        </div>

                        <div className="admin-form-section">
                            <div className="admin-project-toolbar">
                                <h2>Social Links</h2>

                                <button type="button" className="admin-action-button" onClick={addSocialLink}>
                                    <LuPlus />
                                    Add Link
                                </button>
                            </div>

                            {form.socialLinks.length === 0 && (<p>No social links added yet.</p>)}

                            {form.socialLinks.map((link, index) => (
                                <div className="admin-form-section" key={index}>

                                    <div className="admin-project-toolbar">
                                        <strong>Social Link {index + 1}</strong>

                                        <button
                                            type="button"
                                            className="admin-delete-trigger"
                                            aria-label={`Remove social link ${index + 1}`}
                                            onClick={() => removeSocialLink(index)}>
                                            <LuTrash2 />
                                        </button>
                                    </div>

                                    <div className="admin-form-grid">
                                        <label className="admin-form-field">
                                            Platform

                                            <input type="text" list="social-platforms" value={link.platform} placeholder="github" required onChange={(event) =>
                                                    updateSocialLink(index, "platform", event.target.value)
                                                } />
                                        </label>

                                        <label className="admin-form-field">
                                            Display Label

                                            <input type="text" value={link.label} placeholder="GitHub" required onChange={(event) =>
                                                    updateSocialLink(index, "label", event.target.value)
                                                } />
                                        </label>

                                        <label className="admin-form-field">
                                            Profile URL

                                            <input
                                                type="url"
                                                value={link.url}
                                                placeholder="https://github.com/..."
                                                required
                                                onChange={(event) =>
                                                    updateSocialLink(index, "url", event.target.value)
                                                } />
                                        </label>

                                        <label className="admin-form-field">
                                            Display Order

                                            <input type="number" min={0} step={1} value={link.displayOrder} required onChange={(event) =>
                                                    updateSocialLink(index, "displayOrder", Number(event.target.value))
                                                } />
                                        </label>
                                    </div>
                                </div>
                            ))}

                            <datalist id="social-platforms">
                                <option value="github" />
                                <option value="linkedin" />
                                <option value="instagram" />
                                <option value="youtube" />
                                <option value="x" />
                                <option value="discord" />
                            </datalist>
                        </div>
                    </fieldset>

                    {success && (<div className="admin-session-card" role="status">{success}</div>)}

                    {error && (<p className="admin-form-error" role="alert">{error}</p>)}

                    <div className="admin-form-actions">
                        <button type="submit" className="admin-action-button" disabled={busy}>

                            <LuSave />

                            {saving ? "Saving..." : "Save Profile"}
                        </button>
                    </div>
                </form>)}
        </section>);
}
