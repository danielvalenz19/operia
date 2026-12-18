import { notFound } from "next/navigation";
import { CommercialPage } from "../landing";
import { sectors } from "../sectors";

export const dynamicParams = false;
export function generateStaticParams() {
  return sectors.map(({ slug }) => ({ sector: slug }));
}

export async function generateMetadata({ params }: { params: Promise<{ sector: string }> }) {
  const slug = (await params).sector;
  const sector = sectors.find((item) => item.slug === slug);
  return sector ? { title: sector.title, description: sector.details } : {};
}

export default async function Page({ params }: { params: Promise<{ sector: string }> }) {
  const slug = (await params).sector;
  const sector = sectors.find((item) => item.slug === slug);
  if (!sector) notFound();
  return <CommercialPage sector={sector} />;
}
