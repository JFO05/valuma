# ValuM&A — Regras de Negócio v4.0 (extensão da v3.0)

**Versão:** 4.0
**Status:** IMPLEMENTADA
**Data:** 2026-12-18
**Finalidade:** registrar as regras do portal do contador/advogado — segunda evolução da fase de produto real, depois do Motor Especialista (v3.0). Torna concreto o fluxo de responsabilidade definido desde a v1.0 (RG-01/RG-03/RG-05: "o ValuM&A prepara, o profissional valida"), que até aqui existia só como texto em "Próximas etapas". Supera o item "portal de revisão profissional" de RG-56 (v1.0); nenhuma outra regra anterior é alterada. RG-02 e RG-55 (o ValuM&A não substitui nem certifica) continuam integralmente válidas e orientam o texto de toda a funcionalidade.

A numeração continua a sequência da v3.0 (que terminou em RG-77): esta versão começa em **RG-78**.

---

## H. Revisão e validação profissional

### RG-78 — Convite por e-mail confirmado

**Regra:** o dono de um processo convida um profissional informando o e-mail dele e o papel (contador ou advogado). O acesso é liberado para quem estiver logado no ValuM&A com **exatamente esse e-mail, já confirmado**. Não há token nem link secreto, e o ValuM&A não envia e-mail de convite: o dono avisa o profissional por conta própria. O dono não pode convidar o próprio e-mail; o mesmo e-mail pode ter um convite ativo por papel.
**Justificativa:** não existe infraestrutura de e-mail transacional no projeto, e um link com token exigiria uma camada nova de segurança (expiração, uso único). Casar pelo e-mail confirmado reaproveita a autenticação que já existe.
**Impacto esperado:** tabela `colaboradores_processo`; função `meu_email_confirmado()` (lê `auth.users.email_confirmed_at`); e-mail sempre normalizado (`normalizarEmail`, `lib/colaboracao/schema.ts`).
**Critério de aceite:** um usuário com e-mail confirmado igual ao convidado vê o processo em "Compartilhados comigo"; o mesmo e-mail sem confirmação, ou qualquer outro usuário, não vê nada. **Pré-requisito operacional:** "Confirm email" precisa estar ligado no Supabase Auth — com autoconfirm, qualquer pessoa poderia se cadastrar com o e-mail do profissional.

### RG-79 — O profissional tem acesso somente leitura

**Regra:** o profissional convidado lê o processo (dados do intake, documentos, resultado), mas nunca edita o intake, nunca gera ou recalcula o resultado, nunca convida terceiros nem exclui nada. Pode usar o assistente conversacional do resultado (só leitura).
**Justificativa:** a validação profissional só tem sentido sobre um material que o profissional não alterou; quem responde pelos dados informados é o dono (RG-55).
**Impacto esperado:** policies novas só de SELECT em `processos`, `intake_data`, `resultados` e no bucket `documentos-intake`; checagem explícita de dono no dashboard ("Meus processos"), nas páginas de intake (redireciona para `/revisao`), em `gerar-resultado` (403) e em `excluirProcesso`; a tela de resultado esconde as ações de dono para o colaborador.
**Critério de aceite:** o colaborador que abre `/intake/{id}/{fase}` é redirecionado para `/processos/{id}/revisao`; `POST /api/processos/{id}/gerar-resultado` responde 403 para ele; nenhuma ação de edição, recálculo ou exclusão aparece para ele.

### RG-80 — Documentos visíveis ao profissional

**Regra:** o profissional vê e baixa os documentos anexados ao processo, organizados pelas 6 categorias de RG-35, sem poder enviar, substituir ou remover nenhum.
**Justificativa:** um contador ou advogado não consegue validar só a partir dos números digitados — precisa dos documentos de suporte.
**Impacto esperado:** policy `documentos_intake_select_colaborador` em `storage.objects`; download por signed URL curta (60 s) gerada com a sessão do próprio visitante (`components/colaboracao/documentos-revisao.tsx`).
**Critério de aceite:** o colaborador baixa um documento do processo; um usuário sem convite ativo recebe erro ao tentar gerar a signed URL.

### RG-81 — A validação é uma declaração do profissional, não uma certificação

**Regra:** o profissional registra uma conclusão — validado, validado com ressalvas, ou não validado — com comentário obrigatório nos dois últimos casos e, opcionalmente, seu registro profissional (CRC/OAB), autodeclarado e não verificado. A interface nunca chama isso de "certificação" e sempre deixa claro que o ValuM&A não verifica a habilitação do profissional nem a veracidade das informações.
**Justificativa:** coerência direta com RG-02 e RG-55 — o ValuM&A organiza e registra, quem valida e responde pela validação é o profissional.
**Impacto esperado:** tabela `validacoes_profissionais` (uma vigente por convite, atualizada por upsert); `validacaoSchema` com a mesma regra de comentário que o check do banco.
**Critério de aceite:** "com ressalvas" ou "não validado" sem comentário são rejeitados (na aplicação e no banco); a validação registrada aparece para o dono com o e-mail e o papel de quem a fez.

### RG-82 — Validação vinculada à versão do resultado

**Regra:** se o dono recalcular o resultado depois de uma validação, a validação continua visível, mas sinalizada como "anterior ao último recálculo" — nunca é escondida nem apresentada como vigente para o resultado novo. O profissional pode registrar uma nova validação a qualquer momento.
**Justificativa:** mesma filosofia de RG-46 (resultado desatualizado): mudança posterior não apaga informação, mas também não deixa uma informação antiga parecer atual.
**Impacto esperado:** `validacaoDesatualizada` (`lib/colaboracao/estado.ts`), comparando `validacoes_profissionais.atualizado_em` com `resultados.atualizado_em`.
**Critério de aceite:** verificado em `scripts/testar-colaboracao.ts` ("Validação desatualizada").

### RG-83 — Revogação não destrutiva

**Regra:** o dono pode revogar o acesso de um profissional a qualquer momento. Revogar encerra o acesso imediatamente, mas não apaga o convite nem a validação já registrada — ambos continuam visíveis para o dono como histórico, marcados como "acesso revogado".
**Justificativa:** mesma filosofia não destrutiva de RG-63/RG-64 e RG-77.
**Impacto esperado:** `colaboradores_processo.status = 'revogado'` + `revogado_em`; nenhuma policy de DELETE nas tabelas novas.
**Critério de aceite:** depois da revogação, o profissional deixa de ver o processo; o dono continua vendo o convite e a validação no histórico.

---

## Verificação manual (RLS — não coberta pelos scripts `tsx`)

Com a migração aplicada e duas contas (dono A, profissional B com e-mail confirmado): A convida B; B vê o processo em "Compartilhados comigo", abre `/revisao`, baixa um documento e registra a validação; A vê o banner e o status; B é redirecionado ao tentar abrir o intake e recebe 403 ao tentar gerar o resultado; A recalcula e a validação de B aparece como anterior ao recálculo; A revoga e B perde o acesso, com a validação preservada no histórico de A. Um processo sem convites se comporta exatamente como antes para o dono.
