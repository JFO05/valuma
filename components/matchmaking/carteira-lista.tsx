"use client";

import { useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { alterarAtivoComprador } from "@/app/(app)/compradores/actions";
import { SETOR_LABELS, SETOR_OPTIONS } from "@/lib/intake/schema-perfil";
import { TIPO_COMPRADOR_LABELS, TIPOS_COMPRADOR, type FiltroAtivos, type TipoComprador } from "@/lib/matchmaking/schema";
import { descreverPreferencias } from "@/lib/matchmaking/score";
import type { Comprador } from "@/lib/matchmaking/carregar";
import { Badge } from "@/components/ui/badge";
import { CompradorForm, botaoPrimario, botaoSecundario, inputClass } from "@/components/matchmaking/comprador-form";

/** Carteira de compradores do contrato (RG-117): filtros, cadastro, edição e desativação. */
export function CarteiraLista({
  contratoId,
  compradores,
  podeEditar,
}: {
  contratoId: string;
  compradores: Comprador[];
  podeEditar: boolean;
}) {
  const router = useRouter();
  const [busca, setBusca] = useState("");
  const [setor, setSetor] = useState("");
  const [tipo, setTipo] = useState<"" | TipoComprador>("");
  const [filtroAtivos, setFiltroAtivos] = useState<FiltroAtivos>("ativos");
  const [editando, setEditando] = useState<string | "novo" | null>(null);
  const [erro, setErro] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  const filtrados = useMemo(() => {
    const termo = busca.trim().toLowerCase();
    return compradores.filter((c) => {
      if (filtroAtivos === "ativos" && !c.ativo) return false;
      if (filtroAtivos === "inativos" && c.ativo) return false;
      if (tipo && c.tipo !== tipo) return false;
      // Comprador sem restrição de setor aparece em qualquer filtro de setor.
      if (setor && c.setores.length > 0 && !c.setores.includes(setor)) return false;
      if (termo && !`${c.nome} ${c.contatoNome} ${c.contatoEmail}`.toLowerCase().includes(termo)) return false;
      return true;
    });
  }, [compradores, busca, setor, tipo, filtroAtivos]);

  function alternarAtivo(c: Comprador) {
    setErro(null);
    startTransition(async () => {
      const resultado = await alterarAtivoComprador(contratoId, c.id, !c.ativo);
      if (!resultado.success) {
        setErro(resultado.error);
        return;
      }
      router.refresh();
    });
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-end gap-2">
        <label className="flex min-w-[180px] flex-1 flex-col gap-1 text-xs text-zinc-500">
          Buscar
          <input
            value={busca}
            onChange={(e) => setBusca(e.target.value)}
            placeholder="Nome ou contato"
            className={inputClass}
          />
        </label>
        <label className="flex flex-col gap-1 text-xs text-zinc-500">
          Setor
          <select value={setor} onChange={(e) => setSetor(e.target.value)} className={inputClass}>
            <option value="">Todos</option>
            {SETOR_OPTIONS.map((s) => (
              <option key={s} value={s}>
                {SETOR_LABELS[s]}
              </option>
            ))}
          </select>
        </label>
        <label className="flex flex-col gap-1 text-xs text-zinc-500">
          Tipo
          <select value={tipo} onChange={(e) => setTipo(e.target.value as "" | TipoComprador)} className={inputClass}>
            <option value="">Todos</option>
            {TIPOS_COMPRADOR.map((t) => (
              <option key={t} value={t}>
                {TIPO_COMPRADOR_LABELS[t]}
              </option>
            ))}
          </select>
        </label>
        <label className="flex flex-col gap-1 text-xs text-zinc-500">
          Situação
          <select
            value={filtroAtivos}
            onChange={(e) => setFiltroAtivos(e.target.value as FiltroAtivos)}
            className={inputClass}
          >
            <option value="ativos">Ativos</option>
            <option value="inativos">Inativos</option>
            <option value="todos">Todos</option>
          </select>
        </label>
      </div>

      {podeEditar && editando !== "novo" && (
        <button type="button" onClick={() => setEditando("novo")} className={`${botaoPrimario} w-fit`}>
          Novo comprador
        </button>
      )}
      {podeEditar && editando === "novo" && (
        <CompradorForm contratoId={contratoId} comprador={null} onConcluido={() => setEditando(null)} />
      )}

      {erro && <p className="text-sm text-red-600 dark:text-red-400">{erro}</p>}

      {filtrados.length === 0 ? (
        <p className="rounded-2xl border border-dashed border-zinc-300 p-6 text-center text-sm text-zinc-500 dark:border-zinc-700">
          {compradores.length === 0
            ? "Nenhum comprador cadastrado ainda. Cadastre os investidores e empresas com quem o escritório se relaciona."
            : "Nenhum comprador com esses filtros."}
        </p>
      ) : (
        <ul className="flex flex-col gap-3">
          {filtrados.map((c) =>
            editando === c.id ? (
              <li key={c.id}>
                <CompradorForm contratoId={contratoId} comprador={c} onConcluido={() => setEditando(null)} />
              </li>
            ) : (
              <li
                key={c.id}
                className="flex flex-col gap-2 rounded-2xl border border-zinc-900/5 bg-white p-4 dark:border-white/5 dark:bg-zinc-900"
              >
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-medium text-ink dark:text-zinc-50">{c.nome}</span>
                  <Badge>{TIPO_COMPRADOR_LABELS[c.tipo]}</Badge>
                  {!c.ativo && <Badge variante="atencao">Inativo</Badge>}
                </div>
                {(c.contatoNome || c.contatoEmail || c.contatoTelefone) && (
                  <p className="text-xs text-zinc-500">
                    {[c.contatoNome, c.contatoEmail, c.contatoTelefone].filter(Boolean).join(" · ")}
                  </p>
                )}
                <ul className="flex flex-col gap-0.5 text-xs text-zinc-600 dark:text-zinc-400">
                  {descreverPreferencias(c).map((linha) => (
                    <li key={linha}>{linha}</li>
                  ))}
                  {descreverPreferencias(c).length === 0 && <li>Sem restrições definidas.</li>}
                </ul>
                {c.observacoes && <p className="whitespace-pre-line text-xs text-zinc-500">{c.observacoes}</p>}
                {podeEditar && (
                  <div className="flex flex-wrap gap-2 pt-1">
                    <button type="button" onClick={() => setEditando(c.id)} className={botaoSecundario}>
                      Editar
                    </button>
                    <button type="button" onClick={() => alternarAtivo(c)} disabled={isPending} className={botaoSecundario}>
                      {c.ativo ? "Desativar" : "Reativar"}
                    </button>
                  </div>
                )}
              </li>
            ),
          )}
        </ul>
      )}
    </div>
  );
}
