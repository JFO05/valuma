import { ValidacaoBadge } from "@/components/colaboracao/validacao-badge";
import { Badge } from "@/components/ui/badge";
import { PAPEL_LABELS } from "@/lib/colaboracao/schema";
import { validacaoDesatualizada } from "@/lib/colaboracao/estado";
import type { ProfissionalConvidado } from "@/lib/colaboracao/acesso";

/**
 * Topo do resultado do dono (RG-81/RG-82): validações registradas pelos
 * profissionais com acesso ativo. É a declaração de cada profissional —
 * nunca apresentada como certificação do ValuM&A.
 */
export function ValidacoesBanner({
  profissionais,
  resultadoAtualizadoEm,
}: {
  profissionais: ProfissionalConvidado[];
  resultadoAtualizadoEm: string | null;
}) {
  const comValidacao = profissionais.filter((p) => p.status === "ativo" && p.validacao !== null);
  if (comValidacao.length === 0) return null;

  return (
    <div className="flex flex-col gap-3 rounded-2xl border border-zinc-900/5 bg-white p-5 dark:border-white/5 dark:bg-zinc-900">
      <p className="text-sm font-medium text-ink dark:text-zinc-50">Revisão profissional</p>
      <ul className="flex flex-col gap-2">
        {comValidacao.map((p) => (
          <li key={p.id} className="flex flex-wrap items-center gap-2 text-sm text-zinc-600 dark:text-zinc-400">
            <ValidacaoBadge status={p.validacao!.status} />
            <span>
              {PAPEL_LABELS[p.papel]} ({p.email}) em{" "}
              {new Date(p.validacao!.atualizadoEm).toLocaleDateString("pt-BR")}
            </span>
            {validacaoDesatualizada(p.validacao!.atualizadoEm, resultadoAtualizadoEm) && (
              <Badge variante="atencao">Anterior ao último recálculo</Badge>
            )}
          </li>
        ))}
      </ul>
      <p className="text-xs text-zinc-500">
        Declarações dos profissionais convidados. O ValuM&amp;A não verifica
        habilitação profissional nem certifica a empresa.
      </p>
    </div>
  );
}
