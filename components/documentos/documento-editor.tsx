"use client";

import { useState, useTransition, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { salvarDocumento } from "@/app/(app)/processos/[processoId]/documentos-actions";
import { SECOES_POR_TIPO, type SecaoTexto, type TipoDocumento } from "@/lib/documentos/tipos";

/**
 * Edição do documento pelo dono (RG-88): seções de texto em textareas que
 * crescem com o conteúdo; seções de dados aparecem fixas, no lugar delas.
 * O PDF usa o texto salvo, por isso "Baixar PDF" só libera sem alterações
 * pendentes.
 */
export function DocumentoEditor({
  processoId,
  tipo,
  secoes,
  blocos,
}: {
  processoId: string;
  tipo: TipoDocumento;
  secoes: SecaoTexto[];
  blocos: Record<string, ReactNode>;
}) {
  const router = useRouter();
  const [conteudos, setConteudos] = useState<Record<string, string>>(
    () => Object.fromEntries(secoes.map((s) => [s.chave, s.conteudo])),
  );
  const [alterado, setAlterado] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  const [salvo, setSalvo] = useState(false);
  const [isPending, startTransition] = useTransition();

  function handleChange(chave: string, valor: string) {
    setConteudos((atual) => ({ ...atual, [chave]: valor }));
    setAlterado(true);
    setSalvo(false);
  }

  function handleSalvar() {
    setErro(null);
    startTransition(async () => {
      const resultado = await salvarDocumento(processoId, tipo, conteudos);
      if (!resultado.success) {
        setErro(resultado.error);
        return;
      }
      setAlterado(false);
      setSalvo(true);
      router.refresh();
    });
  }

  return (
    <div className="print:hidden flex flex-col gap-6">
      {SECOES_POR_TIPO[tipo].map((definicao) => (
        <section key={definicao.chave} className="flex flex-col gap-2">
          <h2 className="text-base font-semibold text-ink dark:text-zinc-50">{definicao.titulo}</h2>
          {definicao.tipo === "texto" ? (
            <textarea
              value={conteudos[definicao.chave] ?? ""}
              onChange={(e) => handleChange(definicao.chave, e.target.value)}
              className="field-sizing-content min-h-24 w-full resize-y rounded-xl border border-zinc-200 px-3.5 py-2.5 text-sm leading-relaxed transition-colors focus:border-ink focus:outline-none dark:border-zinc-800 dark:bg-zinc-950 dark:focus:border-zinc-100"
            />
          ) : (
            <div className="rounded-xl border border-dashed border-zinc-200 p-4 dark:border-zinc-800">
              {blocos[definicao.chave]}
              <p className="mt-3 text-xs text-zinc-400">
                Calculado a partir dos dados do processo — não editável aqui. Para mudar, corrija o intake.
              </p>
            </div>
          )}
        </section>
      ))}

      <div className="sticky bottom-4 flex flex-wrap items-center gap-3 rounded-2xl border border-zinc-900/5 bg-white/95 p-4 shadow-premium backdrop-blur dark:border-white/5 dark:bg-zinc-900/95">
        <button
          type="button"
          onClick={handleSalvar}
          disabled={!alterado || isPending}
          className="rounded-full bg-ink px-5 py-2.5 text-sm font-medium text-white transition-transform duration-300 active:scale-[0.98] disabled:opacity-50 dark:bg-white dark:text-black"
        >
          {isPending ? "Salvando..." : "Salvar alterações"}
        </button>
        <button
          type="button"
          onClick={() => window.print()}
          disabled={alterado}
          title={alterado ? "Salve as alterações antes de baixar o PDF" : undefined}
          className="rounded-full border border-zinc-300 px-5 py-2.5 text-sm font-medium text-ink transition-colors hover:border-zinc-400 disabled:opacity-50 dark:border-zinc-700 dark:text-zinc-50"
        >
          Baixar PDF
        </button>
        {alterado && <span className="text-sm text-amber-700 dark:text-amber-400">Alterações não salvas</span>}
        {salvo && !alterado && <span className="text-sm text-zinc-500">Salvo.</span>}
        {erro && (
          <span className="text-sm text-red-600" role="alert">
            {erro}
          </span>
        )}
      </div>
    </div>
  );
}
