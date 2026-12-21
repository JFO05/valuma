import type { MarcaAtiva } from "@/lib/marca/marca";

/**
 * Marca do escritório no header do app (RG-113): logo (ou nome na cor da
 * marca) mais um "com ValuM&A" discreto. Sem marca, o AppShell usa o
 * BrandLogo de sempre.
 */
export function MarcaHeader({ marca }: { marca: MarcaAtiva }) {
  return (
    <span className="inline-flex items-center gap-2">
      <span className="inline-flex h-11 items-center rounded-xl bg-white px-2 py-1 shadow-sm ring-1 ring-black/5 dark:ring-white/10">
        {marca.logoUrl ? (
          // Logo vem do bucket público "marcas"; next/image exigiria configurar domínio remoto.
          // eslint-disable-next-line @next/next/no-img-element
          <img src={marca.logoUrl} alt={marca.nome} className="h-9 w-auto max-w-[180px] object-contain" />
        ) : (
          <span className="px-1 text-base font-semibold tracking-tight" style={{ color: marca.cor }}>
            {marca.nome}
          </span>
        )}
      </span>
      <span className="hidden text-xs text-zinc-400 sm:inline">com ValuM&amp;A</span>
    </span>
  );
}
