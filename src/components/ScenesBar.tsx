"use client"
import { useState } from "react";
import type { SceneInfo } from "@db/data";
import type { HomeControls } from "@lib/useHome";
import Button from "@components/Button";
import ConfirmDialog from "@components/ConfirmDialog";
import { lightStyle } from "@components/LightPreview";
import SceneDialog from "@components/SceneDialog";
import { showToast } from "@components/Toasts";

const list = new Intl.ListFormat("en");

// The scene's lights, shining next to each other
function ScenePreview({ scene }: { scene: SceneInfo }) {
    return (
        <span aria-hidden className="flex h-20 gap-1 overview w-full overflow-hidden p-2.5 pb-0">
            {scene.looks.slice(0, 5).map((look, i) => (
                <span key={i} className="beam small" style={lightStyle(look, true)}>
                    <span className="shine"><span /></span>
                    <span className="lamp"><span /></span>
                </span>
            ))}
        </span>
    );
}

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
        <section aria-labelledby="scenes" className="mt-10">
            <div className="mb-3 flex min-h-11 flex-wrap items-center gap-2">
                <h2 id="scenes" className="mr-auto text-2xl font-medium">Scenes</h2>
                {home.state && home.state.lights.length > 0 && <Button onClick={() => setSaving(true)}>Save scene</Button>}
                {scenes.length > 0 && (
                    <Button aria-pressed={editing} onClick={() => setEditing(!editing)}>{editing ? "Done" : "Edit"}</Button>
                )}
            </div>
            {home.state && scenes.length === 0 && (
                <p className="text-muted">Set your lights the way you like them, then save them as a scene.</p>
            )}
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-[repeat(auto-fill,minmax(180px,1fr))] sm:gap-4">
                {scenes.map((scene) => (
                    <button
                        key={scene.id}
                        type="button"
                        aria-label={editing ? `Delete ${scene.name}` : scene.name}
                        aria-busy={activating === scene.id || undefined}
                        disabled={!editing && (!home.usable || activating !== null)}
                        onClick={() => (editing ? setDeleting(scene) : activate(scene))}
                        className={`card flex min-w-0 flex-col overflow-hidden rounded-2xl text-left text-lg font-medium transition-colors hover:brightness-125 disabled:opacity-60 ${activating === scene.id ? "animate-pulse" : ""}`}
                    >
                        <ScenePreview scene={scene} />
                        <span className="flex w-full items-baseline justify-between gap-3 px-4 py-3">
                            <span className="truncate">{scene.name}</span>
                            {editing && <span className="text-base text-danger">Delete</span>}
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
