"use client"
import { hexToRgba, hsvaToRgba, rgbaToHex, rgbaToHsva, type HsvaColor } from "@uiw/color-convert";
import Wheel from "@uiw/react-color-wheel";
import clsx from "clsx";
import { useEffect, useRef, useState } from "react";
import { cssColor, formatColor, type Rgb } from "@lib/look";
import { useRelease } from "@components/useRelease";

const SWATCHES: [string, Rgb][] = [
    ["Warm white", { r: 255, g: 180, b: 107 }],
    ["White", { r: 255, g: 255, b: 255 }],
    ["Red", { r: 255, g: 0, b: 0 }],
    ["Orange", { r: 255, g: 100, b: 0 }],
    ["Yellow", { r: 255, g: 200, b: 0 }],
    ["Green", { r: 0, g: 255, b: 0 }],
    ["Teal", { r: 0, g: 255, b: 128 }],
    ["Cyan", { r: 0, g: 255, b: 255 }],
    ["Blue", { r: 0, g: 0, b: 255 }],
    ["Purple", { r: 128, g: 0, b: 255 }],
    ["Magenta", { r: 255, g: 0, b: 255 }],
    ["Pink", { r: 255, g: 0, b: 100 }],
];

const toRgb = (hsva: HsvaColor): Rgb => {
    const { r, g, b } = hsvaToRgba(hsva);
    return { r: Math.round(r), g: Math.round(g), b: Math.round(b) };
};

export default function ColorControl({ color, onCommit, onDrag, disabled = false }: {
    color: Rgb;
    onCommit(color: Rgb): void; // when a control is released
    onDrag?(color: Rgb): void;
    disabled?: boolean;
}) {
    const [dragged, setDragged] = useState<Rgb | null>(null);
    const picker = useRef<HTMLInputElement>(null);
    const wheelColor = useRef<Rgb | null>(null);
    const commit = useRef(onCommit);
    useEffect(() => { commit.current = onCommit; });

    const drag = (next: Rgb) => {
        setDragged(next);
        onDrag?.(next);
    };

    useRelease(picker, (hex) => {
        onCommit(toRgb(rgbaToHsva(hexToRgba(hex))));
        setDragged(null);
    });

    // The wheel can be released anywhere on the page
    useEffect(() => {
        const release = () => {
            if (wheelColor.current === null) return;
            commit.current(wheelColor.current);
            wheelColor.current = null;
            setDragged(null);
        };
        window.addEventListener("pointerup", release);
        window.addEventListener("pointercancel", release);
        return () => {
            window.removeEventListener("pointerup", release);
            window.removeEventListener("pointercancel", release);
        };
    }, []);

    const shown = dragged ?? color;
    return (
        <div inert={disabled} className={clsx("flex flex-wrap items-center justify-center gap-x-14 gap-y-6 sm:justify-start", disabled && "opacity-40")}>
            <div data-testid="wheel">
                <Wheel
                    width={220}
                    height={220}
                    // Always at full value, because brightness has its own slider
                    color={{ ...rgbaToHsva({ ...shown, a: 1 }), v: 100 }}
                    onChange={({ hsva }) => {
                        wheelColor.current = toRgb({ ...hsva, v: 100 });
                        drag(wheelColor.current);
                    }}
                />
            </div>
            <div className="grid justify-items-center gap-5 sm:justify-items-start">
            <div className="grid grid-cols-6 gap-1">
                {SWATCHES.map(([name, swatch]) => {
                    const chosen = formatColor(swatch) === formatColor(shown);
                    return (
                        <button
                            key={name}
                            type="button"
                            aria-label={name}
                            aria-pressed={chosen}
                            title={name}
                            onClick={() => onCommit(swatch)}
                            className="grid size-11 place-items-center rounded-full"
                        >
                            <span
                                className={clsx("size-9 rounded-full ", chosen && "ring-2 ring-ink ring-offset-4 ring-offset-bg")}
                                style={{ background: cssColor(swatch) }}
                            />
                        </button>
                    );
                })}
            </div>
            <label className="flex min-h-11 cursor-pointer items-center gap-3 font-medium">
                Exact color
                <input
                    ref={picker}
                    type="color"
                    value={rgbaToHex({ ...shown, a: 1 })}
                    onChange={(e) => drag(toRgb(rgbaToHsva(hexToRgba(e.target.value))))}
                    className="h-11 w-16 cursor-pointer rounded-xl border border-muted bg-transparent p-1"
                />
            </label>
            </div>
        </div>
    );
}
