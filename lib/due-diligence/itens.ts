import type { CategoriaDocumento } from "@/lib/intake/schema-documentos";
import type { DadosProcesso } from "@/lib/valuation/types";

/**
 * Checklist de due diligence (V8 — docs/REGRAS_NEGOCIO_VALUMA_V8.md, RG-104
 * a RG-111). Template fixo, sem IA: é a lista do que um comprador costuma
 * pedir numa DD de pequena/média empresa. Módulo puro.
 *
 * Os `id` são estáveis: ficam gravados em dd_itens/dd_revisoes. Nunca
 * renomeie um id existente — crie um novo e deixe o antigo sem uso.
 */
export const AREAS_DD = [
  "societario",
  "financeiro",
  "fiscal",
  "trabalhista",
  "contratos",
  "contencioso",
  "propriedade_intelectual",
  "licencas",
  "ti_lgpd",
  "seguros_ativos",
] as const;
export type AreaDd = (typeof AREAS_DD)[number];

export const AREA_DD_LABELS: Record<AreaDd, string> = {
  societario: "Societário",
  financeiro: "Financeiro e contábil",
  fiscal: "Fiscal e tributário",
  trabalhista: "Trabalhista",
  contratos: "Contratos",
  contencioso: "Contencioso",
  propriedade_intelectual: "Propriedade intelectual",
  licencas: "Licenças e regulatório",
  ti_lgpd: "TI e LGPD",
  seguros_ativos: "Seguros e ativos",
};

export interface ItemDd {
  id: string;
  area: AreaDd;
  titulo: string;
  descricao: string;
  /** Item crítico: pendente vira ponto de atenção (RG-106). */
  critico?: boolean;
  /** Liga o item a uma categoria de documento do intake, para sugerir arquivos já enviados. */
  categoriaDocumento?: CategoriaDocumento;
  /** Quando o item não se aplica ao processo, ele some do checklist e do progresso (RG-104). */
  aplicavel?: (dados: DadosProcesso) => boolean;
}

function temFuncionarios(dados: DadosProcesso): boolean {
  return dados.operacao.numeroFuncionariosTotal > 0 || dados.perfil.numeroFuncionarios > 0;
}

function temDividas(dados: DadosProcesso): boolean {
  return dados.financeiro.possuiDividas !== "nao";
}

export const ITENS_DD: ItemDd[] = [
  // Societário
  { id: "soc_contrato_social", area: "societario", titulo: "Contrato social ou estatuto consolidado e alterações", descricao: "Versão consolidada e todas as alterações registradas na Junta Comercial.", critico: true, categoriaDocumento: "societario" },
  { id: "soc_quadro_societario", area: "societario", titulo: "Quadro societário atualizado", descricao: "Sócios, participações e documentos de identificação dos sócios e administradores.", categoriaDocumento: "societario" },
  { id: "soc_acordo_socios", area: "societario", titulo: "Acordo de sócios ou acionistas", descricao: "Acordos que regulem voto, transferência de quotas/ações, preferência ou saída. Marque \"não se aplica\" se não houver." },
  { id: "soc_atas", area: "societario", titulo: "Atas e livros societários", descricao: "Atas de reuniões e assembleias relevantes e livros societários obrigatórios." },
  { id: "soc_procuracoes", area: "societario", titulo: "Procurações vigentes", descricao: "Procurações outorgadas pela empresa que ainda estejam em vigor." },
  { id: "soc_participacoes", area: "societario", titulo: "Participações em outras empresas", descricao: "Controladas, coligadas e demais participações societárias, com os documentos de cada uma." },

  // Financeiro e contábil
  { id: "fin_dre", area: "financeiro", titulo: "DRE dos últimos 3 exercícios", descricao: "Demonstrações de resultado assinadas pelo contador responsável.", critico: true, categoriaDocumento: "dre" },
  { id: "fin_balanco", area: "financeiro", titulo: "Balanços patrimoniais dos últimos 3 exercícios", descricao: "Balanços assinados pelo contador responsável.", critico: true, categoriaDocumento: "balanco_patrimonial" },
  { id: "fin_balancete", area: "financeiro", titulo: "Balancete do exercício corrente", descricao: "Balancete mais recente do ano em curso.", categoriaDocumento: "balanco_patrimonial" },
  { id: "fin_contas_receber", area: "financeiro", titulo: "Contas a receber por vencimento", descricao: "Relação de recebíveis com prazos e atrasos (aging)." },
  { id: "fin_contas_pagar", area: "financeiro", titulo: "Contas a pagar", descricao: "Relação de obrigações com fornecedores e prazos." },
  { id: "fin_extratos", area: "financeiro", titulo: "Extratos bancários e conciliações", descricao: "Extratos e conciliações bancárias dos últimos 12 meses." },
  { id: "fin_endividamento", area: "financeiro", titulo: "Contratos de empréstimos e financiamentos", descricao: "Contratos, saldos devedores, garantias e covenants de cada dívida financeira.", critico: true, categoriaDocumento: "endividamento", aplicavel: temDividas },
  { id: "fin_auditoria", area: "financeiro", titulo: "Relatórios de auditoria ou revisão contábil", descricao: "Relatórios de auditoria independente ou revisão, se houver. Marque \"não se aplica\" se não houver." },

  // Fiscal e tributário
  { id: "fis_regime", area: "fiscal", titulo: "Enquadramento tributário e apurações", descricao: "Regime tributário e apurações de impostos dos últimos 5 anos.", categoriaDocumento: "fiscal_tributario" },
  { id: "fis_cnd_federal", area: "fiscal", titulo: "Certidão de débitos federais (Receita e PGFN)", descricao: "Certidão negativa ou positiva com efeito de negativa, dentro da validade.", critico: true, categoriaDocumento: "fiscal_tributario" },
  { id: "fis_cnd_estadual", area: "fiscal", titulo: "Certidão de débitos estaduais", descricao: "Certidão da Fazenda Estadual, dentro da validade.", critico: true, categoriaDocumento: "fiscal_tributario" },
  { id: "fis_cnd_municipal", area: "fiscal", titulo: "Certidão de débitos municipais", descricao: "Certidão da Fazenda Municipal, dentro da validade.", critico: true, categoriaDocumento: "fiscal_tributario" },
  { id: "fis_parcelamentos", area: "fiscal", titulo: "Parcelamentos, autos de infração e processos fiscais", descricao: "Parcelamentos em curso, autuações e discussões administrativas ou judiciais.", categoriaDocumento: "fiscal_tributario" },
  { id: "fis_obrigacoes", area: "fiscal", titulo: "Obrigações acessórias entregues", descricao: "Comprovantes de entrega de SPED, DCTF e demais obrigações acessórias." },

  // Trabalhista
  { id: "trab_folha", area: "trabalhista", titulo: "Folha de pagamento e encargos", descricao: "Folhas e guias de encargos dos últimos 12 meses.", aplicavel: temFuncionarios },
  { id: "trab_fgts", area: "trabalhista", titulo: "Certificado de regularidade do FGTS", descricao: "CRF dentro da validade.", critico: true, aplicavel: temFuncionarios },
  { id: "trab_cndt", area: "trabalhista", titulo: "Certidão negativa de débitos trabalhistas (CNDT)", descricao: "CNDT emitida pelo TST, dentro da validade.", critico: true },
  { id: "trab_contratos", area: "trabalhista", titulo: "Contratos de cargos-chave e política de remuneração", descricao: "Contratos de trabalho de gestores e pessoas-chave, benefícios e bônus.", aplicavel: temFuncionarios },
  { id: "trab_terceirizados", area: "trabalhista", titulo: "Prestadores de serviço e terceirizados", descricao: "Contratos com pessoas jurídicas e terceirizados que atuam de forma recorrente." },
  { id: "trab_acordos", area: "trabalhista", titulo: "Convenções e acordos coletivos", descricao: "Instrumentos coletivos aplicáveis aos empregados.", aplicavel: temFuncionarios },

  // Contratos
  { id: "ctr_clientes", area: "contratos", titulo: "Contratos com os principais clientes", descricao: "Contratos vigentes com os clientes mais relevantes em receita.", critico: true, categoriaDocumento: "contratos_relevantes" },
  { id: "ctr_fornecedores", area: "contratos", titulo: "Contratos com os principais fornecedores", descricao: "Contratos vigentes com fornecedores críticos para a operação.", categoriaDocumento: "contratos_relevantes" },
  { id: "ctr_locacao", area: "contratos", titulo: "Contratos de locação", descricao: "Locação de imóveis e equipamentos relevantes.", categoriaDocumento: "contratos_relevantes" },
  { id: "ctr_mudanca_controle", area: "contratos", titulo: "Mudança de controle, exclusividade e não concorrência", descricao: "Cláusulas em contratos relevantes que possam ser acionadas pela venda da empresa." },

  // Contencioso
  { id: "cont_processos", area: "contencioso", titulo: "Relação de processos judiciais e administrativos", descricao: "Processos cíveis, trabalhistas, fiscais e administrativos, com valor e estimativa de risco." },
  { id: "cont_certidoes", area: "contencioso", titulo: "Certidões de distribuidores", descricao: "Certidões cíveis e trabalhistas dos distribuidores da sede." },

  // Propriedade intelectual
  { id: "pi_marcas", area: "propriedade_intelectual", titulo: "Marcas registradas no INPI", descricao: "Registros e pedidos de marca em nome da empresa." },
  { id: "pi_dominios", area: "propriedade_intelectual", titulo: "Domínios e perfis digitais", descricao: "Domínios de internet e contas em redes sociais, com titularidade." },
  { id: "pi_software", area: "propriedade_intelectual", titulo: "Licenças de software e sistemas próprios", descricao: "Licenças de uso e documentos de titularidade de sistemas desenvolvidos." },

  // Licenças e regulatório
  { id: "lic_alvara", area: "licencas", titulo: "Alvará de funcionamento", descricao: "Alvará e licenças municipais de funcionamento vigentes." },
  { id: "lic_bombeiros", area: "licencas", titulo: "Auto de vistoria do Corpo de Bombeiros", descricao: "AVCB ou documento equivalente vigente, quando exigido." },
  { id: "lic_setoriais", area: "licencas", titulo: "Licenças ambientais e regulatórias do setor", descricao: "Licenças ambientais, sanitárias ou de órgãos reguladores, quando aplicáveis à atividade." },

  // TI e LGPD
  { id: "lgpd_tratamento", area: "ti_lgpd", titulo: "Política de privacidade e tratamento de dados pessoais", descricao: "Política de privacidade, registro das operações de tratamento e bases legais." },
  { id: "lgpd_incidentes", area: "ti_lgpd", titulo: "Incidentes de segurança", descricao: "Registro de incidentes envolvendo dados pessoais e medidas adotadas." },
  { id: "ti_sistemas", area: "ti_lgpd", titulo: "Sistemas e contratos de TI", descricao: "Inventário dos sistemas usados na operação e contratos com fornecedores de TI." },

  // Seguros e ativos
  { id: "seg_apolices", area: "seguros_ativos", titulo: "Apólices de seguro vigentes", descricao: "Seguros patrimoniais, de responsabilidade civil e outros contratados." },
  { id: "ativ_imobilizado", area: "seguros_ativos", titulo: "Ativo imobilizado e documentos de propriedade", descricao: "Relação de bens relevantes e documentos de propriedade (imóveis, veículos, máquinas)." },
];

export function itensAplicaveis(dados: DadosProcesso): ItemDd[] {
  return ITENS_DD.filter((item) => !item.aplicavel || item.aplicavel(dados));
}

export function itemDdPorId(id: string): ItemDd | undefined {
  return ITENS_DD.find((item) => item.id === id);
}
