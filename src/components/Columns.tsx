import clsx from "clsx";
import type { ReactNode } from "react";

// What a page is about on the left, its lights on the right. One below the other on small screens.
export default function Columns({ className, children }: { className?: string; children: ReactNode }) {
    return (
        <div className={clsx("grid gap-10 lg:grid-cols-[17rem_minmax(0,1fr)] lg:gap-20", className)}>
            {children}
        </div>
    );
}
