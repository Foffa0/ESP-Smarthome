"use client"
import clsx from "clsx";
import Link from "next/link";
import { useState } from "react";
import type { Light, PlugInfo } from "@db/data";
import { lookBackground } from "@lib/look";
import type { HomeControls } from "@lib/useHome";
import LightPreview from "@components/LightPreview";
import { lightText } from "@components/lightText";
import PlugSwitch from "@components/PlugSwitch";
import Slider from "@components/Slider";

// plug is only given if it powers nothing but this light
export default function LightTile({ light, plug, home, framed = false }: {
    light: Light;
    plug?: PlugInfo;
    home: HomeControls;
    framed?: boolean; // whether it sits inside of a plug's frame
}) {
    const [dragged, setDragged] = useState<number | null>(null);
    const { mode, parameter } = light;
    const shown = { ...light, brightness: dragged ?? light.brightness };
    const adjustable = light.state !== "off" && light.state !== "unreachable";
    return (
        <article
            aria-label={light.name}
            className={clsx("flex min-w-0 flex-col overflow-hidden rounded-3xl", framed ? "bg-bg" : "bg-panel")}
        >
            <Link href={`/devices/${light.id}`} className="block min-w-0 rounded-3xl focus-visible:-outline-offset-4">
                <LightPreview type={light.type} look={shown} lit={light.state === "on"} size="tile" />
                <h3 className="truncate px-4 pt-3 text-lg font-semibold leading-tight">{light.name}</h3>
                <p className="truncate px-4 tabular-nums text-muted">{lightText(shown)}</p>
            </Link>
            <div className="mt-auto px-4 pb-3">
                {adjustable && (
                    <Slider
                        label={`Brightness of ${light.name}`}
                        min={0}
                        max={255}
                        value={light.brightness}
                        fill={lookBackground(light)}
                        disabled={!home.usable}
                        onDrag={setDragged}
                        onCommit={(brightness) => {
                            home.setLook(light.id, { mode, parameter, brightness });
                            setDragged(null);
                        }}
                    />
                )}
                {plug && (
                    <div className="flex justify-end">
                        <PlugSwitch plug={plug} label={`Power of ${light.name}`} home={home} />
                    </div>
                )}
            </div>
        </article>
    );
}
