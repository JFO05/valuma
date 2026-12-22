import Link from "next/link";
import { BrandLogo } from "@/components/brand-logo";
import { PerfilMenu } from "@/components/perfil-menu";
import { ThemeToggle } from "@/components/ui/theme-toggle";
import { MarcaHeader } from "@/components/marca/marca-header";
import type { MarcaAtiva } from "@/lib/marca/marca";

/**
 * Header persistente de todas as páginas autenticadas (dashboard, intake,
 * resultado) — ver app/(app)/layout.tsx. Antes desta introdução, cada página
 * reinventava (ou simplesmente não tinha) uma forma de voltar ou de saber
 * quem estava logado; isso concentra as duas coisas num único lugar
 * previsível, sempre no mesmo canto da tela.
 *
 * A marca é sempre um link para /dashboard: nas etapas do intake, isso
 * convive com o botão "Voltar para o Dashboard" (components/intake/
 * voltar-dashboard-button.tsx), que fica desabilitado enquanto o autosave
 * está em andamento — essa marca no header NÃO tem essa trava, então o botão
 * de baixo continua sendo o caminho "seguro" recomendado durante o
 * preenchimento; a marca é o atalho padrão de qualquer app (clique no logo
 * volta ao início).
 */
export function AppShell({
  email,
  nomeCompleto,
  ehAdmin = false,
  marca = null,
  podeConfigurarMarca = false,
  membroDeContrato = false,
  children,
}: {
  email?: string | null;
  nomeCompleto?: string | null;
  /** Administrador da plataforma (RG-97): mostra o atalho para /admin. */
  ehAdmin?: boolean;
  /** Marca do escritório do contrato do usuário (RG-113); null = marca ValuM&A. */
  marca?: MarcaAtiva | null;
  /** Membro de contrato de escritório: mostra "Marca do escritório" no menu. */
  podeConfigurarMarca?: boolean;
  /** Membro de algum contrato: mostra o atalho da carteira de compradores (RG-117). */
  membroDeContrato?: boolean;
  children: React.ReactNode;
}) {
  return (
    <div className="flex min-h-full flex-1 flex-col">
      <header className="print:hidden sticky top-0 z-30 flex items-center justify-between border-b border-zinc-900/5 bg-[#fafaf9]/90 px-6 py-3 backdrop-blur-md dark:border-white/5 dark:bg-[#0a0a0a]/90">
        <Link href="/dashboard" aria-label={marca ? marca.nome : "ValuM&A"}>
          {marca ? <MarcaHeader marca={marca} /> : <BrandLogo />}
        </Link>

        <div className="flex items-center gap-2">
          {membroDeContrato && (
            <Link
              href="/compradores"
              className="rounded-full px-3 py-1.5 text-sm font-medium text-zinc-600 transition-colors hover:text-ink dark:text-zinc-400 dark:hover:text-zinc-50"
            >
              Compradores
            </Link>
          )}
          {ehAdmin && (
            <Link
              href="/admin"
              className="rounded-full px-3 py-1.5 text-sm font-medium text-zinc-600 transition-colors hover:text-ink dark:text-zinc-400 dark:hover:text-zinc-50"
            >
              Administração
            </Link>
          )}
          <ThemeToggle />
          {email && (
            <PerfilMenu email={email} nomeCompleto={nomeCompleto ?? null} podeConfigurarMarca={podeConfigurarMarca} />
          )}
        </div>
      </header>

      <div className="flex flex-1 flex-col">{children}</div>
    </div>
  );
}
