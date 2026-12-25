import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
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
    const [pillStyle, setPillStyle] = useState<{ x: number; y: number; width: number; height: number; ready: boolean }>({ x: 0, y: 0, width: 0, height: 0, ready: false });
    const [isMorphing, setIsMorphing] = useState(false);

    const navRef = useRef<HTMLElement>(null);
    const linkRefs = useRef<Record<string, HTMLAnchorElement | null>>({});
    const prevSectionRef = useRef("home");
    const morphTimerRef = useRef<number | undefined>(undefined);

    const measurePill = useCallback((id: string) => {
        const el = linkRefs.current[id];
        if (!el) return;
        setPillStyle({ x: el.offsetLeft, y: el.offsetTop, width: el.offsetWidth, height: el.offsetHeight, ready: true });
    }, []);

    useLayoutEffect(() => {
        measurePill(activeSection);

        if (prevSectionRef.current !== activeSection) {
            prevSectionRef.current = activeSection;
            setIsMorphing(false);
            const raf = requestAnimationFrame(() => setIsMorphing(true));
            if (morphTimerRef.current) window.clearTimeout(morphTimerRef.current);
            morphTimerRef.current = window.setTimeout(() => setIsMorphing(false), 420);
            return () => cancelAnimationFrame(raf);
        }
    }, [activeSection, measurePill]);

    useEffect(() => {
        const nav = navRef.current;
        if (!nav) return;

        const handleResize = () => measurePill(prevSectionRef.current);
        const observer = new ResizeObserver(handleResize);
        observer.observe(nav);
        window.addEventListener("resize", handleResize);

        return () => {
            observer.disconnect();
            window.removeEventListener("resize", handleResize);
            if (morphTimerRef.current) window.clearTimeout(morphTimerRef.current);
        };
    }, [measurePill]);

    useEffect(() => {
        let frame: number | null = null;

        function updateActiveSection() {
            const marker = window.innerHeight * 0.4;
            let currentSection = "home";

            for (const item of navigationItems) {
                const section = document.getElementById(item.id);
                if (section && section.getBoundingClientRect().top <= marker) {
                    currentSection = item.id;
                }
            }

            if (window.scrollY + window.innerHeight >= document.documentElement.scrollHeight - 10) {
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
            if (frame !== null) cancelAnimationFrame(frame);
        };
    }, []);

    function navigateToSection(event: MouseEvent<HTMLAnchorElement>, id: string) {
        if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
        const section = document.getElementById(id);
        if (!section) return;

        event.preventDefault();
        setActiveSection(id);

        const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
        section.scrollIntoView({ behavior: reducedMotion ? "instant" : "smooth", block: "start" });
    }

    return (
        <nav ref={navRef} className="floating-nav" aria-label="Main navigation">
            {pillStyle.ready && (
                <span
                    className={`floating-nav-indicator${isMorphing ? " is-morphing" : ""}`}
                    aria-hidden="true"
                    style={{
                        width: `${pillStyle.width}px`,
                        height: `${pillStyle.height}px`,
                        transform: `translate3d(${pillStyle.x}px, ${pillStyle.y}px, 0)`,
                    }} />)}

            {navigationItems.map((item) => {
                const Icon = item.icon;
                const isActive = activeSection === item.id;

                return (
                    <a
                        key={item.id}
                        ref={(el) => { linkRefs.current[item.id] = el; }}
                        href={`#${item.id}`}
                        className={`floating-nav-link ${isActive ? "is-active" : ""}`}
                        aria-current={isActive ? "location" : undefined}
                        onClick={(event) => navigateToSection(event, item.id)}>
                        <Icon aria-hidden="true" />
                        <span>{item.label}</span>
                    </a>);
            })}
        </nav>);
}
