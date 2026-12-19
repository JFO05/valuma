import { notFound, redirect } from "next/navigation";
import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { souAdmin } from "@/lib/contratos/servidor";
import { listarContratos } from "@/lib/contratos/admin";
import { resumoUso } from "@/lib/contratos/uso";
import {
  formatarData,
  hojeEmSaoPaulo,
  SITUACAO_CONTRATO_LABELS,
  situacaoContrato,
  TIPO_CONTRATO_LABELS,
} from "@/lib/contratos/vigencia";
import { Badge } from "@/components/ui/badge";
import { ContratoForm } from "@/components/admin/contrato-form";
import { SolicitacoesLista } from "@/components/admin/solicitacoes-lista";
import { listarSolicitacoes } from "@/lib/comercial/admin";

/** Área de administração: contratos de serviço e uso (RG-97). */
export default async function AdminPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");
  if (!(await souAdmin(supabase))) notFound();

  const [contratos, solicitacoes] = await Promise.all([listarContratos(supabase), listarSolicitacoes(supabase)]);
  const hoje = hojeEmSaoPaulo();
  const novas = solicitacoes.filter((s) => s.status === "nova").length;

  return (
    <div className="mx-auto flex w-full max-w-3xl flex-1 flex-col gap-8 p-6 sm:p-8">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight text-ink dark:text-zinc-50">Administração</h1>
        <p className="mt-1 text-sm text-zinc-500">Solicitações de proposta, contratos de serviço, membros e uso da IA.</p>
      </div>

      <section className="flex flex-col gap-3 rounded-2xl border border-zinc-900/5 bg-white p-6 dark:border-white/5 dark:bg-zinc-900">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-lg font-semibold text-ink dark:text-zinc-50">Solicitações de proposta</h2>
          {novas > 0 && <Badge variante="destaque">{novas} nova(s)</Badge>}
        </div>
        <SolicitacoesLista solicitacoes={solicitacoes} />
      </section>

      <section className="flex flex-col gap-3">
        <h2 className="text-lg font-semibold text-ink dark:text-zinc-50">Contratos</h2>
        {contratos.length === 0 ? (
          <p className="text-sm text-zinc-500">Nenhum contrato cadastrado ainda.</p>
        ) : (
          <ul className="flex flex-col gap-2">
            {contratos.map((contrato) => {
              const situacao = situacaoContrato(contrato, hoje);
              const uso = resumoUso(contrato.usoIaNoMes, contrato.limiteIaMensal);
              return (
                <li key={contrato.id}>
                  <Link
                    href={`/admin/contratos/${contrato.id}`}
                    className="flex flex-col gap-2 rounded-2xl border border-zinc-900/5 bg-white p-5 transition-all hover:-translate-y-0.5 hover:shadow-premium dark:border-white/5 dark:bg-zinc-900"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <p className="font-medium text-ink dark:text-zinc-50">{contrato.clienteNome}</p>
                      <Badge variante={situacao === "vigente" ? "sucesso" : "atencao"}>
                        {SITUACAO_CONTRATO_LABELS[situacao]}
                      </Badge>
                    </div>
                    <p className="text-xs text-zinc-500">
                      {TIPO_CONTRATO_LABELS[contrato.tipo]} · {formatarData(contrato.inicio)} a {formatarData(contrato.fim)} ·{" "}
                      {contrato.membrosAtivos} membro(s) · IA no mês: {uso.usado} de {uso.limite}
                      {uso.atingido && " (limite atingido)"}
                    </p>
                  </Link>
                </li>
              );
            })}
          </ul>
        )}
      </section>

      <section className="flex flex-col gap-4 rounded-2xl border border-zinc-900/5 bg-white p-6 dark:border-white/5 dark:bg-zinc-900">
        <h2 className="text-lg font-semibold text-ink dark:text-zinc-50">Novo contrato</h2>
        <ContratoForm />
      </section>
    </div>
  );
}
