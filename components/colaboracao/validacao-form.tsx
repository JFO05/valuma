"use client";

import { registrarValidacao } from "@/app/(app)/processos/[processoId]/colaboracao-actions";
import { FormularioValidacao } from "@/components/colaboracao/formulario-validacao";
import { PAPEL_LABELS } from "@/lib/colaboracao/schema";
import { validacaoDesatualizada } from "@/lib/colaboracao/estado";
import type { MeuConvite } from "@/lib/colaboracao/acesso";

const ESCOPO_POR_PAPEL: Record<MeuConvite["papel"], string> = {
  contador: "as informações contábeis e financeiras",
  advogado: "os aspectos jurídicos, societários e documentais",
};

/** Validação do processo pelo profissional convidado (RG-81) — upsert por convite. */
export function ValidacaoForm({
  processoId,
  convite,
  resultadoAtualizadoEm,
}: {
  processoId: string;
  convite: MeuConvite;
  resultadoAtualizadoEm: string | null;
}) {
  return (
    <FormularioValidacao
      titulo={`Sua validação como ${PAPEL_LABELS[convite.papel].toLowerCase()}`}
      descricao={`Registre sua avaliação sobre ${ESCOPO_POR_PAPEL[convite.papel]} deste processo.`}
      valoresAtuais={convite.validacao}
      desatualizada={
        convite.validacao !== null && validacaoDesatualizada(convite.validacao.atualizadoEm, resultadoAtualizadoEm)
      }
      avisoDesatualizada="Registrada antes do último recálculo — revise e registre de novo"
      onSalvar={(valores) => registrarValidacao(processoId, convite.id, valores)}
    />
  );
}
