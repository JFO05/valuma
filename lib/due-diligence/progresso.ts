import { AREAS_DD, type AreaDd, type ItemDd } from "@/lib/due-diligence/itens";

export const STATUS_ITEM_DD = ["pendente", "entregue", "nao_se_aplica"] as const;
export type StatusItemDd = (typeof STATUS_ITEM_DD)[number];

export const STATUS_ITEM_DD_LABELS: Record<StatusItemDd, string> = {
  pendente: "Pendente",
  entregue: "Entregue",
  nao_se_aplica: "Não se aplica",
};

/** Estado por item (item_id -> status). Item sem registro = pendente. */
export type EstadoDd = Record<string, StatusItemDd>;

export interface ProgressoArea {
  area: AreaDd;
  concluidos: number;
  total: number;
  percentual: number;
}

export interface ProgressoDd {
  concluidos: number;
  total: number;
  percentual: number;
  porArea: ProgressoArea[];
}

function percentual(concluidos: number, total: number): number {
  return total === 0 ? 100 : Math.round((concluidos / total) * 100);
}

export function statusDoItem(estado: EstadoDd, itemId: string): StatusItemDd {
  return estado[itemId] ?? "pendente";
}

/** RG-105: concluído = entregue ou "não se aplica", sobre os itens aplicáveis ao processo. */
export function calcularProgressoDd(itens: ItemDd[], estado: EstadoDd): ProgressoDd {
  const concluido = (item: ItemDd) => statusDoItem(estado, item.id) !== "pendente";

  const porArea = AREAS_DD.map((area) => {
    const daArea = itens.filter((item) => item.area === area);
    const concluidos = daArea.filter(concluido).length;
    return { area, concluidos, total: daArea.length, percentual: percentual(concluidos, daArea.length) };
  }).filter((p) => p.total > 0);

  const concluidos = itens.filter(concluido).length;
  return { concluidos, total: itens.length, percentual: percentual(concluidos, itens.length), porArea };
}
