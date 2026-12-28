"use client"
import clsx from "clsx";
import { useHome } from "@lib/useHome";
import Lights from "@components/Lights";
import Overview from "@components/Overview";
import ScenesBar from "@components/ScenesBar";

export default function Home() {
    const home = useHome();
    return (
        <div className={clsx("transition-opacity", home.state && !home.usable && "opacity-60")}>
            <Overview state={home.state} />
            <ScenesBar home={home} />
            <Lights home={home} />
        </div>
    );
}
