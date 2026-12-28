"use client"
import clsx from "clsx";
import type { KeyboardEvent } from "react";
import { Mode } from "@db/data";

const names = { [Mode.Color]: "Color", [Mode.Gradient]: "Gradient", [Mode.Effect]: "Effect" };

export default function ModeTabs({ modes, active, onChange, disabled }: {
    modes: Mode[];
    active: Mode;
    onChange(mode: Mode): void;
    disabled: boolean;
}) {
    const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
        const step = { ArrowLeft: -1, ArrowRight: 1 }[event.key];
        if (step === undefined) return;
        const next = (modes.indexOf(active) + step + modes.length) % modes.length;
        (event.currentTarget.children[next] as HTMLElement).focus();
        onChange(modes[next]);
    };
    return (
        <div role="tablist" aria-label="Mode" onKeyDown={onKeyDown} className="flex gap-6 border-b-2 border-line">
            {modes.map((mode) => (
                <button
                    key={mode}
                    type="button"
                    role="tab"
                    id={`tab-${mode}`}
                    aria-selected={mode === active}
                    aria-controls="mode-panel"
                    tabIndex={mode === active ? 0 : -1}
                    disabled={disabled}
                    onClick={() => { if (mode !== active) onChange(mode); }}
                    className={clsx(
                        "-mb-0.5 min-h-12 border-b-2 text-lg font-medium transition-colors disabled:opacity-50",
                        mode === active ? "border-ink text-ink" : "border-transparent text-muted hover:text-ink",
                    )}
                >
                    {names[mode]}
                </button>
            ))}
        </div>
    );
}
