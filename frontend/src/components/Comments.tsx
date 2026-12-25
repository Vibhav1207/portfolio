import { useEffect, useRef, useState } from "react";
import type { FormEvent } from "react";
import { LuImagePlus, LuMessageSquare, LuHeart, LuPin, LuX } from "react-icons/lu";
import type { CommentItem } from "../types/api";
import { getComments, submitComment, likeComment } from "../services/portfolio.api";
import "../styles/comments.css";

export default function Comments() {
    const [name, setName] = useState("");
    const [content, setContent] = useState("");
    const [image, setImage] = useState<File | null>(null);

    const [comments, setComments] = useState<CommentItem[]>([]);

    const [loading, setLoading] = useState(true);
    const [loadingMore, setLoadingMore] = useState(false);
    const [submitting, setSubmitting] = useState(false);

    const [success, setSuccess] = useState("");
    const [error, setError] = useState("");
    const [listError, setListError] = useState("");

    const [page, setPage] = useState(1);
    const [totalPages, setTotalPages] = useState(0);

    const [likedIds, setLikedIds] = useState<number[]>([]);
    const [likingId, setLikingId] = useState<number | null>(null);

    const fileInputRef = useRef<HTMLInputElement>(null);

    useEffect(() => {
        let active = true;

        async function loadComments() {
            try {
                const response = await getComments({
                    page: 1,
                    limit: 20,
                });

                if (active) {
                    setComments(response.comments);

                    setTotalPages(response.pagination.totalPages);
                }
            } catch (err) {
                console.error(err);

                if (active) {
                    setListError("Unable to load comments.");
                }
            } finally {
                if (active) {
                    setLoading(false);
                }
            }
        }

        loadComments();

        return () => {
            active = false;
        };
    }, []);

    async function loadMoreComments() {
        if (loadingMore || page >= totalPages) return;

        setLoadingMore(true);
        setListError("");

        try {
            const response = await getComments({
                page: page + 1,
                limit: 20,
            });

            setComments((previous) => [

                ...previous,

                ...response.comments.filter(
                    (comment) =>
                        !previous.some(
                            (item) => item.id === comment.id
                        )
                ),

            ]);

            setPage(response.pagination.page);
            setTotalPages(response.pagination.totalPages);
        } catch (err) {
            console.error(err);
            setListError("Unable to load more comments.");
        } finally {
            setLoadingMore(false);
        }
    }

    function removeImage() {
        setImage(null);

        if (fileInputRef.current) {
            fileInputRef.current.value = "";
        }
    }

    async function handleSubmit(event: FormEvent<HTMLFormElement>) {
        event.preventDefault();

        if (submitting) return;

        setError("");
        setSuccess("");

        if (!name.trim() || !content.trim()) {
            setError("Please enter your name and comment.");
            return;
        }

        setSubmitting(true);

        try {
            await submitComment({
                authorName: name.trim(),
                content: content.trim(),
                image: image || undefined,
            });

            setSuccess("Thank you! Your comment is awaiting approval.");

            setName("");
            setContent("");
            removeImage();
        } catch (err) {
            console.error(err);

            setError(err instanceof Error ? err.message : "Unable to post comment. Please try again.");
        } finally {
            setSubmitting(false);
        }
    }

    async function handleLike(id: number) {
        if (
            likingId !== null ||
            likedIds.includes(id)
        ) {
            return;
        }

        setLikingId(id);
        setListError("");

        try {
            const response = await likeComment(id);

            setComments((previous) =>

                previous.map((comment) =>

                    comment.id === id

                        ? {
                            ...comment,
                            likesCount: response.likesCount,
                        }

                        : comment
                ));

            setLikedIds((previous) => [...previous, id]);
        } catch (err) {
            console.error(err);
            setListError("Unable to like comment.");
        } finally {
            setLikingId(null);
        }
    }

    return (
        <section className="comments-paper">
            <div className="comments-heading">
                <h2>Comments</h2>

                <p>Leave your thoughts here.</p>
            </div>

            <form className="comments-form" onSubmit={handleSubmit}>

                <input
                    type="text"
                    placeholder="Your Name"
                    aria-label="Your Name"
                    autoComplete="name"
                    value={name}
                    onChange={(event) => setName(event.target.value)}
                    required />

                <textarea
                    placeholder="Your Comment"
                    aria-label="Your Comment"
                    rows={4}
                    value={content}
                    onChange={(event) => setContent(event.target.value)}
                    required />

                <input
                    type="file"
                    ref={fileInputRef}
                    accept="image/png,image/jpeg,image/webp"
                    hidden
                    aria-label="Comment image"
                    onChange={(event) => {
                        setImage(event.target.files?.[0] || null);
                    }} />

                {!image && (
                    <button
                        type="button"
                        className="comments-upload"
                        disabled={submitting}
                        onClick={() => fileInputRef.current?.click()}>

                        <LuImagePlus />

                        Attach image (optional)
                    </button>)}

                {image && (
                    <div className="comment-selected-image">
                        <LuImagePlus />

                        <span>{image.name}</span>

                        <button type="button" aria-label="Remove selected image" disabled={submitting} onClick={removeImage}>
                            <LuX />
                        </button>
                    </div>)}

                <button type="submit" className="contact-submit" disabled={submitting}>

                    {submitting ? "Posting..." : "Post Comment"}
                </button>

                {success && (<p role="status">{success}</p>)}

                {error && (<p role="alert">{error}</p>)}
            </form>

            <div className="comments-list">
                {loading && (<p className="comments-empty" role="status">Loading comments...</p>)}

                {listError && (<p className="comments-list-error" role="alert">{listError}</p>)}

                {!loading &&
                    !listError &&
                    comments.length === 0 && (
                        <div className="comments-empty">
                            <LuMessageSquare />

                            <p>No comments yet. Be the first to leave one!</p>
                        </div>)}

                {comments.map((comment) => (
                    <article className={`comment-card ${comment.isPinned ? "comment-card--pinned" : ""}`} key={comment.id}>

                        <div className="comment-avatar" aria-hidden="true">{comment.authorName.charAt(0).toUpperCase()}</div>

                        <div className="comment-body">
                            <div className="comment-header">
                                <strong>{comment.authorName}</strong>

                                {comment.isPinned && (
                                    <span className="comment-pinned">
                                        <LuPin />
                                        Pinned
                                    </span>)}
                            </div>

                            {comment.authorRole && (<span className="comment-role">{comment.authorRole}</span>)}

                            <p>{comment.content}</p>

                            {comment.imageUrl && (
                                <img className="comment-image" src={comment.imageUrl} alt={`Attachment by ${comment.authorName}`} loading="lazy" />)}
                        </div>

                        <button
                            type="button"
                            className={`comment-like ${likedIds.includes(comment.id) ? "comment-like--liked" : ""}`}
                            aria-label={`Like comment by ${comment.authorName}`}
                            aria-pressed={
                                likedIds.includes(comment.id)
                            }
                            disabled={
                                likingId !== null ||
                                likedIds.includes(comment.id)
                            }
                            onClick={() => handleLike(comment.id)}>

                            <LuHeart />

                            <span>{comment.likesCount}</span>
                        </button>
                    </article>
                ))}

                {page < totalPages && (
                    <button type="button" className="comments-load-more" disabled={loadingMore} onClick={loadMoreComments}>

                        {loadingMore ? "Loading..." : "Load More Comments"}
                    </button>)}
            </div>
        </section>);
}
