import { useEffect, useState } from "react";
import { LuSearch } from "react-icons/lu";

import type { WorkTab } from "../App";

import type {
    Project,
    Certificate,
    Technology,
} from "../types/api";

import {
    getProjects,
    getCertificates,
    getTechnologies,
} from "../services/portfolio.api";

import ProjectCard from "./ProjectCard";
import CertificateCard from "./CertificateCard";
import TechnologyCard from "./TechnologyCard";

import "../styles/work.css";

interface SelectedWorkProps {
    activeTab: WorkTab;
    search: string;
    onTabChange: (tab: WorkTab) => void;
    onSearchChange: (value: string) => void;
}

export default function SelectedWork({
    activeTab,
    search,
    onTabChange,
    onSearchChange,
}: SelectedWorkProps) {

    const [projects, setProjects] = useState<Project[]>([]);
    const [certificates, setCertificates] = useState<Certificate[]>([]);
    const [technologies, setTechnologies] = useState<Technology[]>([]);

    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");

    const serverSearch =
        activeTab === "certificates" ? "" : search.trim();

    // Fetch data from backend
    useEffect(() => {

        let active = true;

        setLoading(true);
        setError("");

        const timer = window.setTimeout(async () => {

            try {

                if (activeTab === "projects") {

                    const response = await getProjects({
                        search: serverSearch || undefined,
                    });

                    if (active) {
                        setProjects(response.projects);
                    }

                } else if (activeTab === "certificates") {

                    const response = await getCertificates();

                    if (active) {
                        setCertificates(response.certificates);
                    }

                } else {

                    const response = await getTechnologies({
                        search: serverSearch || undefined,
                    });

                    if (active) {
                        setTechnologies(response.technologies);
                    }
                }

            } catch (err) {

                console.error(err);

                if (active) {
                    setError("Unable to load portfolio data.");
                }

            } finally {

                if (active) {
                    setLoading(false);
                }

            }

        }, 300);

        return () => {
            active = false;
            window.clearTimeout(timer);
        };

    }, [activeTab, serverSearch]);

    // Certificate search
    const filteredCertificates = certificates.filter((certificate) => {

        const query = search.trim().toLowerCase();

        return [
            certificate.title,
            certificate.issuer,
            certificate.description,
            certificate.credentialId,
        ].some((value) =>
            value?.toLowerCase().includes(query)
        );

    });

    // Group technologies by category
    const technologyCategories = [
        ...new Set(
            technologies.map((technology) => technology.category)
        ),
    ];

    const isEmpty =
        activeTab === "projects"
            ? projects.length === 0
            : activeTab === "certificates"
                ? filteredCertificates.length === 0
                : technologies.length === 0;

    const searchPlaceholder =
        activeTab === "projects"
            ? "Search projects by title, tech, description..."
            : activeTab === "certificates"
                ? "Search certificates..."
                : "Search technologies...";

    return (
        <section className="selected-work" id="work">

            <div className="work-container">

                {/* Section header */}

                <div className="work-header">

                    <div className="work-heading">

                        <div className="work-label">
                            My Work
                        </div>

                        <h2>
                            Selected <span>Work</span>
                        </h2>

                    </div>

                    <div className="work-controls">

                        {/* Tabs */}

                        <div className="work-tabs">

                            <button
                                type="button"
                                className={`work-tab ${activeTab === "projects" ? "active" : ""
                                    }`}
                                aria-pressed={activeTab === "projects"}
                                onClick={() => onTabChange("projects")}
                            >
                                Projects
                            </button>

                            <button
                                type="button"
                                className={`work-tab ${activeTab === "certificates" ? "active" : ""
                                    }`}
                                aria-pressed={activeTab === "certificates"}
                                onClick={() => onTabChange("certificates")}
                            >
                                Certificates
                            </button>

                            <button
                                type="button"
                                className={`work-tab ${activeTab === "technologies" ? "active" : ""
                                    }`}
                                aria-pressed={activeTab === "technologies"}
                                onClick={() => onTabChange("technologies")}
                            >
                                Tech Stack
                            </button>

                        </div>

                        {/* Search */}

                        <div className="work-search">

                            <LuSearch aria-hidden="true" />

                            <input
                                type="search"
                                value={search}
                                placeholder={searchPlaceholder}
                                aria-label={`Search ${activeTab}`}
                                onChange={(event) =>
                                    onSearchChange(event.target.value)
                                }
                            />

                        </div>

                    </div>

                </div>

                {/* Loading */}

                {loading && (
                    <p className="work-message" role="status">
                        Loading portfolio...
                    </p>
                )}

                {/* Error */}

                {!loading && error && (
                    <p className="work-message work-error" role="alert">
                        {error}
                    </p>
                )}

                {/* Empty state */}

                {!loading && !error && isEmpty && (
                    <p className="work-message">
                        {search.trim()
                            ? "No matching results found."
                            : `No ${activeTab} available yet.`}
                    </p>
                )}

                {/* Projects */}

                {!loading && !error && activeTab === "projects" && (

                    <div className="work-projects-grid">

                        {projects.map((project) => (

                            <ProjectCard
                                key={project.id}
                                project={project}
                            />

                        ))}

                    </div>

                )}

                {/* Certificates */}

                {!loading && !error && activeTab === "certificates" && (

                    <div className="work-certificates-grid">

                        {filteredCertificates.map((certificate) => (

                            <CertificateCard
                                key={certificate.id}
                                certificate={certificate}
                            />

                        ))}

                    </div>

                )}

                {/* Tech Stack */}

                {!loading && !error && activeTab === "technologies" && (

                    <div className="work-technology-groups">

                        {technologyCategories.map((category) => (

                            <div
                                className="technology-group"
                                key={category}
                            >

                                <h3 className="technology-category">
                                    {category}
                                </h3>

                                <div className="work-technologies-grid">

                                    {technologies
                                        .filter(
                                            (technology) =>
                                                technology.category === category
                                        )
                                        .map((technology) => (

                                            <TechnologyCard
                                                key={technology.id}
                                                technology={technology}
                                            />

                                        ))}

                                </div>

                            </div>

                        ))}

                    </div>

                )}

            </div>

        </section>
    );
}