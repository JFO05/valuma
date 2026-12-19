"use client";

import { registrarValidacaoDocumento } from "@/app/(app)/processos/[processoId]/documentos-actions";
import { FormularioValidacao, type ValoresValidacao } from "@/components/colaboracao/formulario-validacao";
import { PAPEL_LABELS, type PapelProfissional } from "@/lib/colaboracao/schema";
import { validacaoDesatualizada } from "@/lib/colaboracao/estado";

/** Validação de um documento gerado pelo profissional convidado (RG-90). */
export function ValidacaoDocumentoForm({
  processoId,
  documentoId,
  colaboradorId,
  papel,
  nomeDocumento,
  valoresAtuais,
  validadoEm,
  documentoAlteradoEm,
}: {
  processoId: string;
  documentoId: string;
  colaboradorId: string;
  papel: PapelProfissional;
  nomeDocumento: string;
  valoresAtuais: ValoresValidacao | null;
  validadoEm: string | null;
  documentoAlteradoEm: string;
}) {
  return (
    <FormularioValidacao
      titulo={`Sua validação deste documento como ${PAPEL_LABELS[papel].toLowerCase()}`}
      descricao={`Registre sua avaliação sobre o ${nomeDocumento}.`}
      valoresAtuais={valoresAtuais}
      desatualizada={validadoEm !== null && validacaoDesatualizada(validadoEm, documentoAlteradoEm)}
      avisoDesatualizada="O documento mudou depois da sua validação — revise e registre de novo"
      onSalvar={(valores) => registrarValidacaoDocumento(processoId, documentoId, colaboradorId, valores)}
    />
  );
}
