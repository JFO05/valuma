# ValuM&A — Regras de Negócio v9.0 (extensão da v8.0)

**Versão:** 9.0
**Status:** IMPLEMENTADA
**Data:** 2026-12-20
**Finalidade:** white-label para escritórios. O escritório que atende os próprios clientes pelo ValuM&A passa a ver a própria marca (logo, nome e cor) no app e nos documentos que entrega. Nenhuma regra anterior é alterada.

A numeração continua a sequência da v8.0, que terminou em RG-111. Esta versão começa em **RG-112**.

---

## M. Marca do escritório

### RG-112 — Marca própria só para contratos de escritório

**Regra:** cada contrato do tipo escritório pode ter uma marca: nome (1 a 80 caracteres), cor principal (`#rrggbb`) e logo opcional. Contratos de empresa usam a marca ValuM&A. Se o tipo do contrato deixar de ser escritório, a marca salva deixa de aparecer, mas não é apagada. Não há domínio próprio por escritório, então o login e o middleware não mudam.
**Justificativa:** o white-label serve ao escritório que apresenta o trabalho como seu. A empresa atendida diretamente é cliente do ValuM&A.
**Impacto esperado:** tabela `contrato_marcas` (uma linha por contrato); `marcaPermitida` (`lib/marca/marca.ts`); função `contrato_aceita_marca`.
**Critério de aceite:** verificado em `scripts/testar-marca.ts` ("Contrato com marca"). No banco, a marca de um contrato que não é de escritório não é lida.

### RG-113 — Marca no topo do app para a equipe

**Regra:** para os membros de um contrato de escritório com marca, o header do app mostra o logo do escritório, ou o nome na cor da marca se não houver logo, seguido de um "com ValuM&A" discreto. Sem marca, o header continua com o logo ValuM&A. Contrato encerrado mantém a marca: o app fica somente leitura (RG-94), mas continua sendo do escritório. Falha ao carregar a marca não derruba o app; ele segue com a marca ValuM&A.
**Justificativa:** a equipe do escritório trabalha num ambiente com a sua identidade.
**Impacto esperado:** `marcaDoMeuContrato` (`lib/marca/servidor.ts`); `components/marca/marca-header.tsx`; `components/app-shell.tsx` e `app/(app)/layout.tsx`.
**Critério de aceite:** com a marca configurada, o header muda para os membros do contrato.

### RG-114 — Marca nos PDFs, também para o profissional convidado

**Regra:** o cabeçalho dos PDFs do resultado e dos documentos de M&A (Teaser, NDA e IM) traz o logo e o nome do escritório, com uma linha na cor da marca. A marca é a do contrato do processo, e quem lê o processo também a vê: a equipe e o profissional convidado com acesso ativo, que imprimem os mesmos PDFs. No Teaser, a marca do escritório pode aparecer, porque o anonimato da RG-86 protege a empresa vendida, não a assessoria que apresenta o teaser.
**Justificativa:** o que sai para o comprador ou para o cliente final é o entregável do escritório.
**Impacto esperado:** `carregarMarcaDoProcesso`; `CabecalhoDocumento` (`components/marca/marca-documento.tsx`) nas páginas de resultado e de documento; função `pode_ver_marca`.
**Critério de aceite:** ao imprimir o resultado ou um documento de um processo do contrato com marca, o cabeçalho sai com a marca do escritório, inclusive na conta do profissional convidado.

### RG-115 — Crédito discreto, cor legível e logo seguro

**Regra:**
- Os PDFs com marca do escritório terminam com a linha pequena "Preparado com ValuM&A". Sem marca, o PDF já é ValuM&A e não tem o rodapé.
- A cor precisa de contraste mínimo de 3:1 sobre branco (WCAG). Cores mais claras são recusadas com a explicação.
- O logo deve ser PNG, JPG ou WEBP de até 1 MB. SVG é recusado, porque pode carregar script.
- Os logos ficam num bucket público (`marcas`), porque logo não é sigiloso e o `<img>` do PDF precisa carregar sem URL assinada. A gravação no bucket exige permissão de editar a marca daquele contrato.
**Justificativa:** o crédito divulga o produto sem competir com a marca do escritório. Uma cor clara some no PDF.
**Impacto esperado:** `RodapeDocumento`; `marcaSchema`, `corLegivel` e `validarLogo`; bucket `marcas` (1 MB, PNG/JPG/WEBP) e as policies `marcas_insert`, `marcas_update` e `marcas_delete` (via `pode_editar_marca_pasta`).
**Critério de aceite:** verificado em `scripts/testar-marca.ts` ("Cor legível", "Formulário da marca" e "Logo").

### RG-116 — Quem configura a marca

**Regra:** o administrador configura a marca de qualquer contrato de escritório na página do contrato em `/admin`. Os membros do contrato configuram em "Marca do escritório" (`/configuracoes/marca`, link no menu de perfil) enquanto o contrato estiver vigente. Depois disso, a tela fica somente leitura. "Remover marca" apaga a marca e o logo, e o app volta à marca ValuM&A. Trocar o logo apaga o arquivo anterior. A tela mostra uma prévia do cabeçalho do PDF.
**Justificativa:** o escritório ajusta a própria identidade sem depender do administrador, no mesmo critério de vigência da edição de processos.
**Impacto esperado:** função `pode_editar_marca` (admin, ou membro com contrato vigente, e sempre só para contrato de escritório); actions em `app/(app)/configuracoes/marca/actions.ts`; `components/marca/marca-form.tsx`.
**Critério de aceite:** no banco, simulando sessões, o admin edita, um usuário de fora não edita nem vê, e uma pasta inválida no bucket é recusada. No navegador, um membro configura a marca e vê o header mudar.
