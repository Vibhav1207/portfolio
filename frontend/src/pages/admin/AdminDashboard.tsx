import { useEffect, useState } from "react";
import { useOutletContext } from "react-router-dom";
import { LuFolder, LuCode, LuAward, LuMessageSquare, LuClock, LuInbox } from "react-icons/lu";
import type { AdminUser, PortfolioStats } from "../../types/api";
import { getStats } from "../../services/portfolio.api";
import { getAdminComments, getAdminContacts } from "../../services/admin.api";
import "../../styles/admin-dashboard.css";

export default function AdminDashboard() {
    const admin = useOutletContext<AdminUser>();

    const [stats, setStats] =
        useState<PortfolioStats | null>(null);

    const [pendingComments, setPendingComments] =
        useState<number | null>(null);

    const [unreadMessages, setUnreadMessages] =
        useState<number | null>(null);

    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");
    const [retry, setRetry] = useState(0);

    useEffect(() => {
        let active = true;

        async function loadDashboard() {
            const [
                statsResult,
                commentsResult,
                messagesResult,
            ] = await Promise.allSettled([

                getStats(),

                getAdminComments({ status: "pending", page: 1, limit: 1 }),

                getAdminContacts({ status: "unread", page: 1, limit: 1 }),

            ]);

            if (!active) return;

            if (statsResult.status === "fulfilled") {
                setStats(statsResult.value.stats);
            }

            if (commentsResult.status === "fulfilled") {
                setPendingComments(commentsResult.value.pagination.total);
            }

            if (messagesResult.status === "fulfilled") {
                setUnreadMessages(messagesResult.value.pagination.total);
            }

            if (
                statsResult.status === "rejected" ||
                commentsResult.status === "rejected" ||
                messagesResult.status === "rejected"
            ) {
                setError("Some dashboard statistics could not be loaded.");
            } else {
                setError("");
            }

            setLoading(false);
        }

        loadDashboard();

        return () => {
            active = false;
        };
    }, [retry]);

    const cards = [

        {
            title: "Total Projects",
            value: stats?.totalProjects,
            icon: LuFolder,
            highlight: false,
        },

        {
            title: "Technologies",
            value: stats?.totalTechnologies,
            icon: LuCode,
            highlight: false,
        },

        {
            title: "Certificates",
            value: stats?.totalCertificates,
            icon: LuAward,
            highlight: false,
        },

        {
            title: "Approved Comments",
            value: stats?.approvedComments,
            icon: LuMessageSquare,
            highlight: false,
        },

        {
            title: "Pending Comments",
            value: pendingComments,
            icon: LuClock,
            highlight: true,
        },

        {
            title: "Unread Messages",
            value: unreadMessages,
            icon: LuInbox,
            highlight: true,
        },

    ];

    return (
        <section className="admin-dashboard">
            <div className="admin-dashboard-heading">
                <h1>
                    Welcome, <span>
                        {admin.displayName || admin.username}
                    </span>
                </h1>

                <p>Manage your portfolio from here.</p>
            </div>

            {error && (
                <div className="admin-dashboard-error" role="alert">

                    <p>{error}</p>

                    <button
                        type="button"
                        className="admin-action-button"
                        onClick={() => {
                            setLoading(true);
                            setError("");

                            setRetry(
                                (previous) => previous + 1);
                        }}>
                        Retry
                    </button>
                </div>)}

            <div className="admin-stats-grid" aria-busy={loading}>

                {cards.map((card) => {
                    const Icon = card.icon;

                    return (
                        <article key={card.title} className={`admin-stat-card ${card.highlight ? "admin-stat-card--highlight" : ""}`}>

                            <div className="admin-stat-heading">
                                <span>{card.title}</span>

                                <Icon aria-hidden="true" />
                            </div>

                            <strong>
                                {loading
                                    ? "..."
                                    : card.value ?? "—"}
                            </strong>
                        </article>);
                })}
            </div>
        </section>);
}
