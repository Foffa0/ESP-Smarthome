"use client"
import clsx from "clsx";
import { summary } from "@lib/home";
import { useHome } from "@lib/useHome";
import Columns from "@components/Columns";
import Lights from "@components/Lights";
import ScenesBar from "@components/ScenesBar";

export default function Home() {
    const home = useHome();
    return (
        <Columns className={clsx("transition-opacity", home.state && !home.usable && "opacity-60")}>
            <div className="min-w-0">
                <h1 className="text-4xl font-medium leading-tight">
                    {home.state ? summary(home.state.lights) : "Your lights"}
                </h1>
                <ScenesBar home={home} />
            </div>
            <Lights home={home} />
        </Columns>
    );
}
