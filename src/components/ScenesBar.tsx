"use client"
import { useState } from "react";
import type { SceneInfo } from "@db/data";
import { lookBackground } from "@lib/look";
import type { HomeControls } from "@lib/useHome";
import Button from "@components/Button";
import ConfirmDialog from "@components/ConfirmDialog";
import SceneDialog from "@components/SceneDialog";
import { showToast } from "@components/Toasts";

const list = new Intl.ListFormat("en");

// The scene's lights, as short tubes
function Tubes({ scene }: { scene: SceneInfo }) {
    return (
        <span aria-hidden className="mt-3 flex h-2 gap-1">
            {scene.looks.slice(0, 5).map((look, i) => (
                <span
                    key={i}
                    className="flex-1 rounded-full"
                    style={{ background: look.brightness > 0 ? lookBackground(look) : "var(--line)" }}
                />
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
        <section aria-labelledby="scenes" className="mt-8">
            <div className="mb-2 flex min-h-11 flex-wrap items-center">
                <h2 id="scenes" className="mr-auto text-2xl font-medium">Scenes</h2>
                {home.state && home.state.lights.length > 0 && <Button kind="plain" onClick={() => setSaving(true)}>Save scene</Button>}
                {scenes.length > 0 && (
                    <Button kind="plain" aria-pressed={editing} onClick={() => setEditing(!editing)}>{editing ? "Done" : "Edit"}</Button>
                )}
            </div>
            {home.state && scenes.length === 0 && (
                <p className="text-muted">Set your lights the way you like them, then save them as a scene.</p>
            )}
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-1">
                {scenes.map((scene) => (
                    <button
                        key={scene.id}
                        type="button"
                        aria-label={editing ? `Delete ${scene.name}` : scene.name}
                        aria-busy={activating === scene.id || undefined}
                        disabled={!editing && (!home.usable || activating !== null)}
                        onClick={() => (editing ? setDeleting(scene) : activate(scene))}
                        className={`min-w-0 rounded-2xl bg-panel px-4 py-3.5 text-left text-lg font-medium transition-colors hover:bg-line disabled:opacity-60 ${activating === scene.id ? "animate-pulse" : ""}`}
                    >
                        <span className="flex items-baseline justify-between gap-3">
                            <span className="truncate">{scene.name}</span>
                            {editing && <span className="text-base text-danger">Delete</span>}
                        </span>
                        <Tubes scene={scene} />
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
