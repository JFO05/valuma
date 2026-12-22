import type { SupabaseClient } from "@supabase/supabase-js";
import type { EtapaFunil, Operacao, TipoComprador } from "@/lib/matchmaking/schema";
import type { PerfilComprador } from "@/lib/matchmaking/score";

/**
 * Leitura do matchmaking (RG-117 a RG-122). A RLS decide quem enxerga: só a
 * equipe do contrato (o profissional convidado recebe listas vazias).
 */

export interface Comprador extends PerfilComprador {
  id: string;
  contratoId: string;
  nome: string;
  tipo: TipoComprador;
  contatoNome: string;
  contatoEmail: string;
  contatoTelefone: string;
  observacoes: string;
  ativo: boolean;
  atualizadoEm: string;
}

interface CompradorRow {
  id: string;
  contrato_id: string;
  nome: string;
  tipo: string;
  contato_nome: string;
  contato_email: string;
  contato_telefone: string;
  setores: string[];
  ufs: string[];
  portes: string[];
  operacoes: string[];
  receita_min: number | string | null;
  receita_max: number | string | null;
  valor_min: number | string | null;
  valor_max: number | string | null;
  observacoes: string;
  ativo: boolean;
  atualizado_em: string;
}

const COLUNAS_COMPRADOR =
  "id, contrato_id, nome, tipo, contato_nome, contato_email, contato_telefone, setores, ufs, portes, operacoes, receita_min, receita_max, valor_min, valor_max, observacoes, ativo, atualizado_em";

function numeroOuNull(v: number | string | null): number | null {
  if (v === null) return null;
  const n = Number(v);
  return Number.isFinite(n) ? n : null;
}

function compradorDeRow(row: CompradorRow): Comprador {
  return {
    id: row.id,
    contratoId: row.contrato_id,
    nome: row.nome,
    tipo: row.tipo as TipoComprador,
    contatoNome: row.contato_nome,
    contatoEmail: row.contato_email,
    contatoTelefone: row.contato_telefone,
    setores: row.setores ?? [],
    ufs: row.ufs ?? [],
    portes: row.portes ?? [],
    operacoes: row.operacoes ?? [],
    receitaMin: numeroOuNull(row.receita_min),
    receitaMax: numeroOuNull(row.receita_max),
    valorMin: numeroOuNull(row.valor_min),
    valorMax: numeroOuNull(row.valor_max),
    observacoes: row.observacoes,
    ativo: row.ativo,
    atualizadoEm: row.atualizado_em,
  };
}

export async function carregarCompradores(supabase: SupabaseClient, contratoId: string): Promise<Comprador[]> {
  const { data, error } = await supabase
    .from("compradores")
    .select(COLUNAS_COMPRADOR)
    .eq("contrato_id", contratoId)
    .order("nome");
  if (error) throw new Error(`Não foi possível carregar a carteira de compradores: ${error.message}`);
  return ((data ?? []) as CompradorRow[]).map(compradorDeRow);
}

export async function carregarOperacoesAceitas(supabase: SupabaseClient, processoId: string): Promise<Operacao[]> {
  const { data, error } = await supabase
    .from("processo_venda")
    .select("operacoes_aceitas")
    .eq("processo_id", processoId)
    .maybeSingle();
  if (error) throw new Error(`Não foi possível carregar a preferência de venda: ${error.message}`);
  return ((data?.operacoes_aceitas ?? []) as Operacao[]);
}

export interface EventoFunil {
  etapa: EtapaFunil;
  em: string;
  porEmail: string;
}

export interface Oportunidade {
  id: string;
  compradorId: string;
  etapa: EtapaFunil;
  motivoDescarte: string;
  anotacoes: string;
  notaAoIncluir: number | null;
  historico: EventoFunil[];
  criadoEm: string;
  atualizadoEm: string;
}

interface OportunidadeRow {
  id: string;
  comprador_id: string;
  etapa: string;
  motivo_descarte: string;
  anotacoes: string;
  nota_ao_incluir: number | null;
  historico: { etapa: string; em: string; por_email: string }[] | null;
  criado_em: string;
  atualizado_em: string;
}

export async function carregarOportunidades(supabase: SupabaseClient, processoId: string): Promise<Oportunidade[]> {
  const { data, error } = await supabase
    .from("oportunidades")
    .select("id, comprador_id, etapa, motivo_descarte, anotacoes, nota_ao_incluir, historico, criado_em, atualizado_em")
    .eq("processo_id", processoId)
    .order("criado_em");
  if (error) throw new Error(`Não foi possível carregar o funil: ${error.message}`);
  return ((data ?? []) as OportunidadeRow[]).map((row) => ({
    id: row.id,
    compradorId: row.comprador_id,
    etapa: row.etapa as EtapaFunil,
    motivoDescarte: row.motivo_descarte,
    anotacoes: row.anotacoes,
    notaAoIncluir: row.nota_ao_incluir,
    historico: (row.historico ?? []).map((h) => ({ etapa: h.etapa as EtapaFunil, em: h.em, porEmail: h.por_email })),
    criadoEm: row.criado_em,
    atualizadoEm: row.atualizado_em,
  }));
}

export async function podeEditarCarteira(supabase: SupabaseClient, contratoId: string): Promise<boolean> {
  const { data, error } = await supabase.rpc("pode_editar_carteira", { p_contrato_id: contratoId });
  if (error) throw new Error(`Não foi possível verificar a permissão da carteira: ${error.message}`);
  return data === true;
}
