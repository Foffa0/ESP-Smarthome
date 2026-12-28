import type { InputHTMLAttributes } from "react";

export default function TextField({ label, ...props }: { label: string } & InputHTMLAttributes<HTMLInputElement>) {
    return (
        <label className="block">
            <span className="mb-1 block font-semibold">{label}</span>
            <input
                type="text"
                {...props}
                className="min-h-11 w-full rounded-xl border border-muted bg-bg px-3 text-base text-ink"
            />
        </label>
    );
}
