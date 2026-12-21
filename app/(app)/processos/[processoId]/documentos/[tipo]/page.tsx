import { notFound, redirect } from "next/navigation";
import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { CabecalhoDocumento, RodapeDocumento } from "@/components/marca/marca-documento";
import { carregarMarcaDoProcesso } from "@/lib/marca/servidor";
import { carregarAcessoProcesso } from "@/lib/colaboracao/acesso";
import {
  carregarDocumento,
  carregarValidacoesDocumentos,
  ultimaAlteracaoIntake,
} from "@/lib/documentos/carregar";
import { documentoDesatualizado } from "@/lib/documentos/estado";
import { AVISO_POR_TIPO, isTipoDocumento, TIPO_DOCUMENTO_LABELS } from "@/lib/documentos/tipos";
import { consolidarDadosProcesso } from "@/lib/valuation/consolidar";
import { mapRowParaResultadoValuation } from "@/lib/valuation/resultados";
import { blocosDeDados } from "@/components/documentos/blocos-dados";
import { DocumentoLeitura } from "@/components/documentos/documento-leitura";
import { DocumentoEditor } from "@/components/documentos/documento-editor";
import { GerarDocumentoButton } from "@/components/documentos/gerar-documento-button";
import { ValidacaoDocumentoForm } from "@/components/documentos/validacao-documento-form";
import { ValidacoesDocumentoLista } from "@/components/documentos/validacoes-documento-lista";
import { BaixarPdfButton } from "@/components/resultado/baixar-pdf-button";
import { SomenteLeituraBanner } from "@/components/contratos/somente-leitura-banner";

const linkClass =
  "flex items-center justify-center gap-2 rounded-xl border border-dashed border-zinc-300 px-3 py-2.5 text-sm font-medium text-zinc-700 transition-colors hover:border-accent/50 hover:text-accent dark:border-zinc-700 dark:text-zinc-300";

/**
 * Um documento gerado (RG-84 a RG-91). Dono: edita e baixa o PDF.
 * Profissional convidado: lê e registra a validação. A impressão sempre usa
 * o texto salvo, em modo leitura.
 */
export default async function DocumentoPage({
  params,
}: PageProps<"/processos/[processoId]/documentos/[tipo]">) {
  const { processoId, tipo } = await params;
  if (!isTipoDocumento(tipo)) notFound();

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const acesso = await carregarAcessoProcesso(supabase, processoId, user);
  if (!acesso) notFound();

  const documento = await carregarDocumento(supabase, processoId, tipo);
  if (!documento) redirect(`/processos/${processoId}/documentos`);

  const [dados, { data: resultadoRow }, validacoes, intakeAtualizadoEm, marca] = await Promise.all([
    consolidarDadosProcesso(processoId),
    supabase.from("resultados").select("*").eq("processo_id", processoId).maybeSingle(),
    carregarValidacoesDocumentos(supabase, processoId),
    ultimaAlteracaoIntake(supabase, processoId),
    carregarMarcaDoProcesso(supabase, processoId),
  ]);

  const resultado = resultadoRow ? mapRowParaResultadoValuation(resultadoRow) : null;
  const blocos = blocosDeDados(tipo, dados, resultado);
  const desatualizado = documentoDesatualizado(documento.dadosAtualizadosEm, intakeAtualizadoEm);
  const validacoesDoDocumento = validacoes.filter((v) => v.documentoId === documento.id);
  // Teaser é anônimo (RG-86): o nome da empresa não aparece no PDF.
  const anonimo = tipo === "teaser";

  return (
    <div className="mx-auto flex w-full max-w-3xl flex-1 flex-col gap-6 p-6 sm:p-8">
      <CabecalhoDocumento marca={marca} />

      <div className="print:hidden flex flex-wrap items-center gap-3">
        <Link href={`/processos/${processoId}/documentos`} className={linkClass}>
          ← Documentos
        </Link>
      </div>

      <div>
        <p className={`text-sm text-zinc-500 ${anonimo ? "print:hidden" : ""}`}>{acesso.processo.nome_empresa}</p>
        <h1 className="text-2xl font-semibold tracking-tight text-ink dark:text-zinc-50">{TIPO_DOCUMENTO_LABELS[tipo]}</h1>
        <p className="print:hidden mt-1 text-xs text-zinc-500">
          Gerado em {new Date(documento.geradoEm).toLocaleString("pt-BR")}
          {documento.editadoEm && ` · editado em ${new Date(documento.editadoEm).toLocaleString("pt-BR")}`}
        </p>
      </div>

      <p className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900 dark:border-amber-900 dark:bg-amber-950 dark:text-amber-200">
        {AVISO_POR_TIPO[tipo]}
      </p>

      {acesso.daEquipe && !acesso.podeEditar && <SomenteLeituraBanner />}

      {desatualizado && (
        <div className="print:hidden flex flex-col gap-3 rounded-2xl border border-amber-200 bg-amber-50 p-4 dark:border-amber-900 dark:bg-amber-950">
          <p className="text-sm font-medium text-amber-900 dark:text-amber-200">
            Os dados do processo mudaram depois que este documento foi gerado.
            {acesso.podeEditar
              ? " Gere de novo para refletir os dados atuais — as edições feitas aqui serão substituídas."
              : " O responsável ainda não gerou uma versão nova."}
          </p>
          {acesso.podeEditar && (
            <GerarDocumentoButton processoId={processoId} tipo={tipo} jaExiste variante="secundario" />
          )}
        </div>
      )}

      {acesso.podeEditar ? (
        <>
          <DocumentoEditor processoId={processoId} tipo={tipo} secoes={documento.secoes} blocos={blocos} />
          <div className="hidden print:block">
            <DocumentoLeitura tipo={tipo} secoes={documento.secoes} blocos={blocos} />
          </div>
          <section className="print:hidden flex flex-col gap-3 rounded-2xl border border-zinc-900/5 bg-white p-6 dark:border-white/5 dark:bg-zinc-900">
            <h2 className="text-base font-semibold text-ink dark:text-zinc-50">Validações profissionais</h2>
            <ValidacoesDocumentoLista
              validacoes={validacoesDoDocumento}
              documentoAlteradoEm={documento.ultimaAlteracaoEm}
            />
            {!desatualizado && (
              <div className="border-t border-zinc-100 pt-3 dark:border-zinc-800">
                <GerarDocumentoButton processoId={processoId} tipo={tipo} jaExiste variante="secundario" />
              </div>
            )}
          </section>
        </>
      ) : (
        <>
          <DocumentoLeitura tipo={tipo} secoes={documento.secoes} blocos={blocos} />
          <div className="print:hidden flex justify-center">
            <BaixarPdfButton />
          </div>
          {acesso.meusConvites.map((convite) => {
            const minhaValidacao = validacoesDoDocumento.find((v) => v.colaboradorId === convite.id) ?? null;
            return (
              <ValidacaoDocumentoForm
                key={convite.id}
                processoId={processoId}
                documentoId={documento.id}
                colaboradorId={convite.id}
                papel={convite.papel}
                nomeDocumento={TIPO_DOCUMENTO_LABELS[tipo]}
                valoresAtuais={
                  minhaValidacao
                    ? {
                        status: minhaValidacao.status,
                        comentario: minhaValidacao.comentario,
                        registroProfissional: minhaValidacao.registroProfissional,
                      }
                    : null
                }
                validadoEm={minhaValidacao?.atualizadoEm ?? null}
                documentoAlteradoEm={documento.ultimaAlteracaoEm}
              />
            );
          })}
        </>
      )}
      <RodapeDocumento marca={marca} />
    </div>
  );
}
