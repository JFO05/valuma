import Link from "next/link";
import { Badge } from "@/components/ui/badge";
import { AREA_DD_LABELS } from "@/lib/due-diligence/itens";
import { SEVERIDADE_LABELS, type PontoAtencao, type SeveridadePonto } from "@/lib/due-diligence/pontos-atencao";

const VARIANTE: Record<SeveridadePonto, "erro" | "atencao" | "neutro"> = {
  alta: "erro",
  media: "atencao",
  baixa: "neutro",
};

/** Pontos de atenção de DD (RG-106), alta severidade primeiro. */
export function PontosAtencaoLista({
  processoId,
  pontos,
  podeEditar,
}: {
  processoId: string;
  pontos: PontoAtencao[];
  podeEditar: boolean;
}) {
  if (pontos.length === 0) {
    return <p className="text-sm text-zinc-500">Nenhum ponto de atenção identificado nos dados informados.</p>;
  }

  return (
    <ul className="flex flex-col gap-2">
      {pontos.map((ponto) => {
        const href =
          ponto.onde.tipo === "dd"
            ? `#item-${ponto.onde.itemId}`
            : podeEditar
              ? `/intake/${processoId}/${ponto.onde.fase}`
              : null;
        return (
          <li key={ponto.id} className="flex flex-col gap-1 rounded-xl border border-zinc-100 p-4 dark:border-zinc-800">
            <div className="flex flex-wrap items-center gap-2">
              <Badge variante={VARIANTE[ponto.severidade]}>{SEVERIDADE_LABELS[ponto.severidade]}</Badge>
              <span className="text-xs text-zinc-500">{AREA_DD_LABELS[ponto.area]}</span>
            </div>
            <p className="text-sm font-medium text-ink dark:text-zinc-50">{ponto.titulo}</p>
            <p className="text-sm text-zinc-600 dark:text-zinc-400">{ponto.explicacao}</p>
            {href && (
              <Link href={href} className="w-fit text-sm underline">
                {ponto.onde.tipo === "dd" ? "Ver item do checklist" : "Corrigir no intake"}
              </Link>
            )}
          </li>
        );
      })}
    </ul>
  );
}
