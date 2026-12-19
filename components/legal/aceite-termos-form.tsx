"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { aceitarTermos } from "@/app/aceite-termos/actions";

export function AceiteTermosForm() {
  const router = useRouter();
  const [concordo, setConcordo] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  function handleAceitar() {
    setErro(null);
    startTransition(async () => {
      const resultado = await aceitarTermos();
      if (!resultado.success) {
        setErro(resultado.error);
        return;
      }
      router.replace("/dashboard");
    });
  }

  return (
    <div className="flex flex-col gap-4">
      <label className="flex items-start gap-2 text-sm">
        <input type="checkbox" checked={concordo} onChange={(e) => setConcordo(e.target.checked)} className="mt-0.5" />
        <span>
          Li e concordo com os{" "}
          <Link href="/termos" target="_blank" className="underline">
            Termos de uso
          </Link>{" "}
          e com a{" "}
          <Link href="/privacidade" target="_blank" className="underline">
            Política de privacidade
          </Link>
          .
        </span>
      </label>
      {erro && <p className="text-sm text-red-600" role="alert">{erro}</p>}
      <button
        type="button"
        onClick={handleAceitar}
        disabled={!concordo || isPending}
        className="w-fit rounded-full bg-ink px-6 py-3 text-sm font-medium text-white transition-transform duration-300 active:scale-[0.98] disabled:opacity-50 dark:bg-white dark:text-black"
      >
        {isPending ? "Registrando..." : "Aceitar e continuar"}
      </button>
    </div>
  );
}
