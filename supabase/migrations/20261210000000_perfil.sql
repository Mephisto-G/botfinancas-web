create table public.perfil (
  usuario_id uuid primary key default auth.uid() references auth.users (id) on delete cascade,
  nome       text not null default '' check (length(nome) <= 40)
);

-- cada salário vale a partir de um mês; os anteriores não são sobrescritos
create table public.salarios (
  usuario_id uuid          not null default auth.uid() references auth.users (id) on delete cascade,
  mes        date          not null check (extract(day from mes) = 1),
  valor      numeric(12,2) not null check (valor > 0),
  primary key (usuario_id, mes)
);

alter table public.perfil enable row level security;
alter table public.salarios enable row level security;

create policy "somente o proprio perfil" on public.perfil
  for all to authenticated
  using (usuario_id = (select auth.uid()))
  with check (usuario_id = (select auth.uid()));
create policy "somente os proprios salarios" on public.salarios
  for all to authenticated
  using (usuario_id = (select auth.uid()))
  with check (usuario_id = (select auth.uid()));

grant select, insert, update on public.perfil to authenticated;
grant select, insert, update, delete on public.salarios to authenticated;
