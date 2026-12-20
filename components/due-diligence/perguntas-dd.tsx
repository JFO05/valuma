"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Badge } from "@/components/ui/badge";
import { fazerPerguntaDd, responderPerguntaDd } from "@/app/(app)/processos/[processoId]/due-diligence-actions";
import {
  AUTOR_PAPEL_DD_LABELS,
  FILTROS_PERGUNTAS,
  filtrarPerguntas,
  ordenarPerguntas,
  perguntaAberta,
  type FiltroPerguntas,
} from "@/lib/due-diligence/schema";
import { PAPEL_LABELS, type PapelProfissional } from "@/lib/colaboracao/schema";
import type { PerguntaDd } from "@/lib/due-diligence/carregar";

const inputClass =
  "rounded-xl border border-zinc-200 px-3 py-2 text-sm transition-colors focus:border-ink focus:outline-none dark:border-zinc-800 dark:bg-zinc-950 dark:focus:border-zinc-100";

const FILTRO_LABELS: Record<FiltroPerguntas, string> = {
  todas: "Todas",
  abertas: "Abertas",
  respondidas: "Respondidas",
};

function dataHora(iso: string) {
  return new Date(iso).toLocaleString("pt-BR", { dateStyle: "short", timeStyle: "short" });
}

/** Perguntas e respostas da DD (RG-108): equipe e profissional perguntam; só a equipe com contrato responde. */
export function PerguntasDd({
  processoId,
  perguntas,
  itens,
  podeEditar,
  meusConvites,
}: {
  processoId: string;
  perguntas: PerguntaDd[];
  itens: { id: string; titulo: string }[];
  podeEditar: boolean;
  meusConvites: { id: string; papel: PapelProfissional }[];
}) {
  const [filtro, setFiltro] = useState<FiltroPerguntas>("abertas");
  const tituloItem = new Map(itens.map((i) => [i.id, i.titulo]));
  const visiveis = ordenarPerguntas(filtrarPerguntas(perguntas, filtro));
  const podePerguntar = podeEditar || meusConvites.length > 0;

  return (
    <div className="flex flex-col gap-4">
      {podePerguntar && (
        <NovaPergunta processoId={processoId} itens={itens} podeEditar={podeEditar} meusConvites={meusConvites} />
      )}

      <div className="flex flex-wrap gap-2" role="tablist" aria-label="Filtrar perguntas">
        {FILTROS_PERGUNTAS.map((f) => {
          const total = filtrarPerguntas(perguntas, f).length;
          return (
            <button
              key={f}
              type="button"
              role="tab"
              aria-selected={filtro === f}
              onClick={() => setFiltro(f)}
              className={`rounded-full px-3 py-1 text-xs font-medium transition-colors ${
                filtro === f
                  ? "bg-ink text-white dark:bg-white dark:text-black"
                  : "border border-zinc-200 text-zinc-600 hover:border-zinc-400 dark:border-zinc-700 dark:text-zinc-300"
              }`}
            >
              {FILTRO_LABELS[f]} ({total})
            </button>
          );
        })}
      </div>

      {visiveis.length === 0 ? (
        <p className="text-sm text-zinc-500">
          {filtro === "abertas" ? "Nenhuma pergunta aberta." : "Nenhuma pergunta por aqui ainda."}
        </p>
      ) : (
        <ul className="flex flex-col gap-3">
          {visiveis.map((p) => (
            <PerguntaItem
              key={p.id}
              processoId={processoId}
              pergunta={p}
              tituloItem={p.itemId ? tituloItem.get(p.itemId) ?? null : null}
              podeResponder={podeEditar}
            />
          ))}
        </ul>
      )}
    </div>
  );
}

function NovaPergunta({
  processoId,
  itens,
  podeEditar,
  meusConvites,
}: {
  processoId: string;
  itens: { id: string; titulo: string }[];
  podeEditar: boolean;
  meusConvites: { id: string; papel: PapelProfissional }[];
}) {
  const router = useRouter();
  // Quem é da equipe pergunta como equipe; o profissional, pelo próprio convite.
  const opcoesAutor = [
    ...(podeEditar ? [{ valor: "", label: "Equipe" }] : []),
    ...meusConvites.map((c) => ({ valor: c.id, label: PAPEL_LABELS[c.papel] })),
  ];
  const [autor, setAutor] = useState(opcoesAutor[0]?.valor ?? "");
  const [pergunta, setPergunta] = useState("");
  const [itemId, setItemId] = useState("");
  const [erro, setErro] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  function handleEnviar() {
    setErro(null);
    startTransition(async () => {
      const resultado = await fazerPerguntaDd(processoId, { pergunta, itemId: itemId || null }, autor || null);
      if (!resultado.success) {
        setErro(resultado.error);
        return;
      }
      setPergunta("");
      setItemId("");
      router.refresh();
    });
  }

  return (
    <div className="flex flex-col gap-2 rounded-xl border border-dashed border-zinc-200 p-4 dark:border-zinc-700">
      <label className="flex flex-col gap-1 text-sm">
        Nova pergunta
        <textarea
          value={pergunta}
          onChange={(e) => setPergunta(e.target.value)}
          rows={2}
          maxLength={2000}
          placeholder="Ex.: Existe algum processo trabalhista em andamento?"
          className={inputClass}
        />
      </label>
      <div className="flex flex-wrap items-end gap-3">
        <label className="flex min-w-0 flex-1 flex-col gap-1 text-sm">
          Sobre o item (opcional)
          <select value={itemId} onChange={(e) => setItemId(e.target.value)} className={inputClass}>
            <option value="">Pergunta geral</option>
            {itens.map((i) => (
              <option key={i.id} value={i.id}>
                {i.titulo}
              </option>
            ))}
          </select>
        </label>
        {opcoesAutor.length > 1 && (
          <label className="flex flex-col gap-1 text-sm">
            Perguntar como
            <select value={autor} onChange={(e) => setAutor(e.target.value)} className={inputClass}>
              {opcoesAutor.map((o) => (
                <option key={o.valor || "equipe"} value={o.valor}>
                  {o.label}
                </option>
              ))}
            </select>
          </label>
        )}
        <button
          type="button"
          onClick={handleEnviar}
          disabled={isPending || pergunta.trim().length === 0}
          className="rounded-full bg-ink px-5 py-2 text-sm font-medium text-white transition-transform duration-300 active:scale-[0.98] disabled:opacity-50 dark:bg-white dark:text-black"
        >
          {isPending ? "Enviando..." : "Perguntar"}
        </button>
      </div>
      {erro && <p className="text-sm text-red-600" role="alert">{erro}</p>}
    </div>
  );
}

function PerguntaItem({
  processoId,
  pergunta,
  tituloItem,
  podeResponder,
}: {
  processoId: string;
  pergunta: PerguntaDd;
  tituloItem: string | null;
  podeResponder: boolean;
}) {
  const router = useRouter();
  const aberta = perguntaAberta(pergunta);
  const [editando, setEditando] = useState(false);
  const [resposta, setResposta] = useState(pergunta.resposta ?? "");
  const [erro, setErro] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  function handleResponder() {
    setErro(null);
    startTransition(async () => {
      const resultado = await responderPerguntaDd(processoId, pergunta.id, { resposta });
      if (!resultado.success) {
        setErro(resultado.error);
        return;
      }
      setEditando(false);
      router.refresh();
    });
  }

  const mostrarFormulario = podeResponder && (aberta || editando);

  return (
    <li className="flex flex-col gap-2 rounded-xl border border-zinc-100 p-4 dark:border-zinc-800">
      <div className="flex flex-wrap items-center gap-2">
        <Badge variante={aberta ? "atencao" : "sucesso"}>{aberta ? "Aberta" : "Respondida"}</Badge>
        {pergunta.itemId && (
          <a href={`#item-${pergunta.itemId}`} className="text-xs text-zinc-500 underline">
            {tituloItem ?? "Item do checklist"}
          </a>
        )}
      </div>
      <p className="whitespace-pre-line text-sm font-medium text-ink dark:text-zinc-50">{pergunta.pergunta}</p>
      <p className="text-xs text-zinc-500">
        {AUTOR_PAPEL_DD_LABELS[pergunta.autorPapel]}
        {pergunta.autorEmail ? ` (${pergunta.autorEmail})` : ""} em {dataHora(pergunta.criadoEm)}
      </p>

      {!aberta && !editando && (
        <div className="flex flex-col gap-1 border-l-2 border-zinc-200 pl-3 dark:border-zinc-700">
          <p className="whitespace-pre-line text-sm text-zinc-700 dark:text-zinc-300">{pergunta.resposta}</p>
          <p className="text-xs text-zinc-500">
            Respondida{pergunta.respondidaPorEmail ? ` por ${pergunta.respondidaPorEmail}` : ""}
            {pergunta.respondidaEm ? ` em ${dataHora(pergunta.respondidaEm)}` : ""}
          </p>
          {podeResponder && (
            <button type="button" onClick={() => setEditando(true)} className="w-fit text-xs underline">
              Corrigir resposta
            </button>
          )}
        </div>
      )}

      {mostrarFormulario && (
        <div className="flex flex-col gap-2">
          <textarea
            value={resposta}
            onChange={(e) => setResposta(e.target.value)}
            rows={2}
            maxLength={4000}
            placeholder="Escreva a resposta"
            className={inputClass}
          />
          <div className="flex gap-3">
            <button
              type="button"
              onClick={handleResponder}
              disabled={isPending || resposta.trim().length === 0}
              className="w-fit rounded-full border border-zinc-300 px-4 py-1.5 text-sm font-medium text-ink disabled:opacity-50 dark:border-zinc-700 dark:text-zinc-50"
            >
              {isPending ? "Salvando..." : aberta ? "Responder" : "Salvar correção"}
            </button>
            {editando && (
              <button
                type="button"
                onClick={() => {
                  setEditando(false);
                  setResposta(pergunta.resposta ?? "");
                }}
                className="text-sm text-zinc-500 underline"
              >
                Cancelar
              </button>
            )}
          </div>
        </div>
      )}
      {erro && <p className="text-sm text-red-600" role="alert">{erro}</p>}
    </li>
  );
}
