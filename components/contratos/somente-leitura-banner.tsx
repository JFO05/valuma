import { MENSAGEM_SEM_CONTRATO } from "@/lib/contratos/servidor";

/** Processo da equipe sem contrato vigente — legado ou contrato encerrado/vencido (RG-94/RG-95). */
export function SomenteLeituraBanner() {
  return (
    <p className="print:hidden rounded-2xl border border-amber-200 bg-amber-50 p-4 text-sm font-medium text-amber-900 dark:border-amber-900 dark:bg-amber-950 dark:text-amber-200">
      {MENSAGEM_SEM_CONTRATO}
    </p>
  );
}
