# ValuM&A — Regras de Negócio v8.0 (extensão da v7.0)

**Versão:** 8.0
**Status:** EM IMPLEMENTAÇÃO (fases 1 e 2 implementadas: checklist, revisão profissional, pontos de atenção e perguntas e respostas)
**Data:** 2026-12-20
**Finalidade:** apoiar a etapa de due diligence (DD), em que o comprador investiga a empresa: checklist do que costuma ser pedido, pontos de atenção calculados a partir dos dados, revisão dos itens pelo profissional convidado e, nas próximas fases, perguntas e respostas e leitura de documentos pela IA. Nenhuma regra anterior é alterada.

A numeração continua a sequência da v7.0 (que terminou em RG-103): esta versão começa em **RG-104**.

---

## L. Due diligence

### RG-104 — Página de due diligence por processo

**Regra:** cada processo tem uma página de due diligence (`/processos/[id]/due-diligence`) com o andamento do checklist, os pontos de atenção e os itens agrupados por área. Quem pode ler o processo (equipe do contrato ou profissional convidado com acesso ativo) abre a página. Só a equipe com contrato vigente edita (RG-93). A equipe sem contrato vigente vê a página em modo leitura, com a faixa de aviso.
**Justificativa:** a DD é a etapa seguinte à preparação dos dados e dos documentos de venda. Reunir o que o comprador vai pedir encurta a negociação.
**Impacto esperado:** página `app/(app)/processos/[processoId]/due-diligence`; links a partir do resultado, da revisão, dos documentos e do menu do card no dashboard.
**Critério de aceite:** a página abre para a equipe e para o profissional convidado, e não abre para quem não tem acesso ao processo.

### RG-105 — Checklist fixo, com aplicabilidade pelos dados

**Regra:** o checklist é um template fixo, com itens em 10 áreas: societário, financeiro/contábil, fiscal, trabalhista, contratos, contencioso, propriedade intelectual, licenças/ambiental, TI/LGPD e seguros/ativos. Alguns itens só valem quando os dados do intake indicam. Os itens trabalhistas, por exemplo, exigem funcionários, e os de endividamento exigem dívidas. Os itens que não valem ficam ocultos e não contam no progresso. Cada item tem a situação (pendente, entregue ou não se aplica), o responsável, a observação e os anexos. O progresso é calculado por área e no geral, somando os itens entregues e os marcados como "não se aplica" e dividindo pelos itens aplicáveis. O checklist não usa IA. O Índice de Prontidão (intake) e a DD são independentes: a DD não altera o índice.
**Justificativa:** a lista do que o comprador pede precisa ser previsível e revisável. A aplicabilidade evita cobrar itens que não fazem sentido para a empresa.
**Impacto esperado:** `lib/due-diligence/itens.ts` e `progresso.ts`; tabela `dd_itens`, com uma linha por processo e item (sem linha, o item está pendente). Os anexos ficam em `documentos-intake/{processo}/dd/`, cobertos pelas policies de Storage da v6.0. Os documentos do intake da categoria ligada ao item aparecem como sugestão.
**Critério de aceite:** verificado em `scripts/testar-due-diligence.ts` ("Checklist de DD" e "Progresso").

### RG-106 — Pontos de atenção determinísticos

**Regra:** os pontos de atenção saem de regras fixas sobre os dados informados e o estado do checklist, nunca da IA. Cada ponto tem severidade (alta, média ou baixa), área, explicação e onde corrigir. As regras cobrem:
- concentração de clientes: os 3 maiores acima de 50% da receita, ou acima de 70% em severidade alta;
- um único cliente acima de 30% da receita;
- fornecedor com dependência alta;
- EBITDA negativo;
- dívida acima de 3x o EBITDA;
- patrimônio líquido negativo;
- queda de receita acima de 20%;
- menos de 3 anos de histórico;
- três ou mais categorias documentais sem arquivo;
- itens críticos do checklist ainda pendentes.

A lista é ordenada por severidade. A página avisa que os pontos não substituem a análise de um profissional.
**Justificativa:** mesmo princípio de RG-84 (o código calcula os números). Os pontos são explicáveis e não têm custo por uso.
**Impacto esperado:** `lib/due-diligence/pontos-atencao.ts` (`LIMITES_PONTOS`); `components/due-diligence/pontos-atencao-lista.tsx`.
**Critério de aceite:** verificado em `scripts/testar-due-diligence.ts` ("Pontos de atenção"), com e sem dados.

### RG-107 — Revisão do item pelo profissional convidado

**Regra:** o contador ou advogado convidado, com acesso ativo, registra por item uma revisão: "revisado" ou "com ressalva", sendo que a ressalva exige comentário. Há uma revisão por convite e por item, e uma nova revisão substitui a anterior. A equipe vê todas as revisões. O profissional não altera a situação, os anexos nem as observações do item. A revisão feita antes da última atualização do item aparece como "anterior à última atualização do item" (mesmo critério de RG-81).
**Justificativa:** a validação profissional vale para o estado do item no momento em que foi feita.
**Impacto esperado:** tabela `dd_revisoes` (a gravação passa por `sou_o_colaborador`; a leitura, pela equipe ou pelo próprio colaborador); `registrarRevisaoDd`; formulário no item.
**Critério de aceite:** verificado em `scripts/testar-due-diligence.ts` ("Formulários"); no banco, o profissional sem acesso ativo não grava a revisão.

### RG-108 — Perguntas e respostas

**Regra:** a equipe com contrato vigente e o profissional convidado com acesso ativo fazem perguntas na página de DD. A pergunta pode ser geral ou ligada a um item do checklist. Só a equipe com contrato vigente responde, e pode corrigir a resposta depois. Quem lê o processo vê todas as perguntas e respostas. Nada é excluído, nem pergunta nem resposta. O autor (e-mail e papel: equipe, contador ou advogado) e as datas são registrados pelo banco e não podem ser informados pelo usuário. A resposta registra quem respondeu e quando, e a correção atualiza esses dados. A lista mostra as abertas primeiro, com filtro (abertas, respondidas, todas), e o resumo da página mostra quantas estão abertas. Não há aviso por e-mail: quem perguntou vê a resposta ao voltar à página.
**Justificativa:** o comprador e os profissionais fazem perguntas ao longo da DD. Um histórico único, sem exclusão e com autoria confiável, evita respostas perdidas em e-mails.
**Impacto esperado:** tabela `dd_perguntas`, em que os triggers preenchem autor, papel e datas. O insert é liberado só em processo, item, pergunta e convite, e o update só na resposta, ambos por privilégio de coluna. As policies separam a pergunta da equipe (`pode_editar_processo`) da pergunta do profissional (`sou_o_colaborador`), e a resposta exige `pode_editar_processo`. Código: `fazerPerguntaDd` e `responderPerguntaDd`; `components/due-diligence/perguntas-dd.tsx`.
**Critério de aceite:** verificado em `scripts/testar-due-diligence.ts` ("Perguntas e respostas"). No banco, o profissional não responde, ninguém exclui e o autor não pode ser forjado.
