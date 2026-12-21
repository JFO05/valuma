import { redirect } from "next/navigation";
import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { carregarMeuContrato } from "@/lib/contratos/servidor";
import { marcaPermitida } from "@/lib/marca/marca";
import { carregarMarcaDoContrato, podeEditarMarca, urlDoLogo } from "@/lib/marca/servidor";
import { MarcaForm } from "@/components/marca/marca-form";

/** Marca do escritório (RG-112 a RG-116): configurada pela equipe do contrato. */
export default async function MarcaPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const contrato = await carregarMeuContrato(supabase, user.email);
  const permitida = contrato !== null && marcaPermitida(contrato.tipo);
  const [marca, podeEditar] = permitida
    ? await Promise.all([carregarMarcaDoContrato(supabase, contrato.id), podeEditarMarca(supabase, contrato.id)])
    : [null, false];

  return (
    <div className="mx-auto flex w-full max-w-2xl flex-1 flex-col gap-6 p-6 sm:p-8">
      <Link
        href="/dashboard"
        className="w-fit rounded-xl border border-dashed border-zinc-300 px-3 py-2.5 text-sm font-medium text-zinc-700 transition-colors hover:border-accent/50 hover:text-accent dark:border-zinc-700 dark:text-zinc-300"
      >
        ← Voltar para o Dashboard
      </Link>

      <div>
        <h1 className="text-2xl font-semibold tracking-tight text-ink dark:text-zinc-50">Marca do escritório</h1>
        <p className="mt-1 text-sm text-zinc-500">
          O logo, o nome e a cor do escritório aparecem no topo do app para a sua equipe e no cabeçalho dos PDFs (resultado,
          Teaser, NDA e IM), com um crédito discreto ao ValuM&amp;A no rodapé.
        </p>
      </div>

      <section className="flex flex-col gap-4 rounded-2xl border border-zinc-900/5 bg-white p-6 dark:border-white/5 dark:bg-zinc-900">
        {!contrato ? (
          <p className="text-sm text-zinc-500">
            Sua conta não está vinculada a um contrato. A marca própria faz parte dos contratos de escritório.
          </p>
        ) : !permitida ? (
          <p className="text-sm text-zinc-500">
            A marca própria está disponível para contratos de escritório. Se você atende outras empresas e quer usar a sua
            marca, fale com o administrador.
          </p>
        ) : (
          <MarcaForm
            contratoId={contrato.id}
            marca={marca ? { nome: marca.nome, cor: marca.cor } : null}
            logoUrl={urlDoLogo(supabase, marca?.logoPath ?? null)}
            podeEditar={podeEditar}
          />
        )}
      </section>
    </div>
  );
}
