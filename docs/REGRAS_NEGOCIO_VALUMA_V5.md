# ValuM&A — Regras de Negócio v5.0 (extensão da v4.0)

**Versão:** 5.0
**Status:** IMPLEMENTADA
**Data:** 2026-12-18
**Finalidade:** registrar as regras dos documentos automáticos — Teaser, NDA e rascunho de Information Memorandum (IM) —, terceira evolução da fase de produto real. Supera os itens "NDA", "Teaser" e "Information Memorandum" de RG-56 (v1.0); nenhuma outra regra anterior é alterada. RG-02, RG-55 e RG-79 continuam integralmente válidas: os documentos são rascunhos preparados pelo ValuM&A, o profissional valida, e o colaborador convidado continua só com leitura.

A numeração continua a sequência da v4.0 (que terminou em RG-83): esta versão começa em **RG-84**.

---

## I. Documentos automáticos

### RG-84 — A IA escreve texto; números vêm do código

**Regra:** nenhum número financeiro ou de valuation de um documento é escrito pela IA. Os documentos são compostos por seções de texto (escritas pela IA ou pelo template, editáveis pelo dono) e seções de dados (faixas do Teaser, DRE/balanço e estimativa do IM), renderizadas pelo código a partir dos dados atuais do processo e do resultado salvo, nunca editáveis no documento. A IA recebe instrução de não escrever valores monetários, percentuais, margens ou estimativas de valor. Falha da IA nunca grava documento vazio: a geração falha com mensagem clara e nada é salvo.
**Justificativa:** transforma em garantia estrutural a regra que já existia como instrução de prompt ("não invente números"). Um documento enviado a um comprador não pode carregar um número que diverge dos dados do processo.
**Impacto esperado:** `lib/documentos/tipos.ts` (`SECOES_POR_TIPO`, seções `texto` vs. `dados_*`); `components/documentos/blocos-dados.tsx`; `lib/ai/documentos.ts` (`ErroGeracaoDocumento`).
**Critério de aceite:** verificado em `scripts/testar-documentos.ts` ("Estrutura dos documentos"); `documentos_gerados.secoes` só guarda seções de texto.

### RG-85 — NDA por template fixo, nunca por IA

**Regra:** o NDA é um modelo genérico de acordo de confidencialidade escrito no código, preenchido apenas com razão social, CNPJ e cidade/UF do Perfil. Campos ausentes aparecem como "[preencher]", nunca inventados. O documento é rotulado em destaque como "minuta para revisão por advogado".
**Justificativa:** cláusulas jurídicas geradas por IA seriam imprevisíveis e difíceis de revisar; um template fixo é auditável e igual para todos os processos.
**Impacto esperado:** `lib/documentos/nda.ts` (`montarNda`, `VERSAO_TEMPLATE_NDA`).
**Critério de aceite:** verificado em `scripts/testar-documentos.ts` ("NDA por template").

### RG-86 — Teaser anônimo, com checagem bloqueante

**Regra:** o Teaser não identifica a empresa. A IA recebe um contexto já anonimizado: sem nome, nome fantasia, CNPJ, cidade, nem nomes de sócios, clientes, fornecedores ou concorrentes; a localização chega só como região do país. Depois da geração, o código procura razão social (inclusive sem sufixo societário), nome fantasia, CNPJ (com ou sem máscara) e cidade no texto; se encontrar, o Teaser não é salvo e a tela explica o motivo. Os números do Teaser aparecem só em faixas largas, calculadas pelo código. O nome da empresa não é impresso no PDF do Teaser.
**Justificativa:** um "teaser anônimo" que identifica a empresa quebra a confidencialidade da operação — erro que não pode depender só de uma instrução ao modelo.
**Impacto esperado:** `lib/documentos/anonimizacao.ts` (`identificadoresVazados`); `lib/documentos/faixas.ts`; `montarContextoTeaserAnonimo` em `lib/ai/documentos.ts`.
**Critério de aceite:** verificado em `scripts/testar-documentos.ts` ("Anonimato do Teaser", "Faixas financeiras do Teaser").

### RG-87 — IM com estimativa do resultado salvo e disclaimer

**Regra:** a seção de estimativa preliminar do IM mostra exatamente os valores do resultado salvo (mesma fonte da tela de resultado, RG-48), acompanhados do `DISCLAIMER_OFICIAL` (RG-55). Sem resultado gerado, a seção diz isso — nunca estima um valor.
**Justificativa:** o IM não pode ser uma segunda fonte de cálculo do valuation.
**Impacto esperado:** `DadosValuationIm` em `components/documentos/blocos-dados.tsx`; `DISCLAIMER_OFICIAL` movido para `lib/content/disclaimer.ts`.
**Critério de aceite:** valores da seção iguais aos da tela de resultado do mesmo processo.

### RG-88 — Um documento vigente por tipo, editável pelo dono

**Regra:** cada processo tem no máximo um Teaser, um NDA e um IM vigentes. O dono edita as seções de texto e salva; gerar de novo substitui o documento inteiro, inclusive edições, e por isso pede confirmação. Só o dono gera, edita ou gera de novo (403 para o colaborador). O PDF usa sempre o texto salvo.
**Justificativa:** simplicidade e previsibilidade — sem versionamento de documentos nesta versão.
**Impacto esperado:** unique `(processo_id, tipo)` em `documentos_gerados`; rota `POST /api/processos/[processoId]/documentos/[tipo]`; action `salvarDocumento` (aceita só as seções de texto do tipo, com os títulos oficiais).
**Critério de aceite:** editar, salvar e recarregar mantém o texto; gerar de novo pede confirmação; colaborador recebe 403 ao tentar gerar.

### RG-89 — Documento desatualizado quando o intake muda

**Regra:** se o intake for alterado depois da geração de um documento, ele continua disponível, mas aparece como "dados alterados desde a geração", com a opção de gerar de novo. As seções de dados sempre mostram os dados atuais; o aviso existe porque o texto pode ter ficado defasado em relação a eles.
**Justificativa:** mesma filosofia de RG-46 (resultado desatualizado).
**Impacto esperado:** `documentos_gerados.dados_atualizados_em`; `documentoDesatualizado` (`lib/documentos/estado.ts`).
**Critério de aceite:** verificado em `scripts/testar-documentos.ts` ("Documento desatualizado").

### RG-90 — Validação por documento, ligada à última alteração

**Regra:** o profissional convidado (RG-78) lê cada documento e registra uma validação própria por documento (validado / com ressalvas / não validado, comentário obrigatório nos dois últimos casos), com o mesmo caráter de declaração de RG-81. Se o documento for editado ou gerado de novo depois da validação, ela continua visível, mas sinalizada como "anterior à última alteração do documento".
**Justificativa:** sobretudo para o NDA, a revisão jurídica precisa estar ligada ao texto exato que foi revisado.
**Impacto esperado:** tabela `validacoes_documentos` (uma por convite e documento); função `sou_o_colaborador_do_documento`; `validacaoDesatualizada` reaproveitada contra a última alteração do documento.
**Critério de aceite:** o dono vê a validação no card do documento; editar o documento marca a validação como anterior à alteração.

### RG-91 — Mesmo escopo de acesso do portal

**Regra:** o colaborador convidado vê os documentos gerados (somente leitura) e registra só as próprias validações; não vê validações de outros profissionais; o dono vê todas. Tudo restrito a usuários autenticados, com as funções auxiliares sem execução por anônimos.
**Justificativa:** coerência com RG-79 e com o endurecimento aplicado na v4.0.
**Impacto esperado:** policies de `documentos_gerados` e `validacoes_documentos` (`to authenticated`).
**Critério de aceite:** roteiro manual abaixo.

---

## Verificação manual

Gerar os 3 documentos num processo real e conferir que nenhum número diverge dos dados; Teaser sem nome, CNPJ ou cidade (inclusive no PDF); editar, salvar, recarregar; gerar de novo pede confirmação; alterar o intake e ver o aviso de desatualizado; baixar o PDF dos 3. Com a conta do profissional convidado: lê os documentos, valida um, não consegue editar nem gerar; o dono vê a validação; editar o documento depois marca a validação como anterior à alteração.
