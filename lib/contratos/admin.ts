import type { SupabaseClient } from "@supabase/supabase-js";
import { inicioDoMesSaoPaulo } from "@/lib/contratos/servidor";
import { mesDeReferencia, type TipoUsoIa } from "@/lib/contratos/uso";
import type { StatusContrato, TipoContrato } from "@/lib/contratos/vigencia";

export interface ContratoAdmin {
  id: string;
  clienteNome: string;
  tipo: TipoContrato;
  inicio: string;
  fim: string;
  status: StatusContrato;
  limiteIaMensal: number;
  observacoes: string;
}

export interface ContratoResumoAdmin extends ContratoAdmin {
  membrosAtivos: number;
  usoIaNoMes: number;
}

export interface MembroContrato {
  id: string;
  email: string;
  criadoEm: string;
  removidoEm: string | null;
}

/** Uso de IA por mês (YYYY-MM) e tipo. */
export type UsoPorMes = { mes: string; porTipo: Partial<Record<TipoUsoIa, number>>; total: number }[];

interface ContratoRow {
  id: string;
  cliente_nome: string;
  tipo: string;
  inicio: string;
  fim: string;
  status: string;
  limite_ia_mensal: number;
  observacoes: string;
}

function mapContrato(row: ContratoRow): ContratoAdmin {
  return {
    id: row.id,
    clienteNome: row.cliente_nome,
    tipo: row.tipo as TipoContrato,
    inicio: row.inicio,
    fim: row.fim,
    status: row.status as StatusContrato,
    limiteIaMensal: row.limite_ia_mensal,
    observacoes: row.observacoes,
  };
}

function contarPor(chaves: string[]): Map<string, number> {
  const contagem = new Map<string, number>();
  for (const chave of chaves) contagem.set(chave, (contagem.get(chave) ?? 0) + 1);
  return contagem;
}

/** Lista de contratos para o admin, com membros ativos e uso de IA do mês corrente (RG-97). */
export async function listarContratos(supabase: SupabaseClient): Promise<ContratoResumoAdmin[]> {
  const [contratos, membros, uso] = await Promise.all([
    supabase.from("contratos").select("*").order("criado_em", { ascending: false }),
    supabase.from("contrato_membros").select("contrato_id").is("removido_em", null),
    supabase.from("uso_ia").select("contrato_id").gte("criado_em", inicioDoMesSaoPaulo()),
  ]);

  const erro = contratos.error ?? membros.error ?? uso.error;
  if (erro) throw new Error(`Não foi possível carregar os contratos: ${erro.message}`);

  const membrosPorContrato = contarPor((membros.data ?? []).map((m) => m.contrato_id));
  const usoPorContrato = contarPor((uso.data ?? []).map((u) => u.contrato_id));

  return (contratos.data ?? []).map((row) => ({
    ...mapContrato(row as ContratoRow),
    membrosAtivos: membrosPorContrato.get(row.id) ?? 0,
    usoIaNoMes: usoPorContrato.get(row.id) ?? 0,
  }));
}

export async function carregarContratoAdmin(
  supabase: SupabaseClient,
  contratoId: string,
): Promise<{ contrato: ContratoAdmin; membros: MembroContrato[]; usoPorMes: UsoPorMes } | null> {
  const seisMesesAtras = new Date();
  seisMesesAtras.setMonth(seisMesesAtras.getMonth() - 6);

  const [contrato, membros, uso] = await Promise.all([
    supabase.from("contratos").select("*").eq("id", contratoId).maybeSingle(),
    supabase
      .from("contrato_membros")
      .select("id, email, criado_em, removido_em")
      .eq("contrato_id", contratoId)
      .order("criado_em", { ascending: true }),
    supabase
      .from("uso_ia")
      .select("tipo, criado_em")
      .eq("contrato_id", contratoId)
      .gte("criado_em", seisMesesAtras.toISOString()),
  ]);

  const erro = contrato.error ?? membros.error ?? uso.error;
  if (erro) throw new Error(`Não foi possível carregar o contrato: ${erro.message}`);
  if (!contrato.data) return null;

  const porMes = new Map<string, Partial<Record<TipoUsoIa, number>>>();
  for (const registro of uso.data ?? []) {
    const mes = mesDeReferencia(new Date(registro.criado_em));
    const tipos = porMes.get(mes) ?? {};
    const tipo = registro.tipo as TipoUsoIa;
    tipos[tipo] = (tipos[tipo] ?? 0) + 1;
    porMes.set(mes, tipos);
  }

  const usoPorMes: UsoPorMes = [...porMes.entries()]
    .sort(([a], [b]) => b.localeCompare(a))
    .map(([mes, porTipo]) => ({
      mes,
      porTipo,
      total: Object.values(porTipo).reduce((soma, n) => soma + (n ?? 0), 0),
    }));

  return {
    contrato: mapContrato(contrato.data as ContratoRow),
    membros: (membros.data ?? []).map((m) => ({
      id: m.id,
      email: m.email,
      criadoEm: m.criado_em,
      removidoEm: m.removido_em,
    })),
    usoPorMes,
  };
}
