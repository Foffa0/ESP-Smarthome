"use client"
import { useEffect, useRef, useState } from "react";

const EVENT = "smarthome-toast";
const SHOWN_MS = 5000;

export const showToast = (message: string) => {
    window.dispatchEvent(new CustomEvent(EVENT, { detail: message }));
};

export default function Toasts() {
    const [message, setMessage] = useState("");
    const box = useRef<HTMLDivElement>(null);

    useEffect(() => {
        let timer: ReturnType<typeof setTimeout>;
        const hide = () => {
            if (box.current?.matches(":popover-open")) box.current.hidePopover();
        };
        const show = (event: Event) => {
            setMessage((event as CustomEvent<string>).detail);
            // Opening the popover again puts it on top of any dialog
            hide();
            box.current?.showPopover();
            clearTimeout(timer);
            timer = setTimeout(hide, SHOWN_MS);
        };
        window.addEventListener(EVENT, show);
        return () => {
            clearTimeout(timer);
            window.removeEventListener(EVENT, show);
        };
    }, []);

    return (
        <div
            ref={box}
            popover="manual"
            role="alert"
            className="inset-x-4 bottom-6 top-auto mx-auto my-0 w-fit max-w-[min(28rem,calc(100vw-2rem))] break-words rounded-2xl bg-ink px-5 py-3 text-center font-medium text-bg shadow-lg"
        >
            {message}
        </div>
    );
}
