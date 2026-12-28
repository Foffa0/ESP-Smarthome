"use client"
import Button from "@components/Button";
import Message from "@components/Message";

export default function ErrorPage({ reset }: { reset(): void }) {
    return (
        <Message title="Something went wrong" body="This page couldn't be shown.">
            <Button kind="primary" onClick={reset}>Try again</Button>
        </Message>
    );
}
