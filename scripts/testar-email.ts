/**
 * Testes dos modelos de e-mail transacional (V11, RG-124 a RG-128). O envio
 * real (Resend) é verificado com a chave configurada, no ambiente.
 */
import {
  emailConviteProfissional,
  emailMembroContrato,
  emailNovaProposta,
  emailRespostaDd,
  escaparHtml,
  limparAssunto,
  trecho,
  URL_APP_PADRAO,
  urlDoApp,
} from "../lib/email/modelos";

let falhas = 0;

function assert(condicao: boolean, mensagem: string) {
  if (condicao) {
    console.log(`OK   - ${mensagem}`);
  } else {
    falhas++;
    console.log(`FALHA - ${mensagem}`);
  }
}

const BASE = "https://exemplo.app";

console.log("=== Utilitários ===");
{
  assert(escaparHtml(`<script>"x"&'y'</script>`) === "&lt;script&gt;&quot;x&quot;&amp;&#39;y&#39;&lt;/script&gt;", "HTML é escapado");
  assert(limparAssunto("Linha 1\r\nBcc: alguem@x.com") === "Linha 1 Bcc: alguem@x.com", "quebra de linha some do assunto");
  assert(limparAssunto("a".repeat(300)).length === 150, "assunto é cortado em 150 caracteres");
  assert(trecho("curto") === "curto", "trecho curto fica igual");
  assert(trecho("x".repeat(200), 80).length === 80 && trecho("x".repeat(200), 80).endsWith("…"), "trecho longo é cortado com reticências");
  assert(trecho("a\n\n  b") === "a b", "trecho fica numa linha só");
  assert(urlDoApp(undefined) === URL_APP_PADRAO, "sem APP_URL usa a produção");
  assert(urlDoApp("http://localhost:3000/") === "http://localhost:3000", "barra final é removida");
}

console.log("\n=== Convite de profissional ===");
{
  const m = emailConviteProfissional({
    para: "contador@exemplo.com",
    papel: "contador",
    nomeEmpresa: "Padaria <b>Boa</b>",
    convidadoPor: "Ana",
    baseUrl: BASE,
  });
  assert(m.para === "contador@exemplo.com", "vai para o convidado");
  assert(m.assunto.includes("Padaria"), "assunto cita a empresa");
  assert(!m.html.includes("<b>Boa</b>") && m.html.includes("&lt;b&gt;Boa&lt;/b&gt;"), "nome da empresa é escapado no HTML");
  assert(m.html.includes(`${BASE}/login`) && m.texto.includes(`${BASE}/login`), "link para entrar no HTML e no texto");
  assert(m.texto.includes("contador@exemplo.com"), "orienta a entrar com o mesmo e-mail");
  assert(m.texto.includes("como contador"), "cita o papel");
}

console.log("\n=== Membro de contrato ===");
{
  const m = emailMembroContrato({ para: "socio@escritorio.com", clienteNome: "Escritório X", baseUrl: BASE });
  assert(m.texto.includes("Escritório X") && m.html.includes(`${BASE}/login`), "cita o contrato e traz o link");
}

console.log("\n=== Resposta na due diligence (RG-126) ===");
{
  const pergunta = "Qual é o saldo do passivo trabalhista em aberto e há ações em andamento? ".repeat(3);
  const m = emailRespostaDd({ para: "adv@exemplo.com", nomeEmpresa: "Empresa Y", pergunta, processoId: "abc-123", baseUrl: BASE });
  assert(m.html.includes(`${BASE}/processos/abc-123/due-diligence#perguntas`), "link vai direto às perguntas do processo");
  assert(!m.texto.includes(pergunta.trim()), "não copia a pergunta inteira, só um trecho");
  assert(m.texto.includes("A resposta está no app."), "a resposta fica no app");
}

console.log("\n=== Nova proposta ===");
{
  const m = emailNovaProposta({ para: "admin@exemplo.com", nome: "João", empresa: "Loja Z", perfil: "escritorio", baseUrl: BASE });
  assert(m.assunto.includes("Loja Z") && m.html.includes(`${BASE}/admin`), "cita a empresa e leva à administração");
}

console.log(`\n=== Resultado: ${falhas === 0 ? "TODAS AS VERIFICAÇÕES PASSARAM" : `${falhas} VERIFICAÇÃO(ÕES) FALHOU/FALHARAM`} ===`);
process.exit(falhas === 0 ? 0 : 1);
