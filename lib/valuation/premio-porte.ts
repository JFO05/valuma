import type { PorteOption } from "@/lib/intake/schema-perfil";

/**
 * PROVENIÊNCIA: tabela ILUSTRATIVA/GENÉRICA composta pelo ValuM&A — NÃO é
 * dado de mercado auditado, nem um benchmark setorial validado. Reflete
 * apenas a lógica geral de "prêmio de tamanho" usada na prática de valuation
 * (empresas menores tendem a ser percebidas como mais arriscadas: menor
 * liquidez, maior dependência de pessoas-chave, menor diversificação de
 * clientes) — não substitui um WACC completo nem uma avaliação profissional.
 * Usada por lib/valuation/calcular.ts quando
 * ConfiguracaoEspecialista.premioPorteAtivo é true (RG-75 de
 * docs/REGRAS_NEGOCIO_VALUMA_V3.md). Sempre apresentar na UI com o mesmo
 * registro de aviso de DISCLAIMER_OFICIAL
 * (app/(app)/processos/[processoId]/resultado/page.tsx).
 */
export const PREMIO_PORTE: Record<PorteOption, number> = {
  micro: 0.05,
  pequena: 0.03,
  media: 0.015,
};
