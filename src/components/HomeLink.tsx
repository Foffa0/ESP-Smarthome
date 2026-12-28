import Link from "next/link";

export default function HomeLink() {
    return (
        <Link href="/" className="inline-flex min-h-11 items-center rounded-full bg-ink px-5 font-semibold text-bg">
            Back to all lights
        </Link>
    );
}
