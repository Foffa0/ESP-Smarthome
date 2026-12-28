import clsx from "clsx";
import type { Light, PlugInfo } from "@db/data";
import type { HomeControls } from "@lib/useHome";
import LightTile from "@components/LightTile";
import PlugSwitch from "@components/PlugSwitch";

// A plug that powers several lights, or none
export default function PlugGroup({ plug, lights, home }: { plug: PlugInfo; lights: Light[]; home: HomeControls }) {
    return (
        <section
            aria-label={plug.name}
            className={clsx(
                "min-w-0 rounded-[2rem] border border-line bg-panel p-3",
                lights.length === 2 ? "col-span-2" : lights.length > 2 && "col-span-full",
                lights.length === 0 && "col-span-2 self-start sm:col-span-1",
            )}
        >
            <div className="flex items-center justify-between gap-3 pl-2">
                <div className="min-w-0">
                    <h3 className="truncate text-lg font-semibold leading-tight">{plug.name}</h3>
                    {!plug.online && <p className="text-muted">Plug unreachable</p>}
                    {plug.online && lights.length === 0 && <p className="text-muted">No lights yet</p>}
                </div>
                <PlugSwitch plug={plug} label={`Power of ${plug.name}`} home={home} />
            </div>
            {lights.length > 0 && (
                <div className="mt-2 grid grid-cols-2 gap-3 sm:grid-cols-[repeat(auto-fill,minmax(200px,1fr))]">
                    {lights.map((light) => <LightTile key={light.id} light={light} home={home} framed />)}
                </div>
            )}
        </section>
    );
}
