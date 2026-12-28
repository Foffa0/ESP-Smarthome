"use client"
import clsx from "clsx";
import { summary } from "@lib/home";
import { useHome } from "@lib/useHome";
import Lights from "@components/Lights";
import ScenesBar from "@components/ScenesBar";

export default function Home() {
    const home = useHome();
    return (
        <div className={clsx("transition-opacity", home.state && !home.usable && "opacity-60")}>
            <h1 className="text-4xl font-semibold tracking-tight sm:text-5xl">
                {home.state ? summary(home.state.lights) : "Your lights"}
            </h1>
            <ScenesBar home={home} />
            <Lights home={home} />
        </div>
    );
}
