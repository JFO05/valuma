import type { Metadata } from "next";
import Link from "next/link";
import { BrandLogo } from "@/components/brand-logo";
import { FormularioProposta } from "@/components/comercial/formulario-proposta";

export const metadata: Metadata = { title: "Solicitar proposta — ValuM&A" };

/** RG-102: o ValuM&A é contratado por contrato de serviço — a entrada comercial é esta página, não o cadastro. */
export default function SolicitarPropostaPage() {
  return (
    <div className="flex min-h-full flex-1 flex-col">
      <header className="flex items-center justify-between border-b border-zinc-900/5 px-6 py-3 dark:border-white/5">
        <Link href="/" aria-label="ValuM&amp;A">
          <BrandLogo />
        </Link>
        <Link href="/login" className="text-sm text-zinc-600 hover:text-ink dark:text-zinc-400 dark:hover:text-zinc-50">
          Já sou cliente — entrar
        </Link>
      </header>
      <main className="mx-auto flex w-full max-w-2xl flex-1 flex-col gap-6 p-6 sm:p-10">
        <div className="flex flex-col gap-2">
          <h1 className="text-3xl font-semibold tracking-tight text-ink dark:text-zinc-50">Solicitar proposta</h1>
          <p className="text-sm text-zinc-600 dark:text-zinc-400">
            O ValuM&amp;A é oferecido por contrato de serviço, para empresas que querem se preparar para uma operação de M&amp;A e para escritórios que atendem várias empresas. Conte sobre o seu caso e retornamos com a proposta.
          </p>
        </div>
        <FormularioProposta />
      </main>
    </div>
  );
}
