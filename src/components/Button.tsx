import clsx from "clsx";
import type { ButtonHTMLAttributes } from "react";

const styles = {
    primary: "bg-ink text-bg",
    quiet: "border border-line bg-panel hover:border-muted",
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
                "min-h-11 rounded-full px-5 font-semibold max-[359px]:px-3.5 transition-colors disabled:opacity-50",
                styles[kind], busy && "animate-pulse", className,
            )}
        />
    );
}
