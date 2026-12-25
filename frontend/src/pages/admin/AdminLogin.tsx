import { useEffect, useState } from "react";
import type { FormEvent } from "react";
import { Link, useNavigate } from "react-router-dom";
import { LuArrowLeft, LuUserRound, LuLockKeyhole, LuEye, LuEyeOff } from "react-icons/lu";
import { loginAdmin } from "../../services/admin.api";
import { ApiError } from "../../services/http";
import { setPageSeo } from "../../utils/seo";
import "../../styles/admin.css";

export default function AdminLogin() {
    const navigate = useNavigate();

    const [identifier, setIdentifier] = useState("");
    const [password, setPassword] = useState("");

    const [showPassword, setShowPassword] = useState(false);
    const [submitting, setSubmitting] = useState(false);
    const [error, setError] = useState("");

    useEffect(() => {
        setPageSeo({ title: "Admin Login | Vibhav Patel", robots: "noindex, nofollow" });
    }, []);

    async function handleLogin(event: FormEvent<HTMLFormElement>) {
        event.preventDefault();

        if (submitting) return;

        setError("");
        setSubmitting(true);

        try {
            await loginAdmin(
                identifier.trim(),
                password);

            navigate("/admin", {
                replace: true,
            });
        } catch (err) {
            if (err instanceof ApiError && err.status === 401) {
                setError("Incorrect username, email or password.");
            } else {
                setError(err instanceof Error ? err.message : "Unable to sign in. Please try again.");
            }
        } finally {
            setSubmitting(false);
        }
    }

    return (
        <main className="admin-login-page">
            <Link to="/" className="admin-back-link">
                <LuArrowLeft />
                Back to Portfolio
            </Link>

            <section className="admin-login-card">
                <div className="admin-login-brand">
                    <span className="admin-brand-logo">VP</span>

                    <span>Vibhav Patel</span>
                </div>

                <div className="admin-login-heading">
                    <h1>
                        Admin <span>Access</span>
                    </h1>

                    <p>Sign in to manage your portfolio.</p>
                </div>

                <form className="admin-login-form" onSubmit={handleLogin}>

                    <label htmlFor="admin-identifier">Username or Email</label>

                    <div className="admin-input">
                        <LuUserRound />

                        <input
                            id="admin-identifier"
                            type="text"
                            placeholder="Enter username or email"
                            value={identifier}
                            autoComplete="username"
                            onChange={(event) => setIdentifier(event.target.value)}
                            required />
                    </div>

                    <label htmlFor="admin-password">Password</label>

                    <div className="admin-input">
                        <LuLockKeyhole />

                        <input
                            id="admin-password"
                            type={
                                showPassword ? "text" : "password"}
                            placeholder="Enter password"
                            value={password}
                            autoComplete="current-password"
                            onChange={(event) => setPassword(event.target.value)}
                            required />

                        <button
                            type="button"
                            className="admin-password-toggle"
                            aria-label={
                                showPassword ? "Hide password" : "Show password"}
                            onClick={() => setShowPassword(!showPassword)}>

                            {showPassword ? <LuEyeOff /> : <LuEye />}
                        </button>
                    </div>

                    {error && (<p className="admin-login-error" role="alert">{error}</p>)}

                    <button type="submit" className="admin-login-submit" disabled={submitting}>

                        {submitting ? "Signing in..." : "Sign In"}
                    </button>
                </form>
            </section>
        </main>);
}
