import { notFound, redirect } from "next/navigation";
import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { carregarAcessoProcesso } from "@/lib/colaboracao/acesso";
import {
  carregarDocumentos,
  carregarValidacoesDocumentos,
  ultimaAlteracaoIntake,
} from "@/lib/documentos/carregar";
import { documentoDesatualizado } from "@/lib/documentos/estado";
import {
  TIPO_DOCUMENTO_DESCRICOES,
  TIPO_DOCUMENTO_LABELS,
  TIPOS_DOCUMENTO,
} from "@/lib/documentos/tipos";
import { Badge } from "@/components/ui/badge";
import { Reveal } from "@/components/ui/reveal";
import { GerarDocumentoButton } from "@/components/documentos/gerar-documento-button";
import { ValidacoesDocumentoLista } from "@/components/documentos/validacoes-documento-lista";
import { SomenteLeituraBanner } from "@/components/contratos/somente-leitura-banner";

const linkClass =
  "flex items-center justify-center gap-2 rounded-xl border border-dashed border-zinc-300 px-3 py-2.5 text-sm font-medium text-zinc-700 transition-colors hover:border-accent/50 hover:text-accent dark:border-zinc-700 dark:text-zinc-300";

/** Documentos de M&A do processo (RG-84 a RG-91). */
export default async function DocumentosPage({
  params,
}: PageProps<"/processos/[processoId]/documentos">) {
  const { processoId } = await params;
  const supabase = await createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const acesso = await carregarAcessoProcesso(supabase, processoId, user);
  if (!acesso) notFound();

  const [documentos, validacoes, intakeAtualizadoEm] = await Promise.all([
    carregarDocumentos(supabase, processoId),
    carregarValidacoesDocumentos(supabase, processoId),
    ultimaAlteracaoIntake(supabase, processoId),
  ]);
  const documentoPorTipo = new Map(documentos.map((d) => [d.tipo, d]));

  return (
    <div className="mx-auto flex w-full max-w-3xl flex-1 flex-col gap-6 p-6 sm:p-8">
      <div className="flex flex-wrap items-center gap-3">
        <Link href={acesso.daEquipe ? "/dashboard" : `/processos/${processoId}/revisao`} className={linkClass}>
          {acesso.daEquipe ? "← Voltar para o Dashboard" : "← Voltar para a revisão"}
        </Link>
        <Link href={`/processos/${processoId}/resultado`} className={linkClass}>
          Ver resultado →
        </Link>
        <Link href={`/processos/${processoId}/due-diligence`} className={linkClass}>
          Due diligence →
        </Link>
      </div>

      <div>
        <p className="text-sm text-zinc-500">{acesso.processo.nome_empresa}</p>
        <h1 className="text-2xl font-semibold tracking-tight text-ink dark:text-zinc-50">Documentos de M&amp;A</h1>
        <p className="mt-1 text-sm text-zinc-500">
          {acesso.daEquipe
            ? "Rascunhos gerados a partir dos dados deste processo. Revise e edite antes de enviar a qualquer interessado."
            : "Documentos gerados pelo responsável pelo processo. Você pode ler e registrar sua validação de cada um."}
        </p>
      </div>

      {acesso.daEquipe && !acesso.podeEditar && <SomenteLeituraBanner />}

      <div className="flex flex-col gap-4">
        {TIPOS_DOCUMENTO.map((tipo, indice) => {
          const documento = documentoPorTipo.get(tipo);
          const desatualizado =
            documento !== undefined && documentoDesatualizado(documento.dadosAtualizadosEm, intakeAtualizadoEm);
          const validacoesDoDocumento = documento
            ? validacoes.filter((v) => v.documentoId === documento.id)
            : [];

          return (
            <Reveal key={tipo} delayMs={indice * 60}>
              <section className="flex flex-col gap-4 rounded-2xl border border-zinc-900/5 bg-white p-6 dark:border-white/5 dark:bg-zinc-900">
                <div className="flex flex-col gap-1.5">
                  <h2 className="text-lg font-semibold text-ink dark:text-zinc-50">{TIPO_DOCUMENTO_LABELS[tipo]}</h2>
                  <p className="text-sm text-zinc-500">{TIPO_DOCUMENTO_DESCRICOES[tipo]}</p>
                  <div className="flex flex-wrap items-center gap-2">
                    {documento ? (
                      <Badge>
                        Gerado em {new Date(documento.geradoEm).toLocaleDateString("pt-BR")}
                        {documento.editadoEm && " · editado"}
                      </Badge>
                    ) : (
                      <Badge>Não gerado</Badge>
                    )}
                    {desatualizado && <Badge variante="atencao">Dados alterados desde a geração</Badge>}
                    {tipo === "nda" && <Badge variante="atencao">Exige revisão de advogado</Badge>}
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-3">
                  {documento && (
                    <Link
                      href={`/processos/${processoId}/documentos/${tipo}`}
                      className="rounded-full border border-zinc-300 px-5 py-2.5 text-sm font-medium text-ink transition-colors hover:border-zinc-400 dark:border-zinc-700 dark:text-zinc-50"
                    >
                      {acesso.podeEditar ? "Abrir e editar" : acesso.daEquipe ? "Abrir" : "Ler e validar"}
                    </Link>
                  )}
                  {acesso.podeEditar && (
                    <GerarDocumentoButton
                      processoId={processoId}
                      tipo={tipo}
                      jaExiste={documento !== undefined}
                      variante={documento ? "secundario" : "primario"}
                    />
                  )}
                  {!documento && !acesso.podeEditar && (
                    <p className="text-sm text-zinc-500">O responsável ainda não gerou este documento.</p>
                  )}
                </div>

                {documento && acesso.daEquipe && (
                  <div className="border-t border-zinc-100 pt-3 dark:border-zinc-800">
                    <ValidacoesDocumentoLista
                      validacoes={validacoesDoDocumento}
                      documentoAlteradoEm={documento.ultimaAlteracaoEm}
                    />
                  </div>
                )}
              </section>
            </Reveal>
          );
        })}
      </div>
    </div>
  );
}
