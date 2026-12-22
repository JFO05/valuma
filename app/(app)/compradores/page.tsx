import Link from "next/link";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { carregarMeuContrato } from "@/lib/contratos/servidor";
import { carregarCompradores, podeEditarCarteira } from "@/lib/matchmaking/carregar";
import { CarteiraLista } from "@/components/matchmaking/carteira-lista";

const linkClass =
  "flex w-fit items-center justify-center gap-2 rounded-xl border border-dashed border-zinc-300 px-3 py-2.5 text-sm font-medium text-zinc-700 transition-colors hover:border-accent/50 hover:text-accent dark:border-zinc-700 dark:text-zinc-300";

/** Carteira de compradores do contrato (RG-117, RG-122). */
export default async function CompradoresPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const contrato = await carregarMeuContrato(supabase, user.email);

  return (
    <div className="mx-auto flex w-full max-w-3xl flex-1 flex-col gap-6 p-6 sm:p-8">
      <Link href="/dashboard" className={linkClass}>
        ← Voltar para o Dashboard
      </Link>

      <div>
        <h1 className="text-2xl font-semibold tracking-tight text-ink dark:text-zinc-50">Compradores</h1>
        <p className="mt-1 text-sm text-zinc-500">
          Investidores e empresas que podem comprar as empresas que vocês atendem. A carteira é do contrato: toda a
          equipe vê, e cada processo mostra quais compradores combinam com a empresa.
        </p>
      </div>

      {contrato ? (
        <ConteudoCarteira contratoId={contrato.id} />
      ) : (
        <p className="rounded-2xl border border-zinc-900/5 bg-white p-6 text-sm text-zinc-600 dark:border-white/5 dark:bg-zinc-900 dark:text-zinc-400">
          A carteira de compradores faz parte do contrato de serviço. Sua conta não está vinculada a um contrato —
          fale com o administrador.
        </p>
      )}
    </div>
  );
}

async function ConteudoCarteira({ contratoId }: { contratoId: string }) {
  const supabase = await createClient();
  const [compradores, podeEditar] = await Promise.all([
    carregarCompradores(supabase, contratoId),
    podeEditarCarteira(supabase, contratoId),
  ]);

  return (
    <>
      {!podeEditar && (
        <p className="rounded-2xl border border-amber-200 bg-amber-50 p-4 text-sm font-medium text-amber-900 dark:border-amber-900 dark:bg-amber-950 dark:text-amber-200">
          O contrato não está vigente — a carteira fica somente leitura. Fale com o administrador para liberar a
          edição.
        </p>
      )}
      <CarteiraLista contratoId={contratoId} compradores={compradores} podeEditar={podeEditar} />
    </>
  );
}
