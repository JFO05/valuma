import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { MENSAGEM_SEM_CONTRATO, podeEditarProcesso, registrarUsoIa } from "@/lib/contratos/servidor";
import { consolidarDadosProcesso } from "@/lib/valuation/consolidar";
import { verificarCamposObrigatorios } from "@/lib/valuation/campos-obrigatorios";
import type { AnaliseIA } from "@/lib/valuation/types";
import { ErroGeracaoDocumento, gerarSecoesComIA, MODELO_DOCUMENTOS } from "@/lib/ai/documentos";
import { montarNda, VERSAO_TEMPLATE_NDA } from "@/lib/documentos/nda";
import { identificadoresVazados } from "@/lib/documentos/anonimizacao";
import { isTipoDocumento, type SecaoTexto } from "@/lib/documentos/tipos";

// Geração do IM pode passar de um minuto (saída longa do modelo).
export const maxDuration = 300;

/** Gera ou regenera um documento (RG-84 a RG-88). Só o dono do processo. */
export async function POST(
  _request: Request,
  { params }: RouteContext<"/api/processos/[processoId]/documentos/[tipo]">,
) {
  const { processoId, tipo } = await params;

  if (!isTipoDocumento(tipo)) {
    return NextResponse.json({ error: "Tipo de documento inválido." }, { status: 404 });
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.json({ error: "Não autenticado." }, { status: 401 });
  }

  const { data: processo, error: processoError } = await supabase
    .from("processos")
    .select("id")
    .eq("id", processoId)
    .maybeSingle();

  if (processoError || !processo) {
    return NextResponse.json({ error: "Processo não encontrado." }, { status: 404 });
  }

  if (!(await podeEditarProcesso(supabase, processoId))) {
    return NextResponse.json({ error: MENSAGEM_SEM_CONTRATO }, { status: 403 });
  }

  const dados = await consolidarDadosProcesso(processoId);

  if (tipo === "nda") {
    if (!dados.perfil.razaoSocial.trim()) {
      return NextResponse.json(
        { error: "Preencha a razão social na etapa Perfil para gerar o NDA." },
        { status: 422 },
      );
    }
  } else {
    const pendencias = verificarCamposObrigatorios(dados);
    if (pendencias.length > 0) {
      return NextResponse.json(
        {
          error: "Faltam informações obrigatórias do intake para gerar este documento.",
          pendencias,
        },
        { status: 422 },
      );
    }
  }

  const [{ data: intakeRows }, { data: resultadoRow }] = await Promise.all([
    supabase.from("intake_data").select("atualizado_em").eq("processo_id", processoId),
    supabase.from("resultados").select("analise_ia, atualizado_em").eq("processo_id", processoId).maybeSingle(),
  ]);

  const dadosAtualizadosEm = (intakeRows ?? []).reduce<string | null>(
    (max, row) => (!max || row.atualizado_em > max ? row.atualizado_em : max),
    null,
  );

  let secoes: SecaoTexto[];
  let modelo: string;

  if (tipo === "nda") {
    secoes = montarNda(dados.perfil);
    modelo = VERSAO_TEMPLATE_NDA;
  } else {
    // RG-96: uso registrado antes da chamada à IA (o NDA, sem IA, não conta).
    const uso = await registrarUsoIa(supabase, processoId, tipo);
    if (!uso.ok) {
      return NextResponse.json({ error: uso.error }, { status: uso.status });
    }

    try {
      secoes = await gerarSecoesComIA(tipo, dados, (resultadoRow?.analise_ia as AnaliseIA | undefined) ?? null);
    } catch (erro) {
      if (erro instanceof ErroGeracaoDocumento) {
        return NextResponse.json({ error: erro.message }, { status: 502 });
      }
      throw erro;
    }
    modelo = MODELO_DOCUMENTOS;

    if (tipo === "teaser") {
      const vazados = identificadoresVazados(secoes.map((s) => s.conteudo).join("\n"), dados.perfil);
      if (vazados.length > 0) {
        return NextResponse.json(
          {
            error: `O texto gerado citou ${vazados.join(", ")} da empresa, o que quebraria o anonimato do Teaser. Nada foi salvo — tente gerar novamente; se persistir, revise os campos de texto livre do intake que mencionam a empresa.`,
          },
          { status: 422 },
        );
      }
    }
  }

  const { error: saveError } = await supabase.from("documentos_gerados").upsert(
    {
      processo_id: processoId,
      tipo,
      secoes,
      modelo,
      gerado_em: new Date().toISOString(),
      editado_em: null,
      dados_atualizados_em: dadosAtualizadosEm,
      resultado_atualizado_em: resultadoRow?.atualizado_em ?? null,
    },
    { onConflict: "processo_id,tipo" },
  );

  if (saveError) {
    return NextResponse.json({ error: saveError.message }, { status: 500 });
  }

  return NextResponse.json({ ok: true });
}
