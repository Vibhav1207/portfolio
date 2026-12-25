import { useRef } from "react";
import { LuCalendar } from "react-icons/lu";
import type { DatePrecision } from "../types/api";

interface DatePickerProps {
    value: string;
    onChange: (value: string) => void;
    mode?: DatePrecision;
    min?: string;
    max?: string;
    disabled?: boolean;
    required?: boolean;
    placeholder?: string;
    ariaLabel?: string;
}

export default function DatePicker({
    value,
    onChange,
    mode = "day",
    min,
    max,
    disabled = false,
    required = false,
    placeholder,
    ariaLabel,
}: DatePickerProps) {
    const inputRef = useRef<HTMLInputElement>(null);

    function openPicker() {
        const input = inputRef.current;
        if (!input || disabled) return;
        input.focus();
        if (typeof input.showPicker === "function") {
            try {
                input.showPicker();
            } catch {
            }
        }
    }

    const inputType = mode === "year" ? "number" : mode === "month" ? "month" : "date";

    return (
        <div className={`admin-date-picker${disabled ? " is-disabled" : ""}`}>
            <input
                ref={inputRef}
                type={inputType}
                value={value}
                min={mode === "year" ? 1900 : min}
                max={mode === "year" ? 2100 : max}
                step={mode === "year" ? 1 : undefined}
                placeholder={placeholder ?? (mode === "year" ? "YYYY" : undefined)}
                aria-label={ariaLabel}
                disabled={disabled}
                required={required}
                onChange={(event) => onChange(event.target.value)} />
            {mode !== "year" && (
                <button type="button" className="admin-date-trigger" aria-label="Open calendar" disabled={disabled} onClick={openPicker}>
                    <LuCalendar size={17} aria-hidden="true" />
                </button>)}
        </div>);
}
