import type { Metadata } from "next";
import { notFound } from "next/navigation";
import TableroLook from "@/components/TableroLook";
import { tableroPorSlug } from "@/lib/tableros";

export function generateMetadata({ params }: { params: { slug: string } }): Metadata {
  const t = tableroPorSlug(params.slug);
  return t ? { title: `${t.titulo} · LoleardLola`, description: t.frase } : {};
}

export default function TableroPage({ params }: { params: { slug: string } }) {
  const tablero = tableroPorSlug(params.slug);
  if (!tablero) notFound();
  return (
    <div className="mx-auto max-w-3xl">
      <TableroLook tablero={tablero} />
    </div>
  );
}
