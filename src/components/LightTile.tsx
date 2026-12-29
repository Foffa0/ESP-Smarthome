"use client"
import clsx from "clsx";
import Link from "next/link";
import { useState } from "react";
import type { Light, PlugInfo } from "@db/data";
import { lookBackground } from "@lib/look";
import type { HomeControls } from "@lib/useHome";
import Button from "@components/Button";
import ConfirmDialog from "@components/ConfirmDialog";
import LightPreview from "@components/LightPreview";
import { lightText } from "@components/lightText";
import PlugSwitch from "@components/PlugSwitch";
import Slider from "@components/Slider";

// plug is only given if it powers nothing but this light
export default function LightTile({ light, plug, home, framed = false, onEditPlug }: {
    light: Light;
    plug?: PlugInfo;
    home: HomeControls;
    framed?: boolean; // whether it sits inside of a plug's frame
    onEditPlug?(plug: PlugInfo): void; // only given while editing
}) {
    const [dragged, setDragged] = useState<number | null>(null);
    const [deleting, setDeleting] = useState(false);
    const editing = onEditPlug !== undefined;
    const { mode, parameter } = light;
    const shown = { ...light, brightness: dragged ?? light.brightness };
    const adjustable = light.state !== "off" && light.state !== "unreachable";
    return (
        <article
            aria-label={light.name}
            className={clsx("flex min-w-0 flex-col overflow-hidden rounded-3xl", framed ? "bg-bg" : "bg-panel")}
        >
            <Link href={`/devices/${light.id}`} className="flex min-w-0 flex-1 flex-col rounded-3xl focus-visible:-outline-offset-4">
                <LightPreview type={light.type} look={shown} lit={light.state === "on"} size="tile" />
                <h3 className="truncate px-4 pt-3 text-lg font-semibold leading-tight">{light.name}</h3>
                <p className="truncate px-4 tabular-nums text-muted">{lightText(shown)}</p>
            </Link>
            <div className="px-4 pb-3">
                {editing && (
                    <div className="grid gap-2 pt-3">
                        {plug && <Button onClick={() => onEditPlug(plug)}>Edit plug</Button>}
                        <Button className="text-danger" aria-label={`Delete ${light.name}`} onClick={() => setDeleting(true)}>
                            Delete
                        </Button>
                    </div>
                )}
                {!editing && adjustable && (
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
                {!editing && plug && (
                    <div className="flex justify-end">
                        <PlugSwitch plug={plug} label={`Power of ${light.name}`} home={home} />
                    </div>
                )}
            </div>
            {deleting && (
                <ConfirmDialog
                    title={`Delete ${light.name}?`}
                    body="It comes back the next time it connects."
                    action="Delete"
                    onConfirm={async () => { await home.call("/api/device/deleteDevice", { id: light.id }); }}
                    onClose={() => setDeleting(false)}
                />
            )}
        </article>
    );
}
