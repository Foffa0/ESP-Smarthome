"use client"
import { useState } from "react";
import type { PlugInfo } from "@db/data";
import { groupLights } from "@lib/home";
import type { HomeControls } from "@lib/useHome";
import Button from "@components/Button";
import LightTile from "@components/LightTile";
import PlugDialog from "@components/PlugDialog";
import PlugGroup from "@components/PlugGroup";

const GRID = "grid grid-cols-2 gap-3 sm:grid-cols-[repeat(auto-fill,minmax(220px,1fr))] sm:gap-4";

export default function Lights({ home }: { home: HomeControls }) {
    const [editing, setEditing] = useState(false);
    const [dialog, setDialog] = useState<{ plug?: PlugInfo } | null>(null);
    const onEditPlug = editing ? (plug: PlugInfo) => setDialog({ plug }) : undefined;
    // Wide frames first, so that they leave no gaps between the tiles
    const groups = (home.state ? groupLights(home.state) : [])
        .sort((a, b) => Number(b.lights.length > 1) - Number(a.lights.length > 1));
    return (
        <section aria-labelledby="lights" className="mt-8 sm:mt-10">
            <div className="mb-4 flex flex-wrap items-center gap-2">
                <h2 id="lights" className="mr-auto text-3xl font-semibold tracking-tight">Lights</h2>
                {home.state && <Button onClick={() => setDialog({})}>Add plug</Button>}
                {groups.length > 0 && (
                    <Button aria-pressed={editing} onClick={() => setEditing(!editing)}>{editing ? "Done" : "Edit"}</Button>
                )}
            </div>
            {home.loading && (
                <div className={GRID}>
                    {[0, 1, 2, 3].map((i) => <div key={i} className="h-56 animate-pulse rounded-3xl bg-panel" />)}
                </div>
            )}
            {home.state?.lights.length === 0 && <p className="mb-4 text-muted">A light appears here when it connects.</p>}
            <div className={GRID}>
                {groups.map(({ plug, lights }) =>
                    lights.length === 1
                        ? <LightTile key={`light-${lights[0].id}`} light={lights[0]} plug={plug ?? undefined} home={home} onEditPlug={onEditPlug} />
                        : <PlugGroup key={`plug-${plug!.id}`} plug={plug!} lights={lights} home={home} onEditPlug={onEditPlug} />)}
            </div>
            {home.state && dialog && (
                <PlugDialog
                    plug={dialog.plug}
                    lights={home.state.lights}
                    plugs={home.state.plugs}
                    home={home}
                    onClose={() => setDialog(null)}
                />
            )}
        </section>
    );
}
