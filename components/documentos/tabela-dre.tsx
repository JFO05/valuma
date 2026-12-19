import { formatBRL } from "@/lib/format";
import { CAMPOS_DRE } from "@/lib/intake/campos-financeiros";
import type { DreAnoFormValues } from "@/lib/intake/schema-financeiro";

function moeda(valor: number | undefined | null): string {
  return typeof valor === "number" && Number.isFinite(valor) ? formatBRL(valor) : "Não informado";
}

/** DRE por ano, mais recente primeiro — números sempre do intake, nunca da IA (RG-84). */
export function TabelaDre({ dre }: { dre: DreAnoFormValues[] }) {
  const anos = [...dre].sort((a, b) => b.ano - a.ano);

  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[480px] text-sm tabular-nums">
        <thead>
          <tr className="border-b border-zinc-100 text-left text-xs text-zinc-400 dark:border-zinc-800">
            <th className="py-2 pr-3 font-normal">DRE</th>
            {anos.map((ano) => (
              <th key={ano.ano} className="py-2 pr-3 text-right font-normal">
                {ano.ano}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {CAMPOS_DRE.map((campo) => (
            <tr key={campo.chave} className="border-b border-zinc-50 dark:border-zinc-800/60">
              <td className="py-1.5 pr-3 text-zinc-600 dark:text-zinc-400">{campo.label}</td>
              {anos.map((ano) => (
                <td key={ano.ano} className="py-1.5 pr-3 text-right text-ink dark:text-zinc-50">
                  {moeda(ano[campo.chave])}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
