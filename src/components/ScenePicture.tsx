import type { CSSProperties } from "react";
import type { SceneLook } from "@db/data";
import { lookBackground } from "@lib/look";

const STRIP = 0;
const BULB = 1;
const MAX_STRIPS = 4;
const MAX_OTHERS = 2;

const style = (look: SceneLook) => ({
    "--paint": lookBackground(look),
    "--level": look.powered && look.brightness > 0 ? 0.35 + (0.65 * look.brightness) / 255 : 0,
}) as CSSProperties;

// Draws the lights of a scene on one wall: strips below each other, bulbs and matrices next to them
export default function ScenePicture({ looks }: { looks: SceneLook[] }) {
    // The ones that shine come first, so that they aren't the ones left out
    const sorted = [...looks].sort((a, b) => Number(b.powered && b.brightness > 0) - Number(a.powered && a.brightness > 0));
    const strips = sorted.filter((look) => look.type === STRIP).slice(0, MAX_STRIPS);
    const others = sorted.filter((look) => look.type !== STRIP).slice(0, MAX_OTHERS);
    return (
        <span aria-hidden className="scene-picture">
            {strips.length > 0 && (
                <span className="strips">
                    {strips.map((look, i) => <span key={i} className="strip" style={style(look)}><span /></span>)}
                </span>
            )}
            {others.map((look, i) => (
                <span key={i} className={look.type === BULB ? "bulb" : "matrix"} style={style(look)}><span /></span>
            ))}
        </span>
    );
}
