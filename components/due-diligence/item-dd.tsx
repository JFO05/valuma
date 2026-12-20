"use client";

import { useState, useTransition, type ChangeEvent } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { Badge } from "@/components/ui/badge";
import {
  adicionarArquivoDd,
  registrarRevisaoDd,
  removerArquivoDd,
  salvarItemDd,
} from "@/app/(app)/processos/[processoId]/due-diligence-actions";
import { uploadDocumento } from "@/lib/intake/upload-documento";
import { baixarArquivo } from "@/lib/intake/baixar-arquivo";
import {
  BUCKET_DOCUMENTOS,
  CATEGORIA_DOCUMENTO_LABELS,
  formatBytes,
  sanitizeFileName,
  validarArquivo,
  type CategoriaDocumento,
  type DocumentoArquivo,
} from "@/lib/intake/schema-documentos";
import { STATUS_ITEM_DD, STATUS_ITEM_DD_LABELS, type StatusItemDd } from "@/lib/due-diligence/progresso";
import {
  STATUS_REVISAO_DD,
  STATUS_REVISAO_DD_LABELS,
  type StatusRevisaoDd,
} from "@/lib/due-diligence/schema";
import { PAPEL_LABELS, type PapelProfissional } from "@/lib/colaboracao/schema";
import { validacaoDesatualizada } from "@/lib/colaboracao/estado";
import type { EstadoItemDd, RevisaoDd } from "@/lib/due-diligence/carregar";

const inputClass =
  "rounded-xl border border-zinc-200 px-3 py-2 text-sm transition-colors focus:border-ink focus:outline-none dark:border-zinc-800 dark:bg-zinc-950 dark:focus:border-zinc-100";

/** Dados serializáveis do item (o template tem uma função de aplicabilidade que não vai ao navegador). */
export interface ItemDdView {
  id: string;
  titulo: string;
  descricao: string;
  critico: boolean;
  categoriaDocumento: CategoriaDocumento | null;
}

const VARIANTE_STATUS: Record<StatusItemDd, "sucesso" | "neutro" | "atencao"> = {
  entregue: "sucesso",
  nao_se_aplica: "neutro",
  pendente: "atencao",
};

/** Um item do checklist de DD (RG-105/RG-107): edição pela equipe, revisão pelo profissional. */
export function ItemDd({
  processoId,
  item,
  estado,
  sugestoes,
  revisoes,
  podeEditar,
  meusConvites,
}: {
  processoId: string;
  item: ItemDdView;
  estado: EstadoItemDd | null;
  sugestoes: DocumentoArquivo[];
  revisoes: RevisaoDd[];
  podeEditar: boolean;
  meusConvites: { id: string; papel: PapelProfissional }[];
}) {
  const router = useRouter();
  const [status, setStatus] = useState<StatusItemDd>(estado?.status ?? "pendente");
  const [responsavel, setResponsavel] = useState(estado?.responsavel ?? "");
  const [observacao, setObservacao] = useState(estado?.observacao ?? "");
  const [erro, setErro] = useState<string | null>(null);
  const [mensagem, setMensagem] = useState<string | null>(null);
  const [progressoUpload, setProgressoUpload] = useState<number | null>(null);
  const [isPending, startTransition] = useTransition();

  const statusAtual = estado?.status ?? "pendente";
  const arquivos = estado?.arquivos ?? [];

  function handleSalvar() {
    setErro(null);
    setMensagem(null);
    startTransition(async () => {
      const resultado = await salvarItemDd(processoId, item.id, { status, responsavel, observacao });
      if (!resultado.success) {
        setErro(resultado.error);
        return;
      }
      setMensagem("Salvo.");
      router.refresh();
    });
  }

  async function handleArquivo(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    setErro(null);
    setMensagem(null);

    const invalido = validarArquivo(file);
    if (invalido) {
      setErro(invalido);
      return;
    }

    const supabase = createClient();
    const {
      data: { session },
    } = await supabase.auth.getSession();
    if (!session) {
      setErro("Sessão expirada. Faça login novamente.");
      return;
    }

    const path = `${processoId}/dd/${crypto.randomUUID()}-${sanitizeFileName(file.name)}`;
    setProgressoUpload(0);
    try {
      await uploadDocumento({
        supabaseUrl: process.env.NEXT_PUBLIC_SUPABASE_URL!,
        anonKey: process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
        accessToken: session.access_token,
        bucket: BUCKET_DOCUMENTOS,
        path,
        file,
        onProgress: setProgressoUpload,
      });
    } catch (falha) {
      setProgressoUpload(null);
      setErro(falha instanceof Error ? falha.message : "Falha no envio do arquivo.");
      return;
    }

    const resultado = await adicionarArquivoDd(processoId, item.id, {
      nome: file.name,
      path,
      tamanho: file.size,
      tipo: file.type,
      enviadoEm: new Date().toISOString(),
    });
    setProgressoUpload(null);
    if (!resultado.success) {
      // Não deixa arquivo órfão no Storage se o registro falhar.
      await supabase.storage.from(BUCKET_DOCUMENTOS).remove([path]);
      setErro(resultado.error);
      return;
    }
    router.refresh();
  }

  function handleRemover(path: string) {
    setErro(null);
    startTransition(async () => {
      const resultado = await removerArquivoDd(processoId, item.id, path);
      if (!resultado.success) setErro(resultado.error);
      router.refresh();
    });
  }

  async function handleBaixar(path: string, nome: string) {
    setErro(null);
    const falha = await baixarArquivo(path, nome);
    if (falha) setErro(falha);
  }

  return (
    <details id={`item-${item.id}`} className="group rounded-2xl border border-zinc-900/5 bg-white dark:border-white/5 dark:bg-zinc-900">
      <summary className="flex cursor-pointer list-none flex-wrap items-center justify-between gap-2 p-4 marker:content-none">
        <span className="flex min-w-0 items-center gap-2">
          <span className="text-zinc-400 transition-transform group-open:rotate-90">›</span>
          <span className="text-sm font-medium text-ink dark:text-zinc-50">{item.titulo}</span>
        </span>
        <span className="flex flex-wrap items-center gap-2">
          {item.critico && <Badge variante="destaque">Crítico</Badge>}
          {arquivos.length > 0 && <Badge>{arquivos.length} anexo(s)</Badge>}
          {revisoes.length > 0 && <Badge>{revisoes.length} revisão(ões)</Badge>}
          <Badge variante={VARIANTE_STATUS[statusAtual]}>{STATUS_ITEM_DD_LABELS[statusAtual]}</Badge>
        </span>
      </summary>

      <div className="flex flex-col gap-4 border-t border-zinc-100 p-4 dark:border-zinc-800">
        <p className="text-sm text-zinc-600 dark:text-zinc-400">{item.descricao}</p>

        {podeEditar ? (
          <div className="flex flex-col gap-3">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <label className="flex flex-col gap-1 text-sm">
                Situação
                <select value={status} onChange={(e) => setStatus(e.target.value as StatusItemDd)} className={inputClass}>
                  {STATUS_ITEM_DD.map((s) => (
                    <option key={s} value={s}>
                      {STATUS_ITEM_DD_LABELS[s]}
                    </option>
                  ))}
                </select>
              </label>
              <label className="flex flex-col gap-1 text-sm">
                Responsável
                <input value={responsavel} onChange={(e) => setResponsavel(e.target.value)} maxLength={200} className={inputClass} />
              </label>
            </div>
            <label className="flex flex-col gap-1 text-sm">
              Observação
              <textarea value={observacao} onChange={(e) => setObservacao(e.target.value)} rows={2} maxLength={2000} className={inputClass} />
            </label>
            <button
              type="button"
              onClick={handleSalvar}
              disabled={isPending}
              className="w-fit rounded-full bg-ink px-5 py-2 text-sm font-medium text-white transition-transform duration-300 active:scale-[0.98] disabled:opacity-50 dark:bg-white dark:text-black"
            >
              {isPending ? "Salvando..." : "Salvar item"}
            </button>
          </div>
        ) : (
          (estado?.responsavel || estado?.observacao) && (
            <dl className="flex flex-col gap-1 text-sm">
              {estado?.responsavel && (
                <div>
                  <dt className="inline text-zinc-400">Responsável: </dt>
                  <dd className="inline text-ink dark:text-zinc-50">{estado.responsavel}</dd>
                </div>
              )}
              {estado?.observacao && <dd className="whitespace-pre-line text-zinc-600 dark:text-zinc-400">{estado.observacao}</dd>}
            </dl>
          )
        )}

        <div className="flex flex-col gap-2">
          <p className="text-xs font-medium text-zinc-500">Anexos</p>
          {arquivos.length === 0 && <p className="text-xs text-zinc-400">Nenhum arquivo anexado a este item.</p>}
          {arquivos.map((arquivo) => (
            <div key={arquivo.path} className="flex items-center justify-between gap-3 rounded-xl border border-zinc-100 px-3 py-2 dark:border-zinc-800">
              <span className="min-w-0 truncate text-sm text-ink dark:text-zinc-50">
                {arquivo.nome} <span className="text-xs text-zinc-400">· {formatBytes(arquivo.tamanho)}</span>
              </span>
              <span className="flex shrink-0 gap-3 text-xs">
                <button type="button" onClick={() => handleBaixar(arquivo.path, arquivo.nome)} className="underline">
                  Baixar
                </button>
                {podeEditar && (
                  <button type="button" disabled={isPending} onClick={() => handleRemover(arquivo.path)} className="text-zinc-500 underline hover:text-red-600">
                    Remover
                  </button>
                )}
              </span>
            </div>
          ))}
          {podeEditar && (
            <label className="w-fit cursor-pointer rounded-full border border-dashed border-zinc-300 px-4 py-1.5 text-xs font-medium text-zinc-700 hover:border-zinc-400 dark:border-zinc-700 dark:text-zinc-300">
              {progressoUpload !== null ? `Enviando... ${progressoUpload}%` : "+ Anexar arquivo"}
              <input type="file" className="hidden" disabled={progressoUpload !== null} onChange={handleArquivo} />
            </label>
          )}
        </div>

        {sugestoes.length > 0 && item.categoriaDocumento && (
          <div className="flex flex-col gap-1">
            <p className="text-xs font-medium text-zinc-500">
              Já enviados no intake ({CATEGORIA_DOCUMENTO_LABELS[item.categoriaDocumento]})
            </p>
            {sugestoes.map((doc) => (
              <button
                key={doc.path}
                type="button"
                onClick={() => handleBaixar(doc.path, doc.nome)}
                className="w-fit text-left text-sm underline"
              >
                {doc.nome}
              </button>
            ))}
          </div>
        )}

        {revisoes.length > 0 && (
          <div className="flex flex-col gap-2">
            <p className="text-xs font-medium text-zinc-500">Revisões profissionais</p>
            {revisoes.map((r) => (
              <div key={r.id} className="flex flex-col gap-1 text-sm">
                <span className="flex flex-wrap items-center gap-2">
                  <Badge variante={r.status === "revisado" ? "sucesso" : "atencao"}>{STATUS_REVISAO_DD_LABELS[r.status]}</Badge>
                  <span className="text-xs text-zinc-500">
                    {r.papel ? PAPEL_LABELS[r.papel] : "Profissional"}
                    {r.email ? ` (${r.email})` : ""} em {new Date(r.atualizadoEm).toLocaleDateString("pt-BR")}
                  </span>
                  {estado && validacaoDesatualizada(r.atualizadoEm, estado.atualizadoEm) && (
                    <Badge variante="atencao">Anterior à última atualização do item</Badge>
                  )}
                </span>
                {r.comentario && <p className="whitespace-pre-line text-zinc-600 dark:text-zinc-400">“{r.comentario}”</p>}
              </div>
            ))}
          </div>
        )}

        {meusConvites.map((convite) => (
          <RevisaoItemForm
            key={convite.id}
            processoId={processoId}
            itemId={item.id}
            colaboradorId={convite.id}
            papel={convite.papel}
            atual={revisoes.find((r) => r.colaboradorId === convite.id) ?? null}
          />
        ))}

        {erro && <p className="text-sm text-red-600" role="alert">{erro}</p>}
        {mensagem && !erro && <p className="text-sm text-zinc-500" role="status">{mensagem}</p>}
      </div>
    </details>
  );
}

function RevisaoItemForm({
  processoId,
  itemId,
  colaboradorId,
  papel,
  atual,
}: {
  processoId: string;
  itemId: string;
  colaboradorId: string;
  papel: PapelProfissional;
  atual: RevisaoDd | null;
}) {
  const router = useRouter();
  const [status, setStatus] = useState<StatusRevisaoDd>(atual?.status ?? "revisado");
  const [comentario, setComentario] = useState(atual?.comentario ?? "");
  const [erro, setErro] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  function handleSalvar() {
    setErro(null);
    startTransition(async () => {
      const resultado = await registrarRevisaoDd(processoId, colaboradorId, itemId, { status, comentario });
      if (!resultado.success) {
        setErro(resultado.error);
        return;
      }
      router.refresh();
    });
  }

  return (
    <div className="flex flex-col gap-2 rounded-xl border border-dashed border-zinc-200 p-3 dark:border-zinc-700">
      <p className="text-xs font-medium text-zinc-500">Sua revisão como {PAPEL_LABELS[papel].toLowerCase()}</p>
      <div className="flex flex-wrap gap-4">
        {STATUS_REVISAO_DD.map((opcao) => (
          <label key={opcao} className="flex items-center gap-2 text-sm">
            <input type="radio" checked={status === opcao} onChange={() => setStatus(opcao)} />
            {STATUS_REVISAO_DD_LABELS[opcao]}
          </label>
        ))}
      </div>
      <textarea
        value={comentario}
        onChange={(e) => setComentario(e.target.value)}
        rows={2}
        maxLength={2000}
        placeholder={status === "com_ressalva" ? "Descreva a ressalva" : "Comentário (opcional)"}
        className={inputClass}
      />
      {erro && <p className="text-sm text-red-600" role="alert">{erro}</p>}
      <button
        type="button"
        onClick={handleSalvar}
        disabled={isPending}
        className="w-fit rounded-full border border-zinc-300 px-4 py-1.5 text-sm font-medium text-ink disabled:opacity-50 dark:border-zinc-700 dark:text-zinc-50"
      >
        {isPending ? "Salvando..." : atual ? "Atualizar revisão" : "Registrar revisão"}
      </button>
    </div>
  );
}
