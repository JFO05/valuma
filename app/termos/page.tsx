import type { Metadata } from "next";
import { PaginaLegal } from "@/components/legal/pagina-legal";
import { TERMOS_DE_USO } from "@/lib/content/legal";

export const metadata: Metadata = { title: "Termos de uso — ValuM&A" };

export default function TermosPage() {
  return <PaginaLegal titulo="Termos de uso" secoes={TERMOS_DE_USO} />;
}
