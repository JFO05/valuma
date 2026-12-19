# ValuM&A — Regras de Negócio v3.0 (extensão da v2.0)

**Versão:** 3.0
**Status:** IMPLEMENTADA
**Data:** 2026-12-18
**Finalidade:** registrar as regras **novas** introduzidas pelo Motor Especialista — primeira evolução de produto feita depois do encerramento do escopo acadêmico do TCC (ver `docs/DECISOES_MVP.md`/`docs/AUDITORIA_REGRAS_NEGOCIO.md` DEC-01/DEC-02, que deixavam esta decisão explicitamente em aberto para "a próxima fase"). Este documento **estende** `docs/REGRAS_NEGOCIO_VALUMA_V2.md` — nenhuma regra da v1.0/v2.0 foi alterada, revogada ou reinterpretada; onde a v3.0 substitui o efeito prático de uma regra anterior sob uma condição específica (Motor Especialista selecionado), isso é declarado explicitamente, com a condição de ativação.

A numeração continua a sequência da v2.0 (que terminou em RG-71): esta versão começa em **RG-72**.

---

## G. Motor Especialista

### RG-72 — Motor Especialista: superset do Motor Configurável

**Regra:** o Motor Especialista é um terceiro tipo de motor, selecionável na etapa "Motor de Análise" do intake. Ele inclui tudo o que o Motor Configurável permite ajustar (RG-59) — quais métodos participam, pesos, múltiplo de EBITDA manual, crescimento/taxa de desconto/horizonte do DCF — e acrescenta 4 recursos opcionais, cada um com seu próprio toggle, nunca ativado por padrão: valor terminal (RG-73), origem do crescimento por histórico (RG-74), prêmio de taxa por porte (RG-75) e múltiplo de EBITDA por setor (RG-76). As condições de aplicabilidade dos métodos (RG-20/RG-21 da v1.0) e a proibição de renormalização de pesos (RG-22 da v1.0) continuam valendo exatamente como no Motor Configurável — o Especialista não as altera.
**Justificativa:** decisão de produto pós-TCC — ver memória `valuma-escopo-mvp-vs-produto-final`: o escopo completo original do ValuM&A volta a ser perseguido a partir de dezembro/2026, começando pela frente de valuation mais sofisticado. O card "Especialista" já existia reservado desde a V2 (RG-62) exatamente para este propósito.
**Impacto esperado:** `MOTOR_TIPOS` em `lib/valuation/motor.ts` ganha `"especialista"`; `ConfiguracaoMotor.especialista?: ConfiguracaoEspecialista` em `lib/valuation/calcular.ts` — sub-objeto 100% opcional, ausente para todo processo Essencial/Configurável (e todo `motor_snapshot` já persistido antes desta versão), preservando a saída numérica de ambos sem nenhuma mudança.
**Critério de aceite:** com `especialista` ausente da configuração, `calcularValuation` produz exatamente o mesmo resultado que produzia antes desta versão, para os mesmos dados de entrada — verificado em `scripts/testar-motor.ts` ("Regressão: Especialista com `especialista` ausente produz saída idêntica ao Configurável equivalente").

### RG-73 — Valor terminal (Gordon Growth): invariante g < taxaDesconto

**Regra:** quando ativado, o DCF simplificado soma, ao final do horizonte projetado, o valor presente de uma perpetuidade de Gordon Growth: `VP_terminal = [fluxo_do_último_ano × (1 + g) ÷ (taxaDesconto − g)] ÷ (1 + taxaDesconto)^horizonte`, onde `g` é o crescimento na perpetuidade configurado pelo usuário. A configuração é **inválida** (bloqueia a navegação/geração) sempre que `g >= taxaDesconto` — matematicamente o denominador zera ou inverte o sinal, produzindo um valor sem significado econômico.
**Justificativa:** valor terminal é a forma padrão, na prática de valuation, de capturar o valor de uma empresa além do horizonte explicitamente projetado — sua ausência (comportamento do Motor Essencial/Configurável, mantido inalterado) é uma simplificação conservadora, não um erro; mas quando o usuário opta por incluí-lo, o sistema não pode permitir um parâmetro que invalida a própria fórmula.
**Impacto esperado:** `calcularDcfSimplificado` (`lib/valuation/calcular.ts`) ganha um parâmetro opcional `valorTerminal`; `configuracaoEspecialistaValida` (`lib/valuation/motor.ts`) reprova `g >= taxaDesconto`.
**Critério de aceite:** com `valorTerminalAtivo: true` e `g < taxaDesconto`, `vpValorTerminal` é um número não-nulo somado a `evDcf`; com `g >= taxaDesconto`, `configuracaoMotorValida("especialista", ...)` retorna `false` e a navegação/geração fica bloqueada. Verificado em `scripts/testar-motor.ts` ("Valor terminal (Gordon Growth)").

### RG-74 — Crescimento por CAGR histórico: disponibilidade e fallback explícito

**Regra:** como alternativa à taxa de crescimento fixa do DCF, o usuário pode escolher que a taxa seja calculada a partir do histórico real de EBITDA da empresa (CAGR — taxa composta de crescimento anual), usando apenas os anos do DRE com EBITDA informado e positivo, considerando só os dois anos extremos (mais antigo e mais recente) desse conjunto. Essa opção só fica disponível com pelo menos 2 anos qualificados; com 0 ou 1 ano, o CAGR é indisponível (`null`) e a configuração com `origemCrescimento: "historico"` é **inválida** — o sistema nunca substitui a ausência de dado por uma taxa fabricada (ex.: 0%).
**Justificativa:** usar o crescimento histórico real da própria empresa, quando disponível, é mais fiel à sua trajetória do que uma taxa fixa de mercado — mas uma estimativa com 1 único ponto de dado (ou nenhum) não é uma taxa de crescimento válida, e apresentá-la como se fosse violaria o mesmo princípio de RG-31/RG-33 da v1.0 (nunca inventar um dado no lugar de uma ausência).
**Impacto esperado:** `calcularCagrHistorico(dre)` em `lib/valuation/calcular.ts`, usa `anosDreComDados` (já existente); `configuracaoEspecialistaValida` reprova `origemCrescimento: "historico"` sem CAGR calculável.
**Critério de aceite:** com 1 ano de dados, `calcularCagrHistorico` retorna `null` e a configuração correspondente é inválida; com 2+ anos, retorna o CAGR exato entre os extremos qualificados, ignorando anos intermediários com EBITDA ≤ 0. Verificado em `scripts/testar-motor.ts` ("Crescimento por CAGR histórico").

### RG-75 — Prêmio de porte: tabela ilustrativa, não auditada, somada à taxa de desconto

**Regra:** quando ativado, soma-se à taxa de desconto do DCF um prêmio de risco dependente do porte da empresa (campo já existente `perfil.porte`: micro/pequena/média), vindo de uma tabela fixa (`PREMIO_PORTE` em `lib/valuation/premio-porte.ts`). Esta tabela é uma estimativa **ilustrativa/genérica** composta pelo ValuM&A — não é dado de mercado auditado, não substitui um WACC completo calculado por um profissional, e precisa ser apresentada na UI com o mesmo registro de aviso do disclaimer oficial de resultado.
**Justificativa:** empresas menores são, na prática de valuation, tipicamente percebidas como mais arriscadas (menor liquidez, mais dependência de pessoas-chave, menos diversificação de clientes) — mas como não há nenhuma fonte de dados de mercado plugada neste projeto, a tabela precisa ser honestamente rotulada como referência genérica, nunca apresentada como benchmark real.
**Impacto esperado:** `lib/valuation/premio-porte.ts` (novo); `taxaDescontoEfetiva` em `ResultadoCalculoValuation`/`ExplicabilidadeValuation`.
**Critério de aceite:** com `premioPorteAtivo: true`, `taxaDescontoEfetiva = taxaDesconto + PREMIO_PORTE[porte]`; com `false`, `taxaDescontoEfetiva = taxaDesconto`, sem nenhum ajuste. Verificado em `scripts/testar-motor.ts` ("Prêmio de porte").

### RG-76 — Múltiplo setorial: tabela ilustrativa, não auditada, degradação graciosa

**Regra:** quando ativado, o múltiplo de EBITDA manual é substituído pelo múltiplo padrão do setor informado no Perfil (`MULTIPLOS_SETORIAIS` em `lib/valuation/multiplos-setoriais.ts`), também uma tabela **ilustrativa/genérica**, não auditada (mesma ressalva de RG-75). Quando o setor não bate com nenhuma categoria da tabela — processo com setor em texto livre legado (RG-77), ou setor `"outros"` — o sistema usa o múltiplo manual configurado normalmente. Diferente de RG-73/RG-74, esta condição **nunca bloqueia** a navegação ou a geração do resultado — degrada silenciosamente para o múltiplo manual, com um aviso visível na UI.
**Justificativa:** decisão explícita de produto: um setor não classificado é um estado de dado legítimo (processo antigo, ou setor genuinamente fora da taxonomia atual), não um erro que deva impedir o usuário de gerar seu resultado.
**Impacto esperado:** `lib/valuation/multiplos-setoriais.ts` (novo); `multiploEbitdaEfetivo`/`multiploSetorialAplicado` em `ResultadoCalculoValuation`/`ExplicabilidadeValuation`.
**Critério de aceite:** com um setor reconhecido pela tabela, `multiploEbitdaEfetivo` = múltiplo padrão do setor e `multiploSetorialAplicado = true`; com um setor não reconhecido (incluindo `"outros"` e texto livre legado), `multiploEbitdaEfetivo` = múltiplo manual configurado e `multiploSetorialAplicado = false`, sem bloquear nada. Verificado em `scripts/testar-motor.ts` ("Múltiplo setorial").

### RG-77 — Migração não destrutiva do campo "setor": texto livre → lista fixa

**Regra:** o campo `setor` do Perfil passa a ser preenchido via uma lista fixa de ~20 categorias (`SETOR_OPTIONS`/`SETOR_LABELS` em `lib/intake/schema-perfil.ts`) na interface, necessária para que o múltiplo setorial (RG-76) funcione de forma confiável. O schema de validação (`perfilSchema.setor`) **continua** `z.string()`, não vira um enum estrito — processos já salvos com texto livre continuam sendo lidos e editados normalmente; a UI mostra o valor antigo como uma opção extra desabilitada até o usuário escolher um setor novo da lista.
**Justificativa:** mesma filosofia não destrutiva já aplicada a `modeloVersao`/`motorSnapshot` legados (RG-63/RG-64 da v2.0) — uma migração de schema que rejeitasse dado já salvo violaria a garantia de que nenhum processo existente para de funcionar com o avanço de versão.
**Impacto esperado:** `setorReconhecido(setor)` em `lib/intake/schema-perfil.ts` — `true` só para valores que batem exatamente com `SETOR_OPTIONS`, nunca tenta normalizar/adivinhar texto livre antigo; `components/intake/perfil-form.tsx` troca o `<input>` de texto por um `<select>`.
**Critério de aceite:** um processo com `setor` salvo como texto livre (anterior a esta versão) continua abrindo normalmente na etapa Perfil, com o valor antigo visível (desabilitado) até uma nova escolha; `setorReconhecido` retorna `false` para esse valor, fazendo o múltiplo setorial degradar corretamente (RG-76), nunca travar a tela.

---

## Versionamento

`MODEL_VERSION` (`lib/valuation/types.ts`) avança de `"valu_ma_v2"` para `"valu_ma_v3"`. Resultados já persistidos com `"valu_ma_v1"` ou `"valu_ma_v2"` não são migrados — continuam identificados com a versão com que foram gerados e passam a ser corretamente tratados como legado (`ehResultadoLegado`), mesmo mecanismo já existente desde a v2.0 (RG-63/RG-64), sem nenhuma mudança de código adicional. Todo campo novo em `ConfiguracaoEspecialista`/`ExplicabilidadeValuation` é opcional, para que um `motor_snapshot`/`analise_ia` já persistido continue parseando sem erro.
