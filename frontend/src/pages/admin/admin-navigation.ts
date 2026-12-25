import type { ComponentType } from "react";
import type { IconType } from "react-icons";
import { LuLayoutDashboard, LuFolder, LuCode, LuAward, LuBriefcase, LuUserRound, LuMessageSquare, LuInbox } from "react-icons/lu";
import AdminDashboard from "./AdminDashboard";
import AdminProjects from "./AdminProjects";
import AdminTechnologies from "./AdminTechnologies";
import AdminCertificates from "./AdminCertificates";
import AdminExperience from "./AdminExperience";
import AdminProfile from "./AdminProfile";
import AdminComments from "./AdminComments";
import AdminInbox from "./AdminInbox";

interface AdminNavigationItem {
    label: string;
    path: string;
    icon: IconType;
    component?: ComponentType;
}

export const adminNavigation: AdminNavigationItem[] = [

    {
        label: "Dashboard",
        path: "",
        icon: LuLayoutDashboard,
        component: AdminDashboard,
    },

    {
        label: "Projects",
        path: "projects",
        icon: LuFolder,
        component: AdminProjects,
    },

    {
        label: "Technologies",
        path: "technologies",
        icon: LuCode,
        component: AdminTechnologies,
    },

    {
        label: "Certificates",
        path: "certificates",
        icon: LuAward,
        component: AdminCertificates,
    },

    {
        label: "Experience",
        path: "experience",
        icon: LuBriefcase,
        component: AdminExperience,
    },

    {
        label: "Profile",
        path: "profile",
        icon: LuUserRound,
        component: AdminProfile,
    },

    {
        label: "Comments",
        path: "comments",
        icon: LuMessageSquare,
        component: AdminComments,
    },

    {
        label: "Inbox",
        path: "inbox",
        icon: LuInbox,
        component: AdminInbox,
    },

];
