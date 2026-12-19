# ValuM&A — Regras de Negócio v6.0 (extensão da v5.0)

**Versão:** 6.0
**Status:** IMPLEMENTADA
**Data:** 2026-12-18
**Finalidade:** registrar as regras do acesso por contrato de serviço. O ValuM&A passa a ser vendido por contrato de prestação de serviço com mensalidade fixa por período, cobrada fora do app (nota fiscal/boleto), e não como plano self-service — o app controla quem tem acesso e quanto da IA é usado, não a cobrança. Atende tanto a empresa que quer vender quanto escritórios contábeis e consultorias com várias pessoas.

Esta versão **altera o efeito** das regras de acesso anteriores: o "dono" de um processo deixa de ser só quem o criou e passa a ser a equipe do contrato do processo, e editar passa a exigir contrato vigente. RG-79 (escopo somente leitura do profissional convidado) continua igual.

A numeração continua a sequência da v5.0 (que terminou em RG-91): esta versão começa em **RG-92**.

---

## J. Acesso por contrato

### RG-92 — O processo pertence a um contrato, e a equipe compartilha

**Regra:** todo processo novo nasce vinculado ao contrato de quem o criou. Todos os membros do contrato veem todos os processos do contrato; enquanto ele estiver vigente, todos editam, geram resultado e documentos, convidam profissionais e excluem. A identidade de membro é o e-mail confirmado (mesmo mecanismo do portal, RG-78).
**Justificativa:** num escritório, a equipe trabalha nos mesmos processos; uma empresa com um único usuário é só o caso de um membro.
**Impacto esperado:** `processos.contrato_id`; `contrato_membros`; funções `pode_ler_processo`/`pode_editar_processo` usadas por todas as policies de processo e tabelas filhas (incluindo Storage, convites e documentos).
**Critério de aceite:** dois membros do mesmo contrato veem e editam o mesmo processo; um membro de outro contrato não vê.

### RG-93 — Editar e usar IA exige contrato vigente

**Regra:** um contrato é vigente quando está com status "ativo" e a data de hoje, no fuso de São Paulo, está entre o início e o fim (inclusive). Criar processo, editar o intake, gerar resultado e documentos, convidar profissionais, excluir e usar a IA exigem contrato vigente.
**Justificativa:** o acesso acompanha o período contratado.
**Impacto esperado:** `contrato_vigente`, `meu_contrato_vigente`; a policy de insert de `processos` exige o contrato vigente do usuário; rotas de IA e actions checam `pode_editar_processo`.
**Critério de aceite:** verificado em `scripts/testar-contratos.ts` ("Situação do contrato", "Datas no fuso de São Paulo"), com o mesmo critério da função SQL.

### RG-94 — Fim do contrato vira somente leitura

**Regra:** quando o contrato vence, é suspenso ou encerrado, os membros continuam vendo e baixando tudo o que foi produzido nos processos do contrato, mas não criam, não editam e não usam a IA. Contrato não é excluído: encerrar é mudar o status.
**Justificativa:** o cliente não perde o trabalho já feito, e o acesso produtivo acompanha a vigência.
**Impacto esperado:** `pode_ler_processo` não depende de vigência; `pode_editar_processo` depende. Faixa "somente leitura" nas telas do processo.
**Critério de aceite:** com o fim no passado, o membro abre os processos, mas os botões de edição e geração somem e a API responde 403.

### RG-95 — Processos legados ficam só leitura até serem vinculados

**Regra:** processos criados antes desta versão (sem contrato) continuam visíveis para quem os criou, somente leitura. O administrador os vincula a um contrato pela área de administração ("vincular processos antigos" de um membro), e a partir daí valem RG-92 e RG-93.
**Justificativa:** nenhuma conta perde o que já tinha, e o acesso produtivo passa a depender de contrato.
**Impacto esperado:** RPC `admin_vincular_processos`; `contrato_id` e `user_id` de `processos` só mudam por essa RPC (grant de coluna).
**Critério de aceite:** antes do vínculo, o criador lê e não edita; depois, edita.

### RG-96 — Limite mensal de uso da IA, registrado antes da chamada

**Regra:** cada contrato tem um limite mensal de usos da IA (gerações de resultado, de Teaser e de IM e mensagens do assistente, somadas). Cada uso é registrado **antes** da chamada ao modelo, com a contagem do mês corrente (fuso de São Paulo) conferida no mesmo passo; sem saldo, a chamada não acontece e a tela explica o motivo. O NDA, que não usa IA, não conta. Mensagens do assistente enviadas por um profissional convidado contam no contrato do processo. Um uso registrado conta mesmo que a chamada à IA falhe em seguida.
**Justificativa:** cada chamada à IA tem custo; o limite protege o contrato e o operador, e o registro dá base ao relatório de uso.
**Impacto esperado:** tabela `uso_ia`; RPC `registrar_uso_ia` (trava a linha do contrato para a contagem ser atômica); respostas 429 (limite) e 403 (sem contrato vigente).
**Critério de aceite:** com limite 1, a segunda geração no mês é bloqueada; verificado em `scripts/testar-contratos.ts` ("Limite mensal de IA").

### RG-97 — Administração da plataforma

**Regra:** administradores (tabela `administradores`, inicialmente só o e-mail do responsável pela plataforma) criam e editam contratos (cliente, tipo, vigência, status, limite mensal, observações internas), adicionam e removem membros, vinculam processos legados e veem o uso da IA por contrato e mês. A área fica em `/admin` e não aparece para mais ninguém.
**Justificativa:** com cobrança fora do app, liberar e encerrar acessos é uma operação interna.
**Impacto esperado:** `sou_admin`; policies de admin nas tabelas de contrato; `app/(app)/admin`.
**Critério de aceite:** um usuário que não é admin recebe 404 em `/admin` e não lê nenhuma tabela de contrato que não seja a sua.

### RG-98 — Uma pessoa, um contrato por vez

**Regra:** um e-mail pode ser membro ativo de no máximo um contrato. Para mudar de contrato, a pessoa é removida do atual (remoção não apaga histórico) e adicionada ao novo.
**Justificativa:** simplifica a criação de processos (sempre no único contrato da pessoa) e a contagem de uso; múltiplos contratos por pessoa ficam para uma versão futura.
**Impacto esperado:** unique parcial em `contrato_membros.email` onde `removido_em is null`.
**Critério de aceite:** adicionar um e-mail já ativo em outro contrato é recusado com mensagem clara.

### RG-99 — Relação com o portal do contador/advogado

**Regra:** o profissional convidado (RG-78) não precisa de contrato: ele lê o processo e registra validações pelo convite, como antes. O cadastro no app continua aberto por isso; sem contrato, uma conta não cria nada.
**Justificativa:** o profissional é convidado pelo cliente, não é cliente.
**Impacto esperado:** as policies de colaborador da V4/V5 não mudam.
**Critério de aceite:** profissional convidado num processo de contrato vigente continua lendo e validando.

---

## Implantação

A migração altera as policies do banco de produção: a partir dela, os processos legados ficam só leitura até o vínculo, e ninguém cria processo antes de existir um contrato. Por isso a ordem é: aplicar a migração, criar os contratos iniciais e vincular os processos de quem já usa, conferir as permissões com consultas só de leitura e, logo depois, publicar o código. O script de reversão das policies (expressões anteriores, lidas de `pg_policies`) foi preparado antes da aplicação.
