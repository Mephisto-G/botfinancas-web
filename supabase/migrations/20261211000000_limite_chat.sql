-- Quem não está em "limites" não tem limite nenhum
create table public.limites (
  usuario_id    uuid primary key references auth.users (id) on delete cascade,
  max_por_hora  integer not null check (max_por_hora > 0)
);

create table public.uso_chat (
  id         bigint generated always as identity primary key,
  usuario_id uuid        not null references auth.users (id) on delete cascade,
  criado_em  timestamptz not null default now()
);
create index uso_chat_usuario_hora on public.uso_chat (usuario_id, criado_em);

-- fechadas para o app: só a função abaixo mexe nelas
alter table public.limites enable row level security;
alter table public.uso_chat enable row level security;
revoke all on public.limites, public.uso_chat from anon, authenticated;

-- Conta uma mensagem e diz se ainda pode enviar
create function public.registrar_uso()
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  uid        uuid := auth.uid();
  maximo     integer;
  usadas     integer;
  mais_antiga timestamptz;
begin
  if uid is null then
    raise exception 'não autenticado';
  end if;

  select max_por_hora into maximo from public.limites where usuario_id = uid;
  if maximo is null then
    return jsonb_build_object('permitido', true);
  end if;

  -- mensagens simultâneas da mesma conta esperam a vez, para não passar do limite
  perform pg_advisory_xact_lock(hashtextextended(uid::text, 0));
  delete from public.uso_chat where usuario_id = uid and criado_em < now() - interval '1 day';

  select count(*), min(criado_em) into usadas, mais_antiga
    from public.uso_chat
   where usuario_id = uid and criado_em > now() - interval '1 hour';

  if usadas >= maximo then
    return jsonb_build_object('permitido', false, 'maximo', maximo,
                              'libera_em', mais_antiga + interval '1 hour');
  end if;

  insert into public.uso_chat (usuario_id) values (uid);
  return jsonb_build_object('permitido', true);
end;
$$;

revoke execute on function public.registrar_uso() from public, anon;
grant execute on function public.registrar_uso() to authenticated;
