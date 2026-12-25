import { useEffect, useRef, useState } from "react";
import { LuCheck, LuX, LuPin, LuPinOff, LuTrash2, LuHeart, LuMessageSquare, LuChevronLeft, LuChevronRight, LuRefreshCw, LuTriangleAlert } from "react-icons/lu";

import { getAdminComments, moderateComment, deleteComment } from "../../services/admin.api";
import type { CommentItem, CommentStatus, Pagination } from "../../types/api";
import "../../styles/admin-projects.css";
import "../../styles/admin-project-form.css";
import "../../styles/admin-confirm.css";
import "../../styles/admin-comments.css";

type CommentFilter = "all" | CommentStatus;

const filters: CommentFilter[] = [
    "all",
    "pending",
    "approved",
    "rejected",
];

const PAGE_SIZE = 10;

export default function AdminComments() {
    const [comments, setComments] = useState<CommentItem[]>([]);

    const [filter, setFilter] =
        useState<CommentFilter>("pending");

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
        useState<CommentItem | null>(null);

    const [deleteError, setDeleteError] = useState("");

    const dialogRef = useRef<HTMLDialogElement>(null);

    const busy = busyId !== null;

    useEffect(() => {
        let cancelled = false;

        async function loadComments() {
            setLoading(true);
            setError("");

            try {
                const response = await getAdminComments({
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

                setComments(response.comments);
                setPagination(response.pagination);
            } catch (err) {
                if (!cancelled) {
                    setError(err instanceof Error ? err.message : "Unable to load comments.");
                }
            } finally {
                if (!cancelled) {
                    setLoading(false);
                }
            }
        }

        void loadComments();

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

    function refreshComments() {
        setLoading(true);
        setRetry((previous) => previous + 1);
    }

    function changeFilter(value: CommentFilter) {
        if (busy || value === filter) return;

        setLoading(true);
        setFilter(value);
        setPage(1);
        setActionError("");
        setNotice("");
    }

    function changePage(nextPage: number) {
        setLoading(true);
        setPage(nextPage);
    }

    async function changeStatus(comment: CommentItem, status: CommentStatus) {
        if (busy || loading) return;

        setBusyId(comment.id);
        setActionError("");
        setNotice("");

        try {
            await moderateComment(
                comment.id,
                status === "approved" ? { status } : { status, isPinned: false });

            setNotice(
                status === "approved" ? "Comment approved successfully." : status === "rejected"
                        ? "Comment rejected successfully."
                        : "Comment moved to pending.");

            refreshComments();
        } catch (err) {
            setActionError(err instanceof Error ? err.message : "Unable to update comment.");
        } finally {
            setBusyId(null);
        }
    }

    async function togglePin(comment: CommentItem) {
        if (
            busy ||
            loading ||
            comment.status !== "approved"
        ) return;

        setBusyId(comment.id);
        setActionError("");
        setNotice("");

        try {
            await moderateComment(comment.id, {
                isPinned: !comment.isPinned,
            });

            setNotice(comment.isPinned ? "Comment unpinned." : "Comment pinned successfully.");

            refreshComments();
        } catch (err) {
            setActionError(err instanceof Error ? err.message : "Unable to update pinned status.");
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
            await deleteComment(deleteTarget.id);

            dialogRef.current?.close();

            setDeleteTarget(null);

            setNotice("Comment deleted successfully.");

            refreshComments();
        } catch (err) {
            setDeleteError(err instanceof Error ? err.message : "Unable to delete comment.");
        } finally {
            setBusyId(null);
        }
    }

    return (
        <section className="admin-comments">
            <div className="admin-projects-heading">
                <div>
                    <h1>
                        Manage <span>Comments</span>
                    </h1>

                    <p>Review and moderate visitor comments.</p>
                </div>

                <button type="button" className="admin-action-button" disabled={loading || busy} onClick={refreshComments}>
                    <LuRefreshCw />
                    Refresh
                </button>
            </div>

            <div className="admin-comment-toolbar">
                <div className="admin-comment-filters" role="group" aria-label="Filter comments">

                    {filters.map((item) => (
                        <button
                            key={item}
                            type="button"
                            aria-pressed={filter === item}
                            disabled={busy}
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
                        {pagination.total === 1 ? "comment" : "comments"}
                    </span>)}
            </div>

            {notice && (
                <p className="admin-comment-success" role="status">
                    <LuCheck />
                    {notice}
                </p>)}

            {actionError && (<p className="admin-form-error" role="alert">{actionError}</p>)}

            {loading && (<p className="admin-project-state" role="status">Loading comments...</p>)}

            {!loading && error && (
                <div className="admin-project-state">
                    <p role="alert">{error}</p>

                    <button type="button" className="admin-action-button" onClick={refreshComments}>Retry</button>
                </div>)}

            {!loading &&
                !error &&
                comments.length === 0 && (
                    <div className="admin-project-state">
                        <LuMessageSquare />

                        <h3>No comments found</h3>

                        <p>{filter === "pending" ? "You're all caught up!" : "No comments match this filter."}</p>
                    </div>)}

            {!loading && !error && (
                <div className="admin-comment-list">
                    {comments.map((comment) => (
                        <article className="admin-comment-card" key={comment.id}>

                            <div className="admin-comment-header">
                                <div className="admin-comment-author">
                                    <div className="admin-comment-avatar" aria-hidden="true">
                                        {comment.authorName
                                            .charAt(0)
                                            .toUpperCase()}
                                    </div>

                                    <div>
                                        <h3>{comment.authorName}</h3>

                                        {comment.authorRole && (<p>{comment.authorRole}</p>)}

                                        <time dateTime={comment.createdAt}>
                                            {new Date(
                                                comment.createdAt
                                            ).toLocaleDateString(
                                                "en-IN",
                                                {
                                                    day: "numeric",
                                                    month: "short",
                                                    year: "numeric",
                                                })}
                                        </time>
                                    </div>
                                </div>

                                <div className="admin-comment-badges">
                                    {comment.isPinned && (
                                        <span className="admin-comment-pinned">
                                            <LuPin />
                                            Pinned
                                        </span>)}

                                    <span className={`admin-comment-status ${comment.status || "unknown" }`}>{comment.status || "Unknown"}</span>
                                </div>
                            </div>

                            <p className="admin-comment-content">{comment.content}</p>

                            {comment.imageUrl && (
                                <div className="admin-comment-image">
                                    <img src={comment.imageUrl} alt={`Attachment by ${comment.authorName}`} loading="lazy" />
                                </div>)}

                            <div className="admin-comment-footer">
                                <div className="admin-comment-likes">
                                    <LuHeart />
                                    {comment.likesCount} likes
                                </div>

                                <div className="admin-comment-actions">
                                    {comment.status !== "approved" && (
                                        <button type="button" className="comment-action approve" disabled={busy} onClick={() =>
                                                changeStatus(comment, "approved")
                                            }>
                                            <LuCheck />
                                            Approve
                                        </button>)}

                                    {comment.status !== "rejected" && (
                                        <button type="button" className="comment-action reject" disabled={busy} onClick={() =>
                                                changeStatus(comment, "rejected")
                                            }>
                                            <LuX />
                                            Reject
                                        </button>)}

                                    {comment.status !== "pending" && (
                                        <button type="button" className="comment-action" disabled={busy} onClick={() =>
                                                changeStatus(comment, "pending")
                                            }>
                                            <LuRefreshCw />
                                            Pending
                                        </button>)}

                                    {comment.status === "approved" && (
                                        <button
                                            type="button"
                                            className="comment-action pin"
                                            disabled={busy}
                                            onClick={() => togglePin(comment)}>

                                            {comment.isPinned ? <LuPinOff /> : <LuPin />}

                                            {comment.isPinned ? "Unpin" : "Pin"}
                                        </button>)}

                                    <button
                                        type="button"
                                        className="admin-delete-trigger"
                                        aria-label={`Delete comment by ${comment.authorName}`}
                                        disabled={busy}
                                        onClick={() => {
                                            setDeleteError("");
                                            setDeleteTarget(comment);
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
                    aria-labelledby="delete-comment-title"
                    onCancel={(event) => {
                        event.preventDefault();
                        closeDeleteDialog();
                    }}>

                    <div className="admin-confirm-icon">
                        <LuTriangleAlert />
                    </div>

                    <h2 id="delete-comment-title">Delete Comment?</h2>

                    <p>
                        Permanently delete the comment by{" "}
                        <strong>{deleteTarget.authorName}</strong>?
                    </p>

                    <p>This action cannot be undone.</p>

                    {deleteError && (<p role="alert">{deleteError}</p>)}

                    <div className="admin-confirm-actions">
                        <button type="button" className="admin-form-cancel" disabled={busy} onClick={closeDeleteDialog} autoFocus>Cancel</button>

                        <button type="button" className="admin-action-button" disabled={busy} onClick={handleDelete}>
                            <LuTrash2 />

                            {busy ? "Deleting..." : "Delete Comment"}
                        </button>
                    </div>
                </dialog>)}
        </section>);
}
