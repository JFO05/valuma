"use client";

import { useState, useTransition, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { registrarValidacao } from "@/app/(app)/processos/[processoId]/colaboracao-actions";
import { ValidacaoBadge } from "@/components/colaboracao/validacao-badge";
import { Badge } from "@/components/ui/badge";
import {
  PAPEL_LABELS,
  STATUS_VALIDACAO,
  STATUS_VALIDACAO_LABELS,
  type StatusValidacao,
} from "@/lib/colaboracao/schema";
import { validacaoDesatualizada } from "@/lib/colaboracao/estado";
import type { MeuConvite } from "@/lib/colaboracao/acesso";

const inputClass =
  "rounded-xl border border-zinc-200 px-3.5 py-2.5 text-sm transition-colors focus:border-ink focus:outline-none dark:border-zinc-800 dark:bg-zinc-950 dark:focus:border-zinc-100";

const ESCOPO_POR_PAPEL: Record<MeuConvite["papel"], string> = {
  contador: "as informações contábeis e financeiras",
  advogado: "os aspectos jurídicos, societários e documentais",
};

/**
 * Registro da validação pelo profissional convidado (RG-81) — uma declaração
 * dele, não uma certificação do ValuM&A. Pode ser atualizada a qualquer
 * momento (upsert por convite).
 */
export function ValidacaoForm({
  processoId,
  convite,
  resultadoAtualizadoEm,
}: {
  processoId: string;
  convite: MeuConvite;
  resultadoAtualizadoEm: string | null;
}) {
  const router = useRouter();
  const [status, setStatus] = useState<StatusValidacao>(convite.validacao?.status ?? "validado");
  const [comentario, setComentario] = useState(convite.validacao?.comentario ?? "");
  const [registroProfissional, setRegistroProfissional] = useState(
    convite.validacao?.registroProfissional ?? "",
  );
  const [erro, setErro] = useState<string | null>(null);
  const [salvo, setSalvo] = useState(false);
  const [isPending, startTransition] = useTransition();

  const desatualizada =
    convite.validacao !== null && validacaoDesatualizada(convite.validacao.atualizadoEm, resultadoAtualizadoEm);

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setErro(null);
    setSalvo(false);

    startTransition(async () => {
      const resultado = await registrarValidacao(processoId, convite.id, {
        status,
        comentario,
        registroProfissional,
      });
      if (!resultado.success) {
        setErro(resultado.error);
        return;
      }
      setSalvo(true);
      router.refresh();
    });
  }

  return (
    <section className="flex flex-col gap-4 rounded-2xl border border-zinc-900/5 bg-white p-6 dark:border-white/5 dark:bg-zinc-900">
      <div className="flex flex-col gap-2">
        <h2 className="text-lg font-semibold text-ink dark:text-zinc-50">
          Sua validação como {PAPEL_LABELS[convite.papel].toLowerCase()}
        </h2>
        <p className="text-sm text-zinc-500">
          Registre sua avaliação sobre {ESCOPO_POR_PAPEL[convite.papel]} deste processo.
        </p>
        <div className="flex flex-wrap items-center gap-2">
          <ValidacaoBadge status={convite.validacao?.status ?? null} />
          {desatualizada && (
            <Badge variante="atencao">
              Registrada antes do último recálculo — revise e registre de novo
            </Badge>
          )}
        </div>
      </div>

      <form onSubmit={handleSubmit} className="flex flex-col gap-4">
        <fieldset className="flex flex-col gap-2">
          <legend className="mb-1 text-sm font-medium">Sua conclusão</legend>
          {STATUS_VALIDACAO.map((opcao) => (
            <label key={opcao} className="flex items-center gap-2 text-sm">
              <input
                type="radio"
                name="status"
                value={opcao}
                checked={status === opcao}
                onChange={() => setStatus(opcao)}
              />
              {STATUS_VALIDACAO_LABELS[opcao]}
            </label>
          ))}
        </fieldset>

        <label className="flex flex-col gap-1 text-sm">
          Comentário{status !== "validado" && " *"}
          <textarea
            value={comentario}
            onChange={(e) => setComentario(e.target.value)}
            rows={4}
            placeholder={
              status === "validado"
                ? "Opcional"
                : "Descreva as ressalvas ou o motivo da não validação"
            }
            className={inputClass}
          />
        </label>

        <label className="flex flex-col gap-1 text-sm">
          Registro profissional (CRC/OAB) — opcional
          <input
            value={registroProfissional}
            onChange={(e) => setRegistroProfissional(e.target.value)}
            className={inputClass}
          />
        </label>

        <p className="text-xs text-zinc-500">
          A validação é uma declaração sua. O ValuM&amp;A não verifica
          habilitação profissional (CRC/OAB) nem certifica a empresa ou a
          veracidade das informações.
        </p>

        {erro && <p className="text-sm text-red-600" role="alert">{erro}</p>}
        {salvo && !erro && <p className="text-sm text-zinc-600 dark:text-zinc-300" role="status">Validação registrada.</p>}

        <button
          type="submit"
          disabled={isPending}
          className="w-fit rounded-full bg-ink px-6 py-2.5 text-sm font-medium text-white transition-transform duration-300 active:scale-[0.98] disabled:opacity-50 dark:bg-white dark:text-black"
        >
          {isPending ? "Salvando..." : convite.validacao ? "Atualizar validação" : "Registrar validação"}
        </button>
      </form>
    </section>
  );
}
