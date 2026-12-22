"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { salvarPreferenciaVenda } from "@/app/(app)/processos/[processoId]/compradores-actions";
import { OPERACAO_LABELS, OPERACOES, type Operacao } from "@/lib/matchmaking/schema";
import { Chips, botaoPrimario } from "@/components/matchmaking/comprador-form";

/** O que o vendedor aceita negociar (RG-119). */
export function PreferenciaVenda({
  processoId,
  operacoesAceitas,
  podeEditar,
}: {
  processoId: string;
  operacoesAceitas: Operacao[];
  podeEditar: boolean;
}) {
  const router = useRouter();
  const [valor, setValor] = useState<Operacao[]>(operacoesAceitas);
  const [erro, setErro] = useState<string | null>(null);
  const [salvo, setSalvo] = useState(false);
  const [isPending, startTransition] = useTransition();

  const alterado = [...valor].sort().join() !== [...operacoesAceitas].sort().join();

  function salvar() {
    setErro(null);
    setSalvo(false);
    startTransition(async () => {
      const resultado = await salvarPreferenciaVenda(processoId, { operacoesAceitas: valor });
      if (!resultado.success) {
        setErro(resultado.error);
        return;
      }
      setSalvo(true);
      router.refresh();
    });
  }

  return (
    <div className="flex flex-col gap-3">
      <Chips
        opcoes={OPERACOES}
        labels={OPERACAO_LABELS}
        valor={valor}
        onChange={(v) => {
          setValor(v);
          setSalvo(false);
        }}
        disabled={!podeEditar || isPending}
      />
      {valor.length === 0 && (
        <p className="text-xs text-zinc-500">Sem definição, o tipo de operação não entra na nota.</p>
      )}
      {erro && <p className="text-sm text-red-600 dark:text-red-400">{erro}</p>}
      {podeEditar && (alterado || salvo) && (
        <div className="flex items-center gap-3">
          {alterado && (
            <button type="button" onClick={salvar} disabled={isPending} className={`${botaoPrimario} w-fit`}>
              {isPending ? "Salvando..." : "Salvar"}
            </button>
          )}
          {salvo && !alterado && <span className="text-sm text-emerald-700 dark:text-emerald-400">Salvo.</span>}
        </div>
      )}
    </div>
  );
}
