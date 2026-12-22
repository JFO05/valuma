import { notFound, redirect } from "next/navigation";
import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { carregarAcessoProcesso } from "@/lib/colaboracao/acesso";
import { consolidarDadosProcesso } from "@/lib/valuation/consolidar";
import { carregarCompradores, carregarOperacoesAceitas, carregarOportunidades } from "@/lib/matchmaking/carregar";
import { calcularCompatibilidade, empresaParaMatch, ordenarCompradores } from "@/lib/matchmaking/score";
import { formatBRL } from "@/lib/format";
import { SETOR_LABELS, setorReconhecido } from "@/lib/intake/schema-perfil";
import { Reveal } from "@/components/ui/reveal";
import { SomenteLeituraBanner } from "@/components/contratos/somente-leitura-banner";
import { PreferenciaVenda } from "@/components/matchmaking/preferencia-venda";
import { Compativeis } from "@/components/matchmaking/compativeis";
import { Funil } from "@/components/matchmaking/funil";

const linkClass =
  "flex items-center justify-center gap-2 rounded-xl border border-dashed border-zinc-300 px-3 py-2.5 text-sm font-medium text-zinc-700 transition-colors hover:border-accent/50 hover:text-accent dark:border-zinc-700 dark:text-zinc-300";

const secaoClass =
  "flex flex-col gap-4 rounded-2xl border border-zinc-900/5 bg-white p-6 dark:border-white/5 dark:bg-zinc-900";

/** Matchmaking do processo (RG-118 a RG-122). Só a equipe do contrato. */
export default async function CompradoresProcessoPage({
  params,
}: PageProps<"/processos/[processoId]/compradores">) {
  const { processoId } = await params;
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const acesso = await carregarAcessoProcesso(supabase, processoId, user);
  // RG-122: o profissional convidado não vê compradores nem o funil.
  if (!acesso || !acesso.daEquipe) notFound();

  const { data: processo } = await supabase.from("processos").select("contrato_id").eq("id", processoId).maybeSingle();
  const contratoId = processo?.contrato_id ?? null;

  const [dados, resultado, operacoesAceitas, oportunidades, carteira] = await Promise.all([
    consolidarDadosProcesso(processoId),
    supabase.from("resultados").select("valuation_final").eq("processo_id", processoId).maybeSingle(),
    carregarOperacoesAceitas(supabase, processoId),
    carregarOportunidades(supabase, processoId),
    contratoId ? carregarCompradores(supabase, contratoId) : Promise.resolve([]),
  ]);

  const valuationFinal = resultado.data?.valuation_final == null ? null : Number(resultado.data.valuation_final);
  const empresa = empresaParaMatch(dados, valuationFinal, operacoesAceitas);
  const noFunil = new Set(oportunidades.map((o) => o.compradorId));
  const porId = new Map(carteira.map((c) => [c.id, c]));

  const compativeis = ordenarCompradores(
    carteira
      .filter((c) => c.ativo)
      .map((c) => ({
        id: c.id,
        nome: c.nome,
        tipo: c.tipo,
        compatibilidade: calcularCompatibilidade(empresa, c),
        noFunil: noFunil.has(c.id),
      })),
  );

  const funil = oportunidades.flatMap((o) => {
    const c = porId.get(o.compradorId);
    if (!c) return [];
    return [
      {
        ...o,
        compradorNome: c.nome,
        compradorTipo: c.tipo,
        compradorAtivo: c.ativo,
        contato: [c.contatoNome, c.contatoEmail, c.contatoTelefone].filter(Boolean).join(" · "),
        notaAtual: calcularCompatibilidade(empresa, c).nota,
      },
    ];
  });

  const setor = dados.perfil.setor;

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
      </div>

      <div>
        <p className="text-sm text-zinc-500">{acesso.processo.nome_empresa}</p>
        <h1 className="text-2xl font-semibold tracking-tight text-ink dark:text-zinc-50">Compradores</h1>
        <p className="mt-1 text-sm text-zinc-500">
          Quem da carteira do contrato combina com esta empresa, e em que pé está o contato com cada um. Visível só
          para a equipe — o profissional convidado não vê esta página.
        </p>
      </div>

      {!acesso.podeEditar && <SomenteLeituraBanner />}

      {!contratoId ? (
        <p className="rounded-2xl border border-zinc-900/5 bg-white p-6 text-sm text-zinc-600 dark:border-white/5 dark:bg-zinc-900 dark:text-zinc-400">
          Este processo não está vinculado a um contrato, então não há carteira de compradores para cruzar.
        </p>
      ) : (
        <>
          <Reveal>
            <section className={secaoClass}>
              <div>
                <h2 className="text-lg font-semibold text-ink dark:text-zinc-50">O que o vendedor aceita</h2>
                <p className="mt-1 text-xs text-zinc-500">
                  Entra na nota de compatibilidade junto com os dados da empresa: setor{" "}
                  {setorReconhecido(setor) ? SETOR_LABELS[setor] : "não reconhecido"}, UF {empresa.uf ?? "—"}, receita{" "}
                  {empresa.receita !== null ? formatBRL(empresa.receita) : "não informada"} e valor{" "}
                  {empresa.valor !== null ? formatBRL(empresa.valor) : "ainda não calculado"}.
                </p>
              </div>
              <PreferenciaVenda processoId={processoId} operacoesAceitas={operacoesAceitas} podeEditar={acesso.podeEditar} />
            </section>
          </Reveal>

          <Reveal delayMs={60}>
            <section className={secaoClass}>
              <div>
                <h2 className="text-lg font-semibold text-ink dark:text-zinc-50">Compradores compatíveis</h2>
                <p className="mt-1 text-xs text-zinc-500">
                  Nota de 0 a 100 por regras fixas (setor, valor, receita, região, porte e operação). Critério sem
                  dado da empresa fica fora da conta. É um ponto de partida — a decisão de contatar é da equipe.
                </p>
              </div>
              <Compativeis processoId={processoId} compradores={compativeis} podeEditar={acesso.podeEditar} />
            </section>
          </Reveal>

          <Reveal delayMs={120}>
            <section id="funil" className={`${secaoClass} scroll-mt-20`}>
              <div>
                <h2 className="text-lg font-semibold text-ink dark:text-zinc-50">Funil de contato</h2>
                <p className="mt-1 text-xs text-zinc-500">
                  Registre cada passo (teaser, NDA, IM, negociação). O envio é feito fora do app; aqui fica o
                  histórico de quem mudou cada etapa e quando.
                </p>
              </div>
              <Funil processoId={processoId} oportunidades={funil} podeEditar={acesso.podeEditar} />
            </section>
          </Reveal>
        </>
      )}
    </div>
  );
}
