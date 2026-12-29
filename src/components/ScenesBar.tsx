"use client"
import { useState } from "react";
import type { SceneInfo } from "@db/data";
import type { HomeControls } from "@lib/useHome";
import Button from "@components/Button";
import ConfirmDialog from "@components/ConfirmDialog";
import { GRID } from "@components/grid";
import ScenePicture from "@components/ScenePicture";
import SceneDialog from "@components/SceneDialog";
import { showToast } from "@components/Toasts";

const list = new Intl.ListFormat("en");

export default function ScenesBar({ home }: { home: HomeControls }) {
    const [editing, setEditing] = useState(false);
    const [saving, setSaving] = useState(false);
    const [deleting, setDeleting] = useState<SceneInfo | null>(null);
    const [activating, setActivating] = useState<number | null>(null);
    const scenes = home.state?.scenes ?? [];

    const activate = async ({ id, name }: SceneInfo) => {
        setActivating(id);
        const response = await home.call("/api/scene/activateScene", { id });
        setActivating(null);
        if (!response) return;
        const { failedPlugs } = await response.json() as { failedPlugs: string[] };
        if (failedPlugs.length > 0) showToast(`${name} is on, but ${list.format(failedPlugs)} didn't respond`);
    };

    return (
        <section aria-labelledby="scenes">
            <div className="mb-4 flex flex-wrap items-center gap-2">
                <h2 id="scenes" className="mr-auto text-3xl font-semibold tracking-tight max-[359px]:text-2xl">Scenes</h2>
                {home.state && home.state.lights.length > 0 && <Button onClick={() => setSaving(true)}>Save scene</Button>}
                {scenes.length > 0 && (
                    <Button aria-pressed={editing} onClick={() => setEditing(!editing)}>{editing ? "Done" : "Edit"}</Button>
                )}
            </div>
            {home.state && scenes.length === 0 && (
                <p className="text-muted">Set your lights the way you like them, then save them as a scene.</p>
            )}
            <div className={GRID}>
                {home.loading && [0, 1, 2].map((i) => (
                    <div key={i} className="h-36 animate-pulse rounded-3xl bg-panel sm:h-44" />
                ))}
                {scenes.map((scene) => (
                    <button
                        key={scene.id}
                        type="button"
                        aria-label={editing ? `Delete ${scene.name}` : scene.name}
                        aria-busy={activating === scene.id || undefined}
                        disabled={!editing && (!home.usable || activating !== null)}
                        onClick={() => (editing ? setDeleting(scene) : activate(scene))}
                        className={`scene relative h-36 min-w-0 overflow-hidden rounded-3xl text-left disabled:opacity-60 sm:h-44 ${activating === scene.id ? "animate-pulse" : ""}`}
                    >
                        <ScenePicture looks={scene.looks} />
                        <span className="absolute inset-x-0 bottom-0 flex items-baseline justify-between gap-3 px-4 pb-3.5">
                            <span className="truncate text-xl font-semibold leading-tight">{scene.name}</span>
                            {editing && <span className="font-semibold text-danger">Delete</span>}
                        </span>
                    </button>
                ))}
            </div>
            {saving && <SceneDialog home={home} onClose={() => setSaving(false)} />}
            {deleting && (
                <ConfirmDialog
                    title={`Delete ${deleting.name}?`}
                    body="The lights stay as they are."
                    action="Delete"
                    onConfirm={async () => { await home.call("/api/scene/deleteScene", { id: deleting.id }); }}
                    onClose={() => setDeleting(null)}
                />
            )}
        </section>
    );
}
