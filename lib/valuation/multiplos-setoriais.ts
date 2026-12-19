import type { SetorOption } from "@/lib/intake/schema-perfil";

/**
 * PROVENIÊNCIA: tabela ILUSTRATIVA/GENÉRICA composta pelo ValuM&A a partir de
 * faixas de múltiplo de EBITDA comumente citadas na prática de valuation de
 * PMEs — NÃO é dado de mercado auditado (não há Damodaran, nem nenhuma API
 * financeira plugada neste projeto), nem substitui um laudo ou benchmark
 * setorial real. Usada por lib/valuation/calcular.ts quando
 * ConfiguracaoEspecialista.multiploSetorialAtivo é true e o setor do perfil
 * bate com uma destas chaves (RG-76 de docs/REGRAS_NEGOCIO_VALUMA_V3.md).
 * Sempre apresentar na UI com o mesmo registro de aviso de
 * DISCLAIMER_OFICIAL (app/(app)/processos/[processoId]/resultado/page.tsx).
 *
 * "outros" é deliberadamente OMITIDO aqui — um processo com esse setor (ou
 * com um setor legado em texto livre que não bate com nenhuma chave) degrada
 * para o múltiplo manual configurado, nunca bloqueia a geração do resultado.
 */
export const MULTIPLOS_SETORIAIS: Partial<
  Record<SetorOption, { min: number; padrao: number; max: number }>
> = {
  comercio_varejo: { min: 2.5, padrao: 3.5, max: 5.0 },
  industria_manufatura: { min: 3.5, padrao: 4.5, max: 6.0 },
  servicos_profissionais: { min: 3.0, padrao: 4.0, max: 5.5 },
  tecnologia_software: { min: 5.0, padrao: 7.0, max: 10.0 },
  saude_clinicas: { min: 4.0, padrao: 5.5, max: 7.5 },
  educacao: { min: 3.5, padrao: 5.0, max: 6.5 },
  alimentacao_restaurantes: { min: 2.5, padrao: 3.5, max: 4.5 },
  construcao_civil: { min: 3.0, padrao: 4.0, max: 5.5 },
  agronegocio: { min: 3.5, padrao: 5.0, max: 6.5 },
  logistica_transporte: { min: 3.5, padrao: 4.5, max: 6.0 },
  imobiliario_servicos: { min: 3.0, padrao: 4.0, max: 5.5 },
  beleza_estetica: { min: 2.5, padrao: 3.5, max: 4.5 },
  turismo_hotelaria: { min: 3.0, padrao: 4.0, max: 5.5 },
  varejo_moda: { min: 2.5, padrao: 3.5, max: 4.5 },
  automotivo: { min: 3.0, padrao: 4.0, max: 5.0 },
  financeiro_fintech: { min: 5.0, padrao: 7.0, max: 9.0 },
  entretenimento_eventos: { min: 2.5, padrao: 3.5, max: 4.5 },
  franquias: { min: 3.5, padrao: 4.5, max: 6.0 },
  energia_sustentabilidade: { min: 4.0, padrao: 5.5, max: 7.5 },
};
