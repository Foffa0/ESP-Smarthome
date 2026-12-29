import clsx from "clsx";
import type { CSSProperties } from "react";
import type { Look } from "@db/data";
import { lookBackground } from "@lib/look";

const kinds: Record<number, string> = { 0: "strip", 1: "bulb" };

// Draws a light as it currently looks on a wall
export default function LightPreview({ type, look, lit, size }: {
    type: number;
    look: Look;
    lit: boolean;
    size: "tile" | "large";
}) {
    const shines = lit && look.brightness > 0;
    const style = {
        "--paint": lookBackground(look),
        "--level": shines ? 0.25 + (0.75 * look.brightness) / 255 : 0,
    } as CSSProperties;
    return (
        <div
            aria-hidden
            className={clsx("wall", size === "tile" ? "min-h-28 flex-1 sm:min-h-32" : "h-56 rounded-3xl sm:h-72 lg:h-96")}
            data-kind={kinds[type] ?? "matrix"}
            data-lit={shines || undefined}
            style={style}
        >
            <div className="glow" />
            {type === 1 && <div className="cord" />}
            <div className="fixture" />
        </div>
    );
}
