-- Teto de registros por conta que tem limite (a de teste). Padrão: 100.
alter table public.limites add column max_linhas integer not null default 100 check (max_linhas > 0);

-- nome do produto com tamanho máximo (vale para linhas novas)
alter table public.compras
  add constraint compras_produto_tamanho check (length(produto) <= 100) not valid;

-- Recusa a gravação se a conta passar do teto (compras + pagamentos + salários)
create function public.checar_teto_linhas()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  estourou uuid;
begin
  select l.usuario_id into estourou
    from public.limites l
   where l.usuario_id in (select usuario_id from novas)
     and (select count(*) from public.compras    c where c.usuario_id = l.usuario_id)
       + (select count(*) from public.pagamentos p where p.usuario_id = l.usuario_id)
       + (select count(*) from public.salarios   s where s.usuario_id = l.usuario_id)
         > l.max_linhas
   limit 1;

  if estourou is not null then
    raise exception 'limite de registros da conta de teste atingido' using errcode = '54000';
  end if;
  return null;
end;
$$;

create trigger compras_teto after insert on public.compras
  referencing new table as novas for each statement execute function public.checar_teto_linhas();
create trigger pagamentos_teto after insert on public.pagamentos
  referencing new table as novas for each statement execute function public.checar_teto_linhas();
create trigger salarios_teto after insert on public.salarios
  referencing new table as novas for each statement execute function public.checar_teto_linhas();

-- Apaga os dados das contas com limite (o contador de mensagens por hora não é zerado)
create function public.limpar_contas_limitadas()
returns void
language sql
security definer
set search_path = ''
as $$
  delete from public.compras    where usuario_id in (select usuario_id from public.limites);
  delete from public.pagamentos where usuario_id in (select usuario_id from public.limites);
  delete from public.salarios   where usuario_id in (select usuario_id from public.limites);
  delete from public.perfil     where usuario_id in (select usuario_id from public.limites);
$$;
revoke execute on function public.limpar_contas_limitadas() from public, anon, authenticated;

-- Todo dia às 03:00 de São Paulo (06:00 UTC), se o pg_cron puder ser ativado
do $$
begin
  create extension if not exists pg_cron;
  perform cron.schedule('limpar-contas-limitadas', '0 6 * * *', 'select public.limpar_contas_limitadas()');
exception when others then
  raise notice 'pg_cron não ativado (%). Ative em Database > Extensions e agende a limpeza.', sqlerrm;
end;
$$;
