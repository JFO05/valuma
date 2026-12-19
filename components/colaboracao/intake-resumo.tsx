import { formatBRL } from "@/lib/format";
import { CAMPOS_BALANCO, CAMPOS_DRE } from "@/lib/intake/campos-financeiros";
import { PORTE_LABELS, SETOR_LABELS, setorReconhecido } from "@/lib/intake/schema-perfil";
import { NIVEL_DEPENDENCIA_LABELS } from "@/lib/intake/schema-operacao";
import { PORTE_CONCORRENTE_LABELS } from "@/lib/intake/schema-mercado";
import type { DadosProcesso } from "@/lib/valuation/types";

const NAO_INFORMADO = "Não informado";

function texto(valor: string | undefined | null): string {
  return valor?.trim() ? valor : NAO_INFORMADO;
}

function moeda(valor: number | undefined | null): string {
  return typeof valor === "number" && Number.isFinite(valor) ? formatBRL(valor) : NAO_INFORMADO;
}

function Secao({ titulo, children }: { titulo: string; children: React.ReactNode }) {
  return (
    <section className="flex flex-col gap-3 rounded-2xl border border-zinc-900/5 bg-white p-6 dark:border-white/5 dark:bg-zinc-900">
      <h2 className="text-lg font-semibold text-ink dark:text-zinc-50">{titulo}</h2>
      {children}
    </section>
  );
}

function Campos({ itens }: { itens: [string, string][] }) {
  return (
    <dl className="grid grid-cols-1 gap-x-6 gap-y-2 text-sm sm:grid-cols-2">
      {itens.map(([rotulo, valor]) => (
        <div key={rotulo}>
          <dt className="text-xs text-zinc-400">{rotulo}</dt>
          <dd className="whitespace-pre-line text-ink dark:text-zinc-50">{valor}</dd>
        </div>
      ))}
    </dl>
  );
}

function Lista({ titulo, itens }: { titulo: string; itens: string[] }) {
  return (
    <div className="flex flex-col gap-1">
      <p className="text-xs text-zinc-400">{titulo}</p>
      {itens.length === 0 ? (
        <p className="text-sm text-ink dark:text-zinc-50">{NAO_INFORMADO}</p>
      ) : (
        <ul className="list-disc pl-5 text-sm text-ink dark:text-zinc-50">
          {itens.map((item, i) => (
            <li key={i}>{item}</li>
          ))}
        </ul>
      )}
    </div>
  );
}

/**
 * Visão somente leitura dos dados do intake para a revisão profissional
 * (RG-79) — mostra exatamente o que foi informado, sem recalcular nada e sem
 * preencher lacunas ("Não informado" no lugar de zero implícito, RG-33).
 */
export function IntakeResumo({ dados }: { dados: DadosProcesso }) {
  const { perfil, financeiro, operacao, mercado } = dados;
  const anosDre = [...financeiro.dre].sort((a, b) => b.ano - a.ano);

  return (
    <div className="flex flex-col gap-6">
      <Secao titulo="Perfil da empresa">
        <Campos
          itens={[
            ["Razão social", texto(perfil.razaoSocial)],
            ["Nome fantasia", texto(perfil.nomeFantasia)],
            ["CNPJ", texto(perfil.cnpj)],
            ["Data de fundação", texto(perfil.dataFundacao)],
            ["Setor", setorReconhecido(perfil.setor) ? SETOR_LABELS[perfil.setor] : texto(perfil.setor)],
            ["Porte", PORTE_LABELS[perfil.porte]],
            ["Número de funcionários", String(perfil.numeroFuncionarios)],
            ["Cidade/UF", `${texto(perfil.cidade)} — ${perfil.uf}`],
          ]}
        />
        <Lista
          titulo="Sócios"
          itens={perfil.socios.map((s) => `${s.nome} — ${s.percentualParticipacao}% (${s.cargo})`)}
        />
      </Secao>

      <Secao titulo="Financeiro">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[480px] text-sm tabular-nums">
            <thead>
              <tr className="border-b border-zinc-100 text-left text-xs text-zinc-400 dark:border-zinc-800">
                <th className="py-2 pr-3 font-normal">DRE</th>
                {anosDre.map((ano) => (
                  <th key={ano.ano} className="py-2 pr-3 text-right font-normal">
                    {ano.ano}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {CAMPOS_DRE.map((campo) => (
                <tr key={campo.chave} className="border-b border-zinc-50 dark:border-zinc-800/60">
                  <td className="py-1.5 pr-3 text-zinc-600 dark:text-zinc-400">{campo.label}</td>
                  {anosDre.map((ano) => (
                    <td key={ano.ano} className="py-1.5 pr-3 text-right text-ink dark:text-zinc-50">
                      {moeda(ano[campo.chave])}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <Campos
          itens={[
            ...CAMPOS_BALANCO.map((campo): [string, string] => [campo.label, moeda(financeiro.balanco[campo.chave])]),
            ["Caixa e equivalentes de caixa", moeda(financeiro.caixaEquivalentes)],
            [
              "Possui dívidas",
              financeiro.possuiDividas === "sim" ? "Sim" : financeiro.possuiDividas === "nao" ? "Não" : NAO_INFORMADO,
            ],
          ]}
        />
        {financeiro.possuiDividas === "sim" && (
          <Lista
            titulo="Dívidas"
            itens={financeiro.dividas.map(
              (d) => `${d.credor} — ${formatBRL(d.valor)}, ${d.taxaJurosAnual}% a.a., vencimento ${d.vencimento}`,
            )}
          />
        )}
      </Secao>

      <Secao titulo="Operação">
        <Campos
          itens={[
            ["Funcionários (total)", String(operacao.numeroFuncionariosTotal)],
            ["Clientes ativos", String(operacao.numeroClientesAtivos)],
            ["Concentração nos 3 maiores clientes", `${operacao.concentracaoTop3Clientes}%`],
            ["Processos operacionais", texto(operacao.processosOperacionais)],
          ]}
        />
        <Lista titulo="Equipe por cargo" itens={operacao.cargosEquipe.map((c) => `${c.cargo}: ${c.quantidade}`)} />
        <Lista
          titulo="Principais clientes"
          itens={operacao.clientesPrincipais.map((c) => `${c.nome} — ${c.percentualReceita}% da receita`)}
        />
        <Lista
          titulo="Principais fornecedores"
          itens={operacao.fornecedoresPrincipais.map(
            (f) => `${f.nome} (${f.tipoInsumo}) — dependência ${NIVEL_DEPENDENCIA_LABELS[f.nivelDependencia].toLowerCase()}`,
          )}
        />
      </Secao>

      <Secao titulo="Mercado">
        <Campos
          itens={[
            ["Posicionamento", texto(mercado.posicionamento)],
            ["Tamanho do mercado (TAM)", moeda(mercado.tamMercado)],
            ["Sinergias potenciais para M&A", texto(mercado.sinergiasPotenciais)],
          ]}
        />
        <Lista
          titulo="Concorrentes"
          itens={mercado.concorrentes.map(
            (c) =>
              `${c.nome} — porte ${PORTE_CONCORRENTE_LABELS[c.porteEstimado].toLowerCase()}${
                c.diferencialPercebido ? `: ${c.diferencialPercebido}` : ""
              }`,
          )}
        />
      </Secao>
    </div>
  );
}
