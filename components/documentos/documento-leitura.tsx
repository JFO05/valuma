import type { ReactNode } from "react";
import { SECOES_POR_TIPO, type SecaoTexto, type TipoDocumento } from "@/lib/documentos/tipos";

/**
 * Documento em modo leitura, na ordem oficial das seções: texto salvo
 * (whitespace-pre-line, sem markdown) intercalado com os blocos de dados.
 * Usado na visão do profissional e na versão de impressão/PDF.
 */
export function DocumentoLeitura({
  tipo,
  secoes,
  blocos,
}: {
  tipo: TipoDocumento;
  secoes: SecaoTexto[];
  blocos: Record<string, ReactNode>;
}) {
  const textoPorChave = new Map(secoes.map((s) => [s.chave, s.conteudo]));

  return (
    <div className="flex flex-col gap-6">
      {SECOES_POR_TIPO[tipo].map((definicao, indice) => (
        <section
          key={definicao.chave}
          className={`flex flex-col gap-2 ${tipo === "im" && indice > 0 ? "print:break-before-page" : ""}`}
        >
          <h2 className="text-base font-semibold text-ink dark:text-zinc-50">{definicao.titulo}</h2>
          {definicao.tipo === "texto" ? (
            <p className="whitespace-pre-line text-sm leading-relaxed text-zinc-700 dark:text-zinc-300">
              {textoPorChave.get(definicao.chave)?.trim() || "—"}
            </p>
          ) : (
            blocos[definicao.chave]
          )}
        </section>
      ))}
    </div>
  );
}
