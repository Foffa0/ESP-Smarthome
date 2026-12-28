"use client"
import { groupLights } from "@lib/home";
import type { HomeControls } from "@lib/useHome";
import LightTile from "@components/LightTile";
import PlugGroup from "@components/PlugGroup";

const GRID = "grid grid-cols-2 gap-3 sm:grid-cols-[repeat(auto-fill,minmax(220px,1fr))] sm:gap-4";

export default function Lights({ home }: { home: HomeControls }) {
    // Wide frames first, so that they leave no gaps between the tiles
    const groups = (home.state ? groupLights(home.state) : [])
        .sort((a, b) => Number(b.lights.length > 1) - Number(a.lights.length > 1));
    return (
        <section aria-labelledby="lights" className="mt-10">
            <h2 id="lights" className="mb-3 text-2xl font-semibold">Lights</h2>
            {home.loading && (
                <div className={GRID}>
                    {[0, 1, 2, 3].map((i) => <div key={i} className="h-56 animate-pulse rounded-3xl bg-panel" />)}
                </div>
            )}
            {home.state?.lights.length === 0 && <p className="mb-4 text-muted">A light appears here when it connects.</p>}
            <div className={GRID}>
                {groups.map(({ plug, lights }) =>
                    lights.length === 1
                        ? <LightTile key={`light-${lights[0].id}`} light={lights[0]} plug={plug ?? undefined} home={home} />
                        : <PlugGroup key={`plug-${plug!.id}`} plug={plug!} lights={lights} home={home} />)}
            </div>
        </section>
    );
}
