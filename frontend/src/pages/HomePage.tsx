import { useEffect, useState } from "react";
import { useLocation } from "react-router-dom";

import Hero from "../components/Hero";
import About from "../components/About";
import Toolkit from "../components/Toolkit";
import SelectedWork from "../components/SelectedWork";

import type { WorkTab } from "../App";

export default function HomePage() {

    const [activeTab, setActiveTab] = useState<WorkTab>("projects");
    const [search, setSearch] = useState("");

    const { hash } = useLocation();

    useEffect(() => {

        if (!hash) return;

        const frame = requestAnimationFrame(() => {
            document.getElementById(hash.slice(1))?.scrollIntoView({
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
            <Hero />

            <About />

            <Toolkit
                onViewAllTechnologies={openTechnologies}
            />

            <SelectedWork
                activeTab={activeTab}
                search={search}
                onTabChange={changeTab}
                onSearchChange={setSearch}
            />
        </>
    );
}