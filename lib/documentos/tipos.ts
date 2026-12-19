/**
 * Documentos automáticos (V5 — docs/REGRAS_NEGOCIO_VALUMA_V5.md, RG-84 a
 * RG-91). Módulo puro, sem I/O — importável pelos scripts `tsx`.
 *
 * RG-84: a IA só escreve texto. Seções de tipo "dados_*" são renderizadas
 * pelo código a partir dos dados do processo e nunca passam pela IA nem
 * ficam editáveis — é assim que nenhum número de documento sai do modelo.
 */
export const TIPOS_DOCUMENTO = ["teaser", "nda", "im"] as const;
export type TipoDocumento = (typeof TIPOS_DOCUMENTO)[number];

export const TIPO_DOCUMENTO_LABELS: Record<TipoDocumento, string> = {
  teaser: "Teaser",
  nda: "NDA — Acordo de Confidencialidade",
  im: "Information Memorandum (rascunho)",
};

export const TIPO_DOCUMENTO_DESCRICOES: Record<TipoDocumento, string> = {
  teaser: "Resumo anônimo da empresa para despertar o interesse de potenciais compradores, sem revelar a identidade.",
  nda: "Minuta de acordo de confidencialidade entre a empresa e um interessado, preenchida com os dados do Perfil.",
  im: "Documento detalhado sobre a empresa, entregue ao interessado depois do NDA.",
};

export const AVISO_POR_TIPO: Record<TipoDocumento, string> = {
  teaser:
    "Rascunho gerado a partir das informações fornecidas. Revise antes de enviar — o ValuM&A não verifica a veracidade dos dados.",
  nda:
    "MINUTA PARA REVISÃO POR ADVOGADO. Modelo genérico preenchido com os dados do Perfil — não substitui assessoria jurídica e não deve ser assinado sem revisão profissional.",
  im:
    "Rascunho gerado a partir das informações fornecidas. Revise antes de enviar — o ValuM&A não verifica a veracidade dos dados.",
};

export type TipoSecao = "texto" | "dados_teaser" | "dados_financeiros" | "dados_valuation";

export interface DefinicaoSecao {
  chave: string;
  titulo: string;
  tipo: TipoSecao;
  /** Orientação para a IA (só seções "texto" de documentos gerados por IA). */
  orientacao?: string;
}

/** Seção de texto persistida em documentos_gerados.secoes (editável pelo dono). */
export interface SecaoTexto {
  chave: string;
  titulo: string;
  conteudo: string;
}

export const SECOES_POR_TIPO: Record<TipoDocumento, DefinicaoSecao[]> = {
  teaser: [
    {
      chave: "visao_geral",
      titulo: "Visão geral",
      tipo: "texto",
      orientacao: "Apresente a empresa de forma anônima em um parágrafo: o que faz, para quem e há quanto tempo atua (em termos gerais, ex.: 'mais de dez anos').",
    },
    {
      chave: "setor_posicionamento",
      titulo: "Setor e posicionamento",
      tipo: "texto",
      orientacao: "Descreva o setor e o posicionamento competitivo com base no posicionamento e nos concorrentes informados, sem citar nomes próprios.",
    },
    {
      chave: "destaques_operacionais",
      titulo: "Destaques operacionais",
      tipo: "texto",
      orientacao: "Liste de 3 a 5 destaques operacionais (uma linha por item começando com '- '), a partir dos dados de operação.",
    },
    { chave: "destaques_financeiros", titulo: "Destaques financeiros", tipo: "dados_teaser" },
    {
      chave: "oportunidade",
      titulo: "Oportunidade",
      tipo: "texto",
      orientacao: "Explique em um parágrafo por que a empresa pode interessar a um comprador, com base nas sinergias potenciais e nos pontos fortes informados.",
    },
  ],
  nda: [
    { chave: "partes", titulo: "Partes", tipo: "texto" },
    { chave: "objeto", titulo: "1. Objeto", tipo: "texto" },
    { chave: "informacao_confidencial", titulo: "2. Informação Confidencial", tipo: "texto" },
    { chave: "obrigacoes", titulo: "3. Obrigações da Receptora", tipo: "texto" },
    { chave: "excecoes", titulo: "4. Exceções", tipo: "texto" },
    { chave: "prazo", titulo: "5. Prazo", tipo: "texto" },
    { chave: "devolucao", titulo: "6. Devolução e Destruição", tipo: "texto" },
    { chave: "disposicoes_gerais", titulo: "7. Disposições Gerais e Foro", tipo: "texto" },
    { chave: "assinaturas", titulo: "Assinaturas", tipo: "texto" },
  ],
  im: [
    {
      chave: "sumario_executivo",
      titulo: "Sumário executivo",
      tipo: "texto",
      orientacao: "Resuma em 2 ou 3 parágrafos a empresa, sua atuação e o que a torna interessante, sem citar valores monetários.",
    },
    {
      chave: "historico_perfil",
      titulo: "Histórico e perfil",
      tipo: "texto",
      orientacao: "Descreva o perfil da empresa (fundação, porte, localização, sócios e seus cargos) usando apenas o que foi informado.",
    },
    {
      chave: "operacao",
      titulo: "Operação",
      tipo: "texto",
      orientacao: "Descreva equipe, clientes, fornecedores e processos operacionais informados, apontando concentrações e dependências relevantes.",
    },
    {
      chave: "mercado_concorrencia",
      titulo: "Mercado e concorrência",
      tipo: "texto",
      orientacao: "Descreva o posicionamento, os concorrentes informados e as sinergias potenciais para um comprador.",
    },
    { chave: "informacoes_financeiras", titulo: "Informações financeiras", tipo: "dados_financeiros" },
    { chave: "estimativa_preliminar", titulo: "Estimativa preliminar de valor", tipo: "dados_valuation" },
    {
      chave: "pontos_atencao",
      titulo: "Pontos de atenção",
      tipo: "texto",
      orientacao: "Liste de 3 a 6 pontos de atenção que um comprador deveria investigar (uma linha por item começando com '- '), com base nos riscos e lacunas dos dados.",
    },
    {
      chave: "proximos_passos",
      titulo: "Próximos passos",
      tipo: "texto",
      orientacao: "Descreva em um parágrafo os próximos passos de um processo de M&A (manifestação de interesse, due diligence, negociação), lembrando que os dados ainda passam por validação profissional.",
    },
  ],
};

export function secoesDeTexto(tipo: TipoDocumento): DefinicaoSecao[] {
  return SECOES_POR_TIPO[tipo].filter((s) => s.tipo === "texto");
}

export function isTipoDocumento(valor: string): valor is TipoDocumento {
  return (TIPOS_DOCUMENTO as readonly string[]).includes(valor);
}
