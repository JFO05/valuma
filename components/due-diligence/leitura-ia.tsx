"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Badge } from "@/components/ui/badge";
import { baixarArquivo } from "@/lib/intake/baixar-arquivo";
import { CATEGORIA_DOCUMENTO_LABELS, formatBytes } from "@/lib/intake/schema-documentos";
import { motivoNaoLegivel, type ArquivoLegivel, type SeveridadeRisco } from "@/lib/due-diligence/leitura";
import type { LeituraDd } from "@/lib/due-diligence/carregar";

const VARIANTE_RISCO: Record<SeveridadeRisco, "erro" | "atencao" | "neutro"> = {
  alta: "erro",
  media: "atencao",
  baixa: "neutro",
};
const RISCO_LABELS: Record<SeveridadeRisco, string> = { alta: "Alta", media: "Média", baixa: "Baixa" };

/**
 * Leitura de documentos pela IA (RG-109 a RG-111). O resultado é sempre
 * rotulado como "lido pela IA" e nunca alimenta cálculos ou documentos.
 */
export function LeituraDocumentos({
  processoId,
  arquivos,
  leituras,
  podeAnalisar,
  titulosItens,
}: {
  processoId: string;
  arquivos: ArquivoLegivel[];
  leituras: Record<string, LeituraDd>;
  podeAnalisar: boolean;
  titulosItens: Record<string, string>;
}) {
  if (arquivos.length === 0) {
    return <p className="text-sm text-zinc-500">Nenhum documento anexado ao processo ainda.</p>;
  }
  return (
    <ul className="flex flex-col gap-3">
      {arquivos.map((arquivo) => (
        <ArquivoComLeitura
          key={arquivo.path}
          processoId={processoId}
          arquivo={arquivo}
          leitura={leituras[arquivo.path] ?? null}
          podeAnalisar={podeAnalisar}
          origem={
            arquivo.origem === "dd" && arquivo.itemId
              ? `Due diligence · ${titulosItens[arquivo.itemId] ?? "item"}`
              : `Intake · ${arquivo.categoria ? CATEGORIA_DOCUMENTO_LABELS[arquivo.categoria] : "sem categoria"}`
          }
        />
      ))}
    </ul>
  );
}

function ArquivoComLeitura({
  processoId,
  arquivo,
  leitura,
  podeAnalisar,
  origem,
}: {
  processoId: string;
  arquivo: ArquivoLegivel;
  leitura: LeituraDd | null;
  podeAnalisar: boolean;
  origem: string;
}) {
  const router = useRouter();
  const [lendo, setLendo] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  const naoLegivel = motivoNaoLegivel(arquivo);

  async function handleAnalisar() {
    setErro(null);
    setLendo(true);
    try {
      const resposta = await fetch(`/api/processos/${processoId}/due-diligence/analisar`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ path: arquivo.path }),
      });
      const corpo = (await resposta.json().catch(() => ({}))) as { error?: string };
      if (!resposta.ok) {
        setErro(corpo.error ?? "Não foi possível ler o documento.");
        return;
      }
      router.refresh();
    } catch {
      setErro("Falha de conexão. Tente novamente.");
    } finally {
      setLendo(false);
    }
  }

  async function handleBaixar() {
    setErro(null);
    const falha = await baixarArquivo(arquivo.path, arquivo.nome);
    if (falha) setErro(falha);
  }

  return (
    <li className="flex flex-col gap-3 rounded-xl border border-zinc-100 p-4 dark:border-zinc-800">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <button type="button" onClick={handleBaixar} className="truncate text-left text-sm font-medium text-ink underline dark:text-zinc-50">
            {arquivo.nome}
          </button>
          <p className="text-xs text-zinc-500">
            {origem} · {formatBytes(arquivo.tamanho)}
          </p>
        </div>
        {naoLegivel ? (
          <span className="text-xs text-zinc-400">{naoLegivel}</span>
        ) : (
          podeAnalisar && (
            <button
              type="button"
              onClick={handleAnalisar}
              disabled={lendo}
              className="shrink-0 rounded-full border border-zinc-300 px-4 py-1.5 text-xs font-medium text-ink transition-colors hover:border-zinc-400 disabled:opacity-50 dark:border-zinc-700 dark:text-zinc-50"
            >
              {lendo ? "Lendo... (pode levar até 1 min)" : leitura ? "Ler novamente" : "Analisar com IA"}
            </button>
          )
        )}
      </div>

      {erro && <p className="text-sm text-red-600" role="alert">{erro}</p>}

      {leitura && <ResultadoLeituraView leitura={leitura} />}
    </li>
  );
}

function ResultadoLeituraView({ leitura }: { leitura: LeituraDd }) {
  const { resultado } = leitura;
  return (
    <details className="group rounded-xl bg-zinc-50 p-3 dark:bg-zinc-950" open>
      <summary className="flex cursor-pointer list-none flex-wrap items-center gap-2 marker:content-none">
        <span className="text-zinc-400 transition-transform group-open:rotate-90">›</span>
        <Badge variante="destaque">Lido pela IA — confira no documento</Badge>
        <span className="text-xs text-zinc-500">
          {resultado.tipoDocumento} · {new Date(leitura.criadoEm).toLocaleString("pt-BR", { dateStyle: "short", timeStyle: "short" })}
        </span>
      </summary>

      <div className="mt-3 flex flex-col gap-3 text-sm">
        <p className="whitespace-pre-line text-zinc-700 dark:text-zinc-300">{resultado.resumo}</p>

        {resultado.divergencias.length > 0 ? (
          <div className="flex flex-col gap-1">
            <p className="text-xs font-medium text-zinc-500">Divergências com os dados informados</p>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[480px] text-left text-xs">
                <thead className="text-zinc-500">
                  <tr>
                    <th className="py-1 pr-3 font-normal">Campo</th>
                    <th className="py-1 pr-3 font-normal">No documento</th>
                    <th className="py-1 pr-3 font-normal">Informado</th>
                    <th className="py-1 font-normal">Observação</th>
                  </tr>
                </thead>
                <tbody>
                  {resultado.divergencias.map((d, i) => (
                    <tr key={i} className="border-t border-zinc-200 align-top dark:border-zinc-800">
                      <td className="py-1.5 pr-3 text-ink dark:text-zinc-50">{d.campo}</td>
                      <td className="py-1.5 pr-3">{d.valorNoDocumento}</td>
                      <td className="py-1.5 pr-3">{d.valorInformado}</td>
                      <td className="py-1.5 text-zinc-600 dark:text-zinc-400">{d.observacao}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        ) : (
          <p className="text-xs text-zinc-500">Nenhuma divergência apontada com os dados informados.</p>
        )}

        {resultado.pontosDeRisco.length > 0 && (
          <div className="flex flex-col gap-1.5">
            <p className="text-xs font-medium text-zinc-500">Pontos de risco no documento</p>
            {resultado.pontosDeRisco.map((r, i) => (
              <div key={i} className="flex flex-col gap-0.5">
                <span className="flex flex-wrap items-center gap-2">
                  <Badge variante={VARIANTE_RISCO[r.severidade]}>{RISCO_LABELS[r.severidade]}</Badge>
                  <span className="font-medium text-ink dark:text-zinc-50">{r.titulo}</span>
                </span>
                <p className="text-zinc-600 dark:text-zinc-400">{r.descricao}</p>
              </div>
            ))}
          </div>
        )}

        {resultado.limitacoes.length > 0 && (
          <div className="flex flex-col gap-1">
            <p className="text-xs font-medium text-zinc-500">Limitações da leitura</p>
            <ul className="list-disc pl-5 text-xs text-zinc-600 dark:text-zinc-400">
              {resultado.limitacoes.map((l, i) => (
                <li key={i}>{l}</li>
              ))}
            </ul>
          </div>
        )}

        <p className="text-xs text-zinc-400">
          Os valores lidos pela IA não alteram o valuation, o Índice de Prontidão nem os documentos de venda.
        </p>
      </div>
    </details>
  );
}
