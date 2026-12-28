"use client"
import clsx from "clsx";
import { useRef, useState, type CSSProperties } from "react";
import { useRelease } from "@components/useRelease";

const THUMB = 24;

// Makes a slider look like the light whose brightness it controls
export interface Lamp {
    lit: boolean;
    dots?: boolean; // a panel of LEDs instead of a strip
    large?: boolean;
}

export default function Slider({ label, value, min, max, onCommit, onDrag, disabled, fill = "var(--ink)", lamp }: {
    label: string;
    value: number;
    min: number;
    max: number;
    onCommit(value: number): void; // when the slider is released
    onDrag?(value: number): void;
    disabled?: boolean;
    fill?: string;
    lamp?: Lamp;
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
    const shines = lamp?.lit && shown > min;
    const style = {
        "--paint": fill,
        "--level": 0.35 + 0.65 * share,
        // The lit part ends in the middle of the handle
        "--rest": `calc(${(1 - share) * 100}% - ${(1 - share) * THUMB - THUMB / 2}px)`,
    } as CSSProperties;
    return (
        <div className={clsx("relative", lamp?.large ? "large h-16" : "h-11", disabled && "opacity-40")} style={style}>
            {shines && <div aria-hidden className="glow"><div /></div>}
            <div aria-hidden className="tube" data-dots={lamp?.dots || undefined} data-dim={(lamp && !shines) || undefined}>
                <div />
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
