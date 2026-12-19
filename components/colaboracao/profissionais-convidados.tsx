"use client";

import { useState, useTransition, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { useConfirm } from "@/components/confirm-dialog";
import { Badge } from "@/components/ui/badge";
import { ValidacaoBadge } from "@/components/colaboracao/validacao-badge";
import { convidarProfissional, revogarProfissional } from "@/app/(app)/processos/[processoId]/colaboracao-actions";
import { PAPEIS_PROFISSIONAL, PAPEL_LABELS, type PapelProfissional } from "@/lib/colaboracao/schema";
import { validacaoDesatualizada } from "@/lib/colaboracao/estado";
import type { ProfissionalConvidado } from "@/lib/colaboracao/acesso";

const inputClass =
  "rounded-xl border border-zinc-200 px-3.5 py-2.5 text-sm transition-colors focus:border-ink focus:outline-none dark:border-zinc-800 dark:bg-zinc-950 dark:focus:border-zinc-100";

/**
 * Visão do dono (RG-78/RG-83): convidar contador/advogado pelo e-mail,
 * acompanhar a validação de cada um e revogar o acesso.
 */
export function ProfissionaisConvidados({
  processoId,
  profissionais,
  resultadoAtualizadoEm,
}: {
  processoId: string;
  profissionais: ProfissionalConvidado[];
  resultadoAtualizadoEm: string | null;
}) {
  const router = useRouter();
  const { confirm, dialog } = useConfirm();
  const [email, setEmail] = useState("");
  const [papel, setPapel] = useState<PapelProfissional>("contador");
  const [erro, setErro] = useState<string | null>(null);
  const [mensagem, setMensagem] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  function handleConvidar(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setErro(null);
    setMensagem(null);

    startTransition(async () => {
      const resultado = await convidarProfissional(processoId, { email, papel });
      if (!resultado.success) {
        setErro(resultado.error);
        return;
      }
      setMensagem(
        `Convite registrado. Avise ${email.trim()} por fora: ele deve entrar no ValuM&A com exatamente este e-mail, já confirmado, para ver o processo.`,
      );
      setEmail("");
      router.refresh();
    });
  }

  async function handleRevogar(profissional: ProfissionalConvidado) {
    const confirmado = await confirm({
      titulo: "Revogar acesso?",
      mensagem: `${profissional.email} deixa de ver este processo. A validação já registrada continua no histórico.`,
      confirmarLabel: "Revogar",
    });
    if (!confirmado) return;

    startTransition(async () => {
      const resultado = await revogarProfissional(processoId, profissional.id);
      if (!resultado.success) {
        setErro(resultado.error);
        return;
      }
      router.refresh();
    });
  }

  return (
    <section className="print:hidden flex flex-col gap-5 rounded-2xl border border-zinc-900/5 bg-white p-6 dark:border-white/5 dark:bg-zinc-900">
      {dialog}
      <div>
        <h2 className="text-lg font-semibold text-ink dark:text-zinc-50">Validação profissional</h2>
        <p className="mt-1 text-sm text-zinc-500">
          Convide seu contador ou advogado para revisar os dados, documentos e o
          resultado deste processo e registrar a validação dele. O acesso é
          somente leitura.
        </p>
      </div>

      <form onSubmit={handleConvidar} className="flex flex-col gap-3 sm:flex-row sm:items-end">
        <label className="flex flex-1 flex-col gap-1 text-sm">
          E-mail do profissional
          <input
            type="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="contador@escritorio.com.br"
            className={inputClass}
          />
        </label>
        <label className="flex flex-col gap-1 text-sm">
          Papel
          <select
            value={papel}
            onChange={(e) => setPapel(e.target.value as PapelProfissional)}
            className={inputClass}
          >
            {PAPEIS_PROFISSIONAL.map((p) => (
              <option key={p} value={p}>
                {PAPEL_LABELS[p]}
              </option>
            ))}
          </select>
        </label>
        <button
          type="submit"
          disabled={isPending}
          className="rounded-full bg-ink px-5 py-2.5 text-sm font-medium text-white transition-transform duration-300 active:scale-[0.98] disabled:opacity-50 dark:bg-white dark:text-black"
        >
          {isPending ? "Salvando..." : "Convidar"}
        </button>
      </form>

      <p className="text-xs text-zinc-500">
        O ValuM&amp;A não envia e-mail de convite: avise o profissional por
        conta própria. Ele precisa criar conta (ou entrar) com exatamente o
        e-mail informado e confirmá-lo.
      </p>

      {erro && <p className="text-sm text-red-600" role="alert">{erro}</p>}
      {mensagem && <p className="text-sm text-zinc-600 dark:text-zinc-300" role="status">{mensagem}</p>}

      {profissionais.length > 0 && (
        <ul className="flex flex-col divide-y divide-zinc-100 dark:divide-zinc-800">
          {profissionais.map((profissional) => {
            const desatualizada =
              profissional.validacao !== null &&
              validacaoDesatualizada(profissional.validacao.atualizadoEm, resultadoAtualizadoEm);

            return (
              <li key={profissional.id} className="flex flex-col gap-2 py-3 sm:flex-row sm:items-start sm:justify-between">
                <div className="flex min-w-0 flex-col gap-1.5">
                  <p className="truncate text-sm font-medium text-ink dark:text-zinc-50">{profissional.email}</p>
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge>{PAPEL_LABELS[profissional.papel]}</Badge>
                    {profissional.status === "revogado" ? (
                      <Badge variante="neutro">Acesso revogado</Badge>
                    ) : (
                      <ValidacaoBadge status={profissional.validacao?.status ?? null} />
                    )}
                    {desatualizada && <Badge variante="atencao">Anterior ao último recálculo</Badge>}
                  </div>
                  {profissional.validacao && (
                    <p className="text-xs text-zinc-500">
                      Registrada em {new Date(profissional.validacao.atualizadoEm).toLocaleDateString("pt-BR")}
                      {profissional.validacao.registroProfissional &&
                        ` · Registro informado: ${profissional.validacao.registroProfissional}`}
                    </p>
                  )}
                  {profissional.validacao?.comentario && (
                    <p className="whitespace-pre-line text-sm text-zinc-600 dark:text-zinc-400">
                      “{profissional.validacao.comentario}”
                    </p>
                  )}
                </div>
                {profissional.status === "ativo" && (
                  <button
                    type="button"
                    disabled={isPending}
                    onClick={() => handleRevogar(profissional)}
                    className="shrink-0 text-sm text-zinc-500 underline hover:text-red-600 disabled:opacity-50"
                  >
                    Revogar acesso
                  </button>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
