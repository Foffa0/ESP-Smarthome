"use client"
import { useCallback, useRef, useState } from "react";
import useSWR from "swr";
import { showToast } from "@components/Toasts";
import type { HomeState, Look } from "@db/data";

const REFRESH_MS = 2500;
// Without a limit, a request over a dead connection can hang for minutes
const LOAD_TIMEOUT_MS = 5000;
// Switching a plug and activating a scene wait up to three seconds for the plugs to confirm
const SEND_TIMEOUT_MS = 10_000;
const UNREACHABLE = "Can't reach the smarthome site";

const load = async (url: string): Promise<HomeState> => {
    const response = await fetch(url, { cache: "no-store", signal: AbortSignal.timeout(LOAD_TIMEOUT_MS) });
    if (!response.ok) throw new Error(`${response.status}`);
    return response.json();
};

const send = async (path: string, body: unknown): Promise<Response> => {
    let response: Response;
    try {
        response = await fetch(path, {
            method: "POST",
            body: JSON.stringify(body),
            signal: AbortSignal.timeout(SEND_TIMEOUT_MS),
        });
    } catch {
        throw new Error(UNREACHABLE);
    }
    if (response.ok) return response;
    // Expected errors come with an explanation, a crash doesn't
    throw new Error(response.status === 500 ? "Something went wrong" : await response.text());
};

export function useHome() {
    const { data: state, error, isLoading, mutate } = useSWR("/api/state", load, {
        refreshInterval: REFRESH_MS,
        // Without this, going offline would stop the requests and nobody would notice
        refreshWhenOffline: true,
        // By default, a refresh is skipped if an answer arrived in the last two seconds, which
        // is always the case when answers take longer than half a second
        dedupingInterval: 500,
        // Polling pauses after an error, so keep trying at the same pace
        onErrorRetry: (_error, _key, _config, revalidate, options) => {
            setTimeout(() => revalidate(options), REFRESH_MS);
        },
    });
    const [pending, setPending] = useState<ReadonlySet<number>>(new Set());
    const running = useRef(new Set<number>());

    const call = useCallback(async (path: string, body: unknown): Promise<Response | null> => {
        try {
            const response = await send(path, body);
            await mutate();
            return response;
        } catch (e) {
            showToast((e as Error).message);
            return null;
        }
    }, [mutate]);

    // Shows the new look at once, and the old one again if it couldn't be sent
    const setLook = useCallback(async (id: number, look: Look) => {
        try {
            await mutate(async () => { await send("/api/device/setData", { id, ...look }); return undefined; }, {
                optimisticData: (current) => ({
                    ...current!,
                    lights: current!.lights.map((light) => (light.id === id ? { ...light, ...look } : light)),
                }),
                rollbackOnError: true,
                populateCache: false,
            });
        } catch (e) {
            showToast((e as Error).message);
        }
    }, [mutate]);

    // Never shows a state that the plug hasn't confirmed
    const setPower = useCallback(async (plugId: number, on: boolean) => {
        if (running.current.has(plugId)) return;
        running.current.add(plugId);
        setPending(new Set(running.current));
        await call("/api/plug/setPower", { id: plugId, on });
        running.current.delete(plugId);
        setPending(new Set(running.current));
    }, [call]);

    const siteReachable = error === undefined;
    return {
        state,
        loading: isLoading && state === undefined,
        siteReachable,
        usable: siteReachable && state?.connected === true,
        setLook,
        setPower,
        isPending: (plugId: number) => pending.has(plugId),
        call,
    };
}

export type HomeControls = ReturnType<typeof useHome>;
