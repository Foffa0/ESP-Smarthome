"use client"
import clsx from "clsx";
import { useEffect, useRef, useState } from "react";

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
    const commit = useRef(onCommit);
    useEffect(() => { commit.current = onCommit; });

    // React's onChange fires on every movement, only the native event waits for the release
    useEffect(() => {
        const element = input.current!;
        const release = () => {
            commit.current(Number(element.value));
            setDragged(null);
        };
        element.addEventListener("change", release);
        return () => element.removeEventListener("change", release);
    }, []);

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
