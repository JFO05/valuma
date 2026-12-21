import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { AppShell } from "@/components/app-shell";
import { souAdmin } from "@/lib/contratos/servidor";
import { precisaAceitarTermos } from "@/lib/comercial/aceite";
import { VERSAO_TERMOS } from "@/lib/content/legal";
import { carregarMinhaMarca } from "@/lib/marca/servidor";

/**
 * Layout compartilhado por /dashboard, /intake e /processos — o "grupo" de
 * rotas autenticadas do produto (ver lib/supabase/middleware.ts para a lista
 * equivalente de PROTECTED_PATHS). Move o header comum (components/
 * app-shell.tsx) pra fora de cada página individual.
 */
export default async function AppLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const supabase = await createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  // Redundante com o middleware (que já redireciona rotas protegidas sem
  // sessão), mas mantém este layout correto mesmo se um dia for reutilizado
  // fora do middleware atual.
  if (!user) {
    redirect("/login");
  }

  const [{ data: profile }, ehAdmin] = await Promise.all([
    supabase.from("users").select("nome_completo, termos_versao_aceita").eq("id", user.id).single(),
    souAdmin(supabase),
  ]);

  // RG-101: sem aceite da versão atual dos termos, nenhuma página do app abre.
  if (precisaAceitarTermos(profile?.termos_versao_aceita, VERSAO_TERMOS)) {
    redirect("/aceite-termos");
  }

  // RG-113: marca do escritório no header. Falha ao carregar a marca não
  // derruba o app — segue com a marca ValuM&A.
  const { marca, podeConfigurar } = await carregarMinhaMarca(supabase, user.email).catch((erro) => {
    console.error("[marca] Não foi possível carregar a marca do contrato:", erro);
    return { marca: null, podeConfigurar: false };
  });

  return (
    <AppShell
      email={user.email}
      nomeCompleto={profile?.nome_completo ?? null}
      ehAdmin={ehAdmin}
      marca={marca}
      podeConfigurarMarca={podeConfigurar}
    >
      {children}
    </AppShell>
  );
}
