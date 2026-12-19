"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { useConfirm } from "@/components/confirm-dialog";
import type { TipoDocumento } from "@/lib/documentos/tipos";

interface Pendencia {
  label: string;
}

/**
 * Gera ou regenera um documento (RG-84 a RG-88). Regenerar substitui o texto
 * atual — inclusive edições — por isso pede confirmação.
 */
export function GerarDocumentoButton({
  processoId,
  tipo,
  jaExiste,
  variante = "primario",
}: {
  processoId: string;
  tipo: TipoDocumento;
  jaExiste: boolean;
  variante?: "primario" | "secundario";
}) {
  const router = useRouter();
  const { confirm, dialog } = useConfirm();
  const [gerando, setGerando] = useState(false);
  const [isPending, startTransition] = useTransition();
  const [erro, setErro] = useState<string | null>(null);
  const [pendencias, setPendencias] = useState<Pendencia[]>([]);
  const carregando = gerando || isPending;

  async function handleClick() {
    if (jaExiste) {
      const confirmado = await confirm({
        titulo: "Gerar o documento de novo?",
        mensagem: "O texto atual, incluindo as suas edições, será substituído pela nova versão.",
        confirmarLabel: "Gerar de novo",
      });
      if (!confirmado) return;
    }

    setErro(null);
    setPendencias([]);
    setGerando(true);

    try {
      const response = await fetch(`/api/processos/${processoId}/documentos/${tipo}`, { method: "POST" });
      const body = await response.json().catch(() => null);

      if (!response.ok) {
        setErro(body?.error ?? "Não foi possível gerar o documento. Tente novamente.");
        setPendencias(Array.isArray(body?.pendencias) ? body.pendencias : []);
        setGerando(false);
        return;
      }

      setGerando(false);
      startTransition(() => router.refresh());
    } catch {
      setErro("Falha de conexão. Tente novamente.");
      setGerando(false);
    }
  }

  const classe =
    variante === "primario"
      ? "rounded-full bg-ink px-5 py-2.5 text-sm font-medium text-white transition-transform duration-300 active:scale-[0.98] disabled:opacity-50 dark:bg-white dark:text-black"
      : "rounded-full border border-zinc-300 px-5 py-2.5 text-sm font-medium text-ink transition-colors hover:border-zinc-400 disabled:opacity-50 dark:border-zinc-700 dark:text-zinc-50";

  return (
    <div className="print:hidden flex flex-col gap-2">
      {dialog}
      <button type="button" onClick={handleClick} disabled={carregando} className={`w-fit ${classe}`}>
        {carregando
          ? tipo === "nda"
            ? "Montando..."
            : "Gerando, pode levar até um minuto..."
          : jaExiste
            ? "Gerar de novo"
            : "Gerar documento"}
      </button>
      {erro && (
        <div className="text-sm text-red-600" role="alert">
          <p>{erro}</p>
          {pendencias.length > 0 && (
            <ul className="mt-1 list-disc pl-5">
              {pendencias.map((p) => (
                <li key={p.label}>{p.label}</li>
              ))}
            </ul>
          )}
        </div>
      )}
    </div>
  );
}
