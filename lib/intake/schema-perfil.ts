import { z } from "zod";

export const PORTE_OPTIONS = ["micro", "pequena", "media"] as const;
export type PorteOption = (typeof PORTE_OPTIONS)[number];

export const PORTE_LABELS: Record<PorteOption, string> = {
  micro: "Microempresa",
  pequena: "Pequena empresa",
  media: "Média empresa",
};

/**
 * Lista fixa de setores (V3 — Motor Especialista, RG-76/RG-77) — usada pelo
 * múltiplo de EBITDA por setor em lib/valuation/multiplos-setoriais.ts.
 * "setor" no formulário (abaixo) CONTINUA `z.string()`, não um `z.enum`: um
 * processo já salvo com texto livre precisa continuar sendo lido/editado
 * normalmente (mesma filosofia não-destrutiva de RG-63/RG-64) — o controle
 * fica só na UI (um <select> com estas opções) e no motor (setorReconhecido
 * abaixo, antes de usar a tabela de múltiplos). "outros" é a única opção sem
 * entrada em MULTIPLOS_SETORIAIS, de propósito.
 */
export const SETOR_OPTIONS = [
  "comercio_varejo",
  "industria_manufatura",
  "servicos_profissionais",
  "tecnologia_software",
  "saude_clinicas",
  "educacao",
  "alimentacao_restaurantes",
  "construcao_civil",
  "agronegocio",
  "logistica_transporte",
  "imobiliario_servicos",
  "beleza_estetica",
  "turismo_hotelaria",
  "varejo_moda",
  "automotivo",
  "financeiro_fintech",
  "entretenimento_eventos",
  "franquias",
  "energia_sustentabilidade",
  "outros",
] as const;

export type SetorOption = (typeof SETOR_OPTIONS)[number];

export const SETOR_LABELS: Record<SetorOption, string> = {
  comercio_varejo: "Comércio e varejo",
  industria_manufatura: "Indústria e manufatura",
  servicos_profissionais: "Serviços profissionais",
  tecnologia_software: "Tecnologia e software",
  saude_clinicas: "Saúde e clínicas",
  educacao: "Educação",
  alimentacao_restaurantes: "Alimentação e restaurantes",
  construcao_civil: "Construção civil",
  agronegocio: "Agronegócio",
  logistica_transporte: "Logística e transporte",
  imobiliario_servicos: "Serviços imobiliários",
  beleza_estetica: "Beleza e estética",
  turismo_hotelaria: "Turismo e hotelaria",
  varejo_moda: "Varejo de moda",
  automotivo: "Automotivo",
  financeiro_fintech: "Financeiro e fintech",
  entretenimento_eventos: "Entretenimento e eventos",
  franquias: "Franquias",
  energia_sustentabilidade: "Energia e sustentabilidade",
  outros: "Outros",
};

/**
 * `true` só para valores que batem exatamente com SETOR_OPTIONS. Um processo
 * antigo com texto livre (pré-migração desta versão) retorna `false` aqui de
 * propósito — nunca tenta normalizar ou adivinhar a categoria (RG-76/RG-77):
 * o múltiplo setorial degrada para "não classificado" até o usuário escolher
 * um setor da lista na etapa Perfil.
 */
export function setorReconhecido(setor: string): setor is SetorOption {
  return (SETOR_OPTIONS as readonly string[]).includes(setor);
}

export const UF_OPTIONS = [
  "AC", "AL", "AP", "AM", "BA", "CE", "DF", "ES", "GO",
  "MA", "MT", "MS", "MG", "PA", "PB", "PR", "PE", "PI",
  "RJ", "RN", "RS", "RO", "RR", "SC", "SP", "SE", "TO",
] as const;

export const socioSchema = z.object({
  nome: z.string().min(1, "Informe o nome completo"),
  percentualParticipacao: z
    .number({ invalid_type_error: "Informe um número" })
    .min(0, "Não pode ser negativo")
    .max(100, "Não pode passar de 100%"),
  cargo: z.string().min(1, "Informe o cargo/função"),
});

export type SocioFormValues = z.infer<typeof socioSchema>;

export const perfilSchema = z.object({
  razaoSocial: z.string().min(1, "Informe a razão social"),
  nomeFantasia: z.string(),
  cnpj: z
    .string()
    .refine((v) => v === "" || /^\d{2}\.\d{3}\.\d{3}\/\d{4}-\d{2}$/.test(v), {
      message: "Use o formato 00.000.000/0000-00",
    }),
  dataFundacao: z.string(),
  setor: z.string().min(1, "Informe o setor/segmento"),
  porte: z.enum(PORTE_OPTIONS),
  numeroFuncionarios: z
    .number({ invalid_type_error: "Informe um número" })
    .int("Use um número inteiro")
    .min(0, "Não pode ser negativo"),
  cidade: z.string().min(1, "Informe a cidade"),
  uf: z.enum(UF_OPTIONS, { errorMap: () => ({ message: "Selecione a UF" }) }),
  socios: z.array(socioSchema),
});

export type PerfilFormValues = z.infer<typeof perfilSchema>;

export const perfilDefaultValues: PerfilFormValues = {
  razaoSocial: "",
  nomeFantasia: "",
  cnpj: "",
  dataFundacao: "",
  setor: "",
  porte: "micro",
  numeroFuncionarios: 0,
  cidade: "",
  uf: "SP",
  socios: [],
};

export const socioVazio: SocioFormValues = {
  nome: "",
  percentualParticipacao: 0,
  cargo: "",
};

/**
 * Funde o jsonb salvo com os defaults (cobre o caso de um processo novo, cujo
 * `dados` ainda é `{}`, e de campos que só passam a existir em uma versão
 * posterior do schema).
 *
 * NÃO valida contra perfilSchema aqui de propósito: o autosave salva
 * progresso parcial o tempo todo (ex: só a razão social preenchida, sem
 * setor/cidade ainda) — se isso passasse por `safeParse`, um preenchimento
 * incompleto (o estado normal enquanto o usuário digita) falharia por causa
 * dos campos `min(1)` do schema, e o resultado seria os defaults
 * COMPLETOS, descartando tudo que já tinha sido digitado. A validação de
 * obrigatoriedade continua acontecendo normalmente no formulário via
 * `zodResolver(perfilSchema)`, que é o lugar certo pra isso.
 */
export function parsePerfilData(dados: Record<string, unknown>): PerfilFormValues {
  return { ...perfilDefaultValues, ...dados } as PerfilFormValues;
}
