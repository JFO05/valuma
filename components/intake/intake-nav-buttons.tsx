"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { FASES_INTAKE, FASE_LABELS, type FaseIntake } from "@/lib/intake/fases";
import type { AutosaveStatus } from "@/lib/hooks/useAutosave";

/**
 * Navegação linear Voltar/Próximo entre as 5 etapas do intake. "Próximo" só
 * avança de fato quando `podeAvancar` é true — quando é false, o clique não
 * navega e só aciona `aoTentarAvancarBloqueado` (o formulário usa isso para
 * passar a destacar em vermelho os campos obrigatórios ainda vazios, em vez
 * de desabilitar o botão sem explicação). Desabilitado por completo enquanto
 * o autosave está em andamento, para não sair da etapa no meio de um save.
 *
 * Na última etapa (Documentos), "Próximo" vira "Ir para o Resultado" — em vez
 * de só navegar para a página de resultado (que então mostraria "Resultado
 * ainda não gerado" com um segundo botão "Gerar Resultado" para o usuário
 * clicar de novo), este clique já chama a geração aqui mesmo e só navega
 * depois dela terminar, para o usuário cair direto na tela pronta.
 */
export function IntakeNavButtons({
  processoId,
  faseAtual,
  status,
  podeAvancar,
  aoTentarAvancarBloqueado,
}: {
  processoId: string;
  faseAtual: FaseIntake;
  status: AutosaveStatus;
  podeAvancar: boolean;
  aoTentarAvancarBloqueado?: () => void;
}) {
  const router = useRouter();
  const [gerando, setGerando] = useState(false);
  const [erroGeracao, setErroGeracao] = useState<string | null>(null);
  const indiceAtual = FASES_INTAKE.indexOf(faseAtual);
  const faseAnterior = indiceAtual > 0 ? FASES_INTAKE[indiceAtual - 1] : null;
  const faseProxima =
    indiceAtual < FASES_INTAKE.length - 1 ? FASES_INTAKE[indiceAtual + 1] : null;
  const salvando = status === "salvando";

  async function aoClicarProximo() {
    if (!podeAvancar) {
      aoTentarAvancarBloqueado?.();
      return;
    }

    if (faseProxima) {
      router.push(`/intake/${processoId}/${faseProxima}`);
      return;
    }

    setErroGeracao(null);
    setGerando(true);

    try {
      const response = await fetch(
        `/api/processos/${processoId}/gerar-resultado`,
        { method: "POST" },
      );

      // 422 = faltam campos obrigatórios (RG-40) ou configuração do Motor
      // inválida — navega mesmo assim, a própria página de resultado lê as
      // mesmas pendências e mostra o que falta preencher.
      if (response.ok || response.status === 422) {
        router.push(`/processos/${processoId}/resultado`);
        return;
      }

      const body = await response.json().catch(() => null);
      setErroGeracao(
        body?.error ?? "Não foi possível gerar o resultado. Tente novamente.",
      );
      setGerando(false);
    } catch {
      setErroGeracao("Falha de conexão. Tente novamente.");
      setGerando(false);
    }
  }

  return (
    <div className="flex flex-col gap-3 border-t border-zinc-100 pt-6 dark:border-zinc-800">
      {erroGeracao && <p className="text-sm text-red-600">{erroGeracao}</p>}

      <div className="flex items-center justify-between gap-3">
        <button
          type="button"
          disabled={salvando || gerando}
          onClick={() =>
            router.push(
              faseAnterior ? `/intake/${processoId}/${faseAnterior}` : "/dashboard",
            )
          }
          className="rounded-full border border-zinc-300 px-5 py-2.5 text-sm font-medium text-ink transition-colors hover:border-zinc-400 disabled:cursor-not-allowed disabled:opacity-50 dark:border-zinc-700 dark:text-zinc-50 dark:hover:border-zinc-600"
        >
          {faseAnterior ? `← ${FASE_LABELS[faseAnterior]}` : "← Dashboard"}
        </button>

        <button
          type="button"
          disabled={salvando || gerando}
          onClick={aoClicarProximo}
          title={
            !podeAvancar
              ? "Preencha os campos obrigatórios desta etapa para continuar"
              : undefined
          }
          className="rounded-full bg-ink px-6 py-2.5 text-sm font-medium text-white transition-transform duration-300 active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-50 dark:bg-white dark:text-black"
        >
          {gerando ? (
            <span className="flex items-center gap-2">
              <span
                className="h-4 w-4 animate-spin rounded-full border-2 border-white/40 border-t-white dark:border-black/30 dark:border-t-black"
                role="status"
                aria-label="Gerando resultado"
              />
              Gerando resultado...
            </span>
          ) : faseProxima ? (
            `${FASE_LABELS[faseProxima]} →`
          ) : (
            "Ir para o Resultado →"
          )}
        </button>
      </div>
    </div>
  );
}
