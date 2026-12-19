import type { PerfilFormValues } from "@/lib/intake/schema-perfil";

/** Sufixos societários removidos para também detectar o "núcleo" da razão social. */
const SUFIXOS_SOCIETARIOS = ["ltda", "s a", "sa", "me", "epp", "eireli", "mei", "s s", "ss"];

const TAMANHO_MINIMO = 3;

export function normalizar(texto: string): string {
  return texto
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

function semSufixoSocietario(nomeNormalizado: string): string {
  const palavras = nomeNormalizado.split(" ");
  while (palavras.length > 1) {
    const ultimaDuas = palavras.slice(-2).join(" ");
    if (SUFIXOS_SOCIETARIOS.includes(ultimaDuas)) {
      palavras.splice(-2, 2);
    } else if (SUFIXOS_SOCIETARIOS.includes(palavras[palavras.length - 1])) {
      palavras.pop();
    } else {
      break;
    }
  }
  return palavras.join(" ");
}

function contemTermo(textoNormalizado: string, termoNormalizado: string): boolean {
  if (termoNormalizado.length < TAMANHO_MINIMO) return false;
  return ` ${textoNormalizado} `.includes(` ${termoNormalizado} `);
}

/**
 * RG-86: identificadores da empresa que aparecem num texto que deveria ser
 * anônimo (Teaser). Comparação sem acento/caixa/pontuação e por palavra
 * inteira; CNPJ é comparado só pelos dígitos. Lista vazia = anônimo.
 */
export function identificadoresVazados(texto: string, perfil: PerfilFormValues): string[] {
  const textoNormalizado = normalizar(texto);
  const vazados: string[] = [];

  const razao = normalizar(perfil.razaoSocial ?? "");
  const nucleoRazao = semSufixoSocietario(razao);
  if (contemTermo(textoNormalizado, razao) || contemTermo(textoNormalizado, nucleoRazao)) {
    vazados.push("razão social");
  }

  const fantasia = semSufixoSocietario(normalizar(perfil.nomeFantasia ?? ""));
  if (contemTermo(textoNormalizado, fantasia)) {
    vazados.push("nome fantasia");
  }

  const digitosCnpj = (perfil.cnpj ?? "").replace(/\D/g, "");
  if (digitosCnpj.length === 14 && texto.replace(/\D/g, "").includes(digitosCnpj)) {
    vazados.push("CNPJ");
  }

  const cidade = normalizar(perfil.cidade ?? "");
  if (contemTermo(textoNormalizado, cidade)) {
    vazados.push("cidade");
  }

  return vazados;
}
