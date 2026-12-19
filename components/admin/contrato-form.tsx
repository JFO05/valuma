"use client";

import { useState, useTransition, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { atualizarContrato, criarContrato } from "@/app/(app)/admin/actions";
import {
  STATUS_CONTRATO,
  STATUS_CONTRATO_LABELS,
  TIPO_CONTRATO_LABELS,
  TIPOS_CONTRATO,
  type StatusContrato,
  type TipoContrato,
} from "@/lib/contratos/vigencia";
import type { ContratoAdmin } from "@/lib/contratos/admin";

const inputClass =
  "rounded-xl border border-zinc-200 px-3.5 py-2.5 text-sm transition-colors focus:border-ink focus:outline-none dark:border-zinc-800 dark:bg-zinc-950 dark:focus:border-zinc-100";

/** Criar ou editar um contrato (RG-97). Sem `contrato` = criação. */
export function ContratoForm({ contrato }: { contrato?: ContratoAdmin }) {
  const router = useRouter();
  const [clienteNome, setClienteNome] = useState(contrato?.clienteNome ?? "");
  const [tipo, setTipo] = useState<TipoContrato>(contrato?.tipo ?? "empresa");
  const [inicio, setInicio] = useState(contrato?.inicio ?? "");
  const [fim, setFim] = useState(contrato?.fim ?? "");
  const [status, setStatus] = useState<StatusContrato>(contrato?.status ?? "ativo");
  const [limite, setLimite] = useState(String(contrato?.limiteIaMensal ?? 100));
  const [observacoes, setObservacoes] = useState(contrato?.observacoes ?? "");
  const [erro, setErro] = useState<string | null>(null);
  const [salvo, setSalvo] = useState(false);
  const [isPending, startTransition] = useTransition();

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setErro(null);
    setSalvo(false);

    const dados = {
      clienteNome,
      tipo,
      inicio,
      fim,
      status,
      limiteIaMensal: Number(limite),
      observacoes,
    };

    startTransition(async () => {
      if (contrato) {
        const resultado = await atualizarContrato(contrato.id, dados);
        if (!resultado.success) {
          setErro(resultado.error);
          return;
        }
        setSalvo(true);
        router.refresh();
        return;
      }

      const resultado = await criarContrato(dados);
      if (!resultado.success || !resultado.data) {
        setErro(resultado.success ? "Não foi possível criar o contrato." : resultado.error);
        return;
      }
      router.push(`/admin/contratos/${resultado.data.id}`);
    });
  }

  return (
    <form onSubmit={handleSubmit} className="flex flex-col gap-4">
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <label className="flex flex-col gap-1 text-sm sm:col-span-2">
          Cliente
          <input required value={clienteNome} onChange={(e) => setClienteNome(e.target.value)} className={inputClass} />
        </label>
        <label className="flex flex-col gap-1 text-sm">
          Tipo
          <select value={tipo} onChange={(e) => setTipo(e.target.value as TipoContrato)} className={inputClass}>
            {TIPOS_CONTRATO.map((t) => (
              <option key={t} value={t}>
                {TIPO_CONTRATO_LABELS[t]}
              </option>
            ))}
          </select>
        </label>
        <label className="flex flex-col gap-1 text-sm">
          Status
          <select value={status} onChange={(e) => setStatus(e.target.value as StatusContrato)} className={inputClass}>
            {STATUS_CONTRATO.map((s) => (
              <option key={s} value={s}>
                {STATUS_CONTRATO_LABELS[s]}
              </option>
            ))}
          </select>
        </label>
        <label className="flex flex-col gap-1 text-sm">
          Início da vigência
          <input type="date" required value={inicio} onChange={(e) => setInicio(e.target.value)} className={inputClass} />
        </label>
        <label className="flex flex-col gap-1 text-sm">
          Fim da vigência
          <input type="date" required value={fim} onChange={(e) => setFim(e.target.value)} className={inputClass} />
        </label>
        <label className="flex flex-col gap-1 text-sm">
          Limite mensal de uso da IA
          <input
            type="number"
            min={0}
            step={1}
            required
            value={limite}
            onChange={(e) => setLimite(e.target.value)}
            className={inputClass}
          />
          <span className="text-xs text-zinc-500">
            Soma de gerações de resultado, Teaser, IM e mensagens do assistente no mês.
          </span>
        </label>
        <label className="flex flex-col gap-1 text-sm sm:col-span-2">
          Observações (internas)
          <textarea
            value={observacoes}
            onChange={(e) => setObservacoes(e.target.value)}
            rows={3}
            className={inputClass}
          />
        </label>
      </div>

      {erro && <p className="text-sm text-red-600" role="alert">{erro}</p>}
      {salvo && !erro && <p className="text-sm text-zinc-600 dark:text-zinc-300" role="status">Contrato salvo.</p>}

      <button
        type="submit"
        disabled={isPending}
        className="w-fit rounded-full bg-ink px-6 py-2.5 text-sm font-medium text-white transition-transform duration-300 active:scale-[0.98] disabled:opacity-50 dark:bg-white dark:text-black"
      >
        {isPending ? "Salvando..." : contrato ? "Salvar contrato" : "Criar contrato"}
      </button>
    </form>
  );
}
