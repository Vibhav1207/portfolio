import { useEffect, useState } from "react";
import { useLocation } from "react-router-dom";
import Hero from "../components/Hero";
import About from "../components/About";
import Toolkit from "../components/Toolkit";
import SelectedWork from "../components/SelectedWork";
import DojoChallenge from "../components/DojoChallenge";
import Contact from "../components/Contact";
import FloatingNav from "../components/FloatingNav";
import Footer from "../components/Footer";
import { getProfile } from "../services/portfolio.api";
import { setPageSeo } from "../utils/seo";
import type { PortfolioProfile } from "../types/api";
import type { WorkTab } from "../App";
import "../styles/responsive-art.css";

export default function HomePage() {
    const [activeTab, setActiveTab] =
        useState<WorkTab>("experience");

    const [search, setSearch] = useState("");

    const [profile, setProfile] =
        useState<PortfolioProfile | null>(null);

    const { hash } = useLocation();

    useEffect(() => {
        setPageSeo({ title: "Vibhav Patel | Web Developer" });
    }, []);

    useEffect(() => {
        let cancelled = false;

        async function loadProfile() {
            try {
                const response = await getProfile();

                if (!cancelled) {
                    setProfile(response.profile);
                }
            } catch (error) {
                if (!cancelled) {
                    console.error("Unable to load portfolio profile:", error);
                }
            }
        }

        void loadProfile();

        return () => {
            cancelled = true;
        };
    }, []);

    useEffect(() => {
        if (!hash) return;

        const frame = requestAnimationFrame(() => {
            document
                .getElementById(hash.slice(1))
                ?.scrollIntoView({
                    behavior: "auto",
                    block: "start",
                });
        });

        return () => cancelAnimationFrame(frame);
    }, [hash]);

    function changeTab(tab: WorkTab) {
        setActiveTab(tab);
        setSearch("");
    }

    function openTechnologies() {
        changeTab("technologies");

        const reducedMotion = window.matchMedia(
            "(prefers-reduced-motion: reduce)"
        ).matches;

        document.getElementById("work")?.scrollIntoView({
            behavior: reducedMotion ? "auto" : "smooth",
            block: "start",
        });
    }

    return (
        <>
            <Hero profile={profile} />

            <About profile={profile} />

            <Toolkit
                onViewAllTechnologies={openTechnologies} />

            <SelectedWork activeTab={activeTab} search={search} onTabChange={changeTab} onSearchChange={setSearch} />

            <DojoChallenge />

            <Contact />

            <Footer />

            <FloatingNav />
        </>);
}
