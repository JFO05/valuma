import Link from "next/link";
import { BrandLogo } from "@/components/brand-logo";
import { TERMOS_PRELIMINARES, VERSAO_TERMOS, type SecaoLegal } from "@/lib/content/legal";
import { formatarData } from "@/lib/contratos/vigencia";

export function ConteudoLegal({ secoes }: { secoes: SecaoLegal[] }) {
  return (
    <div className="flex flex-col gap-6">
      {secoes.map((secao) => (
        <section key={secao.titulo} className="flex flex-col gap-2">
          <h2 className="text-base font-semibold text-ink dark:text-zinc-50">{secao.titulo}</h2>
          {secao.paragrafos.map((paragrafo, i) => (
            <p key={i} className="text-sm leading-relaxed text-zinc-700 dark:text-zinc-300">
              {paragrafo}
            </p>
          ))}
        </section>
      ))}
    </div>
  );
}

export function AvisoVersao() {
  return (
    <div className="flex flex-col gap-2">
      <p className="text-xs text-zinc-500">Versão de {formatarData(VERSAO_TERMOS)}</p>
      {TERMOS_PRELIMINARES && (
        <p className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900 dark:border-amber-900 dark:bg-amber-950 dark:text-amber-200">
          Versão preliminar, sujeita a revisão jurídica. Os dados de identificação do prestador ainda serão completados.
        </p>
      )}
    </div>
  );
}

/** Página pública de texto legal (termos de uso / privacidade — RG-100). */
export function PaginaLegal({ titulo, secoes }: { titulo: string; secoes: SecaoLegal[] }) {
  return (
    <div className="flex min-h-full flex-1 flex-col">
      <header className="flex items-center justify-between border-b border-zinc-900/5 px-6 py-3 dark:border-white/5">
        <Link href="/" aria-label="ValuM&amp;A">
          <BrandLogo />
        </Link>
        <nav className="flex gap-4 text-sm text-zinc-600 dark:text-zinc-400">
          <Link href="/termos" className="hover:text-ink dark:hover:text-zinc-50">Termos de uso</Link>
          <Link href="/privacidade" className="hover:text-ink dark:hover:text-zinc-50">Privacidade</Link>
        </nav>
      </header>
      <main className="mx-auto flex w-full max-w-3xl flex-1 flex-col gap-6 p-6 sm:p-8">
        <h1 className="text-2xl font-semibold tracking-tight text-ink dark:text-zinc-50">{titulo}</h1>
        <AvisoVersao />
        <ConteudoLegal secoes={secoes} />
      </main>
    </div>
  );
}
