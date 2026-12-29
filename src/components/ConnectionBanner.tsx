"use client"
import { useHome } from "@lib/useHome";

export default function ConnectionBanner() {
    const { state, siteReachable } = useHome();
    const message = !siteReachable
        ? "Can't reach the smarthome site"
        : state?.connected === false ? "No connection to the lights" : null;
    return (
        <div role="status" className="relative z-10">
            {message && (
                <p className="mx-auto mt-3 w-fit max-w-[calc(100%-2rem)] rounded-2xl border border-line bg-panel px-5 py-2 text-center">
                    <strong className="font-semibold">{message}</strong>
                    <span className="block text-sm text-muted">Trying again…</span>
                </p>
            )}
        </div>
    );
}
