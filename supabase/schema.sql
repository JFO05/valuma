-- ValuM&A - schema inicial (Fase 2: modelagem do banco)
--
-- Decisão de design: intake_data usa uma coluna jsonb genérica por fase
-- (perfil, financeiro, operacao, mercado, documentos) em vez de tabelas
-- normalizadas por campo. Isso evita migration a cada mudança no formulário;
-- o parsing dos campos específicos (EBITDA, dívidas etc.) fica para a Fase 3,
-- quando o motor de valuation for lido.
--
-- Rode este arquivo inteiro no SQL Editor do painel do Supabase (ou via
-- `supabase db push`, se preferir migrations com a CLI).

create extension if not exists "pgcrypto";

-- =============================================================================
-- TABELAS
-- =============================================================================

create table public.users (
  id uuid primary key references auth.users (id) on delete cascade,
  nome_completo text,
  created_at timestamptz not null default now()
);

comment on table public.users is 'Perfil público de cada usuário autenticado, 1:1 com auth.users.';

create table public.processos (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.users (id) on delete cascade,
  nome_empresa text not null,
  status text not null default 'em_andamento',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

comment on table public.processos is 'Um processo de valuation/M&A para uma empresa, pertencente a um usuário.';
comment on column public.processos.status is 'em_andamento | concluido | arquivado';

create index processos_user_id_idx on public.processos (user_id);

create table public.partners (
  id uuid primary key default gen_random_uuid(),
  processo_id uuid not null references public.processos (id) on delete cascade,
  nome text not null,
  percentual_participacao numeric,
  created_at timestamptz not null default now()
);

comment on table public.partners is 'Sócios da empresa avaliada em um processo.';

create index partners_processo_id_idx on public.partners (processo_id);

create table public.intake_data (
  id uuid primary key default gen_random_uuid(),
  processo_id uuid not null references public.processos (id) on delete cascade,
  fase text not null check (fase in ('motor', 'perfil', 'financeiro', 'operacao', 'mercado', 'documentos')),
  dados jsonb not null default '{}'::jsonb,
  atualizado_em timestamptz not null default now(),
  constraint intake_data_processo_fase_key unique (processo_id, fase)
);

comment on table public.intake_data is 'Respostas do formulário de intake, uma linha por fase por processo (upsert = autosave).';

create index intake_data_processo_id_idx on public.intake_data (processo_id);

-- =============================================================================
-- TRIGGERS: manter updated_at / atualizado_em em dia
-- =============================================================================

create function public.set_updated_at()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

create trigger set_processos_updated_at
  before update on public.processos
  for each row
  execute function public.set_updated_at();

create function public.set_atualizado_em()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  new.atualizado_em = now();
  return new;
end;
$$;

create trigger set_intake_data_atualizado_em
  before update on public.intake_data
  for each row
  execute function public.set_atualizado_em();

-- =============================================================================
-- TRIGGER: criar public.users automaticamente no signup (auth.users)
-- =============================================================================

create function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.users (id, nome_completo)
  values (new.id, new.raw_user_meta_data ->> 'full_name');
  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row
  execute function public.handle_new_user();

-- =============================================================================
-- ROW LEVEL SECURITY
-- =============================================================================

alter table public.users enable row level security;
alter table public.processos enable row level security;
alter table public.partners enable row level security;
alter table public.intake_data enable row level security;

-- users: cada usuário só vê/edita a própria linha de perfil.
-- (insert é feito pelo trigger on_auth_user_created via security definer;
-- delete é feito em cascata quando auth.users é apagado.)

create policy "users_select_own" on public.users
  for select
  using (id = auth.uid());

create policy "users_update_own" on public.users
  for update
  using (id = auth.uid())
  with check (id = auth.uid());

-- processos: cada usuário só vê/edita os próprios processos.

create policy "processos_select_own" on public.processos
  for select
  using (user_id = auth.uid());

create policy "processos_insert_own" on public.processos
  for insert
  with check (user_id = auth.uid());

create policy "processos_update_own" on public.processos
  for update
  using (user_id = auth.uid())
  with check (user_id = auth.uid());

create policy "processos_delete_own" on public.processos
  for delete
  using (user_id = auth.uid());

-- partners: acesso liberado apenas se o processo pai pertence ao usuário.

create policy "partners_select_own" on public.partners
  for select
  using (
    exists (
      select 1 from public.processos p
      where p.id = partners.processo_id
        and p.user_id = auth.uid()
    )
  );

create policy "partners_insert_own" on public.partners
  for insert
  with check (
    exists (
      select 1 from public.processos p
      where p.id = partners.processo_id
        and p.user_id = auth.uid()
    )
  );

create policy "partners_update_own" on public.partners
  for update
  using (
    exists (
      select 1 from public.processos p
      where p.id = partners.processo_id
        and p.user_id = auth.uid()
    )
  )
  with check (
    exists (
      select 1 from public.processos p
      where p.id = partners.processo_id
        and p.user_id = auth.uid()
    )
  );

create policy "partners_delete_own" on public.partners
  for delete
  using (
    exists (
      select 1 from public.processos p
      where p.id = partners.processo_id
        and p.user_id = auth.uid()
    )
  );

-- intake_data: mesmo padrão de partners, via processo_id.

create policy "intake_data_select_own" on public.intake_data
  for select
  using (
    exists (
      select 1 from public.processos p
      where p.id = intake_data.processo_id
        and p.user_id = auth.uid()
    )
  );

create policy "intake_data_insert_own" on public.intake_data
  for insert
  with check (
    exists (
      select 1 from public.processos p
      where p.id = intake_data.processo_id
        and p.user_id = auth.uid()
    )
  );

create policy "intake_data_update_own" on public.intake_data
  for update
  using (
    exists (
      select 1 from public.processos p
      where p.id = intake_data.processo_id
        and p.user_id = auth.uid()
    )
  )
  with check (
    exists (
      select 1 from public.processos p
      where p.id = intake_data.processo_id
        and p.user_id = auth.uid()
    )
  );

create policy "intake_data_delete_own" on public.intake_data
  for delete
  using (
    exists (
      select 1 from public.processos p
      where p.id = intake_data.processo_id
        and p.user_id = auth.uid()
    )
  );

-- =============================================================================
-- MIGRAÇÃO: cargo/função dos sócios (formulário da etapa Perfil)
-- =============================================================================
-- Nullable de propósito: linhas de partners que já existiam antes desta
-- migração não têm cargo preenchido. A obrigatoriedade desse campo é
-- validada em app/(app)/intake/perfil-actions.ts / lib/intake/schema-perfil.ts.

alter table public.partners add column if not exists cargo text;

-- =============================================================================
-- MIGRAÇÃO: Storage para a etapa "Documentos"
-- =============================================================================
-- Bucket privado. Caminho de cada objeto: {processo_id}/{uuid}-{nome_arquivo}
-- — o primeiro segmento do path é o que a policy usa para achar o processo e
-- confirmar que ele pertence a quem está fazendo a requisição.
--
-- file_size_limit é em bytes (20 MB aqui). Se mudar, atualize também
-- TAMANHO_MAXIMO_BYTES em lib/intake/schema-documentos.ts.

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'documentos-intake',
  'documentos-intake',
  false,
  20971520,
  array[
    'application/pdf',
    'application/msword',
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    'application/vnd.ms-excel',
    'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    'image/jpeg',
    'image/png'
  ]
)
on conflict (id) do update set
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

-- storage.objects já vem com RLS habilitada por padrão em todo projeto
-- Supabase; só precisamos das policies. storage.foldername(name) quebra o
-- path em segmentos — o primeiro é sempre o processo_id nesse bucket.

create policy "documentos_intake_select_own"
on storage.objects for select
to authenticated
using (
  bucket_id = 'documentos-intake'
  and exists (
    select 1 from public.processos p
    where p.id::text = (storage.foldername(name))[1]
      and p.user_id = auth.uid()
  )
);

create policy "documentos_intake_insert_own"
on storage.objects for insert
to authenticated
with check (
  bucket_id = 'documentos-intake'
  and exists (
    select 1 from public.processos p
    where p.id::text = (storage.foldername(name))[1]
      and p.user_id = auth.uid()
  )
);

create policy "documentos_intake_update_own"
on storage.objects for update
to authenticated
using (
  bucket_id = 'documentos-intake'
  and exists (
    select 1 from public.processos p
    where p.id::text = (storage.foldername(name))[1]
      and p.user_id = auth.uid()
  )
)
with check (
  bucket_id = 'documentos-intake'
  and exists (
    select 1 from public.processos p
    where p.id::text = (storage.foldername(name))[1]
      and p.user_id = auth.uid()
  )
);

create policy "documentos_intake_delete_own"
on storage.objects for delete
to authenticated
using (
  bucket_id = 'documentos-intake'
  and exists (
    select 1 from public.processos p
    where p.id::text = (storage.foldername(name))[1]
      and p.user_id = auth.uid()
  )
);

-- =============================================================================
-- MIGRAÇÃO: tabela de resultados (valuation + score + análise de IA)
-- =============================================================================
-- Um resultado por processo (unique em processo_id) — cada "Gerar Resultado"
-- é um upsert que substitui o anterior, não um histórico de versões.

create table public.resultados (
  id uuid primary key default gen_random_uuid(),
  processo_id uuid not null references public.processos (id) on delete cascade,
  valuation_final numeric not null,
  valuation_ebitda numeric not null,
  valuation_dcf numeric not null,
  valuation_patrimonial numeric not null,
  score_total numeric not null,
  score_financeiro numeric not null,
  score_operacao numeric not null,
  score_mercado numeric not null,
  score_juridico numeric not null,
  analise_ia jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  constraint resultados_processo_id_key unique (processo_id)
);

comment on table public.resultados is 'Resultado consolidado (valuation + score + análise de IA) de um processo — um por processo_id, upsert a cada geração.';
comment on column public.resultados.analise_ia is 'jsonb no formato {pontosFortes: string[], riscos: string[], recomendacoes: string[], erro?: boolean, explicabilidade?: {...}}. NÃO contém mais a versão do modelo (ver coluna modelo_versao) — RG-47 exige que o versionamento seja independente do JSON da IA.';

alter table public.resultados enable row level security;

-- Mesmo padrão de partners/intake_data: acesso liberado só se o processo
-- pai pertence ao usuário logado.

create policy "resultados_select_own" on public.resultados
  for select
  using (
    exists (
      select 1 from public.processos p
      where p.id = resultados.processo_id
        and p.user_id = auth.uid()
    )
  );

create policy "resultados_insert_own" on public.resultados
  for insert
  with check (
    exists (
      select 1 from public.processos p
      where p.id = resultados.processo_id
        and p.user_id = auth.uid()
    )
  );

create policy "resultados_update_own" on public.resultados
  for update
  using (
    exists (
      select 1 from public.processos p
      where p.id = resultados.processo_id
        and p.user_id = auth.uid()
    )
  )
  with check (
    exists (
      select 1 from public.processos p
      where p.id = resultados.processo_id
        and p.user_id = auth.uid()
    )
  );

create policy "resultados_delete_own" on public.resultados
  for delete
  using (
    exists (
      select 1 from public.processos p
      where p.id = resultados.processo_id
        and p.user_id = auth.uid()
    )
  );

-- =============================================================================
-- MIGRAÇÃO: Regra de Negócio v1.0 — valuation nullable + atualizado_em
-- =============================================================================
-- RG-24/RG-25 (docs/REGRAS_NEGOCIO_VALUMA_V1.md): o consolidado e cada
-- método individual agora podem legitimamente não existir (método/consolidado
-- não aplicável) em vez de sempre carregar um número — as 4 colunas abaixo
-- deixam de ser `not null`. `null` nunca é substituído por `0`: 0 é uma
-- estimativa real, null é "não aplicável".

alter table public.resultados alter column valuation_final drop not null;
alter table public.resultados alter column valuation_ebitda drop not null;
alter table public.resultados alter column valuation_dcf drop not null;
alter table public.resultados alter column valuation_patrimonial drop not null;

-- RG-46: "resultado desatualizado" precisa comparar contra o momento em que
-- o resultado foi de fato (re)gerado — `created_at` não serve porque um
-- upsert (Gerar Resultado/Recalcular) NÃO atualiza `created_at` (ele só é
-- setado no insert original). Reaproveita a mesma função de trigger já usada
-- por `intake_data.atualizado_em` (set_atualizado_em, definida acima).

alter table public.resultados add column if not exists atualizado_em timestamptz not null default now();

comment on column public.resultados.atualizado_em is 'Momento da última geração/recálculo — usado para detectar "resultado desatualizado" (RG-46), comparando com o MAX(intake_data.atualizado_em) do mesmo processo.';

drop trigger if exists set_resultados_atualizado_em on public.resultados;

create trigger set_resultados_atualizado_em
  before update on public.resultados
  for each row
  execute function public.set_atualizado_em();

-- =============================================================================
-- MIGRAÇÃO: versionamento do modelo independente da IA (RG-47, DIV-02)
-- =============================================================================
-- A versão da Regra de Negócio que gerou um resultado precisa ser
-- independente do JSON da IA (achado da auditoria pós-implementação:
-- `analise_ia.versao` violava isso, pois vivia dentro do mesmo jsonb da
-- análise qualitativa). Coluna própria, nunca escrita/lida a partir de
-- `analise_ia` — ver lib/valuation/resultados.ts::ehResultadoLegado.
-- NULL = resultado legado (gerado antes desta coluna existir, ou sem
-- versão registrada).

alter table public.resultados add column if not exists modelo_versao text;

comment on column public.resultados.modelo_versao is 'Versão explícita da Regra de Negócio/motor que gerou este resultado (RG-47) — independente de analise_ia (JSON da IA). NULL = resultado legado (gerado antes do versionamento explícito, ou antes desta coluna existir).';

-- =============================================================================
-- MIGRAÇÃO: V2 — Motor de Análise (Essencial/Configurável)
-- =============================================================================
-- Nova etapa "motor" no intake, antes de "perfil" (prompt de evolução V2,
-- seção 1/2). O check constraint de intake_data.fase precisa aceitar o novo
-- valor — recriado em vez de apenas adicionado, porque Postgres não permite
-- alterar um check constraint existente diretamente.

alter table public.intake_data drop constraint if exists intake_data_fase_check;

alter table public.intake_data add constraint intake_data_fase_check
  check (fase in ('motor', 'perfil', 'financeiro', 'operacao', 'mercado', 'documentos'));

-- Snapshot da configuração do Motor usada para gerar ESTE resultado
-- especificamente (seção 4 do prompt de evolução) — nunca lido a partir da
-- fase "motor" do intake atual, pelo mesmo motivo de modelo_versao não ler
-- de analise_ia: se o usuário mudar o Motor depois de gerar um resultado, o
-- resultado antigo não pode silenciosamente passar a "parecer" calculado
-- com a configuração nova. NULL = resultado gerado antes do Motor de
-- Análise existir — tratado como Motor Essencial (lib/valuation/motor.ts::
-- MOTOR_SNAPSHOT_LEGADO), sem alterar nenhum número já persistido.

alter table public.resultados add column if not exists motor_snapshot jsonb;

comment on column public.resultados.motor_snapshot is 'Snapshot {tipo, configuracao} do Motor de Análise usado para gerar este resultado (V2) — independente da fase "motor" atual do intake. NULL = resultado legado (anterior ao Motor de Análise), tratado como Motor Essencial.';

-- =============================================================================
-- MIGRAÇÃO: V4 — Portal do contador/advogado (RG-78 a RG-83)
-- =============================================================================
-- O dono de um processo convida um profissional pelo e-mail; o acesso
-- (somente leitura + registro de validação) é liberado para quem estiver
-- logado com ESSE e-mail, já confirmado. Aditiva: sem nenhuma linha em
-- colaboradores_processo, ninguém ganha acesso novo a nada.
--
-- SEGURANÇA: depende de "Confirm email" estar LIGADO no Supabase Auth. Com
-- autoconfirm, email_confirmed_at vem preenchido sem prova de posse do
-- e-mail, e qualquer pessoa poderia se cadastrar com o e-mail do contador.

create table public.colaboradores_processo (
  id uuid primary key default gen_random_uuid(),
  processo_id uuid not null references public.processos (id) on delete cascade,
  email text not null check (email = lower(trim(email)) and email <> ''),
  papel text not null check (papel in ('contador', 'advogado')),
  status text not null default 'ativo' check (status in ('ativo', 'revogado')),
  convidado_em timestamptz not null default now(),
  revogado_em timestamptz
);

comment on table public.colaboradores_processo is 'Profissionais (contador/advogado) convidados pelo dono para revisar um processo (RG-78). Revogar marca status=revogado — nunca apaga, para preservar o histórico da validação (RG-83).';

create index colaboradores_processo_processo_id_idx on public.colaboradores_processo (processo_id);
create index colaboradores_processo_email_idx on public.colaboradores_processo (email);
create unique index colaboradores_processo_ativo_unico
  on public.colaboradores_processo (processo_id, email, papel)
  where status = 'ativo';

create table public.validacoes_profissionais (
  id uuid primary key default gen_random_uuid(),
  colaborador_id uuid not null unique references public.colaboradores_processo (id) on delete cascade,
  processo_id uuid not null references public.processos (id) on delete cascade,
  status text not null check (status in ('validado', 'com_ressalvas', 'nao_validado')),
  comentario text not null default '',
  registro_profissional text not null default '',
  atualizado_em timestamptz not null default now(),
  constraint validacoes_comentario_obrigatorio
    check (status = 'validado' or length(trim(comentario)) > 0)
);

comment on table public.validacoes_profissionais is 'Declaração do profissional convidado sobre o processo (RG-81) — uma vigente por convite (upsert). Não é certificação do ValuM&A; registro_profissional (CRC/OAB) é autodeclarado e não verificado.';

create trigger set_validacoes_atualizado_em
  before update on public.validacoes_profissionais
  for each row
  execute function public.set_atualizado_em();

-- Funções security definer: as policies de processos/intake_data/resultados
-- precisam consultar colaboradores_processo, cuja policy de dono consulta
-- processos — chamadas diretas entre policies dariam "infinite recursion".

create function public.meu_email_confirmado()
returns text
language sql
stable
security definer
set search_path = public
as $$
  select lower(u.email)
  from auth.users u
  where u.id = auth.uid()
    and u.email_confirmed_at is not null;
$$;

create function public.sou_dono_processo(p_processo_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.processos p
    where p.id = p_processo_id
      and p.user_id = auth.uid()
  );
$$;

create function public.sou_colaborador_ativo(p_processo_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.colaboradores_processo c
    where c.processo_id = p_processo_id
      and c.status = 'ativo'
      and c.email = public.meu_email_confirmado()
  );
$$;

-- Variante por texto para storage.objects: o primeiro segmento do path é o
-- processo_id, mas um cast direto para uuid falharia em qualquer objeto fora
-- desse padrão.
create function public.sou_colaborador_ativo_pasta(p_pasta text)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.colaboradores_processo c
    where c.processo_id::text = p_pasta
      and c.status = 'ativo'
      and c.email = public.meu_email_confirmado()
  );
$$;

create function public.sou_o_colaborador(p_colaborador_id uuid, p_processo_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.colaboradores_processo c
    where c.id = p_colaborador_id
      and c.processo_id = p_processo_id
      and c.status = 'ativo'
      and c.email = public.meu_email_confirmado()
  );
$$;

-- Leitura para o colaborador ativo (RG-79). Insert/update/delete continuam
-- exclusivos do dono pelas policies *_own já existentes.

create policy "processos_select_colaborador" on public.processos
  for select
  using (public.sou_colaborador_ativo(id));

create policy "intake_data_select_colaborador" on public.intake_data
  for select
  using (public.sou_colaborador_ativo(processo_id));

create policy "resultados_select_colaborador" on public.resultados
  for select
  using (public.sou_colaborador_ativo(processo_id));

create policy "documentos_intake_select_colaborador"
on storage.objects for select
to authenticated
using (
  bucket_id = 'documentos-intake'
  and public.sou_colaborador_ativo_pasta((storage.foldername(name))[1])
);

alter table public.colaboradores_processo enable row level security;

create policy "colaboradores_select_dono" on public.colaboradores_processo
  for select
  using (public.sou_dono_processo(processo_id));

create policy "colaboradores_insert_dono" on public.colaboradores_processo
  for insert
  with check (public.sou_dono_processo(processo_id));

create policy "colaboradores_update_dono" on public.colaboradores_processo
  for update
  using (public.sou_dono_processo(processo_id))
  with check (public.sou_dono_processo(processo_id));

create policy "colaboradores_select_proprio" on public.colaboradores_processo
  for select
  using (email = public.meu_email_confirmado());

alter table public.validacoes_profissionais enable row level security;

create policy "validacoes_select_dono" on public.validacoes_profissionais
  for select
  using (public.sou_dono_processo(processo_id));

create policy "validacoes_select_colaborador" on public.validacoes_profissionais
  for select
  using (public.sou_o_colaborador(colaborador_id, processo_id));

create policy "validacoes_insert_colaborador" on public.validacoes_profissionais
  for insert
  with check (public.sou_o_colaborador(colaborador_id, processo_id));

create policy "validacoes_update_colaborador" on public.validacoes_profissionais
  for update
  using (public.sou_o_colaborador(colaborador_id, processo_id))
  with check (public.sou_o_colaborador(colaborador_id, processo_id));

-- Endurecimento (advisor de segurança do Supabase): as funções acima não
-- podem ser chamadas por anon via /rest/v1/rpc, e as policies de
-- colaborador só se aplicam a usuários autenticados — anon nunca avalia
-- essas policies, então não precisa de EXECUTE. authenticated continua com
-- EXECUTE porque as policies rodam com o papel de quem consulta; cada
-- função só responde sobre o próprio usuário logado.

revoke execute on function public.meu_email_confirmado() from public, anon;
revoke execute on function public.sou_dono_processo(uuid) from public, anon;
revoke execute on function public.sou_colaborador_ativo(uuid) from public, anon;
revoke execute on function public.sou_colaborador_ativo_pasta(text) from public, anon;
revoke execute on function public.sou_o_colaborador(uuid, uuid) from public, anon;

grant execute on function public.meu_email_confirmado() to authenticated;
grant execute on function public.sou_dono_processo(uuid) to authenticated;
grant execute on function public.sou_colaborador_ativo(uuid) to authenticated;
grant execute on function public.sou_colaborador_ativo_pasta(text) to authenticated;
grant execute on function public.sou_o_colaborador(uuid, uuid) to authenticated;

alter policy "processos_select_colaborador" on public.processos to authenticated;
alter policy "intake_data_select_colaborador" on public.intake_data to authenticated;
alter policy "resultados_select_colaborador" on public.resultados to authenticated;
alter policy "colaboradores_select_dono" on public.colaboradores_processo to authenticated;
alter policy "colaboradores_insert_dono" on public.colaboradores_processo to authenticated;
alter policy "colaboradores_update_dono" on public.colaboradores_processo to authenticated;
alter policy "colaboradores_select_proprio" on public.colaboradores_processo to authenticated;
alter policy "validacoes_select_dono" on public.validacoes_profissionais to authenticated;
alter policy "validacoes_select_colaborador" on public.validacoes_profissionais to authenticated;
alter policy "validacoes_insert_colaborador" on public.validacoes_profissionais to authenticated;
alter policy "validacoes_update_colaborador" on public.validacoes_profissionais to authenticated;

-- =============================================================================
-- MIGRAÇÃO: V5 — Documentos automáticos (RG-84 a RG-91)
-- =============================================================================
-- Teaser, NDA e rascunho de IM gerados a partir do processo. Um documento
-- vigente por tipo (regenerar substitui). `secoes` guarda só as seções de
-- texto (editáveis); números ficam em seções renderizadas pelo código a
-- partir dos dados atuais (RG-84), nunca persistidos aqui. Aditiva.

create table public.documentos_gerados (
  id uuid primary key default gen_random_uuid(),
  processo_id uuid not null references public.processos (id) on delete cascade,
  tipo text not null check (tipo in ('teaser', 'nda', 'im')),
  secoes jsonb not null default '[]'::jsonb,
  modelo text not null,
  gerado_em timestamptz not null default now(),
  editado_em timestamptz,
  dados_atualizados_em timestamptz,
  resultado_atualizado_em timestamptz,
  constraint documentos_gerados_processo_tipo_key unique (processo_id, tipo)
);

comment on table public.documentos_gerados is 'Documentos de M&A gerados para um processo (RG-84 a RG-91). secoes = [{chave, titulo, conteudo}] só de texto; modelo = modelo de IA ou versão do template (NDA).';
comment on column public.documentos_gerados.dados_atualizados_em is 'MAX(intake_data.atualizado_em) no momento da geração — documento desatualizado quando o intake muda depois (RG-89).';

create index documentos_gerados_processo_id_idx on public.documentos_gerados (processo_id);

create table public.validacoes_documentos (
  id uuid primary key default gen_random_uuid(),
  colaborador_id uuid not null references public.colaboradores_processo (id) on delete cascade,
  documento_id uuid not null references public.documentos_gerados (id) on delete cascade,
  processo_id uuid not null references public.processos (id) on delete cascade,
  status text not null check (status in ('validado', 'com_ressalvas', 'nao_validado')),
  comentario text not null default '',
  registro_profissional text not null default '',
  atualizado_em timestamptz not null default now(),
  constraint validacoes_documentos_colaborador_documento_key unique (colaborador_id, documento_id),
  constraint validacoes_documentos_comentario_obrigatorio
    check (status = 'validado' or length(trim(comentario)) > 0)
);

comment on table public.validacoes_documentos is 'Validação de um documento gerado pelo profissional convidado (RG-90) — declaração dele, não certificação do ValuM&A.';

create trigger set_validacoes_documentos_atualizado_em
  before update on public.validacoes_documentos
  for each row
  execute function public.set_atualizado_em();

create function public.sou_o_colaborador_do_documento(
  p_colaborador_id uuid,
  p_documento_id uuid,
  p_processo_id uuid
)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.colaboradores_processo c
    join public.documentos_gerados d on d.processo_id = c.processo_id
    where c.id = p_colaborador_id
      and d.id = p_documento_id
      and c.processo_id = p_processo_id
      and c.status = 'ativo'
      and c.email = public.meu_email_confirmado()
  );
$$;

revoke execute on function public.sou_o_colaborador_do_documento(uuid, uuid, uuid) from public, anon;
grant execute on function public.sou_o_colaborador_do_documento(uuid, uuid, uuid) to authenticated;

alter table public.documentos_gerados enable row level security;

create policy "documentos_gerados_select_dono" on public.documentos_gerados
  for select to authenticated
  using (public.sou_dono_processo(processo_id));

create policy "documentos_gerados_insert_dono" on public.documentos_gerados
  for insert to authenticated
  with check (public.sou_dono_processo(processo_id));

create policy "documentos_gerados_update_dono" on public.documentos_gerados
  for update to authenticated
  using (public.sou_dono_processo(processo_id))
  with check (public.sou_dono_processo(processo_id));

create policy "documentos_gerados_delete_dono" on public.documentos_gerados
  for delete to authenticated
  using (public.sou_dono_processo(processo_id));

create policy "documentos_gerados_select_colaborador" on public.documentos_gerados
  for select to authenticated
  using (public.sou_colaborador_ativo(processo_id));

alter table public.validacoes_documentos enable row level security;

create policy "validacoes_documentos_select_dono" on public.validacoes_documentos
  for select to authenticated
  using (public.sou_dono_processo(processo_id));

create policy "validacoes_documentos_select_colaborador" on public.validacoes_documentos
  for select to authenticated
  using (public.sou_o_colaborador_do_documento(colaborador_id, documento_id, processo_id));

create policy "validacoes_documentos_insert_colaborador" on public.validacoes_documentos
  for insert to authenticated
  with check (public.sou_o_colaborador_do_documento(colaborador_id, documento_id, processo_id));

create policy "validacoes_documentos_update_colaborador" on public.validacoes_documentos
  for update to authenticated
  using (public.sou_o_colaborador_do_documento(colaborador_id, documento_id, processo_id))
  with check (public.sou_o_colaborador_do_documento(colaborador_id, documento_id, processo_id));

-- =============================================================================
-- MIGRAÇÃO: V6 — Acesso por contrato de serviço (RG-92 a RG-99)
-- =============================================================================
-- O ValuM&A é vendido por contrato de prestação de serviço (mensalidade por
-- período, cobrada fora do app). Ler um processo: quem o criou (legado),
-- membro do contrato do processo (vigente ou não — fim de contrato vira
-- leitura) ou profissional convidado ativo (V4). Editar/gerar/usar IA: só
-- membro de contrato VIGENTE. Datas no fuso de São Paulo (mesmo critério de
-- lib/contratos/vigencia.ts). Reversão das policies: script separado, com as
-- expressões anteriores lidas de pg_policies.

create table public.contratos (
  id uuid primary key default gen_random_uuid(),
  cliente_nome text not null check (length(trim(cliente_nome)) > 0),
  tipo text not null check (tipo in ('empresa', 'escritorio')),
  inicio date not null,
  fim date not null,
  status text not null default 'ativo' check (status in ('ativo', 'suspenso', 'encerrado')),
  limite_ia_mensal integer not null default 100 check (limite_ia_mensal >= 0),
  observacoes text not null default '',
  criado_em timestamptz not null default now(),
  constraint contratos_periodo_valido check (fim >= inicio)
);

comment on table public.contratos is 'Contrato de prestação de serviço com um cliente (RG-92). Sem exclusão: encerrar = status encerrado (vira somente leitura, RG-94).';

create table public.contrato_membros (
  id uuid primary key default gen_random_uuid(),
  contrato_id uuid not null references public.contratos (id) on delete cascade,
  email text not null check (email = lower(trim(email)) and email <> ''),
  criado_em timestamptz not null default now(),
  removido_em timestamptz
);

comment on table public.contrato_membros is 'Pessoas (por e-mail confirmado) com acesso pelo contrato (RG-92). Uma pessoa pertence a no máximo um contrato ao mesmo tempo (RG-98).';

create unique index contrato_membros_email_ativo on public.contrato_membros (email) where removido_em is null;
create index contrato_membros_contrato_id_idx on public.contrato_membros (contrato_id);

create table public.administradores (
  email text primary key check (email = lower(trim(email)))
);

comment on table public.administradores is 'Administradores da plataforma (RG-97) — gerenciam contratos, membros e veem o uso.';

insert into public.administradores (email) values ('jjoliveirafag@gmail.com');

alter table public.processos add column contrato_id uuid references public.contratos (id) on delete restrict;
create index processos_contrato_id_idx on public.processos (contrato_id);

comment on column public.processos.contrato_id is 'Contrato a que o processo pertence (RG-92). NULL = processo legado, anterior à V6: só leitura para quem o criou até o admin vinculá-lo (RG-95).';

create table public.uso_ia (
  id uuid primary key default gen_random_uuid(),
  contrato_id uuid not null references public.contratos (id) on delete cascade,
  processo_id uuid references public.processos (id) on delete set null,
  user_id uuid references public.users (id) on delete set null,
  tipo text not null check (tipo in ('resultado', 'teaser', 'im', 'chat')),
  criado_em timestamptz not null default now()
);

comment on table public.uso_ia is 'Cada chamada à IA, registrada ANTES da chamada por registrar_uso_ia (RG-96) — base do limite mensal e do relatório de uso.';

create index uso_ia_contrato_criado_idx on public.uso_ia (contrato_id, criado_em);

-- Funções (security definer, sem EXECUTE para anon — padrão da V4).

create function public.sou_admin()
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.administradores a where a.email = public.meu_email_confirmado());
$$;

create function public.sou_membro_do_contrato(p_contrato_id uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.contrato_membros m
    where m.contrato_id = p_contrato_id
      and m.removido_em is null
      and m.email = public.meu_email_confirmado()
  );
$$;

create function public.contrato_vigente(p_contrato_id uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.contratos c
    where c.id = p_contrato_id
      and c.status = 'ativo'
      and (now() at time zone 'America/Sao_Paulo')::date between c.inicio and c.fim
  );
$$;

create function public.meu_contrato_vigente()
returns uuid language sql stable security definer set search_path = public as $$
  select m.contrato_id from public.contrato_membros m
  where m.removido_em is null
    and m.email = public.meu_email_confirmado()
    and public.contrato_vigente(m.contrato_id)
  limit 1;
$$;

create function public.pode_ler_processo(p_processo_id uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.processos p
    where p.id = p_processo_id
      and (p.user_id = auth.uid()
           or (p.contrato_id is not null and public.sou_membro_do_contrato(p.contrato_id)))
  );
$$;

create function public.pode_editar_processo(p_processo_id uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.processos p
    where p.id = p_processo_id
      and p.contrato_id is not null
      and public.sou_membro_do_contrato(p.contrato_id)
      and public.contrato_vigente(p.contrato_id)
  );
$$;

-- Variantes por texto para storage.objects (primeiro segmento do path).
create function public.pode_ler_pasta(p_pasta text)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.processos p where p.id::text = p_pasta and public.pode_ler_processo(p.id));
$$;

create function public.pode_editar_pasta(p_pasta text)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.processos p where p.id::text = p_pasta and public.pode_editar_processo(p.id));
$$;

-- RG-96: confere vigência e limite do mês e registra o uso ANTES da chamada
-- à IA. A linha do contrato fica travada até o fim da transação, para duas
-- chamadas simultâneas não passarem juntas do limite.
create function public.registrar_uso_ia(p_processo_id uuid, p_tipo text)
returns text language plpgsql security definer set search_path = public as $$
declare
  v_contrato uuid;
  v_limite integer;
  v_usado integer;
begin
  if p_tipo not in ('resultado', 'teaser', 'im', 'chat') then
    raise exception 'tipo de uso inválido: %', p_tipo;
  end if;

  select p.contrato_id into v_contrato from public.processos p where p.id = p_processo_id;
  if v_contrato is null then
    return 'sem_contrato';
  end if;

  if not (public.pode_editar_processo(p_processo_id)
          or (p_tipo = 'chat' and public.sou_colaborador_ativo(p_processo_id))) then
    return 'sem_permissao';
  end if;

  if not public.contrato_vigente(v_contrato) then
    return 'sem_contrato';
  end if;

  select c.limite_ia_mensal into v_limite from public.contratos c where c.id = v_contrato for update;

  select count(*) into v_usado from public.uso_ia u
  where u.contrato_id = v_contrato
    and u.criado_em >= (date_trunc('month', now() at time zone 'America/Sao_Paulo') at time zone 'America/Sao_Paulo');

  if v_usado >= v_limite then
    return 'limite_atingido';
  end if;

  insert into public.uso_ia (contrato_id, processo_id, user_id, tipo)
  values (v_contrato, p_processo_id, auth.uid(), p_tipo);

  return 'ok';
end;
$$;

-- RG-95: só o admin vincula ao contrato os processos legados de uma pessoa.
create function public.admin_vincular_processos(p_email text, p_contrato_id uuid)
returns integer language plpgsql security definer set search_path = public as $$
declare
  v_total integer;
begin
  if not public.sou_admin() then
    raise exception 'apenas administradores podem vincular processos';
  end if;

  update public.processos p
  set contrato_id = p_contrato_id
  where p.contrato_id is null
    and p.user_id in (select u.id from auth.users u where lower(u.email) = lower(trim(p_email)));

  get diagnostics v_total = row_count;
  return v_total;
end;
$$;

revoke execute on function public.sou_admin() from public, anon;
revoke execute on function public.sou_membro_do_contrato(uuid) from public, anon;
revoke execute on function public.contrato_vigente(uuid) from public, anon;
revoke execute on function public.meu_contrato_vigente() from public, anon;
revoke execute on function public.pode_ler_processo(uuid) from public, anon;
revoke execute on function public.pode_editar_processo(uuid) from public, anon;
revoke execute on function public.pode_ler_pasta(text) from public, anon;
revoke execute on function public.pode_editar_pasta(text) from public, anon;
revoke execute on function public.registrar_uso_ia(uuid, text) from public, anon;
revoke execute on function public.admin_vincular_processos(text, uuid) from public, anon;

grant execute on function public.sou_admin() to authenticated;
grant execute on function public.sou_membro_do_contrato(uuid) to authenticated;
grant execute on function public.contrato_vigente(uuid) to authenticated;
grant execute on function public.meu_contrato_vigente() to authenticated;
grant execute on function public.pode_ler_processo(uuid) to authenticated;
grant execute on function public.pode_editar_processo(uuid) to authenticated;
grant execute on function public.pode_ler_pasta(text) to authenticated;
grant execute on function public.pode_editar_pasta(text) to authenticated;
grant execute on function public.registrar_uso_ia(uuid, text) to authenticated;
grant execute on function public.admin_vincular_processos(text, uuid) to authenticated;

-- RLS das tabelas novas.

alter table public.contratos enable row level security;
create policy "contratos_select" on public.contratos for select to authenticated
  using (public.sou_admin() or public.sou_membro_do_contrato(id));
create policy "contratos_insert_admin" on public.contratos for insert to authenticated
  with check (public.sou_admin());
create policy "contratos_update_admin" on public.contratos for update to authenticated
  using (public.sou_admin()) with check (public.sou_admin());

alter table public.contrato_membros enable row level security;
create policy "contrato_membros_select" on public.contrato_membros for select to authenticated
  using (public.sou_admin() or public.sou_membro_do_contrato(contrato_id));
create policy "contrato_membros_insert_admin" on public.contrato_membros for insert to authenticated
  with check (public.sou_admin());
create policy "contrato_membros_update_admin" on public.contrato_membros for update to authenticated
  using (public.sou_admin()) with check (public.sou_admin());

alter table public.administradores enable row level security;
create policy "administradores_select_admin" on public.administradores for select to authenticated
  using (public.sou_admin());

alter table public.uso_ia enable row level security;
create policy "uso_ia_select" on public.uso_ia for select to authenticated
  using (public.sou_admin() or public.sou_membro_do_contrato(contrato_id));
-- Sem policy de insert: uso só entra por registrar_uso_ia.

-- Reescrita das policies existentes: dono -> contrato (RG-92 a RG-95).

alter policy "processos_select_own" on public.processos using (public.pode_ler_processo(id));
alter policy "processos_insert_own" on public.processos
  with check (user_id = auth.uid() and contrato_id is not null and contrato_id = public.meu_contrato_vigente());
alter policy "processos_update_own" on public.processos
  using (public.pode_editar_processo(id)) with check (public.pode_editar_processo(id));
alter policy "processos_delete_own" on public.processos using (public.pode_editar_processo(id));

-- contrato_id e user_id só mudam via admin_vincular_processos.
revoke update on public.processos from authenticated, anon;
grant update (nome_empresa, status, updated_at) on public.processos to authenticated;

alter policy "partners_select_own" on public.partners using (public.pode_ler_processo(processo_id));
alter policy "partners_insert_own" on public.partners with check (public.pode_editar_processo(processo_id));
alter policy "partners_update_own" on public.partners
  using (public.pode_editar_processo(processo_id)) with check (public.pode_editar_processo(processo_id));
alter policy "partners_delete_own" on public.partners using (public.pode_editar_processo(processo_id));

alter policy "intake_data_select_own" on public.intake_data using (public.pode_ler_processo(processo_id));
alter policy "intake_data_insert_own" on public.intake_data with check (public.pode_editar_processo(processo_id));
alter policy "intake_data_update_own" on public.intake_data
  using (public.pode_editar_processo(processo_id)) with check (public.pode_editar_processo(processo_id));
alter policy "intake_data_delete_own" on public.intake_data using (public.pode_editar_processo(processo_id));

alter policy "resultados_select_own" on public.resultados using (public.pode_ler_processo(processo_id));
alter policy "resultados_insert_own" on public.resultados with check (public.pode_editar_processo(processo_id));
alter policy "resultados_update_own" on public.resultados
  using (public.pode_editar_processo(processo_id)) with check (public.pode_editar_processo(processo_id));
alter policy "resultados_delete_own" on public.resultados using (public.pode_editar_processo(processo_id));

alter policy "documentos_intake_select_own" on storage.objects
  using (bucket_id = 'documentos-intake' and public.pode_ler_pasta((storage.foldername(name))[1]));
alter policy "documentos_intake_insert_own" on storage.objects
  with check (bucket_id = 'documentos-intake' and public.pode_editar_pasta((storage.foldername(name))[1]));
alter policy "documentos_intake_update_own" on storage.objects
  using (bucket_id = 'documentos-intake' and public.pode_editar_pasta((storage.foldername(name))[1]))
  with check (bucket_id = 'documentos-intake' and public.pode_editar_pasta((storage.foldername(name))[1]));
alter policy "documentos_intake_delete_own" on storage.objects
  using (bucket_id = 'documentos-intake' and public.pode_editar_pasta((storage.foldername(name))[1]));

alter policy "colaboradores_select_dono" on public.colaboradores_processo using (public.pode_ler_processo(processo_id));
alter policy "colaboradores_insert_dono" on public.colaboradores_processo with check (public.pode_editar_processo(processo_id));
alter policy "colaboradores_update_dono" on public.colaboradores_processo
  using (public.pode_editar_processo(processo_id)) with check (public.pode_editar_processo(processo_id));

alter policy "validacoes_select_dono" on public.validacoes_profissionais using (public.pode_ler_processo(processo_id));

alter policy "documentos_gerados_select_dono" on public.documentos_gerados using (public.pode_ler_processo(processo_id));
alter policy "documentos_gerados_insert_dono" on public.documentos_gerados with check (public.pode_editar_processo(processo_id));
alter policy "documentos_gerados_update_dono" on public.documentos_gerados
  using (public.pode_editar_processo(processo_id)) with check (public.pode_editar_processo(processo_id));
alter policy "documentos_gerados_delete_dono" on public.documentos_gerados using (public.pode_editar_processo(processo_id));

alter policy "validacoes_documentos_select_dono" on public.validacoes_documentos using (public.pode_ler_processo(processo_id));

-- =============================================================================
-- MIGRAÇÃO: V7 — Preparação para clientes: aceite de termos e proposta (RG-100 a RG-103)
-- =============================================================================
-- Aditiva. Aceite registrado em public.users (versão + data) pela tela de
-- aceite do primeiro acesso; solicitações de proposta vêm do formulário
-- público da landing e só o admin as lê.

alter table public.users add column if not exists termos_versao_aceita text;
alter table public.users add column if not exists termos_aceitos_em timestamptz;

comment on column public.users.termos_versao_aceita is 'Versão dos termos de uso e da política de privacidade aceita (lib/content/legal.ts::VERSAO_TERMOS) — RG-101.';

create table public.solicitacoes_proposta (
  id uuid primary key default gen_random_uuid(),
  nome text not null check (length(trim(nome)) between 1 and 200),
  empresa text not null check (length(trim(empresa)) between 1 and 200),
  email text not null check (length(email) between 3 and 320),
  telefone text not null default '' check (length(telefone) <= 40),
  perfil text not null check (perfil in ('empresa', 'escritorio', 'outro')),
  mensagem text not null default '' check (length(mensagem) <= 2000),
  status text not null default 'nova' check (status in ('nova', 'em_contato', 'convertida', 'descartada')),
  criado_em timestamptz not null default now()
);

comment on table public.solicitacoes_proposta is 'Pedidos de proposta do formulário público (RG-102). Qualquer visitante insere; só o admin lê e muda o status.';

create index solicitacoes_proposta_criado_em_idx on public.solicitacoes_proposta (criado_em desc);

alter table public.solicitacoes_proposta enable row level security;

create policy "solicitacoes_insert_publico" on public.solicitacoes_proposta
  for insert to anon, authenticated
  with check (status = 'nova');

create policy "solicitacoes_select_admin" on public.solicitacoes_proposta
  for select to authenticated
  using (public.sou_admin());

create policy "solicitacoes_update_admin" on public.solicitacoes_proposta
  for update to authenticated
  using (public.sou_admin()) with check (public.sou_admin());

-- =============================================================================
-- MIGRAÇÃO: V8 fase 1 — Due diligence: checklist e revisão (RG-104 a RG-107)
-- =============================================================================
-- Aditiva. O template de itens vive no código (lib/due-diligence/itens.ts);
-- aqui só o estado de cada item no processo e a revisão do profissional.
-- Arquivos da DD ficam em documentos-intake/{processo_id}/dd/..., já cobertos
-- pelas policies de Storage da V6.

create table public.dd_itens (
  id uuid primary key default gen_random_uuid(),
  processo_id uuid not null references public.processos (id) on delete cascade,
  item_id text not null,
  status text not null default 'pendente' check (status in ('pendente', 'entregue', 'nao_se_aplica')),
  observacao text not null default '' check (length(observacao) <= 2000),
  responsavel text not null default '' check (length(responsavel) <= 200),
  arquivos jsonb not null default '[]'::jsonb,
  atualizado_em timestamptz not null default now(),
  constraint dd_itens_processo_item_key unique (processo_id, item_id)
);

comment on table public.dd_itens is 'Estado de cada item do checklist de due diligence no processo (RG-105). Sem linha = pendente.';

create trigger set_dd_itens_atualizado_em
  before update on public.dd_itens
  for each row execute function public.set_atualizado_em();

create table public.dd_revisoes (
  id uuid primary key default gen_random_uuid(),
  colaborador_id uuid not null references public.colaboradores_processo (id) on delete cascade,
  processo_id uuid not null references public.processos (id) on delete cascade,
  item_id text not null,
  status text not null check (status in ('revisado', 'com_ressalva')),
  comentario text not null default '' check (length(comentario) <= 2000),
  atualizado_em timestamptz not null default now(),
  constraint dd_revisoes_colaborador_item_key unique (colaborador_id, item_id),
  constraint dd_revisoes_comentario_obrigatorio check (status = 'revisado' or length(trim(comentario)) > 0)
);

comment on table public.dd_revisoes is 'Revisão de um item da DD pelo profissional convidado (RG-107) — declaração dele, não certificação.';

create trigger set_dd_revisoes_atualizado_em
  before update on public.dd_revisoes
  for each row execute function public.set_atualizado_em();

alter table public.dd_itens enable row level security;

create policy "dd_itens_select" on public.dd_itens for select to authenticated
  using (public.pode_ler_processo(processo_id) or public.sou_colaborador_ativo(processo_id));
create policy "dd_itens_insert" on public.dd_itens for insert to authenticated
  with check (public.pode_editar_processo(processo_id));
create policy "dd_itens_update" on public.dd_itens for update to authenticated
  using (public.pode_editar_processo(processo_id)) with check (public.pode_editar_processo(processo_id));

alter table public.dd_revisoes enable row level security;

create policy "dd_revisoes_select" on public.dd_revisoes for select to authenticated
  using (public.pode_ler_processo(processo_id) or public.sou_o_colaborador(colaborador_id, processo_id));
create policy "dd_revisoes_insert_colaborador" on public.dd_revisoes for insert to authenticated
  with check (public.sou_o_colaborador(colaborador_id, processo_id));
create policy "dd_revisoes_update_colaborador" on public.dd_revisoes for update to authenticated
  using (public.sou_o_colaborador(colaborador_id, processo_id))
  with check (public.sou_o_colaborador(colaborador_id, processo_id));

-- =============================================================================
-- MIGRAÇÃO: V8 fase 2 — Due diligence: perguntas e respostas (RG-108)
-- =============================================================================
-- Aditiva. Equipe (com contrato vigente) e profissional convidado ativo
-- perguntam; só a equipe com contrato vigente responde. Nada é excluído
-- (sem policy de delete). Autor, e-mail, papel e datas vêm do trigger — o
-- cliente só escreve processo/item/pergunta/convite no insert e a resposta
-- no update (privilégios por coluna).

create table public.dd_perguntas (
  id uuid primary key default gen_random_uuid(),
  processo_id uuid not null references public.processos (id) on delete cascade,
  item_id text,
  pergunta text not null check (length(trim(pergunta)) between 1 and 2000),
  autor_user_id uuid not null,
  autor_colaborador_id uuid references public.colaboradores_processo (id) on delete set null,
  autor_email text not null default '',
  autor_papel text not null check (autor_papel in ('equipe', 'contador', 'advogado')),
  resposta text check (resposta is null or length(trim(resposta)) between 1 and 4000),
  respondida_por_email text,
  respondida_em timestamptz,
  criado_em timestamptz not null default now()
);

comment on table public.dd_perguntas is 'Perguntas e respostas da due diligence (RG-108). Histórico: nada é excluído.';

create index dd_perguntas_processo_idx on public.dd_perguntas (processo_id, criado_em desc);

create function public.dd_perguntas_antes_insert()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  new.autor_user_id := auth.uid();
  new.autor_email := coalesce(public.meu_email_confirmado(), '');
  new.criado_em := now();
  new.resposta := null;
  new.respondida_por_email := null;
  new.respondida_em := null;
  if new.autor_colaborador_id is null then
    new.autor_papel := 'equipe';
  else
    select c.papel into new.autor_papel
    from public.colaboradores_processo c
    where c.id = new.autor_colaborador_id;
  end if;
  return new;
end;
$$;

create function public.dd_perguntas_antes_update()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if new.resposta is distinct from old.resposta then
    new.respondida_por_email := coalesce(public.meu_email_confirmado(), '');
    new.respondida_em := now();
  end if;
  return new;
end;
$$;

revoke execute on function public.dd_perguntas_antes_insert() from public, anon, authenticated;
revoke execute on function public.dd_perguntas_antes_update() from public, anon, authenticated;

create trigger dd_perguntas_antes_insert
  before insert on public.dd_perguntas
  for each row execute function public.dd_perguntas_antes_insert();

create trigger dd_perguntas_antes_update
  before update on public.dd_perguntas
  for each row execute function public.dd_perguntas_antes_update();

revoke insert, update, delete on public.dd_perguntas from anon, authenticated;
grant insert (processo_id, item_id, pergunta, autor_colaborador_id) on public.dd_perguntas to authenticated;
grant update (resposta) on public.dd_perguntas to authenticated;

alter table public.dd_perguntas enable row level security;

create policy "dd_perguntas_select" on public.dd_perguntas for select to authenticated
  using (public.pode_ler_processo(processo_id) or public.sou_colaborador_ativo(processo_id));
create policy "dd_perguntas_insert_equipe" on public.dd_perguntas for insert to authenticated
  with check (autor_colaborador_id is null and public.pode_editar_processo(processo_id));
create policy "dd_perguntas_insert_colaborador" on public.dd_perguntas for insert to authenticated
  with check (autor_colaborador_id is not null and public.sou_o_colaborador(autor_colaborador_id, processo_id));
create policy "dd_perguntas_update_equipe" on public.dd_perguntas for update to authenticated
  using (public.pode_editar_processo(processo_id)) with check (public.pode_editar_processo(processo_id));

-- =============================================================================
-- MIGRAÇÃO: V8 fase 3 — Due diligence: leitura de documentos pela IA (RG-109 a RG-111)
-- =============================================================================
-- Aditiva. O arquivo é baixado pela rota com a sessão do usuário (policies de
-- Storage da V6) e enviado à IA só a pedido da equipe com contrato vigente.

-- 1) Novo tipo de uso de IA: leitura de documento (conta no limite do contrato).
alter table public.uso_ia drop constraint uso_ia_tipo_check;
alter table public.uso_ia add constraint uso_ia_tipo_check
  check (tipo in ('resultado', 'teaser', 'im', 'chat', 'leitura_documento'));

create or replace function public.registrar_uso_ia(p_processo_id uuid, p_tipo text)
returns text
language plpgsql
security definer
set search_path = public
as $$
declare
  v_contrato uuid;
  v_limite integer;
  v_usado integer;
begin
  if p_tipo not in ('resultado', 'teaser', 'im', 'chat', 'leitura_documento') then
    raise exception 'tipo de uso inválido: %', p_tipo;
  end if;

  select p.contrato_id into v_contrato from public.processos p where p.id = p_processo_id;
  if v_contrato is null then
    return 'sem_contrato';
  end if;

  if not (public.pode_editar_processo(p_processo_id)
          or (p_tipo = 'chat' and public.sou_colaborador_ativo(p_processo_id))) then
    return 'sem_permissao';
  end if;

  if not public.contrato_vigente(v_contrato) then
    return 'sem_contrato';
  end if;

  select c.limite_ia_mensal into v_limite from public.contratos c where c.id = v_contrato for update;

  select count(*) into v_usado from public.uso_ia u
  where u.contrato_id = v_contrato
    and u.criado_em >= (date_trunc('month', now() at time zone 'America/Sao_Paulo') at time zone 'America/Sao_Paulo');

  if v_usado >= v_limite then
    return 'limite_atingido';
  end if;

  insert into public.uso_ia (contrato_id, processo_id, user_id, tipo)
  values (v_contrato, p_processo_id, auth.uid(), p_tipo);

  return 'ok';
end;
$$;

-- 2) Resultado da leitura, um por arquivo do processo (ler de novo substitui).
create table public.dd_leituras (
  id uuid primary key default gen_random_uuid(),
  processo_id uuid not null references public.processos (id) on delete cascade,
  path text not null,
  nome text not null,
  resultado jsonb not null,
  modelo text not null,
  criado_por uuid default auth.uid(),
  criado_em timestamptz not null default now(),
  constraint dd_leituras_processo_path_key unique (processo_id, path),
  constraint dd_leituras_path_do_processo check (path like processo_id::text || '/%')
);

comment on table public.dd_leituras is 'Leitura de documento pela IA (RG-109/RG-111) — apoio à revisão, nunca fonte de dado para cálculos.';

alter table public.dd_leituras enable row level security;

create policy "dd_leituras_select" on public.dd_leituras for select to authenticated
  using (public.pode_ler_processo(processo_id) or public.sou_colaborador_ativo(processo_id));
create policy "dd_leituras_insert" on public.dd_leituras for insert to authenticated
  with check (public.pode_editar_processo(processo_id));
create policy "dd_leituras_update" on public.dd_leituras for update to authenticated
  using (public.pode_editar_processo(processo_id)) with check (public.pode_editar_processo(processo_id));

-- =============================================================================
-- MIGRAÇÃO: V9 — White-label para escritórios (RG-112 a RG-116)
-- =============================================================================
-- Aditiva. Marca por contrato (só tipo escritorio); admin edita sempre, membro
-- edita com o contrato vigente. Quem lê algum processo do contrato vê a marca
-- (o profissional convidado imprime os mesmos PDFs).

create table public.contrato_marcas (
  contrato_id uuid primary key references public.contratos (id) on delete cascade,
  nome text not null check (length(trim(nome)) between 1 and 80),
  cor text not null check (cor ~ '^#[0-9a-f]{6}$'),
  logo_path text check (logo_path is null or logo_path like contrato_id::text || '/%'),
  atualizado_por uuid default auth.uid(),
  atualizado_em timestamptz not null default now()
);

comment on table public.contrato_marcas is 'Marca do escritório (white-label, RG-112 a RG-116): nome, cor e logo no app e nos PDFs. Só contratos tipo escritorio.';

create trigger set_contrato_marcas_atualizado_em
  before update on public.contrato_marcas
  for each row execute function public.set_atualizado_em();

create function public.contrato_aceita_marca(p_contrato_id uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.contratos c where c.id = p_contrato_id and c.tipo = 'escritorio');
$$;

create function public.pode_editar_marca(p_contrato_id uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select public.contrato_aceita_marca(p_contrato_id)
    and (public.sou_admin()
         or (public.sou_membro_do_contrato(p_contrato_id) and public.contrato_vigente(p_contrato_id)));
$$;

create function public.pode_ver_marca(p_contrato_id uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select public.contrato_aceita_marca(p_contrato_id)
    and (public.sou_admin()
         or public.sou_membro_do_contrato(p_contrato_id)
         or exists (
           select 1 from public.processos p
           where p.contrato_id = p_contrato_id
             and (public.pode_ler_processo(p.id) or public.sou_colaborador_ativo(p.id))
         ));
$$;

-- Variante por texto para storage.objects: valida o uuid antes do cast.
create function public.pode_editar_marca_pasta(p_pasta text)
returns boolean language sql stable security definer set search_path = public as $$
  select case
    when p_pasta ~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
      then public.pode_editar_marca(p_pasta::uuid)
    else false
  end;
$$;

revoke execute on function public.contrato_aceita_marca(uuid) from public, anon;
revoke execute on function public.pode_editar_marca(uuid) from public, anon;
revoke execute on function public.pode_ver_marca(uuid) from public, anon;
revoke execute on function public.pode_editar_marca_pasta(text) from public, anon;
grant execute on function public.contrato_aceita_marca(uuid) to authenticated;
grant execute on function public.pode_editar_marca(uuid) to authenticated;
grant execute on function public.pode_ver_marca(uuid) to authenticated;
grant execute on function public.pode_editar_marca_pasta(text) to authenticated;

alter table public.contrato_marcas enable row level security;

create policy "contrato_marcas_select" on public.contrato_marcas for select to authenticated
  using (public.pode_ver_marca(contrato_id));
create policy "contrato_marcas_insert" on public.contrato_marcas for insert to authenticated
  with check (public.pode_editar_marca(contrato_id));
create policy "contrato_marcas_update" on public.contrato_marcas for update to authenticated
  using (public.pode_editar_marca(contrato_id)) with check (public.pode_editar_marca(contrato_id));
create policy "contrato_marcas_delete" on public.contrato_marcas for delete to authenticated
  using (public.pode_editar_marca(contrato_id));

-- Bucket público de logos (logo não é sigiloso; o <img> do PDF carrega sem URL assinada).
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('marcas', 'marcas', true, 1048576, array['image/png', 'image/jpeg', 'image/webp']);

create policy "marcas_insert" on storage.objects for insert to authenticated
  with check (bucket_id = 'marcas' and public.pode_editar_marca_pasta((storage.foldername(name))[1]));
create policy "marcas_update" on storage.objects for update to authenticated
  using (bucket_id = 'marcas' and public.pode_editar_marca_pasta((storage.foldername(name))[1]))
  with check (bucket_id = 'marcas' and public.pode_editar_marca_pasta((storage.foldername(name))[1]));
create policy "marcas_delete" on storage.objects for delete to authenticated
  using (bucket_id = 'marcas' and public.pode_editar_marca_pasta((storage.foldername(name))[1]));

-- =============================================================================
-- MIGRAÇÃO: V10 — Matchmaking (RG-117 a RG-123)
-- =============================================================================
-- Aditiva. Carteira de compradores por contrato, preferência de venda e funil
-- de contato por processo. Só a equipe do contrato enxerga (o profissional
-- convidado não). Sem DELETE: comprador é desativado, oportunidade é
-- descartada — o histórico fica.

create table public.compradores (
  id uuid primary key default gen_random_uuid(),
  contrato_id uuid not null references public.contratos (id) on delete cascade,
  -- Fase 2 (RG-123): compradores com conta própria. Hoje só 'carteira'.
  origem text not null default 'carteira' check (origem in ('carteira')),
  user_id uuid references auth.users (id) on delete set null,
  nome text not null check (length(trim(nome)) between 1 and 160),
  tipo text not null check (tipo in ('estrategico', 'financeiro', 'pessoa_fisica', 'outro')),
  contato_nome text not null default '' check (length(contato_nome) <= 160),
  contato_email text not null default '' check (length(contato_email) <= 254),
  contato_telefone text not null default '' check (length(contato_telefone) <= 40),
  setores text[] not null default '{}' check (setores <@ array[
    'comercio_varejo', 'industria_manufatura', 'servicos_profissionais', 'tecnologia_software',
    'saude_clinicas', 'educacao', 'alimentacao_restaurantes', 'construcao_civil', 'agronegocio',
    'logistica_transporte', 'imobiliario_servicos', 'beleza_estetica', 'turismo_hotelaria',
    'varejo_moda', 'automotivo', 'financeiro_fintech', 'entretenimento_eventos', 'franquias',
    'energia_sustentabilidade', 'outros']::text[]),
  ufs text[] not null default '{}' check (ufs <@ array[
    'AC', 'AL', 'AP', 'AM', 'BA', 'CE', 'DF', 'ES', 'GO', 'MA', 'MT', 'MS', 'MG', 'PA',
    'PB', 'PR', 'PE', 'PI', 'RJ', 'RN', 'RS', 'RO', 'RR', 'SC', 'SP', 'SE', 'TO']::text[]),
  portes text[] not null default '{}' check (portes <@ array['micro', 'pequena', 'media']::text[]),
  operacoes text[] not null default '{}' check (operacoes <@ array['total', 'majoritaria', 'minoritaria']::text[]),
  receita_min numeric check (receita_min >= 0),
  receita_max numeric check (receita_max >= 0),
  valor_min numeric check (valor_min >= 0),
  valor_max numeric check (valor_max >= 0),
  observacoes text not null default '' check (length(observacoes) <= 2000),
  ativo boolean not null default true,
  criado_por uuid default auth.uid(),
  criado_em timestamptz not null default now(),
  atualizado_em timestamptz not null default now(),
  constraint compradores_faixa_receita check (receita_min is null or receita_max is null or receita_min <= receita_max),
  constraint compradores_faixa_valor check (valor_min is null or valor_max is null or valor_min <= valor_max)
);

comment on table public.compradores is 'Carteira de compradores/investidores do contrato (matchmaking, RG-117). Visível só para a equipe do contrato.';

create index compradores_contrato_idx on public.compradores (contrato_id);

create trigger set_compradores_atualizado_em
  before update on public.compradores
  for each row execute function public.set_atualizado_em();

create table public.processo_venda (
  processo_id uuid primary key references public.processos (id) on delete cascade,
  operacoes_aceitas text[] not null default '{}'
    check (operacoes_aceitas <@ array['total', 'majoritaria', 'minoritaria']::text[]),
  atualizado_em timestamptz not null default now()
);

comment on table public.processo_venda is 'O que o vendedor aceita negociar (RG-119) — entra na nota de compatibilidade.';

create trigger set_processo_venda_atualizado_em
  before update on public.processo_venda
  for each row execute function public.set_atualizado_em();

create table public.oportunidades (
  id uuid primary key default gen_random_uuid(),
  processo_id uuid not null references public.processos (id) on delete cascade,
  comprador_id uuid not null references public.compradores (id) on delete cascade,
  etapa text not null default 'selecionado' check (etapa in (
    'selecionado', 'teaser_enviado', 'nda_assinado', 'im_enviado', 'negociacao', 'fechado', 'descartado')),
  motivo_descarte text not null default '' check (length(motivo_descarte) <= 1000),
  anotacoes text not null default '' check (length(anotacoes) <= 4000),
  nota_ao_incluir smallint check (nota_ao_incluir between 0 and 100),
  historico jsonb not null default '[]'::jsonb,
  criado_por uuid default auth.uid(),
  criado_em timestamptz not null default now(),
  atualizado_em timestamptz not null default now(),
  constraint oportunidades_processo_comprador_key unique (processo_id, comprador_id),
  constraint oportunidades_motivo_descarte check (etapa <> 'descartado' or length(trim(motivo_descarte)) > 0)
);

comment on table public.oportunidades is 'Funil de contato processo × comprador (RG-120). Histórico de etapas gravado por trigger.';

create index oportunidades_comprador_idx on public.oportunidades (comprador_id);

-- Histórico de etapas (RG-121): quem mudou e quando, gravado pelo banco.
create function public.oportunidades_historico()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if tg_op = 'INSERT' then
    new.historico := jsonb_build_array(jsonb_build_object(
      'etapa', new.etapa, 'em', now(), 'por_email', coalesce(public.meu_email_confirmado(), '')));
  elsif new.etapa is distinct from old.etapa then
    new.historico := old.historico || jsonb_build_object(
      'etapa', new.etapa, 'em', now(), 'por_email', coalesce(public.meu_email_confirmado(), ''));
  else
    new.historico := old.historico;
  end if;
  if new.etapa <> 'descartado' then
    new.motivo_descarte := '';
  end if;
  new.atualizado_em := now();
  return new;
end;
$$;

revoke execute on function public.oportunidades_historico() from public, anon, authenticated;

create trigger oportunidades_historico
  before insert or update on public.oportunidades
  for each row execute function public.oportunidades_historico();

-- Permissões (RG-122)
create function public.pode_editar_carteira(p_contrato_id uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select public.sou_admin()
    or (public.sou_membro_do_contrato(p_contrato_id) and public.contrato_vigente(p_contrato_id));
$$;

-- Comprador ativo e do mesmo contrato do processo.
create function public.comprador_do_processo(p_processo_id uuid, p_comprador_id uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.processos p
    join public.compradores c on c.contrato_id = p.contrato_id
    where p.id = p_processo_id and c.id = p_comprador_id and c.ativo
  );
$$;

revoke execute on function public.pode_editar_carteira(uuid) from public, anon;
revoke execute on function public.comprador_do_processo(uuid, uuid) from public, anon;
grant execute on function public.pode_editar_carteira(uuid) to authenticated;
grant execute on function public.comprador_do_processo(uuid, uuid) to authenticated;

alter table public.compradores enable row level security;
alter table public.processo_venda enable row level security;
alter table public.oportunidades enable row level security;

create policy "compradores_select" on public.compradores for select to authenticated
  using (public.sou_admin() or public.sou_membro_do_contrato(contrato_id));
create policy "compradores_insert" on public.compradores for insert to authenticated
  with check (public.pode_editar_carteira(contrato_id));
create policy "compradores_update" on public.compradores for update to authenticated
  using (public.pode_editar_carteira(contrato_id)) with check (public.pode_editar_carteira(contrato_id));

create policy "processo_venda_select" on public.processo_venda for select to authenticated
  using (public.pode_ler_processo(processo_id));
create policy "processo_venda_insert" on public.processo_venda for insert to authenticated
  with check (public.pode_editar_processo(processo_id));
create policy "processo_venda_update" on public.processo_venda for update to authenticated
  using (public.pode_editar_processo(processo_id)) with check (public.pode_editar_processo(processo_id));

create policy "oportunidades_select" on public.oportunidades for select to authenticated
  using (public.pode_ler_processo(processo_id));
create policy "oportunidades_insert" on public.oportunidades for insert to authenticated
  with check (public.pode_editar_processo(processo_id) and public.comprador_do_processo(processo_id, comprador_id));
create policy "oportunidades_update" on public.oportunidades for update to authenticated
  using (public.pode_editar_processo(processo_id)) with check (public.pode_editar_processo(processo_id));

-- Colunas graváveis: contrato, origem, conta, processo e comprador não mudam
-- depois de criados; histórico só pelo trigger.
revoke insert, update, delete on public.compradores from anon, authenticated;
grant insert (contrato_id, nome, tipo, contato_nome, contato_email, contato_telefone, setores, ufs, portes,
  operacoes, receita_min, receita_max, valor_min, valor_max, observacoes, ativo) on public.compradores to authenticated;
grant update (nome, tipo, contato_nome, contato_email, contato_telefone, setores, ufs, portes,
  operacoes, receita_min, receita_max, valor_min, valor_max, observacoes, ativo) on public.compradores to authenticated;

revoke delete on public.processo_venda from anon, authenticated;

revoke insert, update, delete on public.oportunidades from anon, authenticated;
grant insert (processo_id, comprador_id, nota_ao_incluir) on public.oportunidades to authenticated;
grant update (etapa, motivo_descarte, anotacoes) on public.oportunidades to authenticated;
