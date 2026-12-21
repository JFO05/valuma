"use client";

import { useState, useTransition, type ChangeEvent } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import {
  registrarLogoMarca,
  removerLogoMarca,
  removerMarca,
  salvarMarca,
} from "@/app/(app)/configuracoes/marca/actions";
import { sanitizeFileName } from "@/lib/intake/schema-documentos";
import {
  BUCKET_MARCAS,
  CONTRASTE_MINIMO,
  COR_PADRAO_MARCA,
  contrasteSobreBranco,
  normalizarCor,
  validarLogo,
} from "@/lib/marca/marca";

const inputClass =
  "rounded-xl border border-zinc-200 px-3 py-2 text-sm transition-colors focus:border-ink focus:outline-none dark:border-zinc-800 dark:bg-zinc-950 dark:focus:border-zinc-100";

const HEX = /^#[0-9a-f]{6}$/;

/**
 * Formulário da marca do escritório (RG-116), usado em /configuracoes/marca
 * e na página do contrato no /admin.
 */
export function MarcaForm({
  contratoId,
  marca,
  logoUrl,
  podeEditar,
}: {
  contratoId: string;
  marca: { nome: string; cor: string } | null;
  logoUrl: string | null;
  podeEditar: boolean;
}) {
  const router = useRouter();
  const [nome, setNome] = useState(marca?.nome ?? "");
  const [cor, setCor] = useState(marca?.cor ?? COR_PADRAO_MARCA);
  const [erro, setErro] = useState<string | null>(null);
  const [mensagem, setMensagem] = useState<string | null>(null);
  const [enviandoLogo, setEnviandoLogo] = useState(false);
  const [isPending, startTransition] = useTransition();

  const corNormalizada = normalizarCor(cor);
  const corValida = HEX.test(corNormalizada);
  const contraste = corValida ? contrasteSobreBranco(corNormalizada) : null;
  const corClara = contraste !== null && contraste < CONTRASTE_MINIMO;
  const corPrevia = corValida ? corNormalizada : COR_PADRAO_MARCA;

  function executar(acao: () => Promise<{ success: true } | { success: false; error: string }>, ok: string) {
    setErro(null);
    setMensagem(null);
    startTransition(async () => {
      const resultado = await acao();
      if (!resultado.success) {
        setErro(resultado.error);
        return;
      }
      setMensagem(ok);
      router.refresh();
    });
  }

  async function handleLogo(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    setErro(null);
    setMensagem(null);

    const invalido = validarLogo(file);
    if (invalido) {
      setErro(invalido);
      return;
    }

    setEnviandoLogo(true);
    const supabase = createClient();
    const path = `${contratoId}/${crypto.randomUUID()}-${sanitizeFileName(file.name)}`;
    const { error: uploadError } = await supabase.storage
      .from(BUCKET_MARCAS)
      .upload(path, file, { contentType: file.type, upsert: false });
    if (uploadError) {
      setEnviandoLogo(false);
      setErro(`Falha no envio do logo: ${uploadError.message}`);
      return;
    }

    const resultado = await registrarLogoMarca(contratoId, path);
    setEnviandoLogo(false);
    if (!resultado.success) {
      await supabase.storage.from(BUCKET_MARCAS).remove([path]);
      setErro(resultado.error);
      return;
    }
    setMensagem("Logo atualizado.");
    router.refresh();
  }

  return (
    <div className="flex flex-col gap-5">
      {/* Prévia do cabeçalho do PDF */}
      <div className="flex flex-col gap-1">
        <p className="text-xs font-medium text-zinc-500">Prévia do cabeçalho dos PDFs</p>
        <div className="rounded-xl border border-zinc-200 bg-white p-4">
          <div className="flex items-center gap-3 border-b-2 pb-3" style={{ borderColor: corPrevia }}>
            {logoUrl && (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={logoUrl} alt="" className="h-12 w-auto max-w-[220px] object-contain" />
            )}
            <span className="text-lg font-semibold" style={{ color: corPrevia }}>
              {nome.trim() || "Nome do escritório"}
            </span>
          </div>
          <p className="pt-3 text-center text-[10px] text-zinc-400">Preparado com ValuM&amp;A</p>
        </div>
      </div>

      {podeEditar ? (
        <>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-[1fr_auto]">
            <label className="flex flex-col gap-1 text-sm">
              Nome do escritório
              <input value={nome} onChange={(e) => setNome(e.target.value)} maxLength={80} className={inputClass} />
            </label>
            <label className="flex flex-col gap-1 text-sm">
              Cor principal
              <span className="flex items-center gap-2">
                <input
                  type="color"
                  value={corPrevia}
                  onChange={(e) => setCor(e.target.value)}
                  aria-label="Escolher cor"
                  className="h-10 w-12 cursor-pointer rounded-lg border border-zinc-200 bg-white p-1 dark:border-zinc-800"
                />
                <input
                  value={cor}
                  onChange={(e) => setCor(e.target.value)}
                  maxLength={7}
                  className={`${inputClass} w-28 font-mono`}
                  aria-label="Cor em hexadecimal"
                />
              </span>
            </label>
          </div>
          {corClara && (
            <p className="text-xs text-amber-700 dark:text-amber-400">
              Essa cor é clara demais e some sobre o fundo branco dos PDFs. Escolha um tom mais escuro.
            </p>
          )}
          <div className="flex flex-wrap gap-3">
            <button
              type="button"
              disabled={isPending || !corValida || corClara || nome.trim().length === 0}
              onClick={() => executar(() => salvarMarca(contratoId, { nome, cor }), "Marca salva.")}
              className="rounded-full bg-ink px-5 py-2 text-sm font-medium text-white transition-transform duration-300 active:scale-[0.98] disabled:opacity-50 dark:bg-white dark:text-black"
            >
              {isPending ? "Salvando..." : marca ? "Salvar alterações" : "Salvar marca"}
            </button>
          </div>

          <div className="flex flex-col gap-2 border-t border-zinc-100 pt-4 dark:border-zinc-800">
            <p className="text-sm font-medium text-ink dark:text-zinc-50">Logo</p>
            <p className="text-xs text-zinc-500">PNG, JPG ou WEBP de até 1 MB. De preferência com fundo transparente ou branco.</p>
            <div className="flex flex-wrap items-center gap-3">
              <label
                className={`w-fit rounded-full border border-dashed border-zinc-300 px-4 py-1.5 text-xs font-medium text-zinc-700 hover:border-zinc-400 dark:border-zinc-700 dark:text-zinc-300 ${
                  marca ? "cursor-pointer" : "cursor-not-allowed opacity-50"
                }`}
              >
                {enviandoLogo ? "Enviando..." : logoUrl ? "Trocar logo" : "+ Enviar logo"}
                <input
                  type="file"
                  accept="image/png,image/jpeg,image/webp"
                  className="hidden"
                  disabled={!marca || enviandoLogo}
                  onChange={handleLogo}
                />
              </label>
              {logoUrl && (
                <button
                  type="button"
                  disabled={isPending}
                  onClick={() => executar(() => removerLogoMarca(contratoId), "Logo removido.")}
                  className="text-xs text-zinc-500 underline hover:text-red-600"
                >
                  Remover logo
                </button>
              )}
            </div>
            {!marca && <p className="text-xs text-zinc-400">Salve o nome e a cor antes de enviar o logo.</p>}
          </div>

          {marca && (
            <div className="border-t border-zinc-100 pt-4 dark:border-zinc-800">
              <button
                type="button"
                disabled={isPending}
                onClick={() => {
                  if (window.confirm("Remover a marca e voltar a usar a marca ValuM&A no app e nos PDFs?")) {
                    executar(() => removerMarca(contratoId), "Marca removida.");
                  }
                }}
                className="text-sm text-zinc-500 underline hover:text-red-600"
              >
                Remover marca e voltar à marca ValuM&amp;A
              </button>
            </div>
          )}
        </>
      ) : (
        <p className="text-sm text-zinc-500">
          {marca
            ? "O contrato não está vigente: a marca continua aparecendo, mas não pode ser alterada."
            : "O contrato não está vigente: não é possível configurar a marca."}
        </p>
      )}

      {erro && <p className="text-sm text-red-600" role="alert">{erro}</p>}
      {mensagem && !erro && <p className="text-sm text-zinc-500" role="status">{mensagem}</p>}
    </div>
  );
}
