-- pessoa nula = compra minha; preenchida = conta de outra pessoa (a receber)
alter table public.compras add column pessoa text check (length(pessoa) between 1 and 60);
alter table public.compras add column lote uuid;   -- agrupa o que veio da mesma imagem (para desfazer)

create policy "alterar as proprias compras" on public.compras
  for update to authenticated
  using (usuario_id = (select auth.uid()))
  with check (usuario_id = (select auth.uid()));
grant update (valor_parcela) on public.compras to authenticated;

create table public.pagamentos (
  id         bigint generated always as identity primary key,
  usuario_id uuid          not null default auth.uid() references auth.users (id) on delete cascade,
  pessoa     text          not null check (length(pessoa) between 1 and 60),
  valor      numeric(12,2) not null check (valor > 0),
  pago_em    date          not null,
  mes        date          not null,   -- mês da conta que foi paga
  transacao  text,                     -- identificador do comprovante
  lote       uuid          not null,
  criado_em  timestamptz   not null default now(),
  unique (usuario_id, transacao)       -- o mesmo comprovante não entra duas vezes
);

alter table public.pagamentos enable row level security;
create policy "ler os proprios pagamentos" on public.pagamentos
  for select to authenticated using (usuario_id = (select auth.uid()));
create policy "inserir os proprios pagamentos" on public.pagamentos
  for insert to authenticated with check (usuario_id = (select auth.uid()));
create policy "excluir os proprios pagamentos" on public.pagamentos
  for delete to authenticated using (usuario_id = (select auth.uid()));
grant select, insert, delete on public.pagamentos to authenticated;

-- o gráfico e o "calcular" passam a contar só as compras próprias
create or replace view public.totais_por_mes
with (security_invoker = true) as
  select mes, sum(valor_parcela) as total
  from public.compras
  where pessoa is null
  group by mes;

-- quanto cada pessoa tem de conta e quanto já pagou, por mês
create view public.contas
with (security_invoker = true) as
  select pessoa, mes, sum(total) as total, sum(pago) as pago
  from (
    select pessoa, mes, valor_parcela as total, 0::numeric as pago
      from public.compras where pessoa is not null
    union all
    select pessoa, mes, 0, valor from public.pagamentos
  ) as linhas
  group by pessoa, mes;
grant select on public.contas to authenticated;

-- p_itens: [{"produto","valor" (da parcela),"atual","total","corrigir"}]
create function public.lancar_itens(p_pessoa text, p_mes date, p_itens jsonb)
returns uuid
language plpgsql
security invoker
set search_path = ''
as $$
declare
  novo_lote uuid := gen_random_uuid();
  nome      text := nullif(trim(p_pessoa), '');
  inicio    date := date_trunc('month', p_mes);
  item      record;
begin
  for item in
    select * from jsonb_to_recordset(p_itens)
      as x(produto text, valor numeric, atual integer, total integer, corrigir boolean)
  loop
    if item.atual is null or item.total is null
       or item.atual < 1 or item.atual > item.total or item.total > 120 then
      raise exception 'parcela inválida';
    end if;

    if coalesce(item.corrigir, false) then
      -- corrige o valor desta parcela e das seguintes
      update public.compras c set valor_parcela = item.valor
       where lower(coalesce(c.pessoa, '')) = lower(coalesce(nome, ''))
         and lower(c.produto) = lower(trim(item.produto))
         and c.total_parcelas = item.total
         and c.parcela_atual >= item.atual
         and c.mes = (inicio + make_interval(months => c.parcela_atual - item.atual))::date;
    else
      -- lança da parcela lida até a última; as anteriores não são criadas
      insert into public.compras
        (compra_id, lote, pessoa, produto, valor_parcela, parcela_atual, total_parcelas, mes)
      select g.grupo, novo_lote, nome, trim(item.produto), item.valor, i, item.total,
             (inicio + make_interval(months => i - item.atual))::date
        from (select gen_random_uuid() as grupo) as g,
             generate_series(item.atual, item.total) as i;
    end if;
  end loop;
  return novo_lote;
end;
$$;

create function public.desfazer_lote(p_lote uuid)
returns void
language sql
security invoker
set search_path = ''
as $$
  delete from public.compras where lote = p_lote;
  delete from public.pagamentos where lote = p_lote;
$$;

-- excluir pelo chat só mexe nas compras da pessoa indicada (ou nas minhas)
drop function public.excluir_compra(text);
create function public.excluir_compra(p_produto text, p_pessoa text default null)
returns integer
language sql
security invoker
set search_path = ''
as $$
  with apagadas as (
    delete from public.compras
    where lower(produto) = lower(trim(p_produto))
      and lower(coalesce(pessoa, '')) = lower(coalesce(trim(p_pessoa), ''))
    returning 1
  )
  select count(*)::integer from apagadas;
$$;

revoke execute on function public.lancar_itens(text, date, jsonb) from public, anon;
revoke execute on function public.desfazer_lote(uuid) from public, anon;
revoke execute on function public.excluir_compra(text, text) from public, anon;
grant execute on function public.lancar_itens(text, date, jsonb) to authenticated;
grant execute on function public.desfazer_lote(uuid) to authenticated;
grant execute on function public.excluir_compra(text, text) to authenticated;
