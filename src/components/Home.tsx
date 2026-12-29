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
            {/* Only for screen readers, which need a heading for the page */}
            <h1 className="sr-only">
                {home.state ? summary(home.state.lights) : "Your lights"}
            </h1>
            <Lights home={home} />
            <hr className="divider my-8 sm:my-10" />
            <ScenesBar home={home} />
        </div>
    );
}
