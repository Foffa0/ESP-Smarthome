"use client"
import { useState } from "react";
import type { SceneInfo } from "@db/data";
import { lookBackground } from "@lib/look";
import type { HomeControls } from "@lib/useHome";
import Button from "@components/Button";
import { GRID } from "@components/grid";
import ConfirmDialog from "@components/ConfirmDialog";
import SceneDialog from "@components/SceneDialog";
import { showToast } from "@components/Toasts";

const list = new Intl.ListFormat("en");

function Swatches({ scene }: { scene: SceneInfo }) {
    return (
        <span aria-hidden className="flex h-14 w-full gap-1 overflow-hidden rounded-2xl sm:h-16">
            {scene.looks.slice(0, 5).map((look, i) => (
                <span key={i} className="flex-1 rounded-md bg-line">
                    <span
                        className="block h-full rounded-md"
                        // Dimmed like the light itself, but never so much that the color gets lost
                        style={{ background: lookBackground(look), opacity: look.brightness && 0.4 + (0.5 * look.brightness) / 255 }}
                    />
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
        <section aria-labelledby="scenes">
            <div className="mb-3 flex flex-wrap items-center gap-2">
                <h2 id="scenes" className="mr-auto text-2xl font-semibold">Scenes</h2>
                {home.state && home.state.lights.length > 0 && <Button onClick={() => setSaving(true)}>Save scene</Button>}
                {scenes.length > 0 && (
                    <Button aria-pressed={editing} onClick={() => setEditing(!editing)}>{editing ? "Done" : "Edit"}</Button>
                )}
            </div>
            {home.state && scenes.length === 0 && (
                <p className="text-muted">Set your lights the way you like them, then save them as a scene.</p>
            )}
            <div className={GRID}>
                {scenes.map((scene) => (
                    <button
                        key={scene.id}
                        type="button"
                        aria-label={editing ? `Delete ${scene.name}` : scene.name}
                        aria-busy={activating === scene.id || undefined}
                        disabled={!editing && (!home.usable || activating !== null)}
                        onClick={() => (editing ? setDeleting(scene) : activate(scene))}
                        className={`flex min-w-0 flex-col rounded-3xl bg-panel p-2 text-left transition-colors hover:bg-line disabled:opacity-60 ${activating === scene.id ? "animate-pulse" : ""}`}
                    >
                        <Swatches scene={scene} />
                        <span className="block w-full px-2 pb-1.5 pt-3">
                            <span className="block truncate text-lg font-semibold leading-tight">{scene.name}</span>
                            {editing
                                ? <span className="font-semibold text-danger">Delete</span>
                                : <span className="text-muted">{scene.looks.length} {scene.looks.length === 1 ? "light" : "lights"}</span>}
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
