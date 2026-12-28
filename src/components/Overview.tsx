import type { HomeState } from "@db/data";
import { formatPower, summary } from "@lib/home";
import { lightStyle } from "@components/LightPreview";

// All lights next to each other, shining into the same room
export default function Overview({ state }: { state?: HomeState }) {
    const metered = state?.plugs.filter((plug) => plug.online && plug.on && plug.power !== null) ?? [];
    const watts = metered.reduce((sum, plug) => sum + plug.power!, 0);
    return (
        <div className="overview relative flex h-60 items-end overflow-hidden rounded-[2rem] p-5 sm:h-72 sm:p-8">
            <div aria-hidden className="absolute inset-x-5 inset-y-0 flex gap-2 sm:inset-x-8">
                {state?.lights.map((light) => (
                    <div key={light.id} className="beam" style={lightStyle(light, light.state === "on")}>
                        <div className="shine"><div /></div>
                        <div className="lamp"><div /></div>
                    </div>
                ))}
            </div>
            <div className="relative flex w-full flex-wrap items-end justify-between gap-x-6">
                <h1 className="text-4xl font-medium leading-tight sm:text-5xl">{state ? summary(state.lights) : "Your lights"}</h1>
                {metered.length > 0 && <p className="text-lg tabular-nums sm:pb-1">{formatPower(watts)} in use</p>}
            </div>
        </div>
    );
}
