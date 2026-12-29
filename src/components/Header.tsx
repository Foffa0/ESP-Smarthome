import Image from "next/image";
import Link from "next/link";

export default function Header() {
    return (
        <header className="border-b border-line">
            <div className="mx-auto max-w-6xl px-4 py-3 sm:px-6">
                <Link href="/" className="inline-flex min-h-11 items-center gap-2.5 text-xl font-semibold">
                    <Image src="/assets/img/logo.png" width={36} height={36} alt="" priority />
                    Smarthome
                </Link>
            </div>
        </header>
    );
}
