import { useEffect, useRef, useState } from "react";
import { LuInbox, LuMail, LuCheck, LuTrash2, LuRefreshCw, LuChevronLeft, LuChevronRight, LuTriangleAlert, LuReply } from "react-icons/lu";

import { getAdminContacts, updateContactStatus, deleteContact } from "../../services/admin.api";
import type { ContactMessage, ContactStatus, Pagination } from "../../types/api";
import "../../styles/admin-projects.css";
import "../../styles/admin-project-form.css";
import "../../styles/admin-confirm.css";
import "../../styles/admin-comments.css";
import "../../styles/admin-inbox.css";

type InboxFilter = "all" | ContactStatus;

const filters: InboxFilter[] = [
    "all",
    "unread",
    "read",
    "replied",
    "archived",
];

const statuses: ContactStatus[] = [
    "unread",
    "read",
    "replied",
    "archived",
];

const PAGE_SIZE = 10;

export default function AdminInbox() {
    const [messages, setMessages] =
        useState<ContactMessage[]>([]);

    const [filter, setFilter] =
        useState<InboxFilter>("all");

    const [page, setPage] = useState(1);

    const [pagination, setPagination] =
        useState<Pagination | null>(null);

    const [loading, setLoading] = useState(true);

    const [busyId, setBusyId] =
        useState<number | null>(null);

    const [error, setError] = useState("");
    const [actionError, setActionError] = useState("");
    const [notice, setNotice] = useState("");
    const [retry, setRetry] = useState(0);

    const [deleteTarget, setDeleteTarget] =
        useState<ContactMessage | null>(null);

    const [deleteError, setDeleteError] = useState("");

    const dialogRef = useRef<HTMLDialogElement>(null);

    const busy = busyId !== null;

    useEffect(() => {
        let cancelled = false;

        async function loadMessages() {
            setLoading(true);
            setError("");

            try {
                const response = await getAdminContacts({
                    status: filter === "all" ? undefined : filter,
                    page,
                    limit: PAGE_SIZE,
                });

                if (cancelled) return;

                const lastPage = Math.max(
                    1,
                    response.pagination.totalPages);

                if (page > lastPage) {
                    setPage(lastPage);
                    return;
                }

                setMessages(response.messages);
                setPagination(response.pagination);
            } catch (err) {
                if (!cancelled) {
                    setError(err instanceof Error ? err.message : "Unable to load messages.");
                }
            } finally {
                if (!cancelled) {
                    setLoading(false);
                }
            }
        }

        void loadMessages();

        return () => {
            cancelled = true;
        };
    }, [filter, page, retry]);

    useEffect(() => {
        const dialog = dialogRef.current;

        if (deleteTarget && dialog && !dialog.open) {
            dialog.showModal();
        }
    }, [deleteTarget]);

    function refreshMessages() {
        setLoading(true);
        setRetry((previous) => previous + 1);
    }

    function changeFilter(value: InboxFilter) {
        if (busy || value === filter) return;

        setLoading(true);
        setFilter(value);
        setPage(1);
        setNotice("");
        setActionError("");
    }

    function changePage(nextPage: number) {
        setLoading(true);
        setPage(nextPage);
    }

    async function changeStatus(message: ContactMessage, status: ContactStatus) {
        if (
            busy ||
            loading ||
            message.status === status
        ) return;

        setBusyId(message.id);
        setActionError("");
        setNotice("");

        try {
            await updateContactStatus(
                message.id,
                status);

            setNotice(`Message marked as ${status}.`);

            refreshMessages();
        } catch (err) {
            setActionError(err instanceof Error ? err.message : "Unable to update message status.");
        } finally {
            setBusyId(null);
        }
    }

    function closeDeleteDialog() {
        if (busy) return;

        dialogRef.current?.close();
        setDeleteTarget(null);
        setDeleteError("");
    }

    async function handleDelete() {
        if (!deleteTarget || busy) return;

        setBusyId(deleteTarget.id);
        setDeleteError("");
        setNotice("");

        try {
            await deleteContact(deleteTarget.id);

            dialogRef.current?.close();

            setDeleteTarget(null);

            setNotice("Message deleted successfully.");

            refreshMessages();
        } catch (err) {
            setDeleteError(err instanceof Error ? err.message : "Unable to delete message.");
        } finally {
            setBusyId(null);
        }
    }

    function replyUrl(message: ContactMessage) {
        const recipient =
            encodeURIComponent(message.email);

        const subject =
            encodeURIComponent(`Re: ${message.subject}`);

        return `mailto:${recipient}?subject=${subject}`;
    }

    return (
        <section className="admin-comments admin-inbox">
            <div className="admin-projects-heading">
                <div>
                    <h1>
                        Contact <span>Inbox</span>
                    </h1>

                    <p>Manage messages from your portfolio visitors.</p>
                </div>

                <button type="button" className="admin-action-button" disabled={loading || busy} onClick={refreshMessages}>
                    <LuRefreshCw />
                    Refresh
                </button>
            </div>

            <div className="admin-comment-toolbar">
                <div className="admin-comment-filters" role="group" aria-label="Filter messages">

                    {filters.map((item) => (
                        <button
                            key={item}
                            type="button"
                            disabled={busy}
                            aria-pressed={filter === item}
                            className={
                                filter === item ? "is-active" : ""}
                            onClick={() => changeFilter(item)}>

                            {item.charAt(0).toUpperCase() +
                                item.slice(1)}
                        </button>
                    ))}
                </div>

                {!loading && !error && pagination && (
                    <span className="admin-comment-count">
                        {pagination.total}{" "}
                        {pagination.total === 1 ? "message" : "messages"}
                    </span>)}
            </div>

            {notice && (
                <p className="admin-comment-success" role="status">
                    <LuCheck />
                    {notice}
                </p>)}

            {actionError && (<p className="admin-form-error" role="alert">{actionError}</p>)}

            {loading && (<p className="admin-project-state" role="status">Loading messages...</p>)}

            {!loading && error && (
                <div className="admin-project-state">
                    <p role="alert">{error}</p>

                    <button type="button" className="admin-action-button" onClick={refreshMessages}>Retry</button>
                </div>)}

            {!loading &&
                !error &&
                messages.length === 0 && (
                    <div className="admin-project-state">
                        <LuInbox />

                        <h3>No messages found</h3>

                        <p>{filter === "unread" ? "You're all caught up!" : "No messages match this filter."}</p>
                    </div>)}

            {!loading && !error && (
                <div className="admin-comment-list">
                    {messages.map((message) => (
                        <article className={`admin-comment-card admin-inbox-card ${message.status === "unread" ? "is-unread" : ""}`} key={message.id}>

                            <div className="admin-comment-header">
                                <div className="admin-comment-author">
                                    <div className="admin-comment-avatar" aria-hidden="true">

                                        {message.name
                                            .charAt(0)
                                            .toUpperCase()}
                                    </div>

                                    <div>
                                        <h3>{message.name}</h3>

                                        <p className="admin-inbox-email">
                                            <LuMail />

                                            {message.email}
                                        </p>

                                        <time dateTime={message.createdAt}>
                                            {new Date(
                                                message.createdAt
                                            ).toLocaleString("en-IN", {
                                                day: "numeric",
                                                month: "short",
                                                year: "numeric",
                                                hour: "numeric",
                                                minute: "2-digit",
                                            })}
                                        </time>
                                    </div>
                                </div>

                                <span className={`admin-inbox-status ${message.status}`}>{message.status}</span>
                            </div>

                            <div className="admin-inbox-body">
                                <h2>{message.subject}</h2>

                                {message.message != null ? (
                                    <p>{message.message}</p>
                                ) : (
                                    <p className="admin-inbox-unavailable">
                                        Message content is not available
                                        in the current API response.
                                    </p>)}
                            </div>

                            <div className="admin-comment-footer">
                                <label className="admin-inbox-status-control">
                                    Status

                                    <select value={message.status} disabled={busy} onChange={(event) =>
                                            changeStatus(message, event.target.value as ContactStatus)
                                        }>

                                        {statuses.map((status) => (
                                            <option key={status} value={status}>

                                                {status
                                                    .charAt(0)
                                                    .toUpperCase() +
                                                    status.slice(1)}
                                            </option>
                                        ))}
                                    </select>
                                </label>

                                <div className="admin-comment-actions">
                                    {message.status === "unread" && (
                                        <button type="button" className="comment-action" disabled={busy} onClick={() =>
                                                changeStatus(message, "read")
                                            }>
                                            <LuCheck />
                                            Mark as Read
                                        </button>)}

                                    <a href={replyUrl(message)} className="admin-inbox-reply">
                                        <LuReply />
                                        Reply via Email
                                    </a>

                                    <button
                                        type="button"
                                        className="admin-delete-trigger"
                                        disabled={busy}
                                        aria-label={`Delete message from ${message.name}`}
                                        onClick={() => {
                                            setDeleteError("");
                                            setDeleteTarget(message);
                                        }}>
                                        <LuTrash2 />
                                    </button>
                                </div>
                            </div>
                        </article>
                    ))}
                </div>)}

            {!loading &&
                !error &&
                pagination &&
                pagination.totalPages > 1 && (
                    <div className="admin-comments-pagination">
                        <button
                            type="button"
                            disabled={busy || page <= 1}
                            onClick={() => changePage(page - 1)}>

                            <LuChevronLeft />
                            Previous
                        </button>

                        <span>Page {page} of {pagination.totalPages}</span>

                        <button
                            type="button"
                            disabled={
                                busy ||
                                page >= pagination.totalPages
                            }
                            onClick={() => changePage(page + 1)}>

                            Next
                            <LuChevronRight />
                        </button>
                    </div>)}

            {deleteTarget && (
                <dialog
                    ref={dialogRef}
                    className="admin-confirm-dialog"
                    aria-labelledby="delete-message-title"
                    onCancel={(event) => {
                        event.preventDefault();
                        closeDeleteDialog();
                    }}>

                    <div className="admin-confirm-icon">
                        <LuTriangleAlert />
                    </div>

                    <h2 id="delete-message-title">Delete Message?</h2>

                    <p>

                        Permanently delete the message from{" "}

                        <strong>{deleteTarget.name}</strong>?
                    </p>

                    <p>This action cannot be undone.</p>

                    {deleteError && (<p role="alert">{deleteError}</p>)}

                    <div className="admin-confirm-actions">
                        <button type="button" className="admin-form-cancel" disabled={busy} autoFocus onClick={closeDeleteDialog}>Cancel</button>

                        <button type="button" className="admin-action-button" disabled={busy} onClick={handleDelete}>

                            <LuTrash2 />

                            {busy ? "Deleting..." : "Delete Message"}
                        </button>
                    </div>
                </dialog>)}
        </section>);
}
