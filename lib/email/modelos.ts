import { PAPEL_LABELS, type PapelProfissional } from "@/lib/colaboracao/schema";
import { PERFIL_PROPOSTA_LABELS, type PerfilProposta } from "@/lib/comercial/proposta";

/**
 * Modelos dos e-mails transacionais (V11 — docs/REGRAS_NEGOCIO_VALUMA_V11.md,
 * RG-124 a RG-128). Módulo puro, sem I/O.
 *
 * RG-126: o e-mail é só um aviso com link. Nada de valores, respostas,
 * documentos ou dados financeiros no corpo — o conteúdo fica no app, atrás
 * do login.
 */

export interface MensagemEmail {
  para: string;
  assunto: string;
  html: string;
  texto: string;
}

export const URL_APP_PADRAO = "https://valuma.vercel.app";

/** Base dos links: APP_URL sem barra final, ou a produção. */
export function urlDoApp(valor: string | undefined): string {
  const base = valor?.trim() || URL_APP_PADRAO;
  return base.replace(/\/+$/, "");
}

export function escaparHtml(texto: string): string {
  return texto
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

/** Assunto numa linha só e curto (quebra de linha em assunto é injeção de cabeçalho). */
export function limparAssunto(texto: string): string {
  return texto.replace(/[\r\n]+/g, " ").replace(/\s+/g, " ").trim().slice(0, 150);
}

/** Trecho curto, numa linha, para citar sem expor o texto inteiro. */
export function trecho(texto: string, max = 80): string {
  const limpo = texto.replace(/\s+/g, " ").trim();
  return limpo.length <= max ? limpo : `${limpo.slice(0, max - 1).trimEnd()}…`;
}

interface Corpo {
  titulo: string;
  paragrafos: string[];
  botao: { texto: string; url: string };
  rodape?: string;
}

const RODAPE_PADRAO =
  "Você recebeu este aviso porque tem acesso a um processo ou contrato no ValuM&A. Por segurança, o conteúdo fica no app — este e-mail só avisa.";

function montar(para: string, assunto: string, corpo: Corpo): MensagemEmail {
  const rodape = corpo.rodape ?? RODAPE_PADRAO;
  const html = `<!DOCTYPE html>
<html lang="pt-BR">
<body style="margin:0;padding:24px;background:#fafaf9;font-family:Arial,Helvetica,sans-serif;color:#1c1917;">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;margin:0 auto;background:#ffffff;border:1px solid #e7e5e4;border-radius:12px;">
    <tr><td style="padding:24px 28px 8px;font-size:14px;font-weight:bold;letter-spacing:0.02em;">ValuM&amp;A</td></tr>
    <tr><td style="padding:8px 28px 0;">
      <h1 style="margin:0 0 16px;font-size:20px;line-height:1.3;">${escaparHtml(corpo.titulo)}</h1>
      ${corpo.paragrafos.map((p) => `<p style="margin:0 0 12px;font-size:15px;line-height:1.55;">${escaparHtml(p)}</p>`).join("\n      ")}
    </td></tr>
    <tr><td style="padding:12px 28px 24px;">
      <a href="${escaparHtml(corpo.botao.url)}" style="display:inline-block;background:#1c1917;color:#ffffff;text-decoration:none;padding:12px 20px;border-radius:999px;font-size:14px;font-weight:bold;">${escaparHtml(corpo.botao.texto)}</a>
    </td></tr>
    <tr><td style="padding:16px 28px 24px;border-top:1px solid #e7e5e4;font-size:12px;line-height:1.5;color:#78716c;">${escaparHtml(rodape)}</td></tr>
  </table>
</body>
</html>`;
  const texto = [
    corpo.titulo,
    "",
    ...corpo.paragrafos,
    "",
    `${corpo.botao.texto}: ${corpo.botao.url}`,
    "",
    "—",
    rodape,
  ].join("\n");
  return { para, assunto: limparAssunto(assunto), html, texto };
}

/** RG-125: profissional convidado para um processo. */
export function emailConviteProfissional(dados: {
  para: string;
  papel: PapelProfissional;
  nomeEmpresa: string;
  convidadoPor: string;
  baseUrl: string;
}): MensagemEmail {
  const papel = PAPEL_LABELS[dados.papel].toLowerCase();
  return montar(dados.para, `Convite para revisar ${trecho(dados.nomeEmpresa, 60)} no ValuM&A`, {
    titulo: `Você foi convidado como ${papel}`,
    paragrafos: [
      `${dados.convidadoPor} convidou você para revisar o processo de ${dados.nomeEmpresa} no ValuM&A, como ${papel}.`,
      `Entre ou crie sua conta usando este mesmo e-mail (${dados.para}). O processo aparece no seu painel assim que você entrar.`,
    ],
    botao: { texto: "Abrir o ValuM&A", url: `${dados.baseUrl}/login` },
  });
}

/** RG-125: e-mail adicionado como membro de um contrato. */
export function emailMembroContrato(dados: { para: string; clienteNome: string; baseUrl: string }): MensagemEmail {
  return montar(dados.para, "Seu acesso ao ValuM&A foi liberado", {
    titulo: "Seu acesso foi liberado",
    paragrafos: [
      `Seu e-mail foi incluído no contrato de ${dados.clienteNome} no ValuM&A.`,
      `Entre ou crie sua conta usando este mesmo e-mail (${dados.para}) para acessar os processos do contrato.`,
    ],
    botao: { texto: "Abrir o ValuM&A", url: `${dados.baseUrl}/login` },
  });
}

/** RG-125: pergunta do Q&A da due diligence respondida. Cita só um trecho da pergunta, nunca a resposta. */
export function emailRespostaDd(dados: {
  para: string;
  nomeEmpresa: string;
  pergunta: string;
  processoId: string;
  baseUrl: string;
}): MensagemEmail {
  return montar(dados.para, `Sua pergunta sobre ${trecho(dados.nomeEmpresa, 60)} foi respondida`, {
    titulo: "Sua pergunta foi respondida",
    paragrafos: [
      `A equipe respondeu à sua pergunta na due diligence de ${dados.nomeEmpresa}:`,
      `“${trecho(dados.pergunta)}”`,
      "A resposta está no app.",
    ],
    botao: {
      texto: "Ver a resposta",
      url: `${dados.baseUrl}/processos/${encodeURIComponent(dados.processoId)}/due-diligence#perguntas`,
    },
  });
}

/** RG-125: nova solicitação de proposta, para o administrador. */
export function emailNovaProposta(dados: {
  para: string;
  nome: string;
  empresa: string;
  perfil: PerfilProposta;
  baseUrl: string;
}): MensagemEmail {
  return montar(dados.para, `Nova solicitação de proposta: ${trecho(dados.empresa, 60)}`, {
    titulo: "Nova solicitação de proposta",
    paragrafos: [
      `${dados.nome} (${dados.empresa}) pediu uma proposta pelo site. Perfil: ${PERFIL_PROPOSTA_LABELS[dados.perfil]}.`,
      "Contato e mensagem estão na área de administração.",
    ],
    botao: { texto: "Abrir a administração", url: `${dados.baseUrl}/admin` },
    rodape: "Aviso automático do formulário de proposta do ValuM&A.",
  });
}
