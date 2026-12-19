import type { Metadata } from "next";
import { PaginaLegal } from "@/components/legal/pagina-legal";
import { POLITICA_PRIVACIDADE } from "@/lib/content/legal";

export const metadata: Metadata = { title: "Política de privacidade — ValuM&A" };

export default function PrivacidadePage() {
  return <PaginaLegal titulo="Política de privacidade" secoes={POLITICA_PRIVACIDADE} />;
}
