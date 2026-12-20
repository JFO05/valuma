import { AREA_DD_LABELS } from "@/lib/due-diligence/itens";
import type { ProgressoDd } from "@/lib/due-diligence/progresso";

function Barra({ percentual }: { percentual: number }) {
  return (
    <div className="h-1.5 w-full overflow-hidden rounded-full bg-zinc-100 dark:bg-zinc-800">
      <div className="h-full rounded-full bg-ink dark:bg-accent" style={{ width: `${percentual}%` }} />
    </div>
  );
}

/** Progresso do checklist de DD, geral e por área (RG-105). */
export function ResumoDd({ progresso }: { progresso: ProgressoDd }) {
  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-col gap-1">
        <div className="flex items-baseline justify-between">
          <span className="text-3xl font-semibold tabular-nums text-ink dark:text-zinc-50">{progresso.percentual}%</span>
          <span className="text-sm text-zinc-500 tabular-nums">
            {progresso.concluidos} de {progresso.total} itens concluídos
          </span>
        </div>
        <Barra percentual={progresso.percentual} />
      </div>
      <ul className="grid grid-cols-1 gap-x-6 gap-y-2 sm:grid-cols-2">
        {progresso.porArea.map((area) => (
          <li key={area.area} className="flex flex-col gap-1">
            <div className="flex justify-between text-xs text-zinc-500">
              <a href={`#area-${area.area}`} className="hover:text-ink hover:underline dark:hover:text-zinc-50">
                {AREA_DD_LABELS[area.area]}
              </a>
              <span className="tabular-nums">
                {area.concluidos}/{area.total}
              </span>
            </div>
            <Barra percentual={area.percentual} />
          </li>
        ))}
      </ul>
    </div>
  );
}
