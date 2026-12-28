"use client"
import clsx from "clsx";
import { useEffect, useRef, useState, type KeyboardEvent, type PointerEvent } from "react";
import { Mode } from "@db/data";
import { colorAt, cssColor, formatGradient, lookBackground, MAX_STOPS, parseGradient, type Rgb, type Stop } from "@lib/look";
import Button from "@components/Button";
import ColorControl from "@components/ColorControl";

const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));

export default function GradientEditor({ parameter, onCommit, onDrag, disabled = false }: {
    parameter: string;
    onCommit(parameter: string): void; // when a control is released
    onDrag?(parameter: string): void;
    disabled?: boolean;
}) {
    const [stops, setStops] = useState(() => parseGradient(parameter));
    const [selected, setSelected] = useState(0);
    const latest = useRef(stops);
    const bar = useRef<HTMLDivElement>(null);

    const show = (next: Stop[]) => {
        latest.current = next;
        setStops(next);
    };

    // Takes over changes from elsewhere, but not the echo of its own
    useEffect(() => {
        if (parameter === formatGradient(latest.current)) return;
        const next = parseGradient(parameter);
        latest.current = next;
        setStops(next);
        setSelected((current) => Math.min(current, next.length - 1));
    }, [parameter]);

    const isEnd = (index: number) => index === 0 || index === stops.length - 1;
    const drag = (next: Stop[]) => {
        show(next);
        onDrag?.(formatGradient(next));
    };
    const commit = (next: Stop[]) => {
        show(next);
        onCommit(formatGradient(next));
    };

    // A stop stays between its neighbors, so the order never changes
    const moved = (index: number, pos: number) => {
        const all = latest.current;
        const to = clamp(Math.round(pos), all[index - 1].pos, all[index + 1].pos);
        return all.map((stop, i) => (i === index ? { ...stop, pos: to } : stop));
    };

    const add = (pos: number) => {
        if (stops.length >= MAX_STOPS) return;
        const at = clamp(Math.round(pos), 1, 99);
        const index = stops.findIndex((stop) => stop.pos >= at);
        commit([...stops.slice(0, index), { ...colorAt(stops, at), pos: at }, ...stops.slice(index)]);
        setSelected(index);
    };

    const addInWidestGap = () => {
        const gaps = stops.slice(1).map((stop, i) => stop.pos - stops[i].pos);
        const widest = gaps.indexOf(Math.max(...gaps));
        add(stops[widest].pos + gaps[widest] / 2);
    };

    const remove = () => {
        commit(stops.filter((_, i) => i !== selected));
        setSelected(selected - 1);
    };

    const recolored = (color: Rgb) => stops.map((stop, i) => (i === selected ? { ...color, pos: stop.pos } : stop));

    const position = (event: PointerEvent) => {
        const { left, width } = bar.current!.getBoundingClientRect();
        return ((event.clientX - left) / width) * 100;
    };

    const onKeyDown = (event: KeyboardEvent, index: number) => {
        const steps: Record<string, number> = { ArrowLeft: -1, ArrowDown: -1, ArrowRight: 1, ArrowUp: 1, PageDown: -10, PageUp: 10 };
        const step = steps[event.key];
        if (step === undefined) return;
        event.preventDefault();
        if (!isEnd(index)) commit(moved(index, stops[index].pos + step));
    };

    return (
        <div>
            <div inert={disabled} className={clsx("px-4", disabled && "opacity-40")}>
                <div
                    ref={bar}
                    data-testid="gradient-bar"
                    className="relative h-14 cursor-copy touch-none rounded-full"
                    style={{ background: lookBackground({ mode: Mode.Gradient, parameter: formatGradient(stops), brightness: 255 }) }}
                    onPointerDown={(event) => {
                        if (event.target === event.currentTarget) add(position(event));
                    }}
                >
                    {stops.map((stop, index) => (
                        <div
                            key={index}
                            role="slider"
                            tabIndex={0}
                            aria-label={`Color stop ${index + 1} of ${stops.length}`}
                            aria-valuemin={0}
                            aria-valuemax={100}
                            aria-valuenow={stop.pos}
                            aria-readonly={isEnd(index) || undefined}
                            onFocus={() => setSelected(index)}
                            onKeyDown={(event) => onKeyDown(event, index)}
                            onPointerDown={(event) => {
                                setSelected(index);
                                event.currentTarget.setPointerCapture(event.pointerId);
                            }}
                            onPointerMove={(event) => {
                                if (isEnd(index) || !event.currentTarget.hasPointerCapture(event.pointerId)) return;
                                drag(moved(index, position(event)));
                            }}
                            onLostPointerCapture={() => {
                                if (formatGradient(latest.current) !== parameter) commit(latest.current);
                            }}
                            className={clsx(
                                "absolute top-1/2 grid h-14 w-11 -translate-x-1/2 -translate-y-1/2 touch-none place-items-center rounded-full",
                                isEnd(index) ? "cursor-pointer" : "cursor-ew-resize",
                            )}
                            style={{ left: `${stop.pos}%` }}
                        >
                            <span
                                className={clsx(
                                    "size-7 rounded-full border-[3px] border-white shadow-[0_0_0_1px_#0006]",
                                    index === selected && "ring-2 ring-ink ring-offset-2 ring-offset-bg",
                                )}
                                style={{ background: cssColor(stop) }}
                            />
                        </div>
                    ))}
                </div>
            </div>
            <div className="mb-8 mt-4 flex flex-wrap gap-3">
                <Button disabled={disabled || stops.length >= MAX_STOPS} onClick={addInWidestGap}>Add color</Button>
                <Button disabled={disabled || isEnd(selected)} onClick={remove}>Remove color</Button>
            </div>
            <ColorControl
                color={stops[selected]}
                disabled={disabled}
                onDrag={(color) => drag(recolored(color))}
                onCommit={(color) => commit(recolored(color))}
            />
        </div>
    );
}
