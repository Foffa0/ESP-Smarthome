import Image from "next/image";
import Link from "next/link";

export default function Header() {
    return (
        <header className="mx-auto max-w-6xl px-4 pt-5 sm:px-6">
            <Link href="/" className="inline-flex min-h-11 items-center gap-2 font-medium">
                <Image src="/assets/img/logo.png" width={28} height={28} alt="" priority />
                Smarthome
            </Link>
        </header>
    );
}
