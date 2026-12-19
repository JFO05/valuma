import type { SupabaseClient } from "@supabase/supabase-js";
import { normalizarEmail } from "@/lib/colaboracao/schema";
import type { StatusContrato, TipoContrato } from "@/lib/contratos/vigencia";
import { mesDeReferencia, type TipoUsoIa } from "@/lib/contratos/uso";

/**
 * Helpers de servidor do acesso por contrato (V6, RG-92 a RG-99). A regra de
 * verdade mora nas funções SQL (pode_editar_processo, registrar_uso_ia...);
 * estes helpers só as chamam e traduzem o resultado em mensagens.
 */

export const MENSAGEM_SEM_CONTRATO =
  "Este processo não está coberto por um contrato vigente — o acesso é somente leitura. Fale com o administrador para liberar a edição.";

export async function podeEditarProcesso(supabase: SupabaseClient, processoId: string): Promise<boolean> {
  const { data, error } = await supabase.rpc("pode_editar_processo", { p_processo_id: processoId });
  if (error) throw new Error(`Não foi possível verificar a permissão de edição: ${error.message}`);
  return data === true;
}

export async function podeLerComoEquipe(supabase: SupabaseClient, processoId: string): Promise<boolean> {
  const { data, error } = await supabase.rpc("pode_ler_processo", { p_processo_id: processoId });
  if (error) throw new Error(`Não foi possível verificar a permissão de leitura: ${error.message}`);
  return data === true;
}

export type ResultadoUsoIa = { ok: true } | { ok: false; status: 403 | 429; error: string };

/**
 * RG-96: registra o uso ANTES da chamada à IA. Se o limite do mês acabou ou
 * o contrato não está vigente, a chamada não acontece.
 */
export async function registrarUsoIa(
  supabase: SupabaseClient,
  processoId: string,
  tipo: TipoUsoIa,
): Promise<ResultadoUsoIa> {
  const { data, error } = await supabase.rpc("registrar_uso_ia", { p_processo_id: processoId, p_tipo: tipo });
  if (error) throw new Error(`Não foi possível registrar o uso da IA: ${error.message}`);

  if (data === "ok") return { ok: true };
  if (data === "limite_atingido") {
    return {
      ok: false,
      status: 429,
      error: "O limite mensal de uso da IA deste contrato foi atingido. Ele é renovado no início do próximo mês — ou fale com o administrador para ampliá-lo.",
    };
  }
  return { ok: false, status: 403, error: MENSAGEM_SEM_CONTRATO };
}

export interface MeuContrato {
  id: string;
  clienteNome: string;
  tipo: TipoContrato;
  inicio: string;
  fim: string;
  status: StatusContrato;
  limiteIaMensal: number;
  usoIaNoMes: number;
}

interface ContratoRow {
  id: string;
  cliente_nome: string;
  tipo: string;
  inicio: string;
  fim: string;
  status: string;
  limite_ia_mensal: number;
}

/** Início do mês corrente de São Paulo como instante (São Paulo não tem horário de verão desde 2019). */
export function inicioDoMesSaoPaulo(agora: Date = new Date()): string {
  return `${mesDeReferencia(agora)}-01T00:00:00-03:00`;
}

/** Contrato do usuário logado (qualquer situação), com o uso de IA do mês. `null` se não for membro de nenhum. */
export async function carregarMeuContrato(supabase: SupabaseClient, email: string | undefined): Promise<MeuContrato | null> {
  if (!email) return null;

  const { data: membro, error } = await supabase
    .from("contrato_membros")
    .select("contrato_id, contratos(id, cliente_nome, tipo, inicio, fim, status, limite_ia_mensal)")
    .eq("email", normalizarEmail(email))
    .is("removido_em", null)
    .maybeSingle();

  if (error) throw new Error(`Não foi possível carregar o seu contrato: ${error.message}`);
  if (!membro) return null;

  const contrato = (Array.isArray(membro.contratos) ? membro.contratos[0] : membro.contratos) as ContratoRow | null;
  if (!contrato) return null;

  const { count, error: usoError } = await supabase
    .from("uso_ia")
    .select("id", { count: "exact", head: true })
    .eq("contrato_id", contrato.id)
    .gte("criado_em", inicioDoMesSaoPaulo());

  if (usoError) throw new Error(`Não foi possível carregar o uso do contrato: ${usoError.message}`);

  return {
    id: contrato.id,
    clienteNome: contrato.cliente_nome,
    tipo: contrato.tipo as TipoContrato,
    inicio: contrato.inicio,
    fim: contrato.fim,
    status: contrato.status as StatusContrato,
    limiteIaMensal: contrato.limite_ia_mensal,
    usoIaNoMes: count ?? 0,
  };
}

export async function souAdmin(supabase: SupabaseClient): Promise<boolean> {
  const { data, error } = await supabase.rpc("sou_admin");
  if (error) return false;
  return data === true;
}
