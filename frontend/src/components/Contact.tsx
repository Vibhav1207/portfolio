import { useEffect, useState } from "react";
import type { FormEvent } from "react";
import "../styles/contact.css";
import { LuUserRound, LuMail, LuMessageSquare, LuSend, LuGithub, LuLinkedin, LuInstagram, LuYoutube, LuLink } from "react-icons/lu";

import type { SocialLink } from "../types/api";
import { getProfile, submitContact } from "../services/portfolio.api";
import Comments from "./Comments";
import "../styles/contact.css";

const socialIcons = { github: LuGithub, linkedin: LuLinkedin, instagram: LuInstagram, youtube: LuYoutube };

export default function Contact() {
    const [name, setName] = useState("");
    const [email, setEmail] = useState("");
    const [message, setMessage] = useState("");

    const [submitting, setSubmitting] = useState(false);
    const [success, setSuccess] = useState("");
    const [error, setError] = useState("");

    const [socialLinks, setSocialLinks] = useState<SocialLink[]>([]);

    useEffect(() => {
        let active = true;

        async function loadProfile() {
            try {
                const response = await getProfile();

                if (active) {
                    setSocialLinks(
                        [...response.profile.socialLinks].sort(
                            (a, b) => a.displayOrder - b.displayOrder
                        ));
                }
            } catch (err) {
                console.error("Unable to load social links.", err);
            }
        }

        loadProfile();

        return () => {
            active = false;
        };
    }, []);

    async function handleSubmit(event: FormEvent<HTMLFormElement>) {
        event.preventDefault();

        if (submitting) return;

        setError("");
        setSuccess("");

        if (
            !name.trim() ||
            !email.trim() ||
            !message.trim()
        ) {
            setError("Please fill in all fields.");
            return;
        }

        setSubmitting(true);

        try {
            await submitContact({
                name: name.trim(),
                email: email.trim(),
                subject: "Portfolio enquiry",
                message: message.trim(),
            });

            setSuccess("Message received! Thank you for reaching out.");

            setName("");
            setEmail("");
            setMessage("");
        } catch (err) {
            console.error(err);

            setError(err instanceof Error ? err.message : "Unable to send your message. Please try again.");
        } finally {
            setSubmitting(false);
        }
    }

    return (
        <section className="contact" id="contact">
            <div className="contact-container">
                <div className="contact-grid">
                    <div className="contact-main">
                        <div className="contact-heading">
                            <h2>
                                Let's work <span>together</span>
                            </h2>

                            <p>
                                Have an idea, a project, or just want
                                to say hello? I'd love to hear from you.
                            </p>
                        </div>

                        <div className="contact-paper">
                            <form className="contact-form" onSubmit={handleSubmit}>

                                <div className="contact-field">
                                    <LuUserRound />

                                    <input
                                        type="text"
                                        placeholder="Your Name"
                                        aria-label="Your Name"
                                        autoComplete="name"
                                        value={name}
                                        onChange={(event) => setName(event.target.value)}
                                        required />
                                </div>

                                <div className="contact-field">
                                    <LuMail />

                                    <input
                                        type="email"
                                        placeholder="Your Email"
                                        aria-label="Your Email"
                                        autoComplete="email"
                                        value={email}
                                        onChange={(event) => setEmail(event.target.value)}
                                        required />
                                </div>

                                <div className="contact-field contact-field--message">
                                    <LuMessageSquare />

                                    <textarea
                                        placeholder="Your Message"
                                        aria-label="Your Message"
                                        rows={5}
                                        value={message}
                                        onChange={(event) => setMessage(event.target.value)}
                                        required />
                                </div>

                                <button type="submit" className="contact-submit" disabled={submitting}>

                                    <LuSend />

                                    {submitting ? "Sending..." : "Send Message"}
                                </button>

                                {success && (<p role="status">{success}</p>)}

                                {error && (<p role="alert">{error}</p>)}
                            </form>

                            {socialLinks.length > 0 && (
                                <div className="contact-social">
                                    <h3>Connect with me</h3>

                                    <div className="contact-social-grid">
                                        {socialLinks.map((link) => {
                                            const platform =
                                                link.platform.toLowerCase();

                                            const Icon =
                                                socialIcons[
                                                platform as keyof typeof socialIcons
                                                ] || LuLink;

                                            return (
                                                <a key={ link.id || `${link.platform}-${link.url}` }
                                                    href={link.url} target="_blank"
                                                    rel="noopener noreferrer"
                                                    className="contact-social-link">

                                                    <Icon />

                                                    <span>{link.label}</span>
                                                </a>);
                                        })}
                                    </div>
                                </div>)}
                        </div>
                    </div>

                    <Comments />
                </div>
            </div>
        </section>);
}
