import { notFound, redirect } from "next/navigation";
import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { carregarAcessoProcesso } from "@/lib/colaboracao/acesso";
import { consolidarDadosProcesso } from "@/lib/valuation/consolidar";
import { AREA_DD_LABELS, AREAS_DD, itemDdPorId, itensAplicaveis } from "@/lib/due-diligence/itens";
import { calcularProgressoDd } from "@/lib/due-diligence/progresso";
import { pontosDeAtencao } from "@/lib/due-diligence/pontos-atencao";
import {
  carregarEstadoItensDd,
  carregarLeiturasDd,
  carregarPerguntasDd,
  carregarRevisoesDd,
  estadoParaProgresso,
} from "@/lib/due-diligence/carregar";
import { perguntaAberta } from "@/lib/due-diligence/schema";
import { PerguntasDd } from "@/components/due-diligence/perguntas-dd";
import { LeituraDocumentos } from "@/components/due-diligence/leitura-ia";
import { arquivosDoProcesso } from "@/lib/due-diligence/leitura";
import { Reveal } from "@/components/ui/reveal";
import { SomenteLeituraBanner } from "@/components/contratos/somente-leitura-banner";
import { ResumoDd } from "@/components/due-diligence/resumo-dd";
import { PontosAtencaoLista } from "@/components/due-diligence/pontos-atencao-lista";
import { ItemDd } from "@/components/due-diligence/item-dd";

const linkClass =
  "flex items-center justify-center gap-2 rounded-xl border border-dashed border-zinc-300 px-3 py-2.5 text-sm font-medium text-zinc-700 transition-colors hover:border-accent/50 hover:text-accent dark:border-zinc-700 dark:text-zinc-300";

/** Due diligence do processo (RG-104 a RG-107). */
export default async function DueDiligencePage({
  params,
}: PageProps<"/processos/[processoId]/due-diligence">) {
  const { processoId } = await params;
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const acesso = await carregarAcessoProcesso(supabase, processoId, user);
  if (!acesso) notFound();

  const [dados, estadoItens, revisoes, perguntas, leituras] = await Promise.all([
    consolidarDadosProcesso(processoId),
    carregarEstadoItensDd(supabase, processoId),
    carregarRevisoesDd(supabase, processoId),
    carregarPerguntasDd(supabase, processoId),
    carregarLeiturasDd(supabase, processoId),
  ]);
  const perguntasAbertas = perguntas.filter(perguntaAberta).length;

  const itens = itensAplicaveis(dados);
  const estado = estadoParaProgresso(estadoItens);
  const progresso = calcularProgressoDd(itens, estado);
  const pontos = pontosDeAtencao(dados, estado);
  const arquivos = arquivosDoProcesso(
    dados.documentos.arquivos,
    [...estadoItens.values()].map((e) => ({
      itemId: e.itemId,
      categoria: itemDdPorId(e.itemId)?.categoriaDocumento ?? null,
      arquivos: e.arquivos,
    })),
  );
  const convites = acesso.meusConvites.map((c) => ({ id: c.id, papel: c.papel }));

  return (
    <div className="mx-auto flex w-full max-w-3xl flex-1 flex-col gap-6 p-6 sm:p-8">
      <div className="flex flex-wrap items-center gap-3">
        <Link href={acesso.daEquipe ? "/dashboard" : `/processos/${processoId}/revisao`} className={linkClass}>
          {acesso.daEquipe ? "← Voltar para o Dashboard" : "← Voltar para a revisão"}
        </Link>
        <Link href={`/processos/${processoId}/resultado`} className={linkClass}>
          Ver resultado →
        </Link>
        <Link href={`/processos/${processoId}/documentos`} className={linkClass}>
          Documentos de M&amp;A →
        </Link>
        {acesso.daEquipe && (
          <Link href={`/processos/${processoId}/compradores`} className={linkClass}>
            Compradores →
          </Link>
        )}
      </div>

      <div>
        <p className="text-sm text-zinc-500">{acesso.processo.nome_empresa}</p>
        <h1 className="text-2xl font-semibold tracking-tight text-ink dark:text-zinc-50">Due diligence</h1>
        <p className="mt-1 text-sm text-zinc-500">
          O que um comprador costuma pedir para investigar a empresa. Organize os itens com antecedência: isso
          encurta a negociação e evita surpresas.
        </p>
      </div>

      {acesso.daEquipe && !acesso.podeEditar && <SomenteLeituraBanner />}

      <Reveal>
        <section className="flex flex-col gap-4 rounded-2xl border border-zinc-900/5 bg-white p-6 dark:border-white/5 dark:bg-zinc-900">
          <h2 className="text-lg font-semibold text-ink dark:text-zinc-50">Andamento</h2>
          <ResumoDd progresso={progresso} />
          <a href="#perguntas" className="w-fit text-sm text-zinc-600 underline dark:text-zinc-400">
            {perguntasAbertas === 0
              ? "Nenhuma pergunta aberta"
              : `${perguntasAbertas} pergunta${perguntasAbertas > 1 ? "s" : ""} aberta${perguntasAbertas > 1 ? "s" : ""}`}
          </a>
        </section>
      </Reveal>

      <Reveal delayMs={60}>
        <section className="flex flex-col gap-3 rounded-2xl border border-zinc-900/5 bg-white p-6 dark:border-white/5 dark:bg-zinc-900">
          <div>
            <h2 className="text-lg font-semibold text-ink dark:text-zinc-50">Pontos de atenção</h2>
            <p className="mt-1 text-xs text-zinc-500">
              Calculados a partir dos dados informados e do checklist — não substituem a análise de um profissional.
            </p>
          </div>
          <PontosAtencaoLista processoId={processoId} pontos={pontos} podeEditar={acesso.podeEditar} />
        </section>
      </Reveal>

      {AREAS_DD.map((area) => {
        const daArea = itens.filter((i) => i.area === area);
        if (daArea.length === 0) return null;
        return (
          <section key={area} id={`area-${area}`} className="flex scroll-mt-20 flex-col gap-2">
            <h2 className="text-base font-semibold text-ink dark:text-zinc-50">{AREA_DD_LABELS[area]}</h2>
            {daArea.map((item) => (
              <ItemDd
                key={item.id}
                processoId={processoId}
                item={{
                  id: item.id,
                  titulo: item.titulo,
                  descricao: item.descricao,
                  critico: Boolean(item.critico),
                  categoriaDocumento: item.categoriaDocumento ?? null,
                }}
                estado={estadoItens.get(item.id) ?? null}
                sugestoes={
                  item.categoriaDocumento
                    ? dados.documentos.arquivos.filter((a) => a.categoria === item.categoriaDocumento)
                    : []
                }
                revisoes={revisoes.filter((r) => r.itemId === item.id)}
                podeEditar={acesso.podeEditar}
                meusConvites={convites}
              />
            ))}
          </section>
        );
      })}

      <section
        id="leitura-ia"
        className="flex scroll-mt-20 flex-col gap-4 rounded-2xl border border-zinc-900/5 bg-white p-6 dark:border-white/5 dark:bg-zinc-900"
      >
        <div>
          <h2 className="text-lg font-semibold text-ink dark:text-zinc-50">Leitura de documentos pela IA</h2>
          <p className="mt-1 text-xs text-zinc-500">
            A IA resume o documento, compara com os dados informados e aponta riscos. É apoio à revisão: confira
            sempre no documento original. Cada leitura conta no limite mensal de uso de IA do contrato.
          </p>
        </div>
        <LeituraDocumentos
          processoId={processoId}
          arquivos={arquivos}
          leituras={Object.fromEntries(leituras)}
          podeAnalisar={acesso.podeEditar}
          titulosItens={Object.fromEntries(itens.map((i) => [i.id, i.titulo]))}
        />
      </section>

      <section
        id="perguntas"
        className="flex scroll-mt-20 flex-col gap-4 rounded-2xl border border-zinc-900/5 bg-white p-6 dark:border-white/5 dark:bg-zinc-900"
      >
        <div>
          <h2 className="text-lg font-semibold text-ink dark:text-zinc-50">Perguntas e respostas</h2>
          <p className="mt-1 text-xs text-zinc-500">
            A equipe e os profissionais convidados perguntam; a equipe responde. Nada é apagado: o histórico fica
            registrado.
          </p>
        </div>
        <PerguntasDd
          processoId={processoId}
          perguntas={perguntas}
          itens={itens.map((i) => ({ id: i.id, titulo: i.titulo }))}
          podeEditar={acesso.podeEditar}
          meusConvites={convites}
        />
      </section>
    </div>
  );
}
