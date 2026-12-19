import type { SupabaseClient } from "@supabase/supabase-js";
import type { SecaoTexto, TipoDocumento } from "@/lib/documentos/tipos";
import type { PapelProfissional, StatusValidacao } from "@/lib/colaboracao/schema";

export interface DocumentoGerado {
  id: string;
  tipo: TipoDocumento;
  secoes: SecaoTexto[];
  modelo: string;
  geradoEm: string;
  editadoEm: string | null;
  dadosAtualizadosEm: string | null;
  resultadoAtualizadoEm: string | null;
  /** Última alteração do conteúdo (geração ou edição) — referência para validação desatualizada (RG-90). */
  ultimaAlteracaoEm: string;
}

export interface ValidacaoDocumento {
  id: string;
  documentoId: string;
  colaboradorId: string;
  status: StatusValidacao;
  comentario: string;
  registroProfissional: string;
  atualizadoEm: string;
  /** Só preenchidos na visão do dono. */
  email: string | null;
  papel: PapelProfissional | null;
  colaboradorAtivo: boolean;
}

interface DocumentoRow {
  id: string;
  tipo: string;
  secoes: SecaoTexto[];
  modelo: string;
  gerado_em: string;
  editado_em: string | null;
  dados_atualizados_em: string | null;
  resultado_atualizado_em: string | null;
}

function mapDocumento(row: DocumentoRow): DocumentoGerado {
  return {
    id: row.id,
    tipo: row.tipo as TipoDocumento,
    secoes: row.secoes ?? [],
    modelo: row.modelo,
    geradoEm: row.gerado_em,
    editadoEm: row.editado_em,
    dadosAtualizadosEm: row.dados_atualizados_em,
    resultadoAtualizadoEm: row.resultado_atualizado_em,
    ultimaAlteracaoEm: row.editado_em && row.editado_em > row.gerado_em ? row.editado_em : row.gerado_em,
  };
}

const COLUNAS_DOCUMENTO =
  "id, tipo, secoes, modelo, gerado_em, editado_em, dados_atualizados_em, resultado_atualizado_em";

/** Documentos do processo visíveis ao usuário logado (RLS: dono ou colaborador ativo). */
export async function carregarDocumentos(
  supabase: SupabaseClient,
  processoId: string,
): Promise<DocumentoGerado[]> {
  const { data, error } = await supabase
    .from("documentos_gerados")
    .select(COLUNAS_DOCUMENTO)
    .eq("processo_id", processoId);

  if (error) throw new Error(`Não foi possível carregar os documentos: ${error.message}`);
  return (data ?? []).map((row) => mapDocumento(row as DocumentoRow));
}

export async function carregarDocumento(
  supabase: SupabaseClient,
  processoId: string,
  tipo: TipoDocumento,
): Promise<DocumentoGerado | null> {
  const { data, error } = await supabase
    .from("documentos_gerados")
    .select(COLUNAS_DOCUMENTO)
    .eq("processo_id", processoId)
    .eq("tipo", tipo)
    .maybeSingle();

  if (error) throw new Error(`Não foi possível carregar o documento: ${error.message}`);
  return data ? mapDocumento(data as DocumentoRow) : null;
}

interface ValidacaoRow {
  id: string;
  documento_id: string;
  colaborador_id: string;
  status: string;
  comentario: string;
  registro_profissional: string;
  atualizado_em: string;
  colaboradores_processo: { email: string; papel: string; status: string } | { email: string; papel: string; status: string }[] | null;
}

/**
 * Validações de documentos do processo. A RLS decide o que volta: o dono vê
 * todas; o colaborador vê só as próprias (e não enxerga e-mail de terceiros).
 */
export async function carregarValidacoesDocumentos(
  supabase: SupabaseClient,
  processoId: string,
): Promise<ValidacaoDocumento[]> {
  const { data, error } = await supabase
    .from("validacoes_documentos")
    .select(
      "id, documento_id, colaborador_id, status, comentario, registro_profissional, atualizado_em, colaboradores_processo(email, papel, status)",
    )
    .eq("processo_id", processoId);

  if (error) throw new Error(`Não foi possível carregar as validações dos documentos: ${error.message}`);

  return (data ?? []).map((raw) => {
    const row = raw as ValidacaoRow;
    const colaborador = Array.isArray(row.colaboradores_processo)
      ? row.colaboradores_processo[0] ?? null
      : row.colaboradores_processo;
    return {
      id: row.id,
      documentoId: row.documento_id,
      colaboradorId: row.colaborador_id,
      status: row.status as StatusValidacao,
      comentario: row.comentario,
      registroProfissional: row.registro_profissional,
      atualizadoEm: row.atualizado_em,
      email: colaborador?.email ?? null,
      papel: (colaborador?.papel as PapelProfissional | undefined) ?? null,
      colaboradorAtivo: colaborador?.status === "ativo",
    };
  });
}

/** MAX(intake_data.atualizado_em) do processo — base de "documento desatualizado" (RG-89). */
export async function ultimaAlteracaoIntake(
  supabase: SupabaseClient,
  processoId: string,
): Promise<string | null> {
  const { data } = await supabase.from("intake_data").select("atualizado_em").eq("processo_id", processoId);
  return (data ?? []).reduce<string | null>(
    (max, row) => (!max || row.atualizado_em > max ? row.atualizado_em : max),
    null,
  );
}
