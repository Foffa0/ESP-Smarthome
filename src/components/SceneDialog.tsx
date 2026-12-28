"use client"
import { useState, type FormEvent } from "react";
import type { HomeControls } from "@lib/useHome";
import Button from "@components/Button";
import Dialog from "@components/Dialog";
import Slider from "@components/Slider";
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

export default function SceneDialog({ home, onClose }: { home: HomeControls; onClose(): void }) {
    const [name, setName] = useState("");
    const [fadeTime, setFadeTime] = useState(1);
    const [dimmerFadeTime, setDimmerFadeTime] = useState(1);
    const [busy, setBusy] = useState(false);

    const save = async (event: FormEvent) => {
        event.preventDefault();
        setBusy(true);
        const saved = await home.call("/api/scene/setScene", { name: name.trim(), fadeTime, dimmerFadeTime });
        setBusy(false);
        if (saved) onClose();
    };

    return (
        <Dialog title="Save scene" onClose={onClose}>
            <form onSubmit={save} className="grid gap-5">
                <p className="text-muted">Saves how all lights look now, and which plugs are on.</p>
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
                <div className="flex justify-end gap-3">
                    <Button onClick={onClose}>Cancel</Button>
                    <Button type="submit" kind="primary" busy={busy}>Save scene</Button>
                </div>
            </form>
        </Dialog>
    );
}
