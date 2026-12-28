"use client"
import clsx from "clsx";
import { useRef, useState, type CSSProperties } from "react";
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
    const style = {
        "--paint": fill,
        // The lit part ends in the middle of the handle
        "--rest": `calc(${(1 - share) * 100}% - ${(1 - share) * THUMB - THUMB / 2}px)`,
    } as CSSProperties;
    return (
        <div className={clsx("relative h-11", disabled && "opacity-40")} style={style}>
            <div aria-hidden className="tube"><div /></div>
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
