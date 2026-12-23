# ValuM&A — Regras de Negócio v11.0 (extensão da v10.0)

**Versão:** 11.0
**Status:** IMPLEMENTADA (envio em modo de teste até haver domínio próprio)
**Data:** 2026-12-22
**Finalidade:** e-mails transacionais. Hoje quem é convidado, incluído num contrato ou tem a pergunta respondida só descobre isso ao entrar no app. Esta versão avisa por e-mail. Nenhuma regra anterior é alterada.

A numeração continua a sequência da v10.0, que terminou em RG-123. Esta versão começa em **RG-124**.

---

## O. E-mails transacionais

### RG-124 — Provedor e configuração

**Regra:**
- Os e-mails são enviados pelo Resend, chamando a API HTTP direto, sem biblioteca nova no projeto.
- A configuração fica em variáveis de ambiente, só no servidor:

| Variável | Para que serve |
|---|---|
| `RESEND_API_KEY` | Chave do Resend. Sem ela, nenhum e-mail sai; o app funciona igual e só registra no log. |
| `EMAIL_REMETENTE` | Remetente. Sem domínio verificado, fica vazio e o app usa `onboarding@resend.dev`. |
| `EMAIL_REDIRECIONAR_PARA` | Modo de teste. |
| `EMAIL_AVISOS_ADMIN` | Quem recebe o aviso de nova proposta. |
| `APP_URL` | Base dos links; o padrão é a produção. |

- No modo de teste, todo e-mail vai para o endereço configurado em `EMAIL_REDIRECIONAR_PARA`, com o destinatário original no assunto. É o modo obrigatório enquanto não houver domínio próprio, porque sem domínio verificado o Resend só entrega ao dono da conta.

**Justificativa:**
- O Resend tem plano gratuito de 3 mil e-mails por mês e se integra bem à Vercel.
- Chamar a API direto evita uma dependência a mais.
- O modo de teste deixa a funcionalidade pronta e verificável antes do domínio.

**Impacto esperado:** `lib/email/enviar.ts`; `.env.local.example`.
**Critério de aceite:** com a chave e o redirecionamento configurados, as ações da RG-125 chegam ao e-mail de teste com o destinatário original no assunto.

### RG-125 — Quando um e-mail é enviado

| Evento | Destinatário | Onde dispara |
|---|---|---|
| Profissional convidado para um processo | o convidado | `convidarProfissional` |
| E-mail incluído como membro de um contrato | o novo membro | `adicionarMembro` (admin) |
| Pergunta do Q&A da due diligence respondida | o autor da pergunta | `responderPerguntaDd` |
| Nova solicitação de proposta pelo site | o administrador (`EMAIL_AVISOS_ADMIN`) | `enviarSolicitacaoProposta` |

Regras do Q&A:
- Só a primeira resposta avisa; corrigir a resposta não reenvia.
- Não há aviso quando quem perguntou é quem respondeu.

Ficam para depois:
- **Aviso de contrato perto de vencer:** precisa de uma tarefa agendada com acesso de serviço ao banco, que o app não tem hoje.
- **Aviso à equipe de nova pergunta do profissional:** o profissional não pode ler a lista de membros do contrato.

**Impacto esperado:** as quatro actions acima; modelos em `lib/email/modelos.ts`.
**Critério de aceite:** verificado em `scripts/testar-email.ts`. Em ambiente com chave, cada evento gera um e-mail.

### RG-126 — O e-mail só avisa, o conteúdo fica no app

**Regra:**
- O e-mail leva o destinatário, o nome da empresa ou do contrato, o papel (no convite) e um link para o app.
- Na resposta da DD, cita no máximo um trecho de 80 caracteres da pergunta, e nunca a resposta.
- Não leva valores, dados financeiros, documentos nem anexos.
- Todo texto interpolado é escapado no HTML. O assunto fica em uma linha e com no máximo 150 caracteres.

**Justificativa:** e-mail circula fora do controle de acesso do app. O conteúdo sigiloso fica atrás do login (RG-79, RG-122).
**Impacto esperado:** `lib/email/modelos.ts` (`escaparHtml`, `limparAssunto`, `trecho`).
**Critério de aceite:** verificado em `scripts/testar-email.ts` ("Utilitários" e "Resposta na due diligence").

### RG-127 — Falha de e-mail não quebra a ação

**Regra:**
- O envio é agendado com `after()` do Next.js: acontece depois que a ação respondeu à tela.
- Erro do provedor, falta de chave ou tempo esgotado (10 s) não desfazem o convite, a inclusão, a resposta ou a solicitação.
- O erro só fica registrado no log, com o e-mail mascarado.

**Justificativa:** o aviso é acessório; a ação principal já foi gravada no banco.
**Impacto esperado:** `enviarEmail` (nunca lança) e `enviarDepois` em `lib/email/enviar.ts`.
**Critério de aceite:** sem `RESEND_API_KEY`, todas as ações continuam funcionando.

### RG-128 — Privacidade

**Regra:**
- A Política de Privacidade lista o Resend entre os provedores e descreve o que vai nos e-mails de aviso.
- A versão dos termos passa para `2026-12-22.2`, e todos aceitam de novo no próximo acesso (RG-101).

**Impacto esperado:** `lib/content/legal.ts`.
**Critério de aceite:** a tela de aceite aparece para quem aceitou a versão anterior.

---

## Para sair do modo de teste

1. Registrar um domínio próprio, por exemplo `valuma.com.br`.
2. Verificar o domínio no Resend (registros DNS SPF e DKIM).
3. Na Vercel, definir `EMAIL_REMETENTE` (por exemplo `ValuM&A <avisos@valuma.com.br>`) e apagar `EMAIL_REDIRECIONAR_PARA`.
