import { Badge } from "@/components/ui/badge";
import {
  formatarData,
  SITUACAO_CONTRATO_LABELS,
  TIPO_CONTRATO_LABELS,
  type SituacaoContrato,
} from "@/lib/contratos/vigencia";
import { resumoUso } from "@/lib/contratos/uso";
import type { MeuContrato } from "@/lib/contratos/servidor";

/** Contrato do usuário no dashboard (RG-92 a RG-96): vigência, situação e uso de IA do mês. */
export function PainelContrato({
  contrato,
  situacao,
}: {
  contrato: MeuContrato | null;
  situacao: SituacaoContrato | null;
}) {
  if (!contrato || !situacao) {
    return (
      <div className="flex flex-col gap-1 rounded-2xl border border-amber-200 bg-amber-50 p-5 text-sm dark:border-amber-900 dark:bg-amber-950">
        <p className="font-medium text-amber-900 dark:text-amber-200">
          Seu acesso não está vinculado a um contrato ativo.
        </p>
        <p className="text-amber-900/80 dark:text-amber-200/80">
          Você continua vendo os processos que já existem, mas para criar novos e usar a análise com IA é preciso um contrato de serviço. Fale com o administrador do ValuM&amp;A.
        </p>
      </div>
    );
  }

  const uso = resumoUso(contrato.usoIaNoMes, contrato.limiteIaMensal);
  const vigente = situacao === "vigente";

  return (
    <div className="flex flex-col gap-3 rounded-2xl border border-zinc-900/5 bg-white p-5 dark:border-white/5 dark:bg-zinc-900">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <p className="text-xs text-zinc-400">Contrato</p>
          <p className="font-medium text-ink dark:text-zinc-50">{contrato.clienteNome}</p>
        </div>
        <Badge variante={vigente ? "sucesso" : "atencao"}>{SITUACAO_CONTRATO_LABELS[situacao]}</Badge>
      </div>
      <p className="text-xs text-zinc-500">
        {TIPO_CONTRATO_LABELS[contrato.tipo]} · vigência de {formatarData(contrato.inicio)} a {formatarData(contrato.fim)}
      </p>
      {vigente ? (
        <div className="flex flex-col gap-1">
          <div className="flex justify-between text-xs text-zinc-500">
            <span>Uso da IA neste mês</span>
            <span className="tabular-nums">
              {uso.usado} de {uso.limite}
            </span>
          </div>
          <div className="h-1.5 w-full overflow-hidden rounded-full bg-zinc-100 dark:bg-zinc-800">
            <div
              className={`h-full rounded-full ${uso.atingido ? "bg-amber-500" : "bg-ink dark:bg-accent"}`}
              style={{ width: `${uso.percentual}%` }}
            />
          </div>
          {uso.atingido && (
            <p className="text-xs text-amber-700 dark:text-amber-400">
              Limite do mês atingido — a IA volta a ficar disponível no início do próximo mês.
            </p>
          )}
        </div>
      ) : (
        <p className="text-sm text-amber-700 dark:text-amber-400">
          Contrato fora de vigência: os processos ficam disponíveis somente para leitura.
        </p>
      )}
    </div>
  );
}
