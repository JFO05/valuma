"use client";

import { useState } from "react";
import { createClient } from "@/lib/supabase/client";
import {
  BUCKET_DOCUMENTOS,
  CATEGORIAS_DOCUMENTO,
  CATEGORIA_DOCUMENTO_LABELS,
  formatBytes,
  type DocumentoArquivo,
} from "@/lib/intake/schema-documentos";

/**
 * Documentos anexados ao processo, somente leitura (RG-80). O download usa
 * uma signed URL curta gerada com a sessão do próprio visitante — a policy
 * documentos_intake_select_colaborador (ou a do dono) é quem autoriza.
 */
export function DocumentosRevisao({ arquivos }: { arquivos: DocumentoArquivo[] }) {
  const [baixando, setBaixando] = useState<string | null>(null);
  const [erro, setErro] = useState<string | null>(null);

  async function handleBaixar(documento: DocumentoArquivo) {
    setErro(null);
    setBaixando(documento.path);

    const supabase = createClient();
    const { data, error } = await supabase.storage
      .from(BUCKET_DOCUMENTOS)
      .createSignedUrl(documento.path, 60, { download: documento.nome });

    setBaixando(null);

    if (error || !data) {
      setErro(`Não foi possível baixar "${documento.nome}": ${error?.message ?? "erro desconhecido"}`);
      return;
    }

    window.location.assign(data.signedUrl);
  }

  const semCategoria = arquivos.filter((a) => !a.categoria);

  return (
    <section className="flex flex-col gap-4 rounded-2xl border border-zinc-900/5 bg-white p-6 dark:border-white/5 dark:bg-zinc-900">
      <h2 className="text-lg font-semibold text-ink dark:text-zinc-50">Documentos anexados</h2>

      {erro && <p className="text-sm text-red-600" role="alert">{erro}</p>}

      {arquivos.length === 0 ? (
        <p className="text-sm text-zinc-500">Nenhum documento foi anexado a este processo.</p>
      ) : (
        <div className="flex flex-col gap-4">
          {CATEGORIAS_DOCUMENTO.map((categoria) => {
            const daCategoria = arquivos.filter((a) => a.categoria === categoria);
            return (
              <div key={categoria} className="flex flex-col gap-1.5">
                <h3 className="text-sm font-medium text-ink dark:text-zinc-50">
                  {CATEGORIA_DOCUMENTO_LABELS[categoria]}
                </h3>
                {daCategoria.length === 0 ? (
                  <p className="text-xs text-zinc-400">Nenhum documento nesta categoria.</p>
                ) : (
                  <ListaArquivos arquivos={daCategoria} baixando={baixando} onBaixar={handleBaixar} />
                )}
              </div>
            );
          })}
          {semCategoria.length > 0 && (
            <div className="flex flex-col gap-1.5">
              <h3 className="text-sm font-medium text-ink dark:text-zinc-50">Sem categoria</h3>
              <ListaArquivos arquivos={semCategoria} baixando={baixando} onBaixar={handleBaixar} />
            </div>
          )}
        </div>
      )}
    </section>
  );
}

function ListaArquivos({
  arquivos,
  baixando,
  onBaixar,
}: {
  arquivos: DocumentoArquivo[];
  baixando: string | null;
  onBaixar: (documento: DocumentoArquivo) => void;
}) {
  return (
    <ul className="flex flex-col gap-1.5">
      {arquivos.map((documento) => (
        <li
          key={documento.path}
          className="flex items-center justify-between gap-3 rounded-xl border border-zinc-100 px-3 py-2 dark:border-zinc-800"
        >
          <div className="min-w-0">
            <p className="truncate text-sm text-ink dark:text-zinc-50">{documento.nome}</p>
            <p className="text-xs text-zinc-500">
              {formatBytes(documento.tamanho)} · {new Date(documento.enviadoEm).toLocaleDateString("pt-BR")}
              {documento.periodoReferencia && ` · Período ${documento.periodoReferencia}`}
            </p>
          </div>
          <button
            type="button"
            disabled={baixando === documento.path}
            onClick={() => onBaixar(documento)}
            className="shrink-0 rounded-full border border-zinc-300 px-4 py-1.5 text-xs font-medium text-ink transition-colors hover:border-zinc-400 disabled:opacity-50 dark:border-zinc-700 dark:text-zinc-50"
          >
            {baixando === documento.path ? "Gerando..." : "Baixar"}
          </button>
        </li>
      ))}
    </ul>
  );
}
