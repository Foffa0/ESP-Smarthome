"use client"
import Link from "next/link";
import { useState } from "react";
import type { Light, PlugInfo } from "@db/data";
import { lookBackground } from "@lib/look";
import type { HomeControls } from "@lib/useHome";
import Button from "@components/Button";
import ConfirmDialog from "@components/ConfirmDialog";
import LightPreview, { lightStyle } from "@components/LightPreview";
import { lightText } from "@components/lightText";
import PlugIcon from "@components/PlugIcon";
import PlugSwitch from "@components/PlugSwitch";
import Slider from "@components/Slider";

// plug is only given if it powers nothing but this light
export default function LightCard({ light, plug, home, onEditPlug }: {
    light: Light;
    plug?: PlugInfo;
    home: HomeControls;
    onEditPlug?(plug: PlugInfo): void; // only given while editing
}) {
    const [dragged, setDragged] = useState<number | null>(null);
    const [deleting, setDeleting] = useState(false);
    const editing = onEditPlug !== undefined;
    const { mode, parameter } = light;
    const shown = { ...light, brightness: dragged ?? light.brightness };
    const lit = light.state === "on";
    const adjustable = light.state !== "off" && light.state !== "unreachable";
    return (
        <article aria-label={light.name} className="card flex min-w-0 flex-col overflow-hidden rounded-3xl" style={lightStyle(shown, lit)}>
            <div aria-hidden className="spill" />
            <Link href={`/devices/${light.id}`} className="relative block min-w-0 rounded-3xl focus-visible:-outline-offset-4">
                <LightPreview type={light.type} look={shown} lit={lit} size="card" />
                <h3 className="truncate px-4 pt-4 text-lg font-medium leading-tight">{light.name}</h3>
                <p className="truncate px-4 pt-0.5 tabular-nums text-muted">{lightText(shown)}</p>
            </Link>
            <div className="relative mt-auto px-4 pb-3 pt-1">
                {editing && (
                    <div className="grid gap-2 pt-2">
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
                    <div className="mt-1 flex items-center border-t border-line pt-2">
                        <PlugIcon className="mr-auto max-[400px]:hidden" on={plug.online && plug.on === true} />
                        <div className="ml-auto"><PlugSwitch plug={plug} label={`Power of ${light.name}`} home={home} /></div>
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
