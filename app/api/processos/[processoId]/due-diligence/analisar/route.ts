import { NextResponse } from "next/server";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { MENSAGEM_SEM_CONTRATO, podeEditarProcesso, registrarUsoIa } from "@/lib/contratos/servidor";
import { consolidarDadosProcesso } from "@/lib/valuation/consolidar";
import { BUCKET_DOCUMENTOS } from "@/lib/intake/schema-documentos";
import { itemDdPorId } from "@/lib/due-diligence/itens";
import { carregarEstadoItensDd } from "@/lib/due-diligence/carregar";
import { arquivosDoProcesso, formatoLeitura, mediaTypeImagem, motivoNaoLegivel } from "@/lib/due-diligence/leitura";
import { ErroLeituraDocumento, lerDocumentoComIA, MODELO_LEITURA } from "@/lib/ai/leitura-documento";

// PDFs longos podem levar mais de um minuto para ser lidos.
export const maxDuration = 300;

const corpoSchema = z.object({ path: z.string().min(1).max(600) });

/**
 * Lê um documento do processo com a IA (RG-109 a RG-111). Só a equipe com
 * contrato vigente; conta no limite mensal do contrato (tipo
 * leitura_documento). Só arquivos registrados no processo (intake ou anexos
 * da DD) podem ser lidos.
 */
export async function POST(
  request: Request,
  { params }: RouteContext<"/api/processos/[processoId]/due-diligence/analisar">,
) {
  const { processoId } = await params;

  const corpo = corpoSchema.safeParse(await request.json().catch(() => null));
  if (!corpo.success) return NextResponse.json({ error: "Arquivo não informado." }, { status: 400 });

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "Não autenticado." }, { status: 401 });

  const { data: processo } = await supabase.from("processos").select("id").eq("id", processoId).maybeSingle();
  if (!processo) return NextResponse.json({ error: "Processo não encontrado." }, { status: 404 });

  if (!(await podeEditarProcesso(supabase, processoId))) {
    return NextResponse.json({ error: MENSAGEM_SEM_CONTRATO }, { status: 403 });
  }

  const [dados, estadoItens] = await Promise.all([
    consolidarDadosProcesso(processoId),
    carregarEstadoItensDd(supabase, processoId),
  ]);

  const arquivos = arquivosDoProcesso(
    dados.documentos.arquivos,
    [...estadoItens.values()].map((e) => ({
      itemId: e.itemId,
      categoria: itemDdPorId(e.itemId)?.categoriaDocumento ?? null,
      arquivos: e.arquivos,
    })),
  );
  const arquivo = arquivos.find((a) => a.path === corpo.data.path);
  if (!arquivo || !arquivo.path.startsWith(`${processoId}/`)) {
    return NextResponse.json({ error: "Arquivo não encontrado neste processo." }, { status: 404 });
  }

  const motivo = motivoNaoLegivel(arquivo);
  if (motivo) return NextResponse.json({ error: motivo }, { status: 422 });
  const formato = formatoLeitura(arquivo.tipo, arquivo.nome)!;

  // Baixa antes de registrar o uso: falha de download não consome o limite.
  const { data: blob, error: downloadError } = await supabase.storage.from(BUCKET_DOCUMENTOS).download(arquivo.path);
  if (downloadError || !blob) {
    return NextResponse.json({ error: "Não foi possível baixar o arquivo para leitura." }, { status: 502 });
  }
  const base64 = Buffer.from(await blob.arrayBuffer()).toString("base64");

  // RG-110: uso registrado antes da chamada à IA.
  const uso = await registrarUsoIa(supabase, processoId, "leitura_documento");
  if (!uso.ok) return NextResponse.json({ error: uso.error }, { status: uso.status });

  let resultado;
  try {
    resultado = await lerDocumentoComIA({
      formato,
      base64,
      mediaTypeImagem: formato === "imagem" ? mediaTypeImagem(arquivo.tipo, arquivo.nome) : null,
      nome: arquivo.nome,
      categoria: arquivo.categoria,
      dados,
    });
  } catch (erro) {
    if (erro instanceof ErroLeituraDocumento) return NextResponse.json({ error: erro.message }, { status: 502 });
    throw erro;
  }

  const { error: saveError } = await supabase.from("dd_leituras").upsert(
    {
      processo_id: processoId,
      path: arquivo.path,
      nome: arquivo.nome,
      resultado,
      modelo: MODELO_LEITURA,
      criado_em: new Date().toISOString(),
    },
    { onConflict: "processo_id,path" },
  );
  if (saveError) return NextResponse.json({ error: saveError.message }, { status: 500 });

  return NextResponse.json({ ok: true });
}
