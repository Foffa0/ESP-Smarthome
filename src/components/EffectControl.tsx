import clsx from "clsx";
import { formatEffect, parseEffect } from "@lib/look";
import Slider from "@components/Slider";

export default function EffectControl({ effects, parameter, onCommit, disabled = false }: {
    effects: string[];
    parameter: string;
    onCommit(parameter: string): void;
    disabled?: boolean;
}) {
    const { index: chosen, speed } = parseEffect(parameter);
    return (
        <div>
            <p className="font-semibold">Speed</p>
            <Slider
                label="Speed"
                min={1}
                max={255}
                value={speed}
                disabled={disabled}
                onCommit={(value) => onCommit(formatEffect(chosen, value))}
            />
            <div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-3">
                {effects.map((name, index) => (
                    <button
                        key={index}
                        type="button"
                        aria-pressed={index === chosen}
                        disabled={disabled}
                        onClick={() => onCommit(formatEffect(index, speed))}
                        className={clsx(
                            "min-h-14 min-w-0 break-words rounded-2xl px-3 py-2 font-semibold transition-colors disabled:opacity-40",
                            index === chosen ? "bg-ink text-bg" : "bg-bg hover:bg-line",
                        )}
                    >
                        {name}
                    </button>
                ))}
            </div>
        </div>
    );
}
