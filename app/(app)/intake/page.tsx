import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

/**
 * Acessar /intake diretamente (ex: botão "Novo Valuation" do dashboard) cria
 * um processo novo em branco e já redireciona para a primeira fase.
 */
export default async function NewIntakePage() {
  const supabase = await createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/login");
  }

  // RG-92/RG-93: só quem é membro de um contrato vigente cria processos, e o
  // processo nasce vinculado a esse contrato (a policy de insert confere o
  // mesmo critério).
  const { data: contratoId, error: contratoError } = await supabase.rpc("meu_contrato_vigente");
  if (contratoError) {
    throw new Error(`Não foi possível verificar o seu contrato: ${contratoError.message}`);
  }
  if (!contratoId) {
    redirect("/dashboard?sem-contrato=1");
  }

  // "Novo processo — DD/MM" em vez de um "Empresa sem nome" genérico igual
  // pra todos: com mais de um processo ainda sem nome preenchido, os cards
  // do dashboard ficavam indistinguíveis entre si (achado durante a revisão
  // de UX, fora da numeração das Fases 1-6).
  const dataCriacao = new Date().toLocaleDateString("pt-BR", {
    day: "2-digit",
    month: "2-digit",
  });

  const { data: processo, error } = await supabase
    .from("processos")
    .insert({ user_id: user.id, contrato_id: contratoId, nome_empresa: `Novo processo — ${dataCriacao}` })
    .select("id")
    .single();

  if (error || !processo) {
    throw new Error(
      error?.message ?? "Não foi possível criar um novo processo.",
    );
  }

  // V2: Motor de Análise é a primeira etapa — o usuário escolhe como o
  // ValuM&A vai calcular antes de preencher qualquer dado da empresa.
  redirect(`/intake/${processo.id}/motor`);
}
