# ValuM&A — Regras de Negócio v10.0 (extensão da v9.0)

**Versão:** 10.0
**Status:** IMPLEMENTADA
**Data:** 2026-12-22
**Finalidade:** matchmaking. Depois de preparar a empresa para a venda (valuation, documentos, due diligence), a equipe passa a cruzar a empresa com uma carteira de compradores e acompanhar o contato com cada um num funil. Nenhuma regra anterior é alterada.

A numeração continua a sequência da v9.0, que terminou em RG-116. Esta versão começa em **RG-117**.

---

## N. Matchmaking

### RG-117 — Carteira de compradores por contrato

**Regra:**
- Cada contrato mantém a própria carteira de compradores e investidores. Cada comprador tem:
  - nome;
  - tipo: estratégico, fundo ou investidor financeiro, pessoa física, ou outro;
  - contato: nome, e-mail e telefone, todos opcionais;
  - o que procura: setores, UFs, portes, tipos de operação, faixa de receita bruta anual e faixa de valor da empresa;
  - observações.
- Critério deixado em branco significa "sem restrição".
- O mínimo de cada faixa não pode passar do máximo.
- Comprador não é excluído, é desativado. Assim o histórico do funil dos processos fica preservado. Um comprador inativo sai das sugestões, mas continua visível no funil onde já estava.

**Justificativa:** o escritório conhece os seus compradores. A carteira é um ativo do contrato, compartilhado pela equipe, e não de um processo.
**Impacto esperado:**
- tabela `compradores`;
- página `/compradores`, com link "Compradores" no header para membros de contrato;
- `compradorSchema` (`lib/matchmaking/schema.ts`);
- actions em `app/(app)/compradores/actions.ts`.

**Critério de aceite:** verificado em `scripts/testar-matchmaking.ts` ("Formulários"). No navegador, cadastrar, editar, desativar e reativar um comprador.

### RG-118 — Nota de compatibilidade por regras fixas

**Regra:** a nota vai de 0 a 100 e é calculada por regras fixas, sem IA e sem custo de uso. Pesos:

| Critério | Peso | Dado da empresa |
|---|---|---|
| Setor | 30 | setor do intake |
| Faixa de valor | 25 | valor final do resultado de valuation |
| Faixa de receita | 15 | receita bruta do ano mais recente com dados na DRE |
| Região | 15 | UF do intake |
| Porte | 10 | porte do intake |
| Tipo de operação | 5 | o que o vendedor aceita (RG-119) |

Como cada critério pontua:
- **Compatível ou sem restrição:** peso cheio.
- **Parcial:** meio peso. Vale para valor ou receita fora da faixa por até 20%, e para outra UF da mesma região do IBGE.
- **Incompatível:** zero.
- **Não avaliado:** a empresa não tem o dado (sem resultado, sem receita na DRE, setor fora da lista do app, vendedor sem preferência definida). O critério sai da conta: a nota é a fração dos pontos possíveis entre os critérios avaliados, e a tela mostra "X de 6 critérios avaliados". Sem nenhum critério avaliado, não há nota.

Ordenação e sugestões:
- **Ordem da lista:**
  1. primeiro os compradores sem incompatibilidade em setor ou valor;
  2. depois por nota, da maior para a menor;
  3. depois por nome.
- **Sugestões padrão:** mostram nota a partir de 50, sem incompatibilidade em setor ou valor. "Mostrar todos" exibe o resto.
- **Motivo de cada critério:** cada um mostra o motivo em texto, com os pontos obtidos.

**Justificativa:**
- Regras fixas são explicáveis e auditáveis, e a equipe vê exatamente por que um comprador aparece.
- Setor e valor são os filtros que um comprador real aplica primeiro.
- Tirar da conta o que não foi informado evita punir a empresa por um dado ainda não preenchido.

**Impacto esperado:** `calcularCompatibilidade`, `ordenarCompradores`, `sugerido` e `empresaParaMatch` (`lib/matchmaking/score.ts`); `REGIAO_POR_UF` passa para `lib/matchmaking/regioes.ts`, e o teaser também a usa a partir de lá.
**Critério de aceite:** verificado em `scripts/testar-matchmaking.ts` ("Pesos", "Sem restrição", "Setor", "Faixas de valor e receita", "Critério não avaliado sai da conta", "Região", "Porte e operação", "Ordenação" e "Lado da empresa").

### RG-119 — O que o vendedor aceita

**Regra:**
- Cada processo registra quais operações o vendedor aceita: venda total, participação majoritária ou participação minoritária.
- Sem definição, o critério "tipo de operação" fica não avaliado.

**Impacto esperado:** tabela `processo_venda`; `preferenciaVendaSchema`; seção "O que o vendedor aceita" em `/processos/[id]/compradores`.
**Critério de aceite:** salvar a preferência altera a nota dos compradores que restringem o tipo de operação.

### RG-120 — Funil de contato

**Regra:**
- A equipe adiciona compradores da carteira ao funil do processo. Cada par processo × comprador entra uma vez.
- As etapas são:
  1. selecionado;
  2. teaser enviado;
  3. NDA assinado;
  4. IM enviado;
  5. em negociação;
  6. negócio fechado.
- "Descartado" pode vir de qualquer etapa e exige motivo.
- Cada oportunidade tem anotações livres.
- Ao entrar no funil, a nota do momento é guardada e exibida ao lado da nota calculada com os dados de hoje.
- O envio do teaser, do NDA e do IM acontece fora do app; o funil só registra.

**Justificativa:** o valor do matchmaking está no acompanhamento: saber quem já recebeu o quê, e em que pé está cada conversa.
**Impacto esperado:** tabela `oportunidades`; `oportunidadeSchema`; `adicionarAoFunil` e `atualizarOportunidade` (`app/(app)/processos/[processoId]/compradores-actions.ts`); `components/matchmaking/funil.tsx`.
**Critério de aceite:**
- verificado em `scripts/testar-matchmaking.ts` ("Formulários": descartar sem motivo é recusado);
- no banco, o check `oportunidades_motivo_descarte` e o unique `(processo_id, comprador_id)`.

### RG-121 — Histórico de etapas gravado pelo banco

**Regra:**
- Cada mudança de etapa acrescenta ao histórico da oportunidade a etapa, a data e o e-mail de quem mudou.
- Quem grava o histórico é um trigger do banco, não o navegador. O cliente não tem permissão de escrever no histórico, nem de trocar o processo, o comprador ou a nota inicial de uma oportunidade.
- Sair de "descartado" limpa o motivo.

**Justificativa:** histórico de negociação precisa ser confiável. Ninguém reescreve quando um NDA foi registrado.
**Impacto esperado:** função de trigger `oportunidades_historico`; grants por coluna em `oportunidades` (insert: processo, comprador e nota inicial; update: etapa, motivo e anotações).
**Critério de aceite:** no banco, conferir os grants por coluna e o trigger. No navegador, mudar a etapa e ver a nova linha no histórico.

### RG-122 — Só a equipe do contrato vê compradores e funil

**Regra:**
- A carteira é lida pelos membros do contrato e pelo administrador.
- A carteira é editada pelos membros com o contrato vigente e pelo administrador (`pode_editar_carteira`).
- A preferência de venda e o funil seguem a leitura e a edição da equipe do processo (`pode_ler_processo` e `pode_editar_processo`).
- O profissional convidado não vê a página de compradores (404), e a RLS também não lhe entrega as linhas.
- Uma oportunidade só pode ligar um processo a um comprador ativo do mesmo contrato (`comprador_do_processo`).
- Nenhuma das três tabelas aceita DELETE.
- Com o contrato encerrado, tudo fica somente leitura.

**Justificativa:** quem está comprando é informação comercial sensível do escritório, e não cabe ao contador ou advogado convidado para revisar a empresa.
**Impacto esperado:** policies de `compradores`, `processo_venda` e `oportunidades`; `notFound()` para quem não é da equipe em `/processos/[id]/compradores`.
**Critério de aceite:** no banco, simulando sessões, o admin edita a carteira, um usuário de fora não edita nem é membro, e um comprador inexistente ou de outro contrato é recusado. No navegador, o profissional convidado recebe 404 na página de compradores.

### RG-123 — Fase 2 prevista: compradores com conta própria

**Regra:**
- Nesta versão, todo comprador é da carteira de um contrato (`origem = 'carteira'`).
- A tabela já reserva `origem` e `user_id` para a fase em que compradores terão conta própria no app.
- A nota não depende de onde veio o comprador, porque recebe só o perfil do que ele procura.
- Abrir a fase 2 exige:
  - ampliar o check de `origem`;
  - criar policies para o comprador ver apenas o próprio cadastro e o que for apresentado a ele (teaser anônimo);
  - rever os termos.

**Impacto esperado:** colunas `compradores.origem` e `compradores.user_id`; `calcularCompatibilidade` independente da origem.
**Critério de aceite:** a fase 2 não está implementada; nenhum comprador tem acesso ao app nesta versão.

---

## Termos e privacidade

A versão dos termos passa para `2026-12-22`, e todos aceitam de novo no próximo acesso (RG-101):
- os Termos citam os contatos de potenciais compradores e investidores entre os dados de terceiros que o cliente precisa estar autorizado a tratar;
- a Política de Privacidade lista a carteira de compradores entre os dados tratados e informa que a carteira e o funil são visíveis apenas aos membros do contrato.
