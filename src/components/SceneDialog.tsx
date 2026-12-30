"use client"
import { useState, type FormEvent } from "react";
import type { SceneInfo } from "@db/data";
import type { HomeControls } from "@lib/useHome";
import Button from "@components/Button";
import ConfirmDialog from "@components/ConfirmDialog";
import Dialog from "@components/Dialog";
import Slider from "@components/Slider";
import Switch from "@components/Switch";
import TextField from "@components/TextField";

// The values are milliseconds per step of a fade, which wouldn't mean anything to anybody
function FadeSlider(props: { label: string; value: number; max: number; onCommit(value: number): void }) {
    return (
        <div>
            <p className="font-semibold">{props.label}</p>
            <Slider min={1} {...props} />
            <p className="flex justify-between text-sm text-muted"><span>Instant</span><span>Slow</span></p>
        </div>
    );
}

// Saves the current lights as a new scene, or edits the given one
export default function SceneDialog({ scene, home, onClose }: { scene?: SceneInfo; home: HomeControls; onClose(): void }) {
    const [name, setName] = useState(scene?.name ?? "");
    const [fadeTime, setFadeTime] = useState(scene?.fadeTime ?? 1);
    const [dimmerFadeTime, setDimmerFadeTime] = useState(scene?.dimmerFadeTime ?? 1);
    const [controlsPlugs, setControlsPlugs] = useState(scene?.controlsPlugs ?? false);
    const [busy, setBusy] = useState(false);
    const [deleting, setDeleting] = useState(false);

    if (scene && deleting) {
        return (
            <ConfirmDialog
                title={`Delete ${scene.name}?`}
                body="The lights stay as they are."
                action="Delete"
                onConfirm={async () => { await home.call("/api/scene/deleteScene", { id: scene.id }); }}
                onClose={onClose}
            />
        );
    }

    const save = async (event: FormEvent) => {
        event.preventDefault();
        setBusy(true);
        const fields = { name: name.trim(), fadeTime, dimmerFadeTime, controlsPlugs };
        const saved = scene
            ? await home.call("/api/scene/updateScene", { id: scene.id, ...fields })
            : await home.call("/api/scene/setScene", fields);
        setBusy(false);
        if (saved) onClose();
    };

    return (
        <Dialog title={scene ? `Edit ${scene.name}` : "Save scene"} onClose={onClose}>
            <form onSubmit={save} className="grid gap-5">
                {!scene && <p className="text-muted">Saves how all lights look now.</p>}
                <TextField
                    label="Name"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    required
                    pattern=".*\S.*"
                    title="Enter a name"
                    maxLength={100}
                />
                <FadeSlider label="Color fade" value={fadeTime} max={100} onCommit={setFadeTime} />
                <FadeSlider label="Brightness fade" value={dimmerFadeTime} max={50} onCommit={setDimmerFadeTime} />
                {home.state && home.state.plugs.length > 0 && (
                    <div className="flex items-center justify-between gap-4">
                        <div className="min-w-0">
                            <p className="font-semibold">Control plugs</p>
                            <p className="text-sm text-muted">
                                {scene
                                    ? "Turns plugs on or off, as they were when you saved the scene."
                                    : "Turns plugs on or off, as they are now."}
                            </p>
                        </div>
                        <Switch label="Control plugs" on={controlsPlugs} onChange={setControlsPlugs} />
                    </div>
                )}
                <div className="flex flex-wrap justify-end gap-3">
                    {scene && (
                        <Button className="mr-auto text-danger max-sm:order-last max-sm:w-full" onClick={() => setDeleting(true)}>Delete scene</Button>
                    )}
                    <Button onClick={onClose}>Cancel</Button>
                    <Button type="submit" kind="primary" busy={busy}>{scene ? "Save" : "Save scene"}</Button>
                </div>
            </form>
        </Dialog>
    );
}
