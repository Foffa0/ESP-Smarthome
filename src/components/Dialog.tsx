"use client"
import { useEffect, useId, useRef, type ReactNode } from "react";

export default function Dialog({ title, onClose, children }: { title: string; onClose(): void; children: ReactNode }) {
    const dialog = useRef<HTMLDialogElement>(null);
    const titleId = useId();

    useEffect(() => {
        if (!dialog.current?.open) dialog.current?.showModal();
    }, []);

    return (
        <dialog
            ref={dialog}
            onClose={onClose}
            aria-labelledby={titleId}
            className="m-auto w-[calc(100%-2rem)] max-w-lg rounded-3xl bg-panel p-6 text-ink"
        >
            <h2 id={titleId} className="mb-4 break-words text-2xl font-semibold">{title}</h2>
            {children}
        </dialog>
    );
}
