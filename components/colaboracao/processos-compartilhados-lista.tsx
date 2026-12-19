import Link from "next/link";
import { ValidacaoBadge } from "@/components/colaboracao/validacao-badge";
import { PAPEL_LABELS, type PapelProfissional, type StatusValidacao } from "@/lib/colaboracao/schema";

export interface ProcessoCompartilhado {
  processoId: string;
  nomeEmpresa: string;
  papel: PapelProfissional;
  statusValidacao: StatusValidacao | null;
}

/** Processos em que o usuário logado é profissional convidado (RG-78) — sem ações de dono (editar/excluir). */
export function ProcessosCompartilhadosLista({ processos }: { processos: ProcessoCompartilhado[] }) {
  return (
    <ul className="flex flex-col gap-2">
      {processos.map((processo) => (
        <li
          key={`${processo.processoId}-${processo.papel}`}
          className="group relative flex items-center justify-between gap-4 rounded-2xl border border-zinc-900/5 bg-white p-5 transition-all duration-500 ease-[cubic-bezier(0.32,0.72,0,1)] hover:-translate-y-0.5 hover:shadow-premium dark:border-white/5 dark:bg-zinc-900"
        >
          <Link
            href={`/processos/${processo.processoId}/revisao`}
            className="absolute inset-0 rounded-2xl focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink dark:focus-visible:outline-accent"
            aria-label={`Revisar ${processo.nomeEmpresa}`}
          />
          <div className="flex min-w-0 flex-col gap-1.5">
            <p className="truncate font-medium text-ink dark:text-zinc-50">{processo.nomeEmpresa}</p>
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-xs text-zinc-500">Você revisa como {PAPEL_LABELS[processo.papel].toLowerCase()}</span>
              <ValidacaoBadge status={processo.statusValidacao} />
            </div>
          </div>
          <span aria-hidden="true" className="shrink-0 text-sm text-zinc-400">
            Revisar →
          </span>
        </li>
      ))}
    </ul>
  );
}
