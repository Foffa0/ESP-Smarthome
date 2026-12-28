import clsx from "clsx";
import type { Light, PlugInfo } from "@db/data";
import type { HomeControls } from "@lib/useHome";
import Button from "@components/Button";
import LightCard from "@components/LightCard";
import PlugIcon from "@components/PlugIcon";
import PlugSwitch from "@components/PlugSwitch";

const description = (plug: PlugInfo, lights: number) => {
    if (!plug.online) return "Plug unreachable";
    return lights === 0 ? "No lights yet" : `Powers ${lights} lights`;
};

// A plug that powers several lights, or none
export default function PlugGroup({ plug, lights, home, onEditPlug }: {
    plug: PlugInfo;
    lights: Light[];
    home: HomeControls;
    onEditPlug?(plug: PlugInfo): void; // only given while editing
}) {
    return (
        <section
            aria-label={plug.name}
            className={clsx(
                "min-w-0 rounded-[2rem] border border-line bg-panel p-3",
                lights.length === 2 ? "col-span-2" : lights.length > 2 && "col-span-full",
                lights.length === 0 && "col-span-2 self-start sm:col-span-1",
            )}
        >
            <div className="flex min-h-12 items-center gap-3 px-1">
                <PlugIcon on={plug.online && plug.on === true} />
                <div className="mr-auto min-w-0">
                    <h3 className="truncate text-lg font-medium leading-tight">{plug.name}</h3>
                    <p className="truncate text-muted">{description(plug, lights.length)}</p>
                </div>
                {onEditPlug
                    ? <Button className="shrink-0" onClick={() => onEditPlug(plug)}>Edit plug</Button>
                    : <PlugSwitch plug={plug} label={`Power of ${plug.name}`} home={home} />}
            </div>
            {lights.length > 0 && (
                <div className={clsx("mt-3 grid grid-cols-2 gap-3", lights.length > 2 && "sm:grid-cols-[repeat(auto-fill,minmax(210px,1fr))]")}>
                    {lights.map((light) => <LightCard key={light.id} light={light} home={home} onEditPlug={onEditPlug} />)}
                </div>
            )}
        </section>
    );
}
