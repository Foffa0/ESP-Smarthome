import clsx from "clsx";

export default function Switch({ label, on, pending = false, disabled = false, onChange }: {
    label: string;
    on: boolean;
    pending?: boolean;
    disabled?: boolean;
    onChange(on: boolean): void;
}) {
    return (
        <button
            type="button"
            role="switch"
            aria-label={label}
            aria-checked={on}
            aria-busy={pending || undefined}
            disabled={disabled}
            onClick={() => { if (!pending) onChange(!on); }}
            className="grid h-11 w-14 shrink-0 place-items-center rounded-full disabled:opacity-40"
        >
            <span className={clsx(
                "flex h-8 w-14 items-center rounded-full border-2 px-1 transition-colors",
                on ? "border-ink bg-ink" : "border-muted bg-transparent",
                pending && "animate-pulse",
            )}>
                <span className={clsx(
                    "size-5 rounded-full transition-transform",
                    on ? "translate-x-6 bg-bg" : "bg-muted",
                )} />
            </span>
        </button>
    );
}
