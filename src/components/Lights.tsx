"use client"
import { useState } from "react";
import type { PlugInfo } from "@db/data";
import { groupLights } from "@lib/home";
import type { HomeControls } from "@lib/useHome";
import Button from "@components/Button";
import LightRow from "@components/LightRow";
import PlugDialog from "@components/PlugDialog";
import PlugGroup from "@components/PlugGroup";

export default function Lights({ home }: { home: HomeControls }) {
    const [editing, setEditing] = useState(false);
    const [dialog, setDialog] = useState<{ plug?: PlugInfo } | null>(null);
    const onEditPlug = editing ? (plug: PlugInfo) => setDialog({ plug }) : undefined;
    const groups = home.state ? groupLights(home.state) : [];
    return (
        <section aria-labelledby="lights" className="min-w-0">
            <div className="mb-4 flex min-h-11 flex-wrap items-center">
                <h2 id="lights" className="mr-auto text-2xl font-medium">Lights</h2>
                {home.state && <Button kind="plain" onClick={() => setDialog({})}>Add plug</Button>}
                {groups.length > 0 && (
                    <Button kind="plain" aria-pressed={editing} onClick={() => setEditing(!editing)}>{editing ? "Done" : "Edit"}</Button>
                )}
            </div>
            {home.loading && (
                <div className="grid gap-20 pt-14">
                    {[0, 1, 2, 3].map((i) => <div key={i} className="h-3.5 animate-pulse rounded-full bg-line" />)}
                </div>
            )}
            {home.state?.lights.length === 0 && <p className="mb-4 text-muted">A light appears here when it connects.</p>}
            <div className="grid gap-8">
                {groups.map(({ plug, lights }) =>
                    lights.length === 1
                        ? <LightRow key={`light-${lights[0].id}`} light={lights[0]} plug={plug ?? undefined} home={home} onEditPlug={onEditPlug} />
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
