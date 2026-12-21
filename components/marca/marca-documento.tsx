import { BrandLogo } from "@/components/brand-logo";
import type { MarcaAtiva } from "@/lib/marca/marca";

/**
 * Cabeçalho do PDF (RG-114): com marca do escritório, logo e nome com uma
 * linha na cor da marca; sem marca, o logo ValuM&A de sempre. Só aparece na
 * impressão — na tela, a marca já está no header do app.
 */
export function CabecalhoDocumento({ marca }: { marca: MarcaAtiva | null }) {
  if (!marca) {
    return (
      <div className="hidden print:block">
        <BrandLogo />
      </div>
    );
  }
  return (
    <div className="hidden print:block">
      <div className="flex items-center gap-3 border-b-2 pb-3" style={{ borderColor: marca.cor }}>
        {marca.logoUrl && (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={marca.logoUrl} alt="" className="h-12 w-auto max-w-[220px] object-contain" />
        )}
        <span className="text-lg font-semibold" style={{ color: marca.cor }}>
          {marca.nome}
        </span>
      </div>
    </div>
  );
}

/** Rodapé do PDF com marca (RG-115): crédito discreto ao ValuM&A. */
export function RodapeDocumento({ marca }: { marca: MarcaAtiva | null }) {
  if (!marca) return null;
  return <p className="hidden pt-6 text-center text-[10px] text-zinc-400 print:block">Preparado com ValuM&amp;A</p>;
}
