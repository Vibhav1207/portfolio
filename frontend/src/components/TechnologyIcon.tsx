import { useState } from "react";
import type { IconType } from "react-icons";
import { SiReact, SiTypescript, SiTailwindcss, SiNodedotjs, SiGit, SiPython } from "react-icons/si";
import { LuCode } from "react-icons/lu";
import type { TechnologySummary } from "../types/api";

interface TechnologyIconProps {
    technology: TechnologySummary;
    className?: string;
    size?: number;
}

const icons: Record<
    string,
    {
        icon: IconType;
        color: string;
    }> = {
    react: {
        icon: SiReact,
        color: "#61DAFB",
    },

    typescript: {
        icon: SiTypescript,
        color: "#3178C6",
    },

    tailwind: {
        icon: SiTailwindcss,
        color: "#38BDF8",
    },

    tailwindcss: {
        icon: SiTailwindcss,
        color: "#38BDF8",
    },

    nodejs: {
        icon: SiNodedotjs,
        color: "#83CD29",
    },

    "node-js": {
        icon: SiNodedotjs,
        color: "#83CD29",
    },

    git: {
        icon: SiGit,
        color: "#F05032",
    },

    python: {
        icon: SiPython,
        color: "#FFD43B",
    },
};

export default function TechnologyIcon({ technology, className, size = 36, }: TechnologyIconProps) {
    const [failedUrl, setFailedUrl] =
        useState<string | null>(null);

    const iconUrl = technology.iconUrl?.trim();

    if (iconUrl && iconUrl !== failedUrl) {
        return (
            <img
                src={iconUrl}
                alt=""
                className={className}
                width={size}
                height={size}
                loading="lazy"
                style={{
                    objectFit: "contain",
                    flexShrink: 0,
                }}
                onError={() => {
                    setFailedUrl(iconUrl);
                }} />);
    }

    const config = icons[
        technology.slug.toLowerCase()
    ];

    const Icon = config?.icon || LuCode;

    return (
        <Icon className={className} size={size} color={config?.color || "#f2e4ca"} aria-hidden="true" />);
}
