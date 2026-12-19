import type { PerfilFormValues } from "@/lib/intake/schema-perfil";
import type { SecaoTexto } from "@/lib/documentos/tipos";

export const VERSAO_TEMPLATE_NDA = "nda_template_v1";

const PREENCHER = "[preencher]";

function valorOu(valor: string | undefined | null): string {
  return valor?.trim() ? valor.trim() : PREENCHER;
}

/**
 * RG-85: o NDA é um template fixo, nunca texto gerado por IA — cláusulas
 * previsíveis e revisáveis por advogado, preenchidas só com dados do Perfil.
 * Campos ausentes ficam como "[preencher]", nunca inventados.
 */
export function montarNda(perfil: PerfilFormValues): SecaoTexto[] {
  const divulgadora = valorOu(perfil.razaoSocial);
  const cnpj = valorOu(perfil.cnpj);
  const sede = perfil.cidade?.trim() ? `${perfil.cidade.trim()}/${perfil.uf}` : PREENCHER;
  const foro = perfil.cidade?.trim() ? `${perfil.cidade.trim()}/${perfil.uf}` : PREENCHER;

  return [
    {
      chave: "partes",
      titulo: "Partes",
      conteudo: [
        `DIVULGADORA: ${divulgadora}, pessoa jurídica de direito privado inscrita no CNPJ sob o nº ${cnpj}, com sede em ${sede}, neste ato representada na forma de seus atos constitutivos.`,
        "",
        `RECEPTORA: ${PREENCHER} (nome ou razão social), inscrita no CPF/CNPJ sob o nº ${PREENCHER}, com endereço em ${PREENCHER}, neste ato representada na forma da lei.`,
        "",
        "As partes acima, em conjunto denominadas \"Partes\", celebram o presente Acordo de Confidencialidade (\"Acordo\"), que se regerá pelas cláusulas a seguir.",
      ].join("\n"),
    },
    {
      chave: "objeto",
      titulo: "1. Objeto",
      conteudo:
        "1.1. O presente Acordo tem por objeto regular o tratamento das Informações Confidenciais que a DIVULGADORA venha a fornecer à RECEPTORA, por qualquer meio, com a finalidade exclusiva de permitir à RECEPTORA avaliar uma possível operação societária envolvendo a DIVULGADORA (\"Finalidade\").\n1.2. Este Acordo não obriga nenhuma das Partes a concluir qualquer operação.",
    },
    {
      chave: "informacao_confidencial",
      titulo: "2. Informação Confidencial",
      conteudo:
        "2.1. Considera-se Informação Confidencial toda e qualquer informação, escrita, verbal, eletrônica ou em qualquer outra forma, relativa à DIVULGADORA, seus sócios, negócios, finanças, clientes, fornecedores, contratos, operações, know-how e estratégias, fornecida à RECEPTORA antes ou depois da assinatura deste Acordo.\n2.2. Também são confidenciais a existência das tratativas entre as Partes e o teor deste Acordo.",
    },
    {
      chave: "obrigacoes",
      titulo: "3. Obrigações da Receptora",
      conteudo:
        "3.1. A RECEPTORA obriga-se a: (a) utilizar as Informações Confidenciais exclusivamente para a Finalidade; (b) não divulgá-las a terceiros sem prévia autorização por escrito da DIVULGADORA; (c) restringir o acesso aos seus administradores, empregados e assessores que delas necessitem para a Finalidade, assegurando que observem obrigações de confidencialidade equivalentes às deste Acordo; e (d) adotar medidas de proteção ao menos tão rigorosas quanto as que utiliza para suas próprias informações confidenciais.\n3.2. A RECEPTORA responde por qualquer descumprimento deste Acordo pelas pessoas a quem der acesso às Informações Confidenciais.",
    },
    {
      chave: "excecoes",
      titulo: "4. Exceções",
      conteudo:
        "4.1. Não se aplicam as obrigações deste Acordo às informações que, comprovadamente: (a) já fossem de domínio público ou se tornem públicas sem culpa da RECEPTORA; (b) já estivessem em posse legítima da RECEPTORA antes de sua divulgação pela DIVULGADORA; (c) sejam recebidas legitimamente de terceiros sem obrigação de sigilo; ou (d) devam ser divulgadas por determinação legal ou judicial, hipótese em que a RECEPTORA comunicará previamente a DIVULGADORA, quando permitido, e divulgará apenas o estritamente exigido.",
    },
    {
      chave: "prazo",
      titulo: "5. Prazo",
      conteudo: `5.1. Este Acordo entra em vigor na data de sua assinatura e as obrigações de confidencialidade permanecerão vigentes por ${PREENCHER} anos a contar dessa data, ainda que as tratativas sejam encerradas.`,
    },
    {
      chave: "devolucao",
      titulo: "6. Devolução e Destruição",
      conteudo:
        "6.1. Encerradas as tratativas, ou mediante solicitação da DIVULGADORA a qualquer tempo, a RECEPTORA devolverá ou destruirá, em até 10 (dez) dias, todas as Informações Confidenciais e suas cópias, inclusive em meio eletrônico, confirmando o fato por escrito, ressalvadas as cópias cuja guarda seja exigida por lei.",
    },
    {
      chave: "disposicoes_gerais",
      titulo: "7. Disposições Gerais e Foro",
      conteudo: `7.1. O descumprimento deste Acordo sujeitará a parte infratora à reparação das perdas e danos comprovadamente causados, sem prejuízo das demais medidas cabíveis.\n7.2. Este Acordo não concede à RECEPTORA nenhum direito de propriedade, licença ou uso sobre as Informações Confidenciais além do necessário à Finalidade.\n7.3. Fica eleito o foro da comarca de ${foro} para dirimir quaisquer controvérsias oriundas deste Acordo.`,
    },
    {
      chave: "assinaturas",
      titulo: "Assinaturas",
      conteudo: [
        `${PREENCHER}, ${PREENCHER} de ${PREENCHER} de ${PREENCHER}.`,
        "",
        "_______________________________________",
        `DIVULGADORA: ${divulgadora}`,
        "",
        "_______________________________________",
        `RECEPTORA: ${PREENCHER}`,
        "",
        "Testemunhas:",
        `1. ${PREENCHER} — CPF ${PREENCHER}`,
        `2. ${PREENCHER} — CPF ${PREENCHER}`,
      ].join("\n"),
    },
  ];
}
