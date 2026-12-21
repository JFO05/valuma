import { notFound, redirect } from "next/navigation";
import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { souAdmin } from "@/lib/contratos/servidor";
import { carregarContratoAdmin } from "@/lib/contratos/admin";
import { TIPO_USO_IA_LABELS, TIPOS_USO_IA } from "@/lib/contratos/uso";
import { hojeEmSaoPaulo, SITUACAO_CONTRATO_LABELS, situacaoContrato } from "@/lib/contratos/vigencia";
import { Badge } from "@/components/ui/badge";
import { ContratoForm } from "@/components/admin/contrato-form";
import { MembrosContrato } from "@/components/admin/membros-contrato";
import { MarcaForm } from "@/components/marca/marca-form";
import { marcaPermitida } from "@/lib/marca/marca";
import { carregarMarcaDoContrato, urlDoLogo } from "@/lib/marca/servidor";

/** Detalhe de um contrato na administração (RG-97): dados, membros e uso por mês. */
export default async function ContratoAdminPage({
  params,
}: PageProps<"/admin/contratos/[contratoId]">) {
  const { contratoId } = await params;
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");
  if (!(await souAdmin(supabase))) notFound();

  const dados = await carregarContratoAdmin(supabase, contratoId);
  if (!dados) notFound();
  const { contrato, membros, usoPorMes } = dados;
  const situacao = situacaoContrato(contrato, hojeEmSaoPaulo());
  const comMarca = marcaPermitida(contrato.tipo);
  const marca = comMarca ? await carregarMarcaDoContrato(supabase, contrato.id) : null;

  return (
    <div className="mx-auto flex w-full max-w-3xl flex-1 flex-col gap-6 p-6 sm:p-8">
      <Link
        href="/admin"
        className="w-fit rounded-xl border border-dashed border-zinc-300 px-3 py-2.5 text-sm font-medium text-zinc-700 transition-colors hover:border-accent/50 hover:text-accent dark:border-zinc-700 dark:text-zinc-300"
      >
        ← Contratos
      </Link>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-semibold tracking-tight text-ink dark:text-zinc-50">{contrato.clienteNome}</h1>
        <Badge variante={situacao === "vigente" ? "sucesso" : "atencao"}>{SITUACAO_CONTRATO_LABELS[situacao]}</Badge>
      </div>

      <section className="flex flex-col gap-4 rounded-2xl border border-zinc-900/5 bg-white p-6 dark:border-white/5 dark:bg-zinc-900">
        <h2 className="text-lg font-semibold text-ink dark:text-zinc-50">Dados do contrato</h2>
        <ContratoForm contrato={contrato} />
      </section>

      <section className="flex flex-col gap-4 rounded-2xl border border-zinc-900/5 bg-white p-6 dark:border-white/5 dark:bg-zinc-900">
        <div>
          <h2 className="text-lg font-semibold text-ink dark:text-zinc-50">Membros</h2>
          <p className="mt-1 text-sm text-zinc-500">
            Todos os membros veem e editam todos os processos do contrato enquanto ele estiver vigente. Cada e-mail pode pertencer a um contrato por vez.
          </p>
        </div>
        <MembrosContrato contratoId={contrato.id} membros={membros} />
      </section>

      <section className="flex flex-col gap-4 rounded-2xl border border-zinc-900/5 bg-white p-6 dark:border-white/5 dark:bg-zinc-900">
        <div>
          <h2 className="text-lg font-semibold text-ink dark:text-zinc-50">Marca do escritório</h2>
          <p className="mt-1 text-sm text-zinc-500">
            Logo, nome e cor que a equipe vê no topo do app e que saem no cabeçalho dos PDFs. A equipe também pode ajustar
            em &quot;Marca do escritório&quot;, enquanto o contrato estiver vigente.
          </p>
        </div>
        {comMarca ? (
          <MarcaForm
            contratoId={contrato.id}
            marca={marca ? { nome: marca.nome, cor: marca.cor } : null}
            logoUrl={urlDoLogo(supabase, marca?.logoPath ?? null)}
            podeEditar
          />
        ) : (
          <p className="text-sm text-zinc-500">Marca própria só está disponível para contratos do tipo escritório.</p>
        )}
      </section>

      <section className="flex flex-col gap-3 rounded-2xl border border-zinc-900/5 bg-white p-6 dark:border-white/5 dark:bg-zinc-900">
        <h2 className="text-lg font-semibold text-ink dark:text-zinc-50">Uso da IA (últimos 6 meses)</h2>
        {usoPorMes.length === 0 ? (
          <p className="text-sm text-zinc-500">Nenhum uso registrado.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[480px] text-sm tabular-nums">
              <thead>
                <tr className="border-b border-zinc-100 text-left text-xs text-zinc-400 dark:border-zinc-800">
                  <th className="py-2 pr-3 font-normal">Mês</th>
                  {TIPOS_USO_IA.map((tipo) => (
                    <th key={tipo} className="py-2 pr-3 text-right font-normal">
                      {TIPO_USO_IA_LABELS[tipo]}
                    </th>
                  ))}
                  <th className="py-2 pr-3 text-right font-normal">Total</th>
                </tr>
              </thead>
              <tbody>
                {usoPorMes.map((linha) => (
                  <tr key={linha.mes} className="border-b border-zinc-50 dark:border-zinc-800/60">
                    <td className="py-1.5 pr-3 text-zinc-600 dark:text-zinc-400">
                      {linha.mes.slice(5)}/{linha.mes.slice(0, 4)}
                    </td>
                    {TIPOS_USO_IA.map((tipo) => (
                      <td key={tipo} className="py-1.5 pr-3 text-right text-ink dark:text-zinc-50">
                        {linha.porTipo[tipo] ?? 0}
                      </td>
                    ))}
                    <td className="py-1.5 pr-3 text-right font-medium text-ink dark:text-zinc-50">
                      {linha.total} / {contrato.limiteIaMensal}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
