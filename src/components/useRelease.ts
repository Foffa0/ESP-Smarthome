import { useEffect, useRef, type RefObject } from "react";

// Calls back once the user is done with an input, such as when a slider is released.
// React's onChange fires on every movement instead; only the native event waits.
export function useRelease(input: RefObject<HTMLInputElement | null>, onRelease: (value: string) => void) {
    const latest = useRef(onRelease);
    useEffect(() => { latest.current = onRelease; });
    useEffect(() => {
        const element = input.current!;
        const release = () => latest.current(element.value);
        element.addEventListener("change", release);
        return () => element.removeEventListener("change", release);
    }, [input]);
}
