"use client";

import { useState, useTransition, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { useConfirm } from "@/components/confirm-dialog";
import { Badge } from "@/components/ui/badge";
import { adicionarMembro, removerMembro, vincularProcessosLegados } from "@/app/(app)/admin/actions";
import type { MembroContrato } from "@/lib/contratos/admin";

const inputClass =
  "rounded-xl border border-zinc-200 px-3.5 py-2.5 text-sm transition-colors focus:border-ink focus:outline-none dark:border-zinc-800 dark:bg-zinc-950 dark:focus:border-zinc-100";

/** Membros do contrato (RG-92/RG-95/RG-98): adicionar, remover e vincular processos legados. */
export function MembrosContrato({ contratoId, membros }: { contratoId: string; membros: MembroContrato[] }) {
  const router = useRouter();
  const { confirm, dialog } = useConfirm();
  const [email, setEmail] = useState("");
  const [erro, setErro] = useState<string | null>(null);
  const [mensagem, setMensagem] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  const ativos = membros.filter((m) => !m.removidoEm);
  const removidos = membros.filter((m) => m.removidoEm);

  function handleAdicionar(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setErro(null);
    setMensagem(null);
    startTransition(async () => {
      const resultado = await adicionarMembro(contratoId, email);
      if (!resultado.success) {
        setErro(resultado.error);
        return;
      }
      setMensagem(`${email.trim()} adicionado. A pessoa precisa entrar no ValuM&A com esse e-mail, já confirmado.`);
      setEmail("");
      router.refresh();
    });
  }

  async function handleRemover(membro: MembroContrato) {
    const confirmado = await confirm({
      titulo: "Remover do contrato?",
      mensagem: `${membro.email} deixa de editar os processos deste contrato e de ver os que não criou.`,
      confirmarLabel: "Remover",
    });
    if (!confirmado) return;
    startTransition(async () => {
      const resultado = await removerMembro(contratoId, membro.id);
      if (!resultado.success) setErro(resultado.error);
      router.refresh();
    });
  }

  function handleVincular(membro: MembroContrato) {
    setErro(null);
    setMensagem(null);
    startTransition(async () => {
      const resultado = await vincularProcessosLegados(contratoId, membro.email);
      if (!resultado.success) {
        setErro(resultado.error);
        return;
      }
      const total = resultado.data?.total ?? 0;
      setMensagem(
        total === 0
          ? `${membro.email} não tinha processos sem contrato.`
          : `${total} processo(s) de ${membro.email} vinculado(s) a este contrato.`,
      );
      router.refresh();
    });
  }

  return (
    <div className="flex flex-col gap-4">
      {dialog}
      <form onSubmit={handleAdicionar} className="flex flex-col gap-3 sm:flex-row sm:items-end">
        <label className="flex flex-1 flex-col gap-1 text-sm">
          E-mail do membro
          <input type="email" required value={email} onChange={(e) => setEmail(e.target.value)} className={inputClass} />
        </label>
        <button
          type="submit"
          disabled={isPending}
          className="rounded-full bg-ink px-5 py-2.5 text-sm font-medium text-white transition-transform duration-300 active:scale-[0.98] disabled:opacity-50 dark:bg-white dark:text-black"
        >
          Adicionar
        </button>
      </form>

      {erro && <p className="text-sm text-red-600" role="alert">{erro}</p>}
      {mensagem && <p className="text-sm text-zinc-600 dark:text-zinc-300" role="status">{mensagem}</p>}

      {ativos.length === 0 ? (
        <p className="text-sm text-zinc-500">Nenhum membro ainda.</p>
      ) : (
        <ul className="flex flex-col divide-y divide-zinc-100 dark:divide-zinc-800">
          {ativos.map((membro) => (
            <li key={membro.id} className="flex flex-col gap-2 py-3 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <p className="text-sm font-medium text-ink dark:text-zinc-50">{membro.email}</p>
                <p className="text-xs text-zinc-500">
                  Desde {new Date(membro.criadoEm).toLocaleDateString("pt-BR")}
                </p>
              </div>
              <div className="flex flex-wrap gap-3">
                <button
                  type="button"
                  disabled={isPending}
                  onClick={() => handleVincular(membro)}
                  className="text-sm text-zinc-600 underline hover:text-ink disabled:opacity-50 dark:text-zinc-400"
                  title="Traz para este contrato os processos que esta pessoa criou antes de existir contrato"
                >
                  Vincular processos antigos
                </button>
                <button
                  type="button"
                  disabled={isPending}
                  onClick={() => handleRemover(membro)}
                  className="text-sm text-zinc-500 underline hover:text-red-600 disabled:opacity-50"
                >
                  Remover
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}

      {removidos.length > 0 && (
        <div className="flex flex-col gap-1">
          <p className="text-xs text-zinc-400">Removidos</p>
          {removidos.map((membro) => (
            <div key={membro.id} className="flex items-center gap-2 text-sm text-zinc-500">
              <span>{membro.email}</span>
              <Badge>Removido em {new Date(membro.removidoEm!).toLocaleDateString("pt-BR")}</Badge>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
