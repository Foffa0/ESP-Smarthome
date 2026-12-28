import clsx from "clsx";

// The face of a socket, whose ring lights up like the one on the plug itself
export default function PlugIcon({ on, className }: { on: boolean; className?: string }) {
    return (
        <svg aria-hidden viewBox="0 0 40 40" className={clsx("size-10 shrink-0", className)}>
            <circle cx="20" cy="20" r="17" fill="var(--bg)" stroke={on ? "var(--ink)" : "var(--line)"} strokeWidth="2.5" />
            <circle cx="14" cy="20" r="2.5" fill={on ? "var(--ink)" : "var(--muted)"} />
            <circle cx="26" cy="20" r="2.5" fill={on ? "var(--ink)" : "var(--muted)"} />
        </svg>
    );
}
