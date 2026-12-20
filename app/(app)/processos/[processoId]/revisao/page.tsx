import { notFound, redirect } from "next/navigation";
import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { consolidarDadosProcesso } from "@/lib/valuation/consolidar";
import { carregarAcessoProcesso } from "@/lib/colaboracao/acesso";
import { PAPEL_LABELS } from "@/lib/colaboracao/schema";
import { IntakeResumo } from "@/components/colaboracao/intake-resumo";
import { DocumentosRevisao } from "@/components/colaboracao/documentos-revisao";
import { ValidacaoForm } from "@/components/colaboracao/validacao-form";
import { Reveal } from "@/components/ui/reveal";
import { SomenteLeituraBanner } from "@/components/contratos/somente-leitura-banner";

const linkClass =
  "flex items-center justify-center gap-2 rounded-xl border border-dashed border-zinc-300 px-3 py-2.5 text-sm font-medium text-zinc-700 transition-colors hover:border-accent/50 hover:text-accent dark:border-zinc-700 dark:text-zinc-300";

/**
 * Revisão profissional (RG-79/RG-80/RG-81): dados do intake, documentos e
 * link para o resultado, somente leitura. Para o profissional convidado,
 * inclui o registro da validação; para o dono, mostra exatamente o que o
 * profissional enxerga.
 */
export default async function RevisaoPage({
  params,
}: PageProps<"/processos/[processoId]/revisao">) {
  const { processoId } = await params;
  const supabase = await createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/login");
  }

  const acesso = await carregarAcessoProcesso(supabase, processoId, user);
  if (!acesso) {
    notFound();
  }

  const [dadosProcesso, { data: resultadoRow }] = await Promise.all([
    consolidarDadosProcesso(processoId),
    supabase.from("resultados").select("atualizado_em").eq("processo_id", processoId).maybeSingle(),
  ]);

  const resultadoAtualizadoEm: string | null = resultadoRow?.atualizado_em ?? null;
  const papeis = acesso.meusConvites.map((c) => PAPEL_LABELS[c.papel].toLowerCase()).join(" e ");

  return (
    <div className="mx-auto flex w-full max-w-3xl flex-1 flex-col gap-6 p-6 sm:p-8">
      <div className="flex flex-wrap items-center gap-3">
        <Link href="/dashboard" className={linkClass}>
          ← Voltar para o Dashboard
        </Link>
        <Link href={`/processos/${processoId}/resultado`} className={linkClass}>
          Ver resultado →
        </Link>
        <Link href={`/processos/${processoId}/documentos`} className={linkClass}>
          Documentos de M&amp;A →
        </Link>
        <Link href={`/processos/${processoId}/due-diligence`} className={linkClass}>
          Due diligence →
        </Link>
      </div>

      <div>
        <p className="text-sm text-zinc-500">{acesso.processo.nome_empresa}</p>
        <h1 className="text-2xl font-semibold tracking-tight text-ink dark:text-zinc-50">
          Revisão profissional
        </h1>
        <p className="mt-1 text-sm text-zinc-500">
          {acesso.daEquipe
            ? "Esta é a visão somente leitura que os profissionais convidados enxergam."
            : `Você foi convidado para revisar este processo como ${papeis}. O acesso é somente leitura.`}
        </p>
      </div>

      {acesso.daEquipe && !acesso.podeEditar && <SomenteLeituraBanner />}

      {acesso.meusConvites.map((convite) => (
        <Reveal key={convite.id}>
          <ValidacaoForm
            processoId={processoId}
            convite={convite}
            resultadoAtualizadoEm={resultadoAtualizadoEm}
          />
        </Reveal>
      ))}

      <Reveal delayMs={60}>
        <IntakeResumo dados={dadosProcesso} />
      </Reveal>

      <Reveal delayMs={100}>
        <DocumentosRevisao arquivos={dadosProcesso.documentos.arquivos} />
      </Reveal>
    </div>
  );
}
