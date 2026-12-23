/**
 * Termos de uso e política de privacidade (V7 — docs/REGRAS_NEGOCIO_VALUMA_V7.md,
 * RG-100 a RG-103). VERSÃO PRELIMINAR: texto-base preparado para revisão por
 * advogado antes do uso comercial; os dados do prestador ainda estão como
 * [preencher]. Ao mudar o conteúdo de forma relevante, mude VERSAO_TERMOS —
 * todos os usuários são levados a aceitar a versão nova no próximo acesso.
 */
export const VERSAO_TERMOS = "2026-12-22.2";

export const TERMOS_PRELIMINARES = true;

export const PRESTADOR = {
  nome: "[preencher: razão social do prestador]",
  cnpj: "[preencher: CNPJ]",
  cidade: "[preencher: cidade/UF]",
  emailPrivacidade: "jjoliveirafag@gmail.com",
};

export interface SecaoLegal {
  titulo: string;
  paragrafos: string[];
}

export const TERMOS_DE_USO: SecaoLegal[] = [
  {
    titulo: "1. Sobre estes termos",
    paragrafos: [
      `Estes Termos de Uso regulam o acesso e o uso da plataforma ValuM&A, operada por ${PRESTADOR.nome}, inscrita no CNPJ sob o nº ${PRESTADOR.cnpj}, com sede em ${PRESTADOR.cidade} ("ValuM&A", "nós").`,
      "Ao criar uma conta ou usar a plataforma, você declara que leu e concorda com estes Termos e com a Política de Privacidade. Se usar a plataforma em nome de uma empresa, declara ter poderes para aceitá-los em nome dela.",
    ],
  },
  {
    titulo: "2. O que é o ValuM&A",
    paragrafos: [
      "O ValuM&A é uma ferramenta de organização de informações e de análise preliminar para operações de fusões e aquisições (M&A). A plataforma estrutura os dados informados pelo usuário, calcula estimativas preliminares, mede a prontidão das informações e gera rascunhos de documentos.",
      "Os resultados são preliminares e produzidos com base exclusivamente nas informações fornecidas pelo usuário. Eles não substituem avaliação contábil, financeira ou jurídica, laudo de avaliação, parecer jurídico, auditoria nem due diligence profissional. O ValuM&A não certifica empresas nem garante a veracidade ou a regularidade das informações e documentos fornecidos.",
    ],
  },
  {
    titulo: "3. Contrato de serviço e acesso",
    paragrafos: [
      "O acesso às funcionalidades da plataforma é concedido por meio de contrato de prestação de serviços celebrado separadamente com cada cliente, que define o período de vigência, o preço e os limites de uso. Em caso de conflito, o contrato de serviço prevalece sobre estes Termos.",
      "Sem contrato vigente, a conta pode permanecer ativa com acesso somente leitura ao que já tenha sido produzido, conforme as regras da plataforma. Profissionais convidados por um cliente (como contadores e advogados) acessam apenas os processos para os quais foram convidados, em modo de leitura e validação.",
    ],
  },
  {
    titulo: "4. Sua conta",
    paragrafos: [
      "Você é responsável por manter a confidencialidade da sua senha e por toda atividade realizada na sua conta. Avise-nos imediatamente em caso de uso não autorizado.",
      "O acesso de membros de um contrato e de profissionais convidados é vinculado ao e-mail confirmado de cada pessoa. Não compartilhe sua conta com terceiros.",
    ],
  },
  {
    titulo: "5. Responsabilidades do usuário",
    paragrafos: [
      "Você é responsável pela veracidade, exatidão e licitude das informações e dos documentos que inserir na plataforma, e por ter as autorizações necessárias para tratá-los, inclusive dados pessoais de terceiros (como sócios, clientes, fornecedores e os contatos de potenciais compradores e investidores cadastrados na carteira do contrato).",
      "Você se compromete a não usar a plataforma para fins ilícitos, a não tentar acessar dados de outros clientes e a não interferir no funcionamento do serviço.",
    ],
  },
  {
    titulo: "6. Uso de inteligência artificial",
    paragrafos: [
      "Algumas funcionalidades usam modelos de inteligência artificial de terceiros para produzir textos, como análises qualitativas, respostas do assistente, rascunhos de documentos e leituras de documentos anexados na due diligence. Esses textos podem conter imprecisões e devem ser revisados antes de qualquer uso; o que a IA lê de um documento deve ser conferido no próprio documento. Os valores numéricos apresentados são calculados pela plataforma a partir dos dados informados, não pelo modelo de IA, e as leituras de documentos não alteram esses cálculos.",
      "Documentos como o acordo de confidencialidade (NDA) são modelos genéricos e devem ser revisados por advogado antes de assinados.",
    ],
  },
  {
    titulo: "7. Seus dados e confidencialidade",
    paragrafos: [
      "As informações e os documentos inseridos pertencem a você ou ao cliente que os forneceu. Nós os tratamos apenas para prestar o serviço, conforme a Política de Privacidade, e os mantemos em sigilo, com acesso restrito aos membros do contrato e aos profissionais convidados.",
    ],
  },
  {
    titulo: "8. Disponibilidade e limitação de responsabilidade",
    paragrafos: [
      "Empregamos esforços razoáveis para manter a plataforma disponível e segura, mas o serviço pode passar por interrupções para manutenção ou por falhas de terceiros.",
      "Na extensão permitida pela lei, o ValuM&A não se responsabiliza por decisões tomadas com base nas análises preliminares da plataforma, nem por danos decorrentes de informações incorretas fornecidas pelo usuário.",
    ],
  },
  {
    titulo: "9. Suspensão e encerramento",
    paragrafos: [
      "Podemos suspender o acesso em caso de violação destes Termos ou do contrato de serviço. Ao fim do contrato, os dados seguem as regras de retenção da Política de Privacidade e do contrato.",
    ],
  },
  {
    titulo: "10. Alterações e foro",
    paragrafos: [
      "Podemos atualizar estes Termos. Quando a mudança for relevante, você será solicitado a aceitar a nova versão no próximo acesso.",
      `Estes Termos são regidos pelas leis brasileiras. Fica eleito o foro da comarca de ${PRESTADOR.cidade} para dirimir controvérsias, ressalvados os casos em que a lei determine foro diverso.`,
    ],
  },
];

export const POLITICA_PRIVACIDADE: SecaoLegal[] = [
  {
    titulo: "1. Quem somos",
    paragrafos: [
      `Esta Política explica como ${PRESTADOR.nome}, CNPJ ${PRESTADOR.cnpj} ("ValuM&A", "nós"), trata dados pessoais na plataforma ValuM&A, em conformidade com a Lei Geral de Proteção de Dados (Lei nº 13.709/2018 — LGPD).`,
      `Pedidos relacionados a dados pessoais podem ser enviados para ${PRESTADOR.emailPrivacidade}.`,
    ],
  },
  {
    titulo: "2. Dados que tratamos",
    paragrafos: [
      "Dados de cadastro: nome e e-mail de quem cria conta, incluindo membros de contratos e profissionais convidados.",
      "Dados inseridos nos processos: informações da empresa avaliada (perfil, dados financeiros, operação, mercado), documentos anexados e documentos gerados. Podem incluir dados pessoais de sócios, administradores, clientes, fornecedores e outras pessoas citadas nas informações e documentos.",
      "Carteira de compradores: nome, tipo e preferências de potenciais compradores e investidores e os dados de contato (nome, e-mail e telefone) de seus representantes, cadastrados pelos membros do contrato para organizar o contato com eles.",
      "Dados de uso: registros técnicos de acesso e de uso das funcionalidades, como datas de geração de resultados e o uso da inteligência artificial vinculado ao contrato.",
      "Dados de contato comercial: nome, empresa, e-mail, telefone e mensagem de quem solicita uma proposta.",
    ],
  },
  {
    titulo: "3. Para que usamos os dados",
    paragrafos: [
      "Para prestar o serviço contratado: autenticar usuários, armazenar e processar as informações dos processos, calcular resultados, gerar documentos e permitir o acesso de membros e profissionais convidados (execução de contrato).",
      "Para controlar o uso conforme o contrato, manter a segurança da plataforma e prevenir fraudes (legítimo interesse e execução de contrato).",
      "Para responder a solicitações de proposta e manter contato comercial (procedimentos preliminares a contrato, a pedido do titular).",
      "Para cumprir obrigações legais e regulatórias, quando aplicável.",
    ],
  },
  {
    titulo: "4. Com quem compartilhamos",
    paragrafos: [
      "Usamos provedores de infraestrutura para operar a plataforma: banco de dados, autenticação e armazenamento de arquivos (Supabase), hospedagem da aplicação (Vercel), processamento por inteligência artificial (Anthropic) e envio de e-mails de aviso (Resend). Esses provedores tratam os dados apenas para prestar o serviço contratado por nós e podem estar localizados fora do Brasil, o que caracteriza transferência internacional de dados, realizada com base nas hipóteses previstas na LGPD.",
      "Para gerar análises, respostas do assistente e rascunhos de documentos, trechos das informações do processo são enviados ao provedor de inteligência artificial. No Teaser, os dados de identificação da empresa não são enviados ao modelo.",
      "Quando um usuário pede a leitura de um documento pela IA na due diligence, o arquivo inteiro (PDF ou imagem) é enviado ao provedor de inteligência artificial, junto com os dados do processo relacionados a ele. Documentos podem conter dados pessoais de terceiros (por exemplo, sócios, empregados ou clientes); cabe ao cliente pedir a leitura apenas de documentos que possa compartilhar para essa finalidade. Nenhum documento é enviado à IA sem esse pedido.",
      "Os e-mails de aviso (convite para um processo, inclusão em um contrato, resposta a uma pergunta da due diligence e, para o administrador, nova solicitação de proposta) levam o endereço do destinatário, o nome da empresa ou do contrato e um link para a plataforma. Eles não levam valores, documentos nem o conteúdo das respostas, que ficam na plataforma.",
      "Dentro da plataforma, as informações de um processo são visíveis aos membros do contrato do processo e aos profissionais convidados por eles. A carteira de compradores e o funil de contato são visíveis apenas aos membros do contrato. Não vendemos dados pessoais.",
    ],
  },
  {
    titulo: "5. Por quanto tempo guardamos",
    paragrafos: [
      "Mantemos os dados enquanto durar o contrato e pelo período necessário para cumprir obrigações legais, exercer direitos em processos e atender ao que estiver previsto no contrato de serviço. Depois disso, os dados são excluídos ou anonimizados.",
    ],
  },
  {
    titulo: "6. Seus direitos",
    paragrafos: [
      `Você pode solicitar, nos termos do art. 18 da LGPD: confirmação da existência de tratamento, acesso, correção, anonimização, bloqueio ou eliminação de dados desnecessários, portabilidade, informação sobre compartilhamento e revisão de decisões automatizadas, entre outros. Envie o pedido para ${PRESTADOR.emailPrivacidade}.`,
      "Quando os dados tiverem sido inseridos por um cliente (por exemplo, dados de sócios ou clientes da empresa avaliada), podemos encaminhar o pedido ao cliente responsável pelas informações.",
    ],
  },
  {
    titulo: "7. Segurança",
    paragrafos: [
      "Adotamos medidas técnicas e administrativas para proteger os dados, como controle de acesso por usuário e por contrato no banco de dados, armazenamento privado de documentos e conexões criptografadas. Nenhum sistema é totalmente imune a incidentes; se ocorrer um incidente relevante, comunicaremos os afetados e a autoridade competente conforme a lei.",
    ],
  },
  {
    titulo: "8. Cookies",
    paragrafos: [
      "Usamos apenas cookies necessários ao funcionamento da plataforma, como os de sessão e autenticação, e preferências de interface, como o tema claro ou escuro.",
    ],
  },
  {
    titulo: "9. Alterações",
    paragrafos: [
      "Podemos atualizar esta Política. Quando a mudança for relevante, você será solicitado a aceitar a nova versão no próximo acesso.",
    ],
  },
];
