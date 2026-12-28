"use client"
import Link from "next/link";
import { useState } from "react";
import { MATRIX, type Light, type PlugInfo } from "@db/data";
import { lookBackground } from "@lib/look";
import type { HomeControls } from "@lib/useHome";
import Button from "@components/Button";
import ConfirmDialog from "@components/ConfirmDialog";
import { lightText } from "@components/lightText";
import PlugSwitch from "@components/PlugSwitch";
import Slider from "@components/Slider";

// plug is only given if it powers nothing but this light
export default function LightRow({ light, plug, home, onEditPlug }: {
    light: Light;
    plug?: PlugInfo;
    home: HomeControls;
    onEditPlug?(plug: PlugInfo): void; // only given while editing
}) {
    const [dragged, setDragged] = useState<number | null>(null);
    const [deleting, setDeleting] = useState(false);
    const { mode, parameter } = light;
    const dots = light.type === MATRIX;
    const adjustable = light.state !== "off" && light.state !== "unreachable";
    return (
        <article aria-label={light.name} className="min-w-0">
            <div className="flex min-h-11 items-center justify-between gap-4">
                <Link href={`/devices/${light.id}`} className="group flex min-h-11 min-w-0 items-baseline gap-3 rounded-lg pt-2">
                    <h3 className="truncate pb-1 text-xl font-medium underline decoration-line decoration-2 underline-offset-4 transition-colors group-hover:decoration-ink">
                        {light.name}
                    </h3>
                    <p className="max-w-[60%] shrink-0 truncate tabular-nums text-muted">
                        {lightText({ ...light, brightness: dragged ?? light.brightness })}
                    </p>
                </Link>
                {!onEditPlug && plug && <PlugSwitch plug={plug} label={`Power of ${light.name}`} home={home} />}
            </div>
            {onEditPlug && (
                <div className="flex gap-2">
                    {plug && <Button onClick={() => onEditPlug(plug)}>Edit plug</Button>}
                    <Button className="text-danger" aria-label={`Delete ${light.name}`} onClick={() => setDeleting(true)}>
                        Delete
                    </Button>
                </div>
            )}
            {!onEditPlug && adjustable && (
                <Slider
                    label={`Brightness of ${light.name}`}
                    min={0}
                    max={255}
                    value={light.brightness}
                    fill={lookBackground(light)}
                    lamp={{ lit: light.state === "on", dots }}
                    disabled={!home.usable}
                    onDrag={setDragged}
                    onCommit={(brightness) => {
                        home.setLook(light.id, { mode, parameter, brightness });
                        setDragged(null);
                    }}
                />
            )}
            {!onEditPlug && !adjustable && (
                <div aria-hidden className="relative h-11"><div className="tube" data-dots={dots || undefined} /></div>
            )}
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
