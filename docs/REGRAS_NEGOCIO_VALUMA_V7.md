# ValuM&A — Regras de Negócio v7.0 (extensão da v6.0)

**Versão:** 7.0
**Status:** IMPLEMENTADA
**Data:** 2026-12-19
**Finalidade:** preparar a plataforma para o primeiro cliente real no modelo de contrato de serviço (v6.0): entrada comercial pela landing, termos de uso e política de privacidade (LGPD) e registro do aceite. Nenhuma regra anterior é alterada.

A numeração continua a sequência da v6.0 (que terminou em RG-99): esta versão começa em **RG-100**.

---

## K. Termos, privacidade e entrada comercial

### RG-100 — Termos de uso e política de privacidade públicos

**Regra:** a plataforma publica Termos de uso (`/termos`) e Política de privacidade (`/privacidade`), com versão e data. A política descreve os dados tratados (cadastro, dados e documentos dos processos, uso, contato comercial), as finalidades e bases legais, o compartilhamento com provedores (banco/autenticação/arquivos, hospedagem e IA, possivelmente fora do Brasil), a retenção, os direitos do titular (art. 18 da LGPD) e o canal de contato. Enquanto os dados do prestador não estiverem completos e o texto não tiver passado por revisão jurídica, as páginas exibem o aviso de versão preliminar.
**Justificativa:** clientes inserem dados financeiros e documentos de empresas, que podem conter dados pessoais de terceiros — a LGPD exige transparência sobre o tratamento.
**Impacto esperado:** `lib/content/legal.ts` (`VERSAO_TERMOS`, `TERMOS_PRELIMINARES`, `PRESTADOR`); `components/legal/pagina-legal.tsx`; links no rodapé da landing, no cadastro e no formulário de proposta.
**Critério de aceite:** as duas páginas abrem sem login e mostram versão, data e o aviso de versão preliminar.

### RG-101 — Aceite registrado antes de usar o app

**Regra:** nenhuma página do app abre para quem não aceitou a versão atual dos termos: a pessoa é levada a uma tela de aceite, que registra a versão e a data em `users`. Vale para contas novas e existentes, inclusive profissionais convidados. Quando `VERSAO_TERMOS` muda, todos aceitam de novo no próximo acesso. O cadastro mostra um aviso com os links, mas o registro do aceite é sempre feito pela tela de aceite (o fluxo de cadastro e autenticação não foi alterado).
**Justificativa:** aceite explícito, datado e por versão, com um só ponto de registro.
**Impacto esperado:** colunas `users.termos_versao_aceita` / `termos_aceitos_em`; `precisaAceitarTermos` (`lib/comercial/aceite.ts`); bloqueio em `app/(app)/layout.tsx`; página `app/aceite-termos` (fora do grupo `(app)`, para não entrar em loop).
**Critério de aceite:** verificado em `scripts/testar-contratos.ts` ("Aceite dos termos").

### RG-102 — Entrada comercial por solicitação de proposta

**Regra:** os botões de chamada da landing levam a "Solicitar proposta" (`/solicitar-proposta`), e não ao cadastro: o acesso é liberado por contrato. O formulário coleta nome, empresa, e-mail, telefone opcional, perfil (empresa, escritório/consultoria ou outro) e mensagem opcional, e grava no banco; só o administrador lê as solicitações, em `/admin`, e acompanha o status (nova, em contato, virou contrato, descartada). Um campo-isca escondido descarta envios automáticos sem gravar.
**Justificativa:** com cobrança fora do app e sem envio de e-mail próprio, o contato precisa ficar registrado e visível para quem vende.
**Impacto esperado:** tabela `solicitacoes_proposta` (insert público, leitura e atualização só do admin); `lib/comercial/proposta.ts`; `components/comercial/formulario-proposta.tsx`; lista em `/admin`.
**Critério de aceite:** verificado em `scripts/testar-contratos.ts` ("Solicitação de proposta"); envio pela landing aparece em `/admin`.

### RG-103 — O cadastro continua aberto

**Regra:** "Criar conta" continua disponível, porque profissionais convidados (RG-78) e membros de contratos (RG-92) precisam de conta. O cadastro avisa que o acesso às análises é liberado por contrato e aponta para a solicitação de proposta.
**Justificativa:** coerência com RG-99.
**Impacto esperado:** aviso no cadastro; link "Criar conta" mantido no rodapé.
**Critério de aceite:** quem se cadastra sem contrato aceita os termos, vê o painel "sem contrato" e não cria processos.

---

## Pendências do responsável

- Completar `PRESTADOR` (razão social, CNPJ, cidade/UF) em `lib/content/legal.ts` quando a empresa estiver aberta.
- Revisar os textos com um advogado e, depois disso, mudar `TERMOS_PRELIMINARES` para `false` (e `VERSAO_TERMOS`, se o conteúdo mudar).
