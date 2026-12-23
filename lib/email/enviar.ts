import { after } from "next/server";
import { limparAssunto, urlDoApp, type MensagemEmail } from "@/lib/email/modelos";

/**
 * Envio pelo Resend via API HTTP, sem SDK (RG-124, RG-127).
 *
 * Variáveis de ambiente (servidor):
 * - RESEND_API_KEY — sem ela, nada é enviado (só registra no log).
 * - EMAIL_REMETENTE — "Nome <endereco@dominio>". Sem domínio verificado, o
 *   Resend só aceita "onboarding@resend.dev" (o padrão).
 * - EMAIL_REDIRECIONAR_PARA — modo de teste: todo e-mail vai para este
 *   endereço, com o destinatário original no assunto. Necessário enquanto não
 *   houver domínio próprio, porque o Resend só entrega ao dono da conta.
 * - EMAIL_AVISOS_ADMIN — quem recebe o aviso de nova solicitação de proposta.
 * - APP_URL — base dos links (padrão: produção).
 */

const RESEND_URL = "https://api.resend.com/emails";
const REMETENTE_PADRAO = "ValuM&A <onboarding@resend.dev>";
const TIMEOUT_MS = 10_000;

export type ResultadoEnvio =
  | { enviado: true; id: string }
  | { enviado: false; motivo: "desativado" | "sem_destinatario" | "falha"; detalhe?: string };

export function baseUrlDoApp(): string {
  return urlDoApp(process.env.APP_URL);
}

export function emailAvisosAdmin(): string | null {
  return process.env.EMAIL_AVISOS_ADMIN?.trim() || null;
}

/** Endereço no log sem expor o e-mail inteiro. */
function mascarar(email: string): string {
  const [usuario, dominio] = email.split("@");
  if (!dominio) return "***";
  return `${usuario.slice(0, 2)}***@${dominio}`;
}

/** Envia um e-mail. Nunca lança: falha de e-mail não pode quebrar a ação de quem disparou (RG-127). */
export async function enviarEmail(mensagem: MensagemEmail): Promise<ResultadoEnvio> {
  const chave = process.env.RESEND_API_KEY?.trim();
  if (!chave) {
    console.info(`[email] desativado (sem RESEND_API_KEY): "${mensagem.assunto}" para ${mascarar(mensagem.para)}`);
    return { enviado: false, motivo: "desativado" };
  }
  if (!mensagem.para.includes("@")) return { enviado: false, motivo: "sem_destinatario" };

  const redirecionar = process.env.EMAIL_REDIRECIONAR_PARA?.trim();
  const para = redirecionar || mensagem.para;
  const assunto = redirecionar ? limparAssunto(`[teste → ${mensagem.para}] ${mensagem.assunto}`) : mensagem.assunto;

  try {
    const resposta = await fetch(RESEND_URL, {
      method: "POST",
      headers: { Authorization: `Bearer ${chave}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        from: process.env.EMAIL_REMETENTE?.trim() || REMETENTE_PADRAO,
        to: [para],
        subject: assunto,
        html: mensagem.html,
        text: mensagem.texto,
      }),
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    const corpo = (await resposta.json().catch(() => null)) as { id?: string; message?: string } | null;
    if (!resposta.ok || !corpo?.id) {
      const detalhe = `${resposta.status} ${corpo?.message ?? ""}`.trim();
      console.error(`[email] falha ao enviar "${mensagem.assunto}" para ${mascarar(para)}: ${detalhe}`);
      return { enviado: false, motivo: "falha", detalhe };
    }
    return { enviado: true, id: corpo.id };
  } catch (erro) {
    const detalhe = erro instanceof Error ? erro.message : String(erro);
    console.error(`[email] erro ao enviar "${mensagem.assunto}" para ${mascarar(para)}: ${detalhe}`);
    return { enviado: false, motivo: "falha", detalhe };
  }
}

/** Agenda o envio para depois da resposta da ação (não atrasa a tela nem a derruba). */
export function enviarDepois(mensagem: MensagemEmail | null): void {
  if (!mensagem) return;
  after(async () => {
    await enviarEmail(mensagem);
  });
}
