import { useEffect, useState } from "react";
import type { MouseEvent } from "react";
import { LuHouse, LuUserRound, LuLayers, LuGamepad2, LuMail } from "react-icons/lu";
import "../styles/navigation.css";

const navigationItems = [
    { id: "home", label: "Home", icon: LuHouse },
    { id: "about", label: "About", icon: LuUserRound },
    { id: "work", label: "Work", icon: LuLayers },
    { id: "dojo", label: "Dojo", icon: LuGamepad2 },
    { id: "contact", label: "Contact", icon: LuMail },
];

export default function FloatingNav() {
    const [activeSection, setActiveSection] = useState("home");

    useEffect(() => {
        let frame: number | null = null;

        function updateActiveSection() {
            const marker = window.innerHeight * 0.4;

            let currentSection = "home";

            for (const item of navigationItems) {
                const section = document.getElementById(item.id);

                if (
                    section &&
                    section.getBoundingClientRect().top <= marker
                ) {
                    currentSection = item.id;
                }
            }

            const reachedBottom =
                window.scrollY + window.innerHeight >=
                document.documentElement.scrollHeight - 10;

            if (reachedBottom) {
                currentSection = "contact";
            }

            setActiveSection(currentSection);
        }

        function scheduleUpdate() {
            if (frame !== null) return;

            frame = requestAnimationFrame(() => {
                updateActiveSection();

                frame = null;
            });
        }

        updateActiveSection();

        window.addEventListener("scroll", scheduleUpdate, { passive: true });

        window.addEventListener("resize", scheduleUpdate);

        return () => {
            window.removeEventListener("scroll", scheduleUpdate);

            window.removeEventListener("resize", scheduleUpdate);

            if (frame !== null) {
                cancelAnimationFrame(frame);
            }
        };
    }, []);

    function navigateToSection(event: MouseEvent<HTMLAnchorElement>, id: string) {
        if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) {
            return;
        }

        const section = document.getElementById(id);

        if (!section) return;

        event.preventDefault();

        setActiveSection(id);

        const reducedMotion = window.matchMedia(
            "(prefers-reduced-motion: reduce)"
        ).matches;

        section.scrollIntoView({ behavior: reducedMotion ? "instant" : "smooth", block: "start" });
    }

    return (
        <nav className="floating-nav" aria-label="Main navigation">

            {navigationItems.map((item) => {
                const Icon = item.icon;

                const isActive =
                    activeSection === item.id;

                return (
                    <a
                        key={item.id}
                        href={`#${item.id}`}
                        className={`floating-nav-link ${isActive ? "is-active" : ""}`}
                        aria-current={
                            isActive ? "location" : undefined
                        }
                        onClick={(event) => navigateToSection(event, item.id)}>

                        <Icon aria-hidden="true" />

                        <span>{item.label}</span>
                    </a>);
            })}
        </nav>);
}
