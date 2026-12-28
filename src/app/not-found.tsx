import HomeLink from "@components/HomeLink";
import Message from "@components/Message";

export default function NotFound() {
    return <Message title="Page not found" body="There is nothing at this address."><HomeLink /></Message>;
}
