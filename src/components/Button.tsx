import clsx from "clsx";
import type { ButtonHTMLAttributes } from "react";

const styles = {
    primary: "bg-ink text-bg",
    quiet: "border border-line hover:border-muted",
    plain: "text-muted hover:text-ink",
    danger: "bg-danger text-bg",
};

export default function Button({ kind = "quiet", busy = false, className, ...props }: {
    kind?: keyof typeof styles;
    busy?: boolean;
} & ButtonHTMLAttributes<HTMLButtonElement>) {
    return (
        <button
            type="button"
            {...props}
            disabled={props.disabled || busy}
            aria-busy={busy || undefined}
            className={clsx(
                "min-h-11 rounded-full font-medium transition-colors disabled:opacity-50",
                kind === "plain" ? "px-3 last:-mr-3" : "px-5", styles[kind], busy && "animate-pulse", className,
            )}
        />
    );
}
