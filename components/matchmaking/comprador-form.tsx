"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { salvarComprador } from "@/app/(app)/compradores/actions";
import { PORTE_LABELS, PORTE_OPTIONS, SETOR_LABELS, SETOR_OPTIONS, UF_OPTIONS } from "@/lib/intake/schema-perfil";
import { OPERACAO_LABELS, OPERACOES, TIPO_COMPRADOR_LABELS, TIPOS_COMPRADOR, type TipoComprador } from "@/lib/matchmaking/schema";
import type { Comprador } from "@/lib/matchmaking/carregar";

export const inputClass =
  "rounded-xl border border-zinc-200 px-3 py-2 text-sm transition-colors focus:border-ink focus:outline-none dark:border-zinc-800 dark:bg-zinc-950 dark:focus:border-zinc-100";

export const botaoPrimario =
  "rounded-full bg-ink px-5 py-2 text-sm font-medium text-white transition-transform duration-300 active:scale-[0.98] disabled:opacity-50 dark:bg-white dark:text-black";

export const botaoSecundario =
  "rounded-full border border-zinc-200 px-4 py-2 text-sm font-medium text-zinc-700 transition-colors hover:border-zinc-400 disabled:opacity-50 dark:border-zinc-700 dark:text-zinc-300";

/** Grupo de opções marcáveis. Nada marcado = sem restrição. */
export function Chips<T extends string>({
  opcoes,
  labels,
  valor,
  onChange,
  disabled = false,
}: {
  opcoes: readonly T[];
  labels?: Record<T, string>;
  valor: T[];
  onChange: (v: T[]) => void;
  disabled?: boolean;
}) {
  return (
    <div className="flex flex-wrap gap-1.5">
      {opcoes.map((op) => {
        const marcado = valor.includes(op);
        return (
          <button
            key={op}
            type="button"
            disabled={disabled}
            aria-pressed={marcado}
            onClick={() => onChange(marcado ? valor.filter((v) => v !== op) : [...valor, op])}
            className={`rounded-full border px-2.5 py-1 text-xs transition-colors disabled:opacity-60 ${
              marcado
                ? "border-ink bg-ink text-white dark:border-zinc-100 dark:bg-zinc-100 dark:text-ink"
                : "border-zinc-200 text-zinc-600 hover:border-zinc-400 dark:border-zinc-700 dark:text-zinc-400"
            }`}
          >
            {labels ? labels[op] : op}
          </button>
        );
      })}
    </div>
  );
}

function numeroParaCampo(v: number | null): string {
  return v === null ? "" : String(v);
}

/** Cadastro e edição de comprador da carteira (RG-117). */
export function CompradorForm({
  contratoId,
  comprador,
  onConcluido,
}: {
  contratoId: string;
  comprador: Comprador | null;
  onConcluido: () => void;
}) {
  const router = useRouter();
  const [nome, setNome] = useState(comprador?.nome ?? "");
  const [tipo, setTipo] = useState<TipoComprador>(comprador?.tipo ?? "estrategico");
  const [contatoNome, setContatoNome] = useState(comprador?.contatoNome ?? "");
  const [contatoEmail, setContatoEmail] = useState(comprador?.contatoEmail ?? "");
  const [contatoTelefone, setContatoTelefone] = useState(comprador?.contatoTelefone ?? "");
  const [setores, setSetores] = useState(comprador?.setores ?? []);
  const [ufs, setUfs] = useState(comprador?.ufs ?? []);
  const [portes, setPortes] = useState(comprador?.portes ?? []);
  const [operacoes, setOperacoes] = useState(comprador?.operacoes ?? []);
  const [receitaMin, setReceitaMin] = useState(numeroParaCampo(comprador?.receitaMin ?? null));
  const [receitaMax, setReceitaMax] = useState(numeroParaCampo(comprador?.receitaMax ?? null));
  const [valorMin, setValorMin] = useState(numeroParaCampo(comprador?.valorMin ?? null));
  const [valorMax, setValorMax] = useState(numeroParaCampo(comprador?.valorMax ?? null));
  const [observacoes, setObservacoes] = useState(comprador?.observacoes ?? "");
  const [erro, setErro] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  function salvar() {
    setErro(null);
    startTransition(async () => {
      const resultado = await salvarComprador(contratoId, comprador?.id ?? null, {
        nome,
        tipo,
        contatoNome,
        contatoEmail,
        contatoTelefone,
        setores,
        ufs,
        portes,
        operacoes,
        receitaMin,
        receitaMax,
        valorMin,
        valorMax,
        observacoes,
      });
      if (!resultado.success) {
        setErro(resultado.error);
        return;
      }
      onConcluido();
      router.refresh();
    });
  }

  return (
    <div className="flex flex-col gap-4 rounded-2xl border border-zinc-200 bg-zinc-50/60 p-4 dark:border-zinc-800 dark:bg-zinc-950/40">
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <label className="flex flex-col gap-1 text-sm">
          Nome do comprador
          <input value={nome} onChange={(e) => setNome(e.target.value)} maxLength={160} className={inputClass} />
        </label>
        <label className="flex flex-col gap-1 text-sm">
          Tipo
          <select value={tipo} onChange={(e) => setTipo(e.target.value as TipoComprador)} className={inputClass}>
            {TIPOS_COMPRADOR.map((t) => (
              <option key={t} value={t}>
                {TIPO_COMPRADOR_LABELS[t]}
              </option>
            ))}
          </select>
        </label>
        <label className="flex flex-col gap-1 text-sm">
          Pessoa de contato
          <input value={contatoNome} onChange={(e) => setContatoNome(e.target.value)} maxLength={160} className={inputClass} />
        </label>
        <label className="flex flex-col gap-1 text-sm">
          E-mail do contato
          <input
            type="email"
            value={contatoEmail}
            onChange={(e) => setContatoEmail(e.target.value)}
            maxLength={254}
            className={inputClass}
          />
        </label>
        <label className="flex flex-col gap-1 text-sm">
          Telefone do contato
          <input
            value={contatoTelefone}
            onChange={(e) => setContatoTelefone(e.target.value)}
            maxLength={40}
            className={inputClass}
          />
        </label>
      </div>

      <div className="flex flex-col gap-3">
        <p className="text-sm font-medium text-ink dark:text-zinc-50">O que procura</p>
        <p className="-mt-2 text-xs text-zinc-500">Deixe em branco o que não for restrição para este comprador.</p>

        <div className="flex flex-col gap-1.5">
          <span className="text-xs font-medium text-zinc-600 dark:text-zinc-400">Setores</span>
          <Chips opcoes={SETOR_OPTIONS} labels={SETOR_LABELS} valor={setores as (typeof SETOR_OPTIONS)[number][]} onChange={setSetores} />
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <label className="flex flex-col gap-1 text-sm">
            Valor da empresa — mínimo (R$)
            <input type="number" min={0} value={valorMin} onChange={(e) => setValorMin(e.target.value)} className={inputClass} />
          </label>
          <label className="flex flex-col gap-1 text-sm">
            Valor da empresa — máximo (R$)
            <input type="number" min={0} value={valorMax} onChange={(e) => setValorMax(e.target.value)} className={inputClass} />
          </label>
          <label className="flex flex-col gap-1 text-sm">
            Receita bruta anual — mínima (R$)
            <input type="number" min={0} value={receitaMin} onChange={(e) => setReceitaMin(e.target.value)} className={inputClass} />
          </label>
          <label className="flex flex-col gap-1 text-sm">
            Receita bruta anual — máxima (R$)
            <input type="number" min={0} value={receitaMax} onChange={(e) => setReceitaMax(e.target.value)} className={inputClass} />
          </label>
        </div>

        <div className="flex flex-col gap-1.5">
          <span className="text-xs font-medium text-zinc-600 dark:text-zinc-400">UFs</span>
          <Chips opcoes={UF_OPTIONS} valor={ufs as (typeof UF_OPTIONS)[number][]} onChange={setUfs} />
        </div>

        <div className="flex flex-col gap-1.5">
          <span className="text-xs font-medium text-zinc-600 dark:text-zinc-400">Porte</span>
          <Chips opcoes={PORTE_OPTIONS} labels={PORTE_LABELS} valor={portes as (typeof PORTE_OPTIONS)[number][]} onChange={setPortes} />
        </div>

        <div className="flex flex-col gap-1.5">
          <span className="text-xs font-medium text-zinc-600 dark:text-zinc-400">Tipo de operação</span>
          <Chips opcoes={OPERACOES} labels={OPERACAO_LABELS} valor={operacoes as (typeof OPERACOES)[number][]} onChange={setOperacoes} />
        </div>
      </div>

      <label className="flex flex-col gap-1 text-sm">
        Observações
        <textarea
          value={observacoes}
          onChange={(e) => setObservacoes(e.target.value)}
          maxLength={2000}
          rows={3}
          className={inputClass}
        />
      </label>

      {erro && <p className="text-sm text-red-600 dark:text-red-400">{erro}</p>}

      <div className="flex flex-wrap gap-2">
        <button type="button" onClick={salvar} disabled={isPending} className={botaoPrimario}>
          {isPending ? "Salvando..." : comprador ? "Salvar alterações" : "Cadastrar comprador"}
        </button>
        <button type="button" onClick={onConcluido} disabled={isPending} className={botaoSecundario}>
          Cancelar
        </button>
      </div>
    </div>
  );
}
