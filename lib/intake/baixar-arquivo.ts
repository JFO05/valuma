import { createClient } from "@/lib/supabase/client";
import { BUCKET_DOCUMENTOS } from "@/lib/intake/schema-documentos";

/**
 * Baixa um arquivo do bucket de documentos com a sessão de quem está logado
 * (a policy de Storage decide se pode). Uso só no navegador. Devolve a
 * mensagem de erro, ou `null` quando o download começou.
 */
export async function baixarArquivo(path: string, nome: string): Promise<string | null> {
  const supabase = createClient();
  const { data, error } = await supabase.storage.from(BUCKET_DOCUMENTOS).createSignedUrl(path, 60, { download: nome });

  if (error || !data) {
    return `Não foi possível baixar "${nome}": ${error?.message ?? "erro desconhecido"}`;
  }

  window.location.assign(data.signedUrl);
  return null;
}
