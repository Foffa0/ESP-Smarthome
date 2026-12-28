"use client"
import clsx from "clsx";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { Mode, type HomeState, type Light, type Look } from "@db/data";
import { percent } from "@lib/home";
import { formatColor, lookBackground, normalizeParameter, parseColor } from "@lib/look";
import { useHome, type HomeControls } from "@lib/useHome";
import ColorControl from "@components/ColorControl";
import EffectControl from "@components/EffectControl";
import GradientEditor from "@components/GradientEditor";
import HomeLink from "@components/HomeLink";
import LightPreview from "@components/LightPreview";
import { lightText } from "@components/lightText";
import Message from "@components/Message";
import ModeTabs from "@components/ModeTabs";
import PlugSwitch from "@components/PlugSwitch";
import Slider from "@components/Slider";

const MATRIX = 2;
const list = new Intl.ListFormat("en");

export default function LightPage({ id }: { id: number }) {
    const home = useHome();
    if (!home.state) return <p role="status" className="py-16 text-center text-muted">Loading…</p>;
    const light = home.state.lights.find((l) => l.id === id);
    if (!light) {
        return <Message title="Light not found" body="It may have been deleted."><HomeLink /></Message>;
    }
    return <Controls light={light} state={home.state} home={home} />;
}

function Controls({ light, state, home }: { light: Light; state: HomeState; home: HomeControls }) {
    // What the preview shows while a control is being dragged
    const [preview, setPreview] = useState<Partial<Look> | null>(null);
    const shown = { ...light, ...preview };
    const disabled = !home.usable;

    // The last parameter of each mode, to come back to when switching between them
    const remembered = useRef<Partial<Record<Mode, string>>>({});
    useEffect(() => { remembered.current[light.mode] = light.parameter; }, [light.mode, light.parameter]);

    const commit = (change: Partial<Look>) => {
        const { mode, parameter, brightness } = light;
        home.setLook(light.id, { mode, parameter, brightness, ...change });
        setPreview(null);
    };

    const modes = [
        Mode.Color,
        ...(light.type === MATRIX ? [] : [Mode.Gradient]),
        ...(light.effects.length === 0 ? [] : [Mode.Effect]),
    ];
    const mode = modes.includes(light.mode) ? light.mode : Mode.Color;

    const plug = state.plugs.find((p) => p.id === light.plugId);
    const others = state.lights.filter((l) => plug && l.plugId === plug.id && l.id !== light.id).map((l) => l.name);

    return (
        <div className={clsx("grid gap-8 transition-opacity min-[900px]:grid-cols-2", disabled && "opacity-60")}>
            <div className="min-w-0 self-start min-[900px]:sticky min-[900px]:top-6">
                <Link href="/" className="mb-2 inline-flex min-h-11 items-center gap-2 font-semibold">
                    <span aria-hidden>←</span> All lights
                </Link>
                <LightPreview type={light.type} look={shown} lit={light.state === "on"} size="large" />
                <div className="mt-5 flex items-start justify-between gap-4">
                    <div className="min-w-0">
                        <h1 className="break-words text-4xl font-semibold leading-tight tracking-tight">{light.name}</h1>
                        <p className="mt-1 text-lg tabular-nums text-muted">{lightText(shown)}</p>
                    </div>
                    {plug && <PlugSwitch plug={plug} label={`Power of ${light.name}`} home={home} />}
                </div>
                {others.length > 0 && <p className="mt-2 break-words text-muted">Also switches {list.format(others)}</p>}
                {light.state !== "on" && <p className="mt-2 text-muted">Changes apply when it next connects</p>}
            </div>

            <div className="min-w-0 rounded-3xl bg-panel p-4 sm:p-6">
                <div className="flex justify-between font-semibold">
                    <h2>Brightness</h2>
                    <p className="tabular-nums">{percent(shown.brightness)}</p>
                </div>
                <Slider
                    label="Brightness"
                    min={0}
                    max={255}
                    value={light.brightness}
                    fill={lookBackground(shown)}
                    disabled={disabled}
                    onDrag={(brightness) => setPreview({ brightness })}
                    onCommit={(brightness) => commit({ brightness })}
                />
                <div className="mb-6 mt-4">
                    <ModeTabs
                        modes={modes}
                        active={mode}
                        disabled={disabled}
                        onChange={(next) => commit({
                            mode: next,
                            parameter: normalizeParameter(next, remembered.current[next] ?? ""),
                        })}
                    />
                </div>
                <div role="tabpanel" id="mode-panel" aria-labelledby={`tab-${mode}`}>
                    {mode === Mode.Color && (
                        <ColorControl
                            color={parseColor(light.parameter)}
                            disabled={disabled}
                            onDrag={(color) => setPreview({ mode, parameter: formatColor(color) })}
                            onCommit={(color) => commit({ mode, parameter: formatColor(color) })}
                        />
                    )}
                    {mode === Mode.Gradient && (
                        <GradientEditor
                            parameter={light.parameter}
                            disabled={disabled}
                            onDrag={(parameter) => setPreview({ parameter })}
                            onCommit={(parameter) => commit({ parameter })}
                        />
                    )}
                    {mode === Mode.Effect && (
                        <EffectControl
                            effects={light.effects}
                            parameter={light.parameter}
                            disabled={disabled}
                            onCommit={(parameter) => commit({ parameter })}
                        />
                    )}
                </div>
            </div>
        </div>
    );
}
