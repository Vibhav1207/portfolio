import { useEffect, useState } from "react";
import { Link, NavLink, Navigate, Outlet } from "react-router-dom";
import { LuLogOut, LuArrowUpRight } from "react-icons/lu";
import type { AdminUser } from "../../types/api";
import { getAdminSession, logoutAdmin } from "../../services/admin.api";
import { ApiError, setCsrfToken } from "../../services/http";
import { adminNavigation } from "./admin-navigation";
import PageLoader from "../../components/PageLoader";
import { setPageSeo } from "../../utils/seo";
import "../../styles/admin-layout.css";
import "../../styles/admin-sidebar.css";

type AuthState =
    | { status: "checking" }
    | { status: "authenticated"; admin: AdminUser }
    | { status: "anonymous" }
    | { status: "error"; message: string };

export default function AdminLayout() {
    const [auth, setAuth] = useState<AuthState>({
        status: "checking",
    });

    const [retry, setRetry] = useState(0);

    const [loggingOut, setLoggingOut] = useState(false);
    const [logoutError, setLogoutError] = useState("");

    useEffect(() => {
        setPageSeo({ title: "Admin Dashboard | Vibhav Patel", robots: "noindex, nofollow" });
    }, []);

    useEffect(() => {
        let active = true;

        async function verifySession() {
            try {
                const response = await getAdminSession();

                if (active) {
                    setAuth({ status: "authenticated", admin: response.admin });
                }
            } catch (err) {
                if (!active) return;

                if (
                    err instanceof ApiError &&
                    (err.status === 401 || err.status === 403)
                ) {
                    setCsrfToken(null);

                    setAuth({ status: "anonymous" });
                } else {
                    setAuth({ status: "error", message: "Unable to verify your session." });
                }
            }
        }

        verifySession();

        return () => {
            active = false;
        };
    }, [retry]);

    async function handleLogout() {
        if (loggingOut) return;

        setLoggingOut(true);
        setLogoutError("");

        try {
            await logoutAdmin();

            setAuth({ status: "anonymous" });
        } catch (err) {
            if (err instanceof ApiError && err.status === 401) {
                setCsrfToken(null);

                setAuth({ status: "anonymous" });
            } else {
                setLogoutError("Unable to log out. Please try again.");
            }
        } finally {
            setLoggingOut(false);
        }
    }

    if (auth.status === "checking") {
        return (
            <PageLoader label="Verifying session" fullScreen />);
    }

    if (auth.status === "anonymous") {
        return (
            <Navigate to="/admin/login" replace />);
    }

    if (auth.status === "error") {
        return (
            <main className="admin-session-error">
                <h2>{auth.message}</h2>

                <button
                    type="button"
                    className="admin-action-button"
                    onClick={() => {
                        setAuth({ status: "checking" });

                        setRetry((previous) => previous + 1);
                    }}>
                    Try Again
                </button>

                <Link to="/">Back to Portfolio</Link>
            </main>);
    }

    return (
        <div className="admin-shell">
            <header className="admin-topbar">
                <div className="admin-topbar-brand">
                    <span className="admin-brand-logo">VP</span>

                    <span>Portfolio Admin</span>
                </div>

                <div className="admin-topbar-actions">
                    <Link to="/" className="admin-view-site">

                        View Website

                        <LuArrowUpRight />
                    </Link>

                    <button type="button" className="admin-logout" onClick={handleLogout} disabled={loggingOut}>

                        <LuLogOut />

                        {loggingOut ? "Signing out..." : "Logout"}
                    </button>
                </div>
            </header>

            {logoutError && (
                <p className="admin-logout-error" role="alert">

                    {logoutError}
                </p>)}

            <div className="admin-content-layout">
                <aside className="admin-sidebar">
                    <nav className="admin-sidebar-nav" aria-label="Admin navigation">

                        {adminNavigation.map((item) => {
                            const Icon = item.icon;

                            if (!item.component) {
                                return (
                                    <button key={item.path} type="button" className="admin-sidebar-link" disabled title="Not implemented yet">

                                        <Icon />

                                        <span>{item.label}</span>
                                    </button>);
                            }

                            const destination = item.path

                                ? `/admin/${item.path}`

                                : "/admin";

                            return (
                                <NavLink key={item.path || "dashboard"} to={destination} end={item.path === ""} className={({ isActive }) =>
                                        `admin-sidebar-link ${isActive ? "is-active" : ""}`
                                    }>

                                    <Icon />

                                    <span>{item.label}</span>
                                </NavLink>);
                        })}
                    </nav>

                    <div className="admin-sidebar-account">
                        <div className="admin-account-avatar">
                            {(
                                auth.admin.displayName ||
                                auth.admin.username
                            ).charAt(0).toUpperCase()}
                        </div>

                        <div className="admin-account-details">
                            <strong>
                                {auth.admin.displayName ||
                                    auth.admin.username}
                            </strong>

                            <span>{auth.admin.role}</span>
                        </div>
                    </div>
                </aside>

                <main className="admin-main">
                    <Outlet context={auth.admin} />
                </main>
            </div>
        </div>);
}
