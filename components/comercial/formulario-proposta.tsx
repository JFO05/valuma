"use client";

import { useState, useTransition, type FormEvent } from "react";
import Link from "next/link";
import { enviarSolicitacaoProposta } from "@/app/solicitar-proposta/actions";
import { PERFIL_PROPOSTA_LABELS, PERFIS_PROPOSTA, type PerfilProposta } from "@/lib/comercial/proposta";

const inputClass =
  "rounded-xl border border-zinc-200 px-3.5 py-2.5 text-sm transition-colors focus:border-ink focus:outline-none dark:border-zinc-800 dark:bg-zinc-950 dark:focus:border-zinc-100";

export function FormularioProposta() {
  const [nome, setNome] = useState("");
  const [empresa, setEmpresa] = useState("");
  const [email, setEmail] = useState("");
  const [telefone, setTelefone] = useState("");
  const [perfil, setPerfil] = useState<PerfilProposta>("empresa");
  const [mensagem, setMensagem] = useState("");
  const [site, setSite] = useState("");
  const [erro, setErro] = useState<string | null>(null);
  const [enviado, setEnviado] = useState(false);
  const [isPending, startTransition] = useTransition();

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setErro(null);
    startTransition(async () => {
      const resultado = await enviarSolicitacaoProposta({ nome, empresa, email, telefone, perfil, mensagem, site });
      if (!resultado.success) {
        setErro(resultado.error);
        return;
      }
      setEnviado(true);
    });
  }

  if (enviado) {
    return (
      <div className="flex flex-col gap-3 rounded-2xl border border-zinc-900/5 bg-white p-8 text-center dark:border-white/5 dark:bg-zinc-900">
        <h2 className="text-lg font-semibold text-ink dark:text-zinc-50">Recebemos sua solicitação</h2>
        <p className="text-sm text-zinc-600 dark:text-zinc-400">
          Vamos entrar em contato pelo e-mail informado para entender sua necessidade e apresentar a proposta.
        </p>
        <Link href="/" className="text-sm font-medium underline">
          Voltar para o início
        </Link>
      </div>
    );
  }

  return (
    <form
      onSubmit={handleSubmit}
      className="flex flex-col gap-4 rounded-2xl border border-zinc-900/5 bg-white p-6 sm:p-8 dark:border-white/5 dark:bg-zinc-900"
    >
      <fieldset className="flex flex-col gap-2">
        <legend className="mb-1 text-sm font-medium">Qual é o seu caso?</legend>
        {PERFIS_PROPOSTA.map((opcao) => (
          <label key={opcao} className="flex items-center gap-2 text-sm">
            <input
              type="radio"
              name="perfil"
              value={opcao}
              checked={perfil === opcao}
              onChange={() => setPerfil(opcao)}
            />
            {PERFIL_PROPOSTA_LABELS[opcao]}
          </label>
        ))}
      </fieldset>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <label className="flex flex-col gap-1 text-sm">
          Nome
          <input required value={nome} onChange={(e) => setNome(e.target.value)} autoComplete="name" className={inputClass} />
        </label>
        <label className="flex flex-col gap-1 text-sm">
          Empresa
          <input required value={empresa} onChange={(e) => setEmpresa(e.target.value)} autoComplete="organization" className={inputClass} />
        </label>
        <label className="flex flex-col gap-1 text-sm">
          E-mail
          <input type="email" required value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" className={inputClass} />
        </label>
        <label className="flex flex-col gap-1 text-sm">
          Telefone / WhatsApp (opcional)
          <input type="tel" value={telefone} onChange={(e) => setTelefone(e.target.value)} autoComplete="tel" className={inputClass} />
        </label>
      </div>

      <label className="flex flex-col gap-1 text-sm">
        Conte um pouco sobre o que você precisa (opcional)
        <textarea value={mensagem} onChange={(e) => setMensagem(e.target.value)} rows={4} maxLength={2000} className={inputClass} />
      </label>

      {/* Campo-isca: escondido de pessoas e leitores de tela; robôs costumam preenchê-lo. */}
      <div aria-hidden="true" className="absolute -left-[9999px] h-0 w-0 overflow-hidden">
        <label>
          Site
          <input tabIndex={-1} autoComplete="off" value={site} onChange={(e) => setSite(e.target.value)} />
        </label>
      </div>

      <p className="text-xs text-zinc-500">
        Usamos estes dados só para responder à sua solicitação. Veja a{" "}
        <Link href="/privacidade" className="underline">
          Política de privacidade
        </Link>
        .
      </p>

      {erro && <p className="text-sm text-red-600" role="alert">{erro}</p>}

      <button
        type="submit"
        disabled={isPending}
        className="w-fit rounded-full bg-ink px-6 py-3 text-sm font-medium text-white transition-transform duration-300 active:scale-[0.98] disabled:opacity-50 dark:bg-white dark:text-black"
      >
        {isPending ? "Enviando..." : "Solicitar proposta"}
      </button>
    </form>
  );
}
