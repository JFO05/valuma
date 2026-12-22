"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { adicionarAoFunil } from "@/app/(app)/processos/[processoId]/compradores-actions";
import { TIPO_COMPRADOR_LABELS, type TipoComprador } from "@/lib/matchmaking/schema";
import {
  CRITERIO_MATCH_LABELS,
  NOTA_MINIMA_SUGESTAO,
  sugerido,
  type Compatibilidade,
  type SituacaoCriterio,
} from "@/lib/matchmaking/score";
import { Badge } from "@/components/ui/badge";
import { botaoSecundario } from "@/components/matchmaking/comprador-form";

export interface CompradorCompativel {
  id: string;
  nome: string;
  tipo: TipoComprador;
  compatibilidade: Compatibilidade;
  noFunil: boolean;
}

const SITUACAO: Record<SituacaoCriterio, { texto: string; variante: "sucesso" | "atencao" | "erro" | "neutro" }> = {
  compativel: { texto: "Compatível", variante: "sucesso" },
  sem_restricao: { texto: "Sem restrição", variante: "sucesso" },
  parcial: { texto: "Parcial", variante: "atencao" },
  incompativel: { texto: "Incompatível", variante: "erro" },
  nao_avaliado: { texto: "Não avaliado", variante: "neutro" },
};

export function NotaBadge({ nota }: { nota: number | null }) {
  if (nota === null) return <Badge>Sem nota</Badge>;
  const variante = nota >= 75 ? "sucesso" : nota >= NOTA_MINIMA_SUGESTAO ? "atencao" : "neutro";
  return <Badge variante={variante}>Nota {nota}</Badge>;
}

/** Compradores da carteira ordenados pela nota de compatibilidade (RG-118). */
export function Compativeis({
  processoId,
  compradores,
  podeEditar,
}: {
  processoId: string;
  /** Já ordenados (ordenarCompradores). */
  compradores: CompradorCompativel[];
  podeEditar: boolean;
}) {
  const router = useRouter();
  const [mostrarTodos, setMostrarTodos] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  const [adicionando, setAdicionando] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  const visiveis = mostrarTodos ? compradores : compradores.filter((c) => sugerido(c.compatibilidade));
  const ocultos = compradores.length - visiveis.length;

  function adicionar(id: string) {
    setErro(null);
    setAdicionando(id);
    startTransition(async () => {
      const resultado = await adicionarAoFunil(processoId, id);
      setAdicionando(null);
      if (!resultado.success) {
        setErro(resultado.error);
        return;
      }
      router.refresh();
    });
  }

  if (compradores.length === 0) {
    return (
      <p className="text-sm text-zinc-500">
        A carteira do contrato não tem compradores ativos.{" "}
        <Link href="/compradores" className="underline">
          Cadastrar compradores
        </Link>
      </p>
    );
  }

  return (
    <div className="flex flex-col gap-3">
      {erro && <p className="text-sm text-red-600 dark:text-red-400">{erro}</p>}

      {visiveis.length === 0 && (
        <p className="text-sm text-zinc-500">
          Nenhum comprador com nota a partir de {NOTA_MINIMA_SUGESTAO} e compatível em setor e valor.
        </p>
      )}

      <ul className="flex flex-col gap-2">
        {visiveis.map((c) => (
          <li key={c.id} className="rounded-xl border border-zinc-200 dark:border-zinc-800">
            <details className="group">
              <summary className="flex cursor-pointer list-none flex-wrap items-center gap-2 p-3">
                <NotaBadge nota={c.compatibilidade.nota} />
                <span className="font-medium text-ink dark:text-zinc-50">{c.nome}</span>
                <span className="text-xs text-zinc-500">{TIPO_COMPRADOR_LABELS[c.tipo]}</span>
                <span className="ml-auto text-xs text-zinc-500">
                  {c.compatibilidade.avaliados} de {c.compatibilidade.total} critérios avaliados
                </span>
              </summary>
              <div className="flex flex-col gap-3 border-t border-zinc-200 p-3 dark:border-zinc-800">
                <ul className="flex flex-col gap-2">
                  {c.compatibilidade.criterios.map((cr) => (
                    <li key={cr.criterio} className="flex flex-col gap-0.5 text-sm sm:flex-row sm:items-baseline sm:gap-2">
                      <span className="flex shrink-0 items-center gap-2 sm:w-56">
                        <span className="font-medium text-zinc-700 dark:text-zinc-300">
                          {CRITERIO_MATCH_LABELS[cr.criterio]}
                        </span>
                        <Badge variante={SITUACAO[cr.situacao].variante}>{SITUACAO[cr.situacao].texto}</Badge>
                      </span>
                      <span className="text-xs text-zinc-500">
                        {cr.motivo}
                        {cr.pontos !== null && ` (${cr.pontos.toLocaleString("pt-BR")} de ${cr.peso} pontos)`}
                      </span>
                    </li>
                  ))}
                </ul>
                {c.noFunil ? (
                  <p className="text-xs text-zinc-500">Já está no funil deste processo.</p>
                ) : (
                  podeEditar && (
                    <button
                      type="button"
                      onClick={() => adicionar(c.id)}
                      disabled={isPending}
                      className={`${botaoSecundario} w-fit`}
                    >
                      {adicionando === c.id ? "Adicionando..." : "Adicionar ao funil"}
                    </button>
                  )
                )}
              </div>
            </details>
          </li>
        ))}
      </ul>

      {(ocultos > 0 || mostrarTodos) && (
        <button
          type="button"
          onClick={() => setMostrarTodos((v) => !v)}
          className="w-fit text-sm text-zinc-600 underline dark:text-zinc-400"
        >
          {mostrarTodos ? "Mostrar só os sugeridos" : `Mostrar todos (${ocultos} com nota menor ou incompatíveis)`}
        </button>
      )}
    </div>
  );
}
