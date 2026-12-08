-- Os usuários ficam em auth.users (Supabase Auth); não precisa de tabela própria.
create table public.compras (
  id             bigint generated always as identity primary key,
  compra_id      uuid          not null,              -- agrupa as parcelas da mesma compra
  usuario_id     uuid          not null default auth.uid() references auth.users (id) on delete cascade,
  produto        text          not null check (length(trim(produto)) > 0),
  valor_parcela  numeric(12,2) not null check (valor_parcela > 0),
  parcela_atual  integer       not null check (parcela_atual >= 1),
  total_parcelas integer       not null check (total_parcelas between 1 and 120),
  mes            date          not null,              -- sempre o dia 1 do mês
  criado_em      timestamptz   not null default now()
);

create index compras_usuario_mes on public.compras (usuario_id, mes);

-- Cada usuário só enxerga e altera as próprias linhas
alter table public.compras enable row level security;

create policy "ler as proprias compras" on public.compras
  for select to authenticated using (usuario_id = (select auth.uid()));
create policy "inserir as proprias compras" on public.compras
  for insert to authenticated with check (usuario_id = (select auth.uid()));
create policy "excluir as proprias compras" on public.compras
  for delete to authenticated using (usuario_id = (select auth.uid()));

grant select, insert, delete on public.compras to authenticated;

-- Cadastra todas as parcelas de uma vez (uma função = uma transação)
create function public.cadastrar_compra(p_produto text, p_valor numeric, p_parcelas integer)
returns void
language plpgsql
security invoker
set search_path = ''
as $$
declare
  centavos bigint := round(p_valor * 100);
  inicio   date   := date_trunc('month', now() at time zone 'America/Sao_Paulo');
  grupo    uuid   := gen_random_uuid();
begin
  if p_parcelas is null or p_parcelas < 1 or p_parcelas > 120 then
    raise exception 'quantidade de parcelas inválida';
  end if;

  insert into public.compras
    (compra_id, produto, valor_parcela, parcela_atual, total_parcelas, mes)
  select
    grupo,
    trim(p_produto),
    -- os centavos que sobram vão para as primeiras parcelas, e a soma fecha no total
    (centavos / p_parcelas + case when i <= centavos % p_parcelas then 1 else 0 end) / 100.0,
    i,
    p_parcelas,
    (inicio + make_interval(months => i - 1))::date
  from generate_series(1, p_parcelas) as i;
end;
$$;

create function public.excluir_compra(p_produto text)
returns integer
language sql
security invoker
set search_path = ''
as $$
  with apagadas as (
    delete from public.compras
    where lower(produto) = lower(trim(p_produto))
    returning 1
  )
  select count(*)::integer from apagadas;
$$;

-- Totais por mês: usado pelo "calcular" e pela página de gráficos
create view public.totais_por_mes
with (security_invoker = true) as
  select mes, sum(valor_parcela) as total
  from public.compras
  group by mes;

grant select on public.totais_por_mes to authenticated;

revoke execute on function public.cadastrar_compra(text, numeric, integer) from public, anon;
revoke execute on function public.excluir_compra(text) from public, anon;
grant execute on function public.cadastrar_compra(text, numeric, integer) to authenticated;
grant execute on function public.excluir_compra(text) to authenticated;
