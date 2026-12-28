import clsx from "clsx";
import type { CSSProperties } from "react";
import type { Look } from "@db/data";
import { lookBackground } from "@lib/look";

const kinds: Record<number, string> = { 0: "strip", 1: "bulb" };

// What the styles need to know about a light: what it shows, and how bright it is (0 to 1)
export const lightStyle = (look: Look, lit: boolean) => ({
    "--paint": lookBackground(look),
    "--level": lit && look.brightness > 0 ? 0.3 + (0.7 * look.brightness) / 255 : 0,
}) as CSSProperties;

// Draws a light as it currently looks in a room
export default function LightPreview({ type, look, lit, size }: {
    type: number;
    look: Look;
    lit: boolean;
    size: "card" | "large";
}) {
    return (
        <div
            aria-hidden
            className={clsx("room", size === "card" ? "h-32 sm:h-40" : "h-60 rounded-3xl sm:h-80 lg:h-[26rem]")}
            data-kind={kinds[type] ?? "matrix"}
            data-lit={(lit && look.brightness > 0) || undefined}
            style={lightStyle(look, lit)}
        >
            <div className="glow" />
            <div className="floor"><div /></div>
            {type === 1 && <div className="cord" />}
            <div className="halo" />
            <div className="fixture" />
        </div>
    );
}
