"use client"
import { useState, type FormEvent } from "react";
import type { Light, PlugInfo } from "@db/data";
import type { HomeControls } from "@lib/useHome";
import Button from "@components/Button";
import ConfirmDialog from "@components/ConfirmDialog";
import Dialog from "@components/Dialog";
import TextField from "@components/TextField";

const SETUP = [
    "Open the plug's web page and go to Settings, then MQTT.",
    "Turn on MQTT. Enter the address, user name and password of the MQTT broker your lights use.",
    "Leave the topic prefix as it is, and turn on generic status updates over MQTT.",
    "Save, restart the plug, then copy its topic prefix into the field below.",
];

// Adds a plug, or edits the given one
export default function PlugDialog({ plug, lights, plugs, home, onClose }: {
    plug?: PlugInfo;
    lights: Light[];
    plugs: PlugInfo[];
    home: HomeControls;
    onClose(): void;
}) {
    const [name, setName] = useState(plug?.name ?? "");
    const [mqttPrefix, setMqttPrefix] = useState(plug?.mqttPrefix ?? "");
    const [deviceIds, setDeviceIds] = useState(() =>
        lights.filter((light) => plug && light.plugId === plug.id).map((light) => light.id));
    const [busy, setBusy] = useState(false);
    const [deleting, setDeleting] = useState(false);

    if (plug && deleting) {
        return (
            <ConfirmDialog
                title={`Delete ${plug.name}?`}
                body="Its lights stay, but can't be switched from here."
                action="Delete"
                onConfirm={async () => { await home.call("/api/plug/deletePlug", { id: plug.id }); }}
                onClose={onClose}
            />
        );
    }

    const save = async (event: FormEvent) => {
        event.preventDefault();
        setBusy(true);
        const fields = { name: name.trim(), mqttPrefix: mqttPrefix.trim(), deviceIds };
        const saved = plug
            ? await home.call("/api/plug/updatePlug", { id: plug.id, ...fields })
            : await home.call("/api/plug/addPlug", fields);
        setBusy(false);
        if (saved) onClose();
    };

    const toggle = (id: number, checked: boolean) =>
        setDeviceIds(checked ? [...deviceIds, id] : deviceIds.filter((other) => other !== id));

    return (
        <Dialog title={plug ? `Edit ${plug.name}` : "Add plug"} onClose={onClose}>
            <form onSubmit={save} className="grid gap-5">
                {!plug && (
                    <ol className="list-decimal space-y-1 pl-5 text-muted">
                        {SETUP.map((step) => <li key={step}>{step}</li>)}
                    </ol>
                )}
                <TextField label="Name" value={name} onChange={(e) => setName(e.target.value)} required maxLength={100} />
                <TextField
                    label="Topic prefix"
                    value={mqttPrefix}
                    onChange={(e) => setMqttPrefix(e.target.value)}
                    required
                    maxLength={300}
                    autoCapitalize="none"
                    autoCorrect="off"
                    spellCheck={false}
                />
                {lights.length > 0 && (
                    <fieldset className="min-w-0">
                        <legend className="mb-1 font-semibold">Lights it powers</legend>
                        {lights.map((light) => {
                            const other = plugs.find((p) => p.id === light.plugId && p.id !== plug?.id);
                            return (
                                <label key={light.id} className="flex min-h-11 cursor-pointer items-center gap-3">
                                    <input
                                        type="checkbox"
                                        className="size-5 shrink-0 accent-ink"
                                        checked={deviceIds.includes(light.id)}
                                        onChange={(e) => toggle(light.id, e.target.checked)}
                                    />
                                    <span className="min-w-0 break-words">
                                        {light.name}
                                        {other && <span className="block text-sm text-muted">Now on {other.name}</span>}
                                    </span>
                                </label>
                            );
                        })}
                    </fieldset>
                )}
                <div className="flex flex-wrap justify-end gap-3">
                    {plug && (
                        <Button className="mr-auto text-danger max-sm:order-last max-sm:w-full" onClick={() => setDeleting(true)}>Delete plug</Button>
                    )}
                    <Button onClick={onClose}>Cancel</Button>
                    <Button type="submit" kind="primary" busy={busy}>{plug ? "Save" : "Add plug"}</Button>
                </div>
            </form>
        </Dialog>
    );
}
