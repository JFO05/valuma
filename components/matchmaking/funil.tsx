"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { atualizarOportunidade } from "@/app/(app)/processos/[processoId]/compradores-actions";
import { ETAPA_FUNIL_LABELS, ETAPAS_FUNIL, TIPO_COMPRADOR_LABELS, type EtapaFunil, type TipoComprador } from "@/lib/matchmaking/schema";
import type { Oportunidade } from "@/lib/matchmaking/carregar";
import { Badge } from "@/components/ui/badge";
import { NotaBadge } from "@/components/matchmaking/compativeis";
import { botaoPrimario, inputClass } from "@/components/matchmaking/comprador-form";

export interface OportunidadeFunil extends Oportunidade {
  compradorNome: string;
  compradorTipo: TipoComprador;
  compradorAtivo: boolean;
  contato: string;
  /** Nota de hoje (dados atuais); null se não deu para calcular. */
  notaAtual: number | null;
}

const formatarDataHora = (iso: string) =>
  new Intl.DateTimeFormat("pt-BR", { dateStyle: "short", timeStyle: "short", timeZone: "America/Sao_Paulo" }).format(
    new Date(iso),
  );

function CartaoOportunidade({
  processoId,
  oportunidade: o,
  podeEditar,
}: {
  processoId: string;
  oportunidade: OportunidadeFunil;
  podeEditar: boolean;
}) {
  const router = useRouter();
  const [etapa, setEtapa] = useState<EtapaFunil>(o.etapa);
  const [motivo, setMotivo] = useState(o.motivoDescarte);
  const [anotacoes, setAnotacoes] = useState(o.anotacoes);
  const [erro, setErro] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  const alterado = etapa !== o.etapa || anotacoes !== o.anotacoes || (etapa === "descartado" && motivo !== o.motivoDescarte);

  function salvar() {
    setErro(null);
    startTransition(async () => {
      const resultado = await atualizarOportunidade(processoId, o.id, {
        etapa,
        motivoDescarte: etapa === "descartado" ? motivo : "",
        anotacoes,
      });
      if (!resultado.success) {
        setErro(resultado.error);
        return;
      }
      router.refresh();
    });
  }

  return (
    <li className="rounded-xl border border-zinc-200 dark:border-zinc-800">
      <details>
        <summary className="flex cursor-pointer list-none flex-wrap items-center gap-2 p-3">
          <span className="font-medium text-ink dark:text-zinc-50">{o.compradorNome}</span>
          <span className="text-xs text-zinc-500">{TIPO_COMPRADOR_LABELS[o.compradorTipo]}</span>
          {!o.compradorAtivo && <Badge variante="atencao">Inativo na carteira</Badge>}
          <span className="ml-auto flex items-center gap-1.5">
            <NotaBadge nota={o.notaAtual} />
          </span>
        </summary>
        <div className="flex flex-col gap-3 border-t border-zinc-200 p-3 text-sm dark:border-zinc-800">
          {o.contato && <p className="text-xs text-zinc-500">Contato: {o.contato}</p>}
          <p className="text-xs text-zinc-500">
            Nota ao entrar no funil: {o.notaAoIncluir ?? "—"} · nota com os dados de hoje: {o.notaAtual ?? "—"}
          </p>

          {podeEditar ? (
            <>
              <label className="flex flex-col gap-1">
                Etapa
                <select value={etapa} onChange={(e) => setEtapa(e.target.value as EtapaFunil)} className={inputClass}>
                  {ETAPAS_FUNIL.map((e) => (
                    <option key={e} value={e}>
                      {ETAPA_FUNIL_LABELS[e]}
                    </option>
                  ))}
                </select>
              </label>
              {etapa === "descartado" && (
                <label className="flex flex-col gap-1">
                  Motivo do descarte
                  <input value={motivo} onChange={(e) => setMotivo(e.target.value)} maxLength={1000} className={inputClass} />
                </label>
              )}
              <label className="flex flex-col gap-1">
                Anotações
                <textarea
                  value={anotacoes}
                  onChange={(e) => setAnotacoes(e.target.value)}
                  maxLength={4000}
                  rows={3}
                  className={inputClass}
                />
              </label>
              {erro && <p className="text-sm text-red-600 dark:text-red-400">{erro}</p>}
              {alterado && (
                <button type="button" onClick={salvar} disabled={isPending} className={`${botaoPrimario} w-fit`}>
                  {isPending ? "Salvando..." : "Salvar"}
                </button>
              )}
            </>
          ) : (
            <>
              {o.etapa === "descartado" && o.motivoDescarte && <p>Motivo do descarte: {o.motivoDescarte}</p>}
              {o.anotacoes && <p className="whitespace-pre-line text-zinc-600 dark:text-zinc-400">{o.anotacoes}</p>}
            </>
          )}

          <div className="flex flex-col gap-1">
            <p className="text-xs font-medium text-zinc-600 dark:text-zinc-400">Histórico</p>
            <ol className="flex flex-col gap-0.5 text-xs text-zinc-500">
              {o.historico.map((h, i) => (
                <li key={`${h.em}-${i}`}>
                  {formatarDataHora(h.em)} — {ETAPA_FUNIL_LABELS[h.etapa] ?? h.etapa}
                  {h.porEmail && ` · ${h.porEmail}`}
                </li>
              ))}
            </ol>
          </div>
        </div>
      </details>
    </li>
  );
}

/** Funil de contato do processo, agrupado por etapa (RG-120, RG-121). */
export function Funil({
  processoId,
  oportunidades,
  podeEditar,
}: {
  processoId: string;
  oportunidades: OportunidadeFunil[];
  podeEditar: boolean;
}) {
  if (oportunidades.length === 0) {
    return (
      <p className="text-sm text-zinc-500">
        Nenhum comprador no funil ainda. Adicione a partir da lista de compatíveis acima.
      </p>
    );
  }

  return (
    <div className="flex flex-col gap-4">
      {ETAPAS_FUNIL.map((etapa) => {
        const daEtapa = oportunidades.filter((o) => o.etapa === etapa);
        if (daEtapa.length === 0) return null;
        return (
          <div key={etapa} className="flex flex-col gap-2">
            <h3 className="text-sm font-semibold text-ink dark:text-zinc-50">
              {ETAPA_FUNIL_LABELS[etapa]} <span className="font-normal text-zinc-500">({daEtapa.length})</span>
            </h3>
            <ul className="flex flex-col gap-2">
              {daEtapa.map((o) => (
                <CartaoOportunidade key={`${o.id}-${o.atualizadoEm}`} processoId={processoId} oportunidade={o} podeEditar={podeEditar} />
              ))}
            </ul>
          </div>
        );
      })}
    </div>
  );
}
