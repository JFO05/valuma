import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { AppShell } from "@/components/app-shell";
import { souAdmin } from "@/lib/contratos/servidor";
import { precisaAceitarTermos } from "@/lib/comercial/aceite";
import { VERSAO_TERMOS } from "@/lib/content/legal";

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

  return (
    <AppShell email={user.email} nomeCompleto={profile?.nome_completo ?? null} ehAdmin={ehAdmin}>
      {children}
    </AppShell>
  );
}
