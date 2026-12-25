import type { DatePrecision } from "../types/api";

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

export function formatCertificateDate(isoDate: string, precision: DatePrecision = "day"): string {
    const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(isoDate || "");
    if (!match) return "";
    const [, year, monthStr, dayStr] = match;
    if (precision === "year") return year;
    const monthName = MONTHS[Math.max(0, Math.min(11, Number(monthStr) - 1))];
    if (precision === "month") return `${monthName} ${year}`;
    return `${Number(dayStr)} ${monthName} ${year}`;
}

export function normalizeIssueDate(value: string, precision: DatePrecision): string {
    const trimmed = value.trim();
    if (precision === "year") {
        const year = trimmed.slice(0, 4);
        return /^\d{4}$/.test(year) ? `${year}-01-01` : "";
    }
    if (precision === "month") {
        const match = /^(\d{4})-(\d{2})/.exec(trimmed);
        return match ? `${match[1]}-${match[2]}-01` : "";
    }
    return /^\d{4}-\d{2}-\d{2}/.test(trimmed) ? trimmed.slice(0, 10) : "";
}

export function toInputIssueDate(isoDate: string, precision: DatePrecision): string {
    const clean = isoDate.slice(0, 10);
    if (precision === "year") return clean.slice(0, 4);
    if (precision === "month") return clean.slice(0, 7);
    return clean;
}
