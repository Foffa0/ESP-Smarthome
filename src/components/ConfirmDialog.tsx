"use client"
import { useState } from "react";
import Button from "@components/Button";
import Dialog from "@components/Dialog";

export default function ConfirmDialog({ title, body, action, onConfirm, onClose }: {
    title: string;
    body: string;
    action: string;
    onConfirm(): Promise<void>;
    onClose(): void;
}) {
    const [busy, setBusy] = useState(false);
    const confirm = async () => {
        setBusy(true);
        await onConfirm();
        onClose();
    };
    return (
        <Dialog title={title} onClose={onClose}>
            {body && <p className="mb-6 text-muted">{body}</p>}
            <div className="flex justify-end gap-3">
                <Button onClick={onClose}>Cancel</Button>
                <Button kind="danger" busy={busy} onClick={confirm}>{action}</Button>
            </div>
        </Dialog>
    );
}
