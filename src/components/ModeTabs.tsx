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
        <div role="tablist" aria-label="Mode" onKeyDown={onKeyDown} className="flex gap-1 rounded-full bg-bg p-1">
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
                        "min-h-11 min-w-0 flex-1 rounded-full px-3 font-semibold transition-colors disabled:opacity-50",
                        mode === active ? "bg-ink text-bg" : "text-ink hover:bg-line",
                    )}
                >
                    {names[mode]}
                </button>
            ))}
        </div>
    );
}
