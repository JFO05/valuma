import { CONFIGURACAO_ESSENCIAL, calcularCagrHistorico, type ConfiguracaoMotor } from "./calcular";
import type { DreAnoFormValues } from "@/lib/intake/schema-financeiro";

/**
 * Motor de Análise (V2 do produto — prompt de evolução, seções 2/3/11;
 * estendido na V3 com o Motor Especialista, docs/REGRAS_NEGOCIO_VALUMA_V3.md)
 * — "o ValuM&A não força uma fórmula a funcionar em qualquer empresa; cada
 * método possui premissas e condições de aplicabilidade." Os tipos de
 * configuração (ConfiguracaoMotor) vivem em calcular.ts para evitar import
 * circular; este arquivo só reexporta e acrescenta as regras de validação
 * do Motor Configurável/Especialista.
 */
export const MOTOR_TIPOS = ["essencial", "configuravel", "especialista"] as const;
export type MotorTipo = (typeof MOTOR_TIPOS)[number];

export type { ConfiguracaoMotor, ConfiguracaoEspecialista, MetodosAtivos } from "./calcular";
export { CONFIGURACAO_ESSENCIAL } from "./calcular";

export function somaPesosAtivos(config: ConfiguracaoMotor): number {
  let soma = 0;
  if (config.metodosAtivos.multiplos) soma += config.pesos.multiplos;
  if (config.metodosAtivos.dcf) soma += config.pesos.dcf;
  if (config.metodosAtivos.patrimonial) soma += config.pesos.patrimonial;
  return soma;
}

const EPSILON_SOMA_PESOS = 0.001;

/**
 * Invariantes do Motor Especialista (RG-73/RG-74 de
 * docs/REGRAS_NEGOCIO_VALUMA_V3.md) — só chamada quando tipo === "especialista"
 * (ver configuracaoMotorValida abaixo). O múltiplo setorial NÃO entra aqui de
 * propósito: ele degrada para o múltiplo manual quando o setor não é
 * reconhecido, nunca bloqueia a geração (RG-76) — diferente de valor
 * terminal/CAGR, que ficam indisponíveis/inválidos sem um fallback seguro.
 */
export function configuracaoEspecialistaValida(
  config: ConfiguracaoMotor,
  contexto?: { dre: DreAnoFormValues[] },
): boolean {
  const especialista = config.especialista;
  if (!especialista) return true;

  if (especialista.valorTerminalAtivo) {
    const g = especialista.crescimentoPerpetuidade;
    if (g === undefined || !Number.isFinite(g) || g >= config.taxaDesconto) return false;
  }

  if (especialista.origemCrescimento === "historico") {
    if (!contexto || calcularCagrHistorico(contexto.dre) === null) return false;
  }

  return true;
}

/**
 * O Motor Essencial é sempre válido (não passa por esta checagem — os pesos
 * fixos 50/30/20 já somam 100% por construção). O Motor Configurável e o
 * Especialista exigem (seção 2.2 do prompt de evolução): pelo menos 1 método
 * ativo, e os pesos dos métodos ativos somando exatamente 100%. O
 * Especialista exige adicionalmente as invariantes de
 * configuracaoEspecialistaValida — `contexto.dre` é opcional aqui só para não
 * quebrar call-sites existentes de 2 argumentos; omiti-lo quando tipo for
 * "especialista" e origemCrescimento for "historico" reprova a validação
 * (fail-safe, nunca fail-open).
 */
export function configuracaoMotorValida(
  tipo: MotorTipo,
  config: ConfiguracaoMotor,
  contexto?: { dre: DreAnoFormValues[] },
): boolean {
  if (tipo === "essencial") return true;
  const algumAtivo =
    config.metodosAtivos.multiplos || config.metodosAtivos.dcf || config.metodosAtivos.patrimonial;
  if (!algumAtivo) return false;
  if (Math.abs(somaPesosAtivos(config) - 1) >= EPSILON_SOMA_PESOS) return false;
  if (tipo === "especialista") return configuracaoEspecialistaValida(config, contexto);
  return true;
}

/** Snapshot persistido junto com cada resultado (seção 4 do prompt de evolução) — nunca recalculado a partir da configuração ATUAL do intake. */
export interface MotorSnapshot {
  tipo: MotorTipo;
  configuracao: ConfiguracaoMotor;
}

/** Resultado gerado antes do Motor de Análise existir (ou de um processo sem fase "motor" no intake) é tratado como Motor Essencial, sem alterar nenhum número já calculado. */
export const MOTOR_SNAPSHOT_LEGADO: MotorSnapshot = {
  tipo: "essencial",
  configuracao: CONFIGURACAO_ESSENCIAL,
};
