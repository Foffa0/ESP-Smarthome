"use client"
import clsx from "clsx";
import { useRef, useState } from "react";
import { useRelease } from "@components/useRelease";

const THUMB = 24;

export default function Slider({ label, value, min, max, onCommit, onDrag, disabled, fill = "var(--ink)" }: {
    label: string;
    value: number;
    min: number;
    max: number;
    onCommit(value: number): void; // when the slider is released
    onDrag?(value: number): void;
    disabled?: boolean;
    fill?: string;
}) {
    // The position while dragging. Meanwhile, changes of value from outside don't matter.
    const [dragged, setDragged] = useState<number | null>(null);
    const input = useRef<HTMLInputElement>(null);
    useRelease(input, (released) => {
        onCommit(Number(released));
        setDragged(null);
    });

    const shown = dragged ?? value;
    const share = (shown - min) / (max - min);
    return (
        <div className={clsx("relative h-11", disabled && "opacity-40")}>
            <div className="absolute inset-x-0 top-1/2 h-2.5 -translate-y-1/2 overflow-hidden rounded-full bg-line">
                <div
                    className="h-full"
                    style={{ background: fill, clipPath: `inset(0 calc(${(1 - share) * 100}% - ${(1 - share) * THUMB - THUMB / 2}px) 0 0)` }}
                />
            </div>
            <input
                ref={input}
                type="range"
                aria-label={label}
                className="slider"
                min={min}
                max={max}
                value={shown}
                disabled={disabled}
                onChange={(event) => {
                    setDragged(Number(event.target.value));
                    onDrag?.(Number(event.target.value));
                }}
            />
        </div>
    );
}
