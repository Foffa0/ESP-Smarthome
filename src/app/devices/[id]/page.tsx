import LightPage from "@components/LightPage";

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
    const { id } = await params;
    return <LightPage key={id} id={Number(id)} />;
}
