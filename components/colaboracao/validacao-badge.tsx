import { Badge } from "@/components/ui/badge";
import { STATUS_VALIDACAO_LABELS, type StatusValidacao } from "@/lib/colaboracao/schema";

const VARIANTE_POR_STATUS: Record<StatusValidacao, "sucesso" | "atencao" | "erro"> = {
  validado: "sucesso",
  com_ressalvas: "atencao",
  nao_validado: "erro",
};

export function ValidacaoBadge({ status }: { status: StatusValidacao | null }) {
  if (!status) return <Badge>Aguardando validação</Badge>;
  return <Badge variante={VARIANTE_POR_STATUS[status]}>{STATUS_VALIDACAO_LABELS[status]}</Badge>;
}
