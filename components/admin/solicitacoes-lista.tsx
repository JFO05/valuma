"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { atualizarStatusSolicitacao } from "@/app/(app)/admin/actions";
import {
  PERFIL_PROPOSTA_LABELS,
  STATUS_PROPOSTA,
  STATUS_PROPOSTA_LABELS,
  type StatusProposta,
} from "@/lib/comercial/proposta";
import type { SolicitacaoProposta } from "@/lib/comercial/admin";

/** Solicitações de proposta recebidas pela landing (RG-102), com status de acompanhamento. */
export function SolicitacoesLista({ solicitacoes }: { solicitacoes: SolicitacaoProposta[] }) {
  const router = useRouter();
  const [erro, setErro] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  function handleStatus(id: string, status: StatusProposta) {
    setErro(null);
    startTransition(async () => {
      const resultado = await atualizarStatusSolicitacao(id, status);
      if (!resultado.success) setErro(resultado.error);
      router.refresh();
    });
  }

  if (solicitacoes.length === 0) {
    return <p className="text-sm text-zinc-500">Nenhuma solicitação recebida ainda.</p>;
  }

  return (
    <div className="flex flex-col gap-2">
      {erro && <p className="text-sm text-red-600" role="alert">{erro}</p>}
      <ul className="flex flex-col divide-y divide-zinc-100 dark:divide-zinc-800">
        {solicitacoes.map((s) => (
          <li key={s.id} className="flex flex-col gap-2 py-3 sm:flex-row sm:items-start sm:justify-between">
            <div className="flex min-w-0 flex-col gap-1">
              <p className="text-sm font-medium text-ink dark:text-zinc-50">
                {s.nome} — {s.empresa}
              </p>
              <p className="text-xs text-zinc-500">
                {PERFIL_PROPOSTA_LABELS[s.perfil]} · {new Date(s.criadoEm).toLocaleString("pt-BR")}
              </p>
              <p className="text-sm text-zinc-600 dark:text-zinc-400">
                <a href={`mailto:${s.email}`} className="underline">
                  {s.email}
                </a>
                {s.telefone && ` · ${s.telefone}`}
              </p>
              {s.mensagem && (
                <p className="whitespace-pre-line text-sm text-zinc-600 dark:text-zinc-400">“{s.mensagem}”</p>
              )}
            </div>
            <select
              value={s.status}
              disabled={isPending}
              onChange={(e) => handleStatus(s.id, e.target.value as StatusProposta)}
              aria-label={`Status da solicitação de ${s.nome}`}
              className="shrink-0 rounded-xl border border-zinc-200 px-3 py-2 text-sm dark:border-zinc-800 dark:bg-zinc-950"
            >
              {STATUS_PROPOSTA.map((status) => (
                <option key={status} value={status}>
                  {STATUS_PROPOSTA_LABELS[status]}
                </option>
              ))}
            </select>
          </li>
        ))}
      </ul>
    </div>
  );
}
