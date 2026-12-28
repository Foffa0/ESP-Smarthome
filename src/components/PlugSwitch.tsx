import type { PlugInfo } from "@db/data";
import { formatPower } from "@lib/home";
import type { HomeControls } from "@lib/useHome";
import Switch from "@components/Switch";

// A plug's switch, with the power it currently draws
export default function PlugSwitch({ plug, label, home }: { plug: PlugInfo; label: string; home: HomeControls }) {
    return (
        <div className="flex shrink-0 items-center gap-3">
            {plug.online && plug.on && plug.power !== null && (
                <span className="tabular-nums text-muted">{formatPower(plug.power)}</span>
            )}
            <Switch
                label={label}
                on={plug.on === true}
                pending={home.isPending(plug.id)}
                disabled={!home.usable || !plug.online}
                onChange={(on) => home.setPower(plug.id, on)}
            />
        </div>
    );
}
