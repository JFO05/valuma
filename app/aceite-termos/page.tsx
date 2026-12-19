import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { BrandLogo } from "@/components/brand-logo";
import { AvisoVersao, ConteudoLegal } from "@/components/legal/pagina-legal";
import { AceiteTermosForm } from "@/components/legal/aceite-termos-form";
import { POLITICA_PRIVACIDADE, TERMOS_DE_USO, VERSAO_TERMOS } from "@/lib/content/legal";
import { precisaAceitarTermos } from "@/lib/comercial/aceite";

export const metadata: Metadata = { title: "Termos de uso — ValuM&A" };

/**
 * RG-101: tela de aceite no primeiro acesso (e a cada nova versão). Fica fora
 * do grupo (app) de propósito: o layout de (app) redireciona para cá quem
 * ainda não aceitou, e esta página não pode passar pelo mesmo bloqueio.
 */
export default async function AceiteTermosPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const { data: perfil } = await supabase
    .from("users")
    .select("termos_versao_aceita")
    .eq("id", user.id)
    .single();

  if (!precisaAceitarTermos(perfil?.termos_versao_aceita, VERSAO_TERMOS)) {
    redirect("/dashboard");
  }

  const versaoAnterior = Boolean(perfil?.termos_versao_aceita);

  return (
    <div className="flex min-h-full flex-1 flex-col">
      <header className="border-b border-zinc-900/5 px-6 py-3 dark:border-white/5">
        <BrandLogo />
      </header>
      <main className="mx-auto flex w-full max-w-3xl flex-1 flex-col gap-6 p-6 sm:p-8">
        <div className="flex flex-col gap-2">
          <h1 className="text-2xl font-semibold tracking-tight text-ink dark:text-zinc-50">
            {versaoAnterior ? "Atualizamos nossos termos" : "Antes de continuar"}
          </h1>
          <p className="text-sm text-zinc-600 dark:text-zinc-400">
            Para usar o ValuM&amp;A, leia e aceite os Termos de uso e a Política de privacidade.
          </p>
          <AvisoVersao />
        </div>

        <section className="flex max-h-80 flex-col gap-4 overflow-y-auto rounded-2xl border border-zinc-900/5 bg-white p-6 dark:border-white/5 dark:bg-zinc-900">
          <h2 className="text-lg font-semibold text-ink dark:text-zinc-50">Termos de uso</h2>
          <ConteudoLegal secoes={TERMOS_DE_USO} />
        </section>

        <section className="flex max-h-80 flex-col gap-4 overflow-y-auto rounded-2xl border border-zinc-900/5 bg-white p-6 dark:border-white/5 dark:bg-zinc-900">
          <h2 className="text-lg font-semibold text-ink dark:text-zinc-50">Política de privacidade</h2>
          <ConteudoLegal secoes={POLITICA_PRIVACIDADE} />
        </section>

        <AceiteTermosForm />
      </main>
    </div>
  );
}
