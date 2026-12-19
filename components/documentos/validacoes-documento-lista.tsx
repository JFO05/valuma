import { ValidacaoBadge } from "@/components/colaboracao/validacao-badge";
import { Badge } from "@/components/ui/badge";
import { PAPEL_LABELS } from "@/lib/colaboracao/schema";
import { validacaoDesatualizada } from "@/lib/colaboracao/estado";
import type { ValidacaoDocumento } from "@/lib/documentos/carregar";

/** Visão do dono: validações registradas para um documento (RG-90), com selo de desatualizada. */
export function ValidacoesDocumentoLista({
  validacoes,
  documentoAlteradoEm,
}: {
  validacoes: ValidacaoDocumento[];
  documentoAlteradoEm: string;
}) {
  if (validacoes.length === 0) {
    return <p className="text-xs text-zinc-500">Nenhum profissional validou este documento ainda.</p>;
  }

  return (
    <ul className="flex flex-col gap-2">
      {validacoes.map((v) => (
        <li key={v.id} className="flex flex-col gap-1 text-sm">
          <div className="flex flex-wrap items-center gap-2">
            <ValidacaoBadge status={v.status} />
            <span className="text-zinc-600 dark:text-zinc-400">
              {v.papel ? PAPEL_LABELS[v.papel] : "Profissional"}
              {v.email ? ` (${v.email})` : ""} em {new Date(v.atualizadoEm).toLocaleDateString("pt-BR")}
            </span>
            {!v.colaboradorAtivo && <Badge>Acesso revogado</Badge>}
            {validacaoDesatualizada(v.atualizadoEm, documentoAlteradoEm) && (
              <Badge variante="atencao">Anterior à última alteração do documento</Badge>
            )}
          </div>
          {v.comentario && (
            <p className="whitespace-pre-line text-zinc-600 dark:text-zinc-400">“{v.comentario}”</p>
          )}
        </li>
      ))}
    </ul>
  );
}
