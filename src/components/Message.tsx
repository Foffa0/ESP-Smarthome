import type { ReactNode } from "react";

// A page that has nothing to show but a message
export default function Message({ title, body, children }: { title: string; body: string; children: ReactNode }) {
    return (
        <div className="py-16 text-center">
            <h1 className="text-4xl font-semibold">{title}</h1>
            <p className="mb-6 mt-2 text-muted">{body}</p>
            {children}
        </div>
    );
}
