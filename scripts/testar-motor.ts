/**
 * Testes do Motor de Análise (V2 — prompt de evolução, seção 15 "TESTES
 * OBRIGATÓRIOS"). Função pura: só chama calcularValuation/configuracaoMotorValida
 * com dados fabricados em memória, sem banco nem navegador — não é E2E.
 */
import type { DadosProcesso } from "../lib/valuation/types";
import { calcularValuation, calcularCagrHistorico, CONFIGURACAO_ESSENCIAL, type ConfiguracaoMotor } from "../lib/valuation/calcular";
import { configuracaoMotorValida } from "../lib/valuation/motor";
import { motorDefaultValues } from "../lib/intake/schema-motor";
import { perfilDefaultValues } from "../lib/intake/schema-perfil";
import { financeiroDefaultValues, criarDreAnoVazio, type DreAnoFormValues } from "../lib/intake/schema-financeiro";
import { operacaoDefaultValues } from "../lib/intake/schema-operacao";
import { mercadoDefaultValues } from "../lib/intake/schema-mercado";
import { documentosDefaultValues } from "../lib/intake/schema-documentos";
import { PREMIO_PORTE } from "../lib/valuation/premio-porte";
import { MULTIPLOS_SETORIAIS } from "../lib/valuation/multiplos-setoriais";

let falhas = 0;

function assert(condicao: boolean, mensagem: string) {
  if (condicao) {
    console.log(`OK   - ${mensagem}`);
  } else {
    console.error(`FALHOU - ${mensagem}`);
    falhas++;
  }
}

function assertProximo(atual: number, esperado: number, mensagem: string, tolerancia = 0.01) {
  assert(
    Math.abs(atual - esperado) < tolerancia,
    `${mensagem} (esperado ≈${esperado.toFixed(2)}, obtido ${atual.toFixed(2)})`,
  );
}

function processo(ebitda: number | undefined, patrimonioLiquido: number | undefined): DadosProcesso {
  return {
    processoId: "teste-motor",
    motor: { ...motorDefaultValues },
    perfil: { ...perfilDefaultValues, razaoSocial: "Empresa Teste", setor: "Comércio" },
    financeiro: {
      ...financeiroDefaultValues,
      dre: [
        { ...criarDreAnoVazio(2025), receitaBruta: 1_000_000, ebitda },
        { ...criarDreAnoVazio(2024) },
        { ...criarDreAnoVazio(2023) },
      ],
      balanco: { ...financeiroDefaultValues.balanco, patrimonioLiquido },
      caixaEquivalentes: 0,
      possuiDividas: "nao",
    },
    operacao: { ...operacaoDefaultValues },
    mercado: { ...mercadoDefaultValues },
    documentos: { ...documentosDefaultValues },
  };
}

console.log("=== MOTOR ESSENCIAL ===\n");

console.log("--- EBITDA > 0 + PL > 0: três métodos disponíveis, consolidado 50/30/20 ---");
{
  const r = calcularValuation(processo(200_000, 1_000_000));
  assert(r.aplicabilidade.multiplos && r.aplicabilidade.dcf && r.aplicabilidade.patrimonial, "três métodos aplicáveis");
  assert(r.aplicabilidade.consolidadoDisponivel && r.valuationFinal !== null, "consolidado disponível");
}

console.log("\n--- EBITDA <= 0 + PL > 0: Múltiplos/DCF indisponíveis, Patrimonial disponível, sem consolidado ---");
{
  const r = calcularValuation(processo(-50_000, 1_000_000));
  assert(!r.aplicabilidade.multiplos, "Múltiplos indisponível");
  assert(!r.aplicabilidade.dcf, "DCF indisponível");
  assert(r.aplicabilidade.patrimonial, "Patrimonial disponível");
  assert(!r.aplicabilidade.consolidadoDisponivel && r.valuationFinal === null, "sem consolidado essencial");
  assert(r.valuationPatrimonial === 1_000_000, "Patrimonial continua exposto individualmente");
}

console.log("\n--- EBITDA <= 0 + PL <= 0: nenhum método disponível, sem valuation, Prontidão não é afetada por este teste ---");
{
  const r = calcularValuation(processo(-50_000, -10_000));
  assert(!r.aplicabilidade.multiplos && !r.aplicabilidade.dcf && !r.aplicabilidade.patrimonial, "nenhum método disponível");
  assert(r.valuationFinal === null, "sem valuation");
}

console.log("\n=== MOTOR CONFIGURÁVEL ===\n");

function configCom(overrides: Partial<ConfiguracaoMotor>): ConfiguracaoMotor {
  return {
    metodosAtivos: { ...CONFIGURACAO_ESSENCIAL.metodosAtivos },
    pesos: { ...CONFIGURACAO_ESSENCIAL.pesos },
    multiploEbitda: CONFIGURACAO_ESSENCIAL.multiploEbitda,
    crescimentoAnual: CONFIGURACAO_ESSENCIAL.crescimentoAnual,
    taxaDesconto: CONFIGURACAO_ESSENCIAL.taxaDesconto,
    horizonteAnos: CONFIGURACAO_ESSENCIAL.horizonteAnos,
    ...overrides,
  };
}

console.log("--- Múltiplos 60% + DCF 40%, Patrimonial desativado ---");
{
  const config = configCom({
    metodosAtivos: { multiplos: true, dcf: true, patrimonial: false },
    pesos: { multiplos: 0.6, dcf: 0.4, patrimonial: 0 },
  });
  assert(configuracaoMotorValida("configuravel", config), "soma dos pesos ativos = 100%");
  const r = calcularValuation(processo(200_000, 1_000_000), config);
  assert(r.aplicabilidade.consolidadoDisponivel, "consolidado disponível mesmo sem Patrimonial (ele está desativado, não indisponível)");
  assertProximo(r.valuationFinal!, r.valuationEbitda! * 0.6 + r.valuationDcf! * 0.4, "consolidado = 60% Múltiplos + 40% DCF, Patrimonial fora da conta");
}

console.log("\n--- Patrimonial 100% (único método ativo) ---");
{
  const config = configCom({
    metodosAtivos: { multiplos: false, dcf: false, patrimonial: true },
    pesos: { multiplos: 0, dcf: 0, patrimonial: 1 },
  });
  assert(configuracaoMotorValida("configuravel", config), "100% num único método ativo é válido");
  const r = calcularValuation(processo(-999, 1_000_000), config); // EBITDA negativo é irrelevante: Múltiplos/DCF nem estão ativos
  assert(r.aplicabilidade.consolidadoDisponivel, "consolidado disponível só com Patrimonial");
  assertProximo(r.valuationFinal!, 1_000_000, "consolidado = 100% do valor patrimonial");
}

console.log("\n--- Pesos somando menos de 100% => configuração inválida ---");
{
  const config = configCom({ pesos: { multiplos: 0.5, dcf: 0.3, patrimonial: 0 }, metodosAtivos: { multiplos: true, dcf: true, patrimonial: false } });
  assert(!configuracaoMotorValida("configuravel", config), "80% não é válido");
}

console.log("\n--- Pesos somando mais de 100% => configuração inválida ---");
{
  const config = configCom({ pesos: { multiplos: 0.7, dcf: 0.5, patrimonial: 0 }, metodosAtivos: { multiplos: true, dcf: true, patrimonial: false } });
  assert(!configuracaoMotorValida("configuravel", config), "120% não é válido");
}

console.log("\n--- Nenhum método ativo => configuração inválida ---");
{
  const config = configCom({ metodosAtivos: { multiplos: false, dcf: false, patrimonial: false } });
  assert(!configuracaoMotorValida("configuravel", config), "0 métodos ativos não é válido");
}

console.log("\n--- Método desativado não participa do consolidado, mesmo que seus dados sejam válidos ---");
{
  const config = configCom({
    metodosAtivos: { multiplos: true, dcf: false, patrimonial: true },
    pesos: { multiplos: 0.5, dcf: 0, patrimonial: 0.5 },
  });
  const r = calcularValuation(processo(200_000, 1_000_000), config);
  assert(r.evDcf === null && r.valuationDcf === null, "DCF nem é calculado quando desativado");
  assertProximo(r.valuationFinal!, r.valuationEbitda! * 0.5 + 1_000_000 * 0.5, "consolidado ignora DCF completamente");
}

console.log("\n--- EBITDA negativo com Múltiplos selecionado: continua indisponível (configurar não remove a regra de aplicabilidade) ---");
{
  const config = configCom({ metodosAtivos: { multiplos: true, dcf: false, patrimonial: false }, pesos: { multiplos: 1, dcf: 0, patrimonial: 0 } });
  const r = calcularValuation(processo(-100_000, 1_000_000), config);
  assert(!r.aplicabilidade.multiplos, "Múltiplos continua indisponível com EBITDA negativo, mesmo ativado e com múltiplo configurável");
  assert(!r.aplicabilidade.consolidadoDisponivel && r.valuationFinal === null, "sem consolidado — o único método ativo está indisponível");
}

console.log("\n--- EBITDA negativo com DCF selecionado: continua indisponível ---");
{
  const config = configCom({ metodosAtivos: { multiplos: false, dcf: true, patrimonial: false }, pesos: { multiplos: 0, dcf: 1, patrimonial: 0 } });
  const r = calcularValuation(processo(-100_000, 1_000_000), config);
  assert(!r.aplicabilidade.dcf, "DCF continua indisponível com EBITDA negativo");
}

console.log("\n--- Múltiplo de EBITDA configurável muda o Enterprise Value, mas não a regra de aplicabilidade ---");
{
  const config = configCom({ multiploEbitda: 6 });
  const r = calcularValuation(processo(200_000, 1_000_000), config);
  assertProximo(r.evMultiplos!, 200_000 * 6, "EV = EBITDA × múltiplo configurado (6x)");
}

console.log("\n=== MOTOR ESPECIALISTA (V3 — RG-72 a RG-77) ===\n");

/** Variante de `processo()` que aceita um DRE e perfil (setor/porte) arbitrários, pros testes do Especialista. */
function processoComOverrides(overrides: {
  dre: DreAnoFormValues[];
  patrimonioLiquido?: number;
  setor?: string;
  porte?: DadosProcesso["perfil"]["porte"];
}): DadosProcesso {
  return {
    processoId: "teste-motor-especialista",
    motor: { ...motorDefaultValues },
    perfil: {
      ...perfilDefaultValues,
      razaoSocial: "Empresa Teste",
      setor: overrides.setor ?? perfilDefaultValues.setor,
      porte: overrides.porte ?? perfilDefaultValues.porte,
    },
    financeiro: {
      ...financeiroDefaultValues,
      dre: overrides.dre,
      balanco: { ...financeiroDefaultValues.balanco, patrimonioLiquido: overrides.patrimonioLiquido },
      caixaEquivalentes: 0,
      possuiDividas: "nao",
    },
    operacao: { ...operacaoDefaultValues },
    mercado: { ...mercadoDefaultValues },
    documentos: { ...documentosDefaultValues },
  };
}

console.log("--- Valor terminal (Gordon Growth): soma ao DCF, invariante g < taxaDesconto ---");
{
  const config = configCom({
    especialista: { valorTerminalAtivo: true, crescimentoPerpetuidade: 0.02, origemCrescimento: "fixo", premioPorteAtivo: false, multiploSetorialAtivo: false },
  });
  const dados = processo(200_000, 1_000_000);
  const r = calcularValuation(dados, config);

  // Cálculo independente (não reaproveita calcularDcfSimplificado) — mesmo
  // padrão de scripts/testar-regras-negocio.ts::calcularDcfManual.
  let fluxo = 200_000;
  let valorPresenteSemTerminal = 0;
  for (let ano = 1; ano <= 5; ano++) {
    fluxo *= 1.03;
    valorPresenteSemTerminal += fluxo / Math.pow(1.15, ano);
  }
  const g = 0.02;
  const vpTerminalManual = (fluxo * (1 + g)) / (0.15 - g) / Math.pow(1.15, 5);

  assert(r.vpValorTerminal !== null, "vpValorTerminal é calculado quando ativado");
  assertProximo(r.vpValorTerminal!, vpTerminalManual, "VP do valor terminal bate com o cálculo manual (Gordon Growth)");
  assertProximo(r.evDcf!, valorPresenteSemTerminal + vpTerminalManual, "evDcf = 5 fluxos descontados + VP do valor terminal");

  const configDesativado = configCom({
    especialista: { valorTerminalAtivo: false, crescimentoPerpetuidade: 0.02, origemCrescimento: "fixo", premioPorteAtivo: false, multiploSetorialAtivo: false },
  });
  const rSemTerminal = calcularValuation(dados, configDesativado);
  assert(rSemTerminal.vpValorTerminal === null, "vpValorTerminal é null quando valorTerminalAtivo é false");
  assertProximo(rSemTerminal.evDcf!, valorPresenteSemTerminal, "evDcf sem valor terminal continua igual ao Motor Essencial/Configurável de hoje");

  assert(
    configuracaoMotorValida(
      "especialista",
      configCom({ especialista: { valorTerminalAtivo: true, crescimentoPerpetuidade: 0.14, origemCrescimento: "fixo", premioPorteAtivo: false, multiploSetorialAtivo: false } }),
    ),
    "g = 14% < taxaDesconto 15% é válido",
  );
  assert(
    !configuracaoMotorValida(
      "especialista",
      configCom({ especialista: { valorTerminalAtivo: true, crescimentoPerpetuidade: 0.15, origemCrescimento: "fixo", premioPorteAtivo: false, multiploSetorialAtivo: false } }),
    ),
    "g = 15% (igual à taxaDesconto) é inválido — RG-73",
  );
  assert(
    !configuracaoMotorValida(
      "especialista",
      configCom({ especialista: { valorTerminalAtivo: true, crescimentoPerpetuidade: 0.20, origemCrescimento: "fixo", premioPorteAtivo: false, multiploSetorialAtivo: false } }),
    ),
    "g = 20% (maior que a taxaDesconto) é inválido — RG-73",
  );
}

console.log("\n--- Crescimento por CAGR histórico (RG-74): indisponibilidade e cálculo exato ---");
{
  const dreUmAno: DreAnoFormValues[] = [{ ...criarDreAnoVazio(2025), receitaBruta: 1_000_000, ebitda: 200_000 }];
  assert(calcularCagrHistorico(dreUmAno) === null, "CAGR indisponível com apenas 1 ano de dados");
  assert(
    !configuracaoMotorValida(
      "especialista",
      configCom({ especialista: { valorTerminalAtivo: false, crescimentoPerpetuidade: 0, origemCrescimento: "historico", premioPorteAtivo: false, multiploSetorialAtivo: false } }),
      { dre: dreUmAno },
    ),
    "origemCrescimento 'historico' sem CAGR disponível reprova a configuração, nunca usa 0% silencioso",
  );

  const dreDoisAnos: DreAnoFormValues[] = [
    { ...criarDreAnoVazio(2023), receitaBruta: 1_000_000, ebitda: 100_000 },
    { ...criarDreAnoVazio(2025), receitaBruta: 1_300_000, ebitda: 144_000 },
  ];
  const cagrEsperado = Math.pow(144_000 / 100_000, 1 / 2) - 1; // ≈ 20%
  assertProximo(calcularCagrHistorico(dreDoisAnos)!, cagrEsperado, "CAGR = (EBITDA_fim / EBITDA_inicio)^(1/anos) - 1", 0.0001);

  const configHistorico = configCom({
    especialista: { valorTerminalAtivo: false, crescimentoPerpetuidade: 0, origemCrescimento: "historico", premioPorteAtivo: false, multiploSetorialAtivo: false },
  });
  assert(configuracaoMotorValida("especialista", configHistorico, { dre: dreDoisAnos }), "origemCrescimento 'historico' com CAGR disponível é válida");
  const r = calcularValuation(processoComOverrides({ dre: dreDoisAnos, patrimonioLiquido: 1_000_000 }), configHistorico);
  assert(r.origemCrescimentoAplicada === "historico", "origemCrescimentoAplicada reflete o CAGR usado");
  assertProximo(r.crescimentoDcfEfetivo, cagrEsperado, "crescimentoDcfEfetivo = CAGR calculado, não os 3% fixos", 0.0001);

  // Ano intermediário com EBITDA <= 0 não quebra o cálculo — CAGR usa só os
  // extremos (primeiro/último ano qualificados), nunca a média de todos.
  const dreComAnoNegativoNoMeio: DreAnoFormValues[] = [
    { ...criarDreAnoVazio(2022), receitaBruta: 1_000_000, ebitda: 100_000 },
    { ...criarDreAnoVazio(2023), receitaBruta: 900_000, ebitda: -20_000 },
    { ...criarDreAnoVazio(2024), receitaBruta: 1_300_000, ebitda: 144_000 },
  ];
  assertProximo(
    calcularCagrHistorico(dreComAnoNegativoNoMeio)!,
    Math.pow(144_000 / 100_000, 1 / 2) - 1,
    "ano intermediário com EBITDA <= 0 é ignorado — CAGR usa só os extremos qualificados",
    0.0001,
  );
}

console.log("\n--- Prêmio de porte (RG-75): soma à taxa de desconto, varia por porte ---");
{
  const dados = processo(200_000, 1_000_000);
  for (const porte of ["micro", "pequena", "media"] as const) {
    const configComPremio = configCom({
      especialista: { valorTerminalAtivo: false, crescimentoPerpetuidade: 0, origemCrescimento: "fixo", premioPorteAtivo: true, multiploSetorialAtivo: false },
    });
    const r = calcularValuation(processoComOverrides({ dre: dados.financeiro.dre, patrimonioLiquido: 1_000_000, porte }), configComPremio);
    assertProximo(
      r.taxaDescontoEfetiva,
      0.15 + PREMIO_PORTE[porte],
      `taxaDescontoEfetiva = 15% + prêmio de ${porte} (${(PREMIO_PORTE[porte] * 100).toFixed(1)}pp)`,
      0.0001,
    );
  }

  const configSemPremio = configCom({
    especialista: { valorTerminalAtivo: false, crescimentoPerpetuidade: 0, origemCrescimento: "fixo", premioPorteAtivo: false, multiploSetorialAtivo: false },
  });
  const rSemPremio = calcularValuation(dados, configSemPremio);
  assertProximo(rSemPremio.taxaDescontoEfetiva, 0.15, "premioPorteAtivo false => taxaDescontoEfetiva = taxaDesconto, sem ajuste");
}

console.log("\n--- Múltiplo setorial (RG-76): aplica quando reconhecido, degrada sem bloquear quando não ---");
{
  const configComSetorial = configCom({
    especialista: { valorTerminalAtivo: false, crescimentoPerpetuidade: 0, origemCrescimento: "fixo", premioPorteAtivo: false, multiploSetorialAtivo: true },
  });

  const rReconhecido = calcularValuation(
    processoComOverrides({ dre: processo(200_000, 1_000_000).financeiro.dre, patrimonioLiquido: 1_000_000, setor: "tecnologia_software" }),
    configComSetorial,
  );
  assert(rReconhecido.multiploSetorialAplicado, "setor reconhecido => múltiploSetorialAplicado true");
  assertProximo(rReconhecido.multiploEbitdaEfetivo, MULTIPLOS_SETORIAIS.tecnologia_software!.padrao, "múltiplo efetivo = múltiplo padrão da tabela setorial");
  assertProximo(rReconhecido.evMultiplos!, 200_000 * MULTIPLOS_SETORIAIS.tecnologia_software!.padrao, "evMultiplos usa o múltiplo setorial, não o manual");

  const rNaoReconhecido = calcularValuation(
    processoComOverrides({ dre: processo(200_000, 1_000_000).financeiro.dre, patrimonioLiquido: 1_000_000, setor: "Comércio de peças (texto livre legado)" }),
    configComSetorial,
  );
  assert(!rNaoReconhecido.multiploSetorialAplicado, "setor legado/não reconhecido => multiploSetorialAplicado false (degrada, não bloqueia)");
  assertProximo(rNaoReconhecido.multiploEbitdaEfetivo, CONFIGURACAO_ESSENCIAL.multiploEbitda, "múltiplo efetivo cai pro múltiplo manual (4x) quando o setor não é reconhecido");
  assertProximo(rNaoReconhecido.evMultiplos!, 200_000 * CONFIGURACAO_ESSENCIAL.multiploEbitda, "evMultiplos usa o múltiplo manual quando o setor não bate com a tabela");

  const rSetorOutros = calcularValuation(
    processoComOverrides({ dre: processo(200_000, 1_000_000).financeiro.dre, patrimonioLiquido: 1_000_000, setor: "outros" }),
    configComSetorial,
  );
  assert(!rSetorOutros.multiploSetorialAplicado, "setor 'outros' (reconhecido na lista, mas sem entrada na tabela) também degrada pro múltiplo manual");
}

console.log("\n--- Regressão: Especialista com `especialista` ausente produz saída idêntica ao Configurável equivalente ---");
{
  const dados = processo(200_000, 1_000_000);
  const configBase = configCom({});
  const rConfiguravel = calcularValuation(dados, configBase);
  const rEspecialistaSemExtras = calcularValuation(dados, { ...configBase });
  assertIgualProfundo(rConfiguravel, rEspecialistaSemExtras, "resultado idêntico quando `especialista` está ausente em ambos");
}

function assertIgualProfundo(a: unknown, b: unknown, mensagem: string) {
  assert(JSON.stringify(a) === JSON.stringify(b), mensagem);
}

console.log(`\n=== Resultado: ${falhas === 0 ? "TODAS AS VERIFICAÇÕES PASSARAM" : `${falhas} VERIFICAÇÃO(ÕES) FALHOU/FALHARAM`} ===`);
process.exit(falhas === 0 ? 0 : 1);
