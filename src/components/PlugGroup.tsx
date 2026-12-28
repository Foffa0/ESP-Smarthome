import type { Light, PlugInfo } from "@db/data";
import type { HomeControls } from "@lib/useHome";
import Button from "@components/Button";
import LightRow from "@components/LightRow";
import PlugSwitch from "@components/PlugSwitch";

// A plug that powers several lights, or none. A cable leads from it to each of them.
export default function PlugGroup({ plug, lights, home, onEditPlug }: {
    plug: PlugInfo;
    lights: Light[];
    home: HomeControls;
    onEditPlug?(plug: PlugInfo): void; // only given while editing
}) {
    return (
        <section aria-label={plug.name} className="min-w-0">
            <div className="flex min-h-11 items-center justify-between gap-4">
                <div className="flex min-w-0 items-center gap-3">
                    <h3 className="truncate text-xl font-medium">{plug.name}</h3>
                    {!plug.online && <p className="shrink-0 text-muted">Plug unreachable</p>}
                    {plug.online && lights.length === 0 && <p className="shrink-0 text-muted">No lights yet</p>}
                </div>
                {onEditPlug
                    ? <Button className="shrink-0" onClick={() => onEditPlug(plug)}>Edit plug</Button>
                    : <PlugSwitch plug={plug} label={`Power of ${plug.name}`} home={home} />}
            </div>
            {lights.length > 0 && (
                <div className="cable grid gap-6 pl-8 pt-2" data-live={(plug.online && plug.on) || undefined}>
                    {lights.map((light) => <LightRow key={light.id} light={light} home={home} onEditPlug={onEditPlug} />)}
                </div>
            )}
        </section>
    );
}
