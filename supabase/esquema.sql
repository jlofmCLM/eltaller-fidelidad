-- el taller. · Tarjeta de fidelidad
-- Pega TODO este archivo en Supabase > SQL Editor y pulsa "Run" (una sola vez).

create table public.clientes (
  id uuid primary key default gen_random_uuid(),
  token uuid not null unique default gen_random_uuid(),
  nombre text not null check (char_length(nombre) between 2 and 60),
  sellos int not null default 0 check (sellos between 0 and 10),
  premios_canjeados int not null default 0,
  consentimiento_en timestamptz not null default now(),
  ultimo_sello_en timestamptz,
  creado_en timestamptz not null default now()
);

create table public.personal (
  user_id uuid primary key references auth.users(id) on delete cascade
);

create table public.movimientos (
  id bigint generated always as identity primary key,
  cliente_id uuid not null references public.clientes(id) on delete cascade,
  tipo text not null check (tipo in ('sello','canje','anulacion')),
  hecho_por uuid not null,
  creado_en timestamptz not null default now()
);

-- Nadie lee ni escribe las tablas directamente: todo pasa por las funciones.
alter table public.clientes enable row level security;
alter table public.personal enable row level security;
alter table public.movimientos enable row level security;
revoke all on public.clientes, public.personal, public.movimientos from anon, authenticated;

create function public.es_personal() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.personal where user_id = auth.uid())
$$;

-- CLIENTE ---------------------------------------------------------------

create function public.registrar_cliente(p_nombre text, p_acepta boolean) returns uuid
language plpgsql security definer set search_path = '' as $$
declare v_token uuid;
begin
  if p_acepta is not true then
    raise exception 'Debes aceptar la política de privacidad';
  end if;
  insert into public.clientes (nombre) values (btrim(p_nombre)) returning token into v_token;
  return v_token;
end $$;

create function public.mi_tarjeta(p_token uuid)
returns table (nombre text, sellos int)
language sql stable security definer set search_path = '' as $$
  select c.nombre, c.sellos from public.clientes c where c.token = p_token
$$;

-- PERSONAL --------------------------------------------------------------

create function public.sumar_sello(p_token uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare v_id uuid;
begin
  if not public.es_personal() then raise exception 'No autorizado'; end if;
  update public.clientes c
     set sellos = c.sellos + 1, ultimo_sello_en = now()
   where c.token = p_token and c.sellos < 10
     and (c.ultimo_sello_en is null or c.ultimo_sello_en < now() - interval '10 minutes')
  returning c.id into v_id;
  if v_id is null then
    raise exception 'No se ha sumado: tarjeta completa o ya sellada hace menos de 10 minutos';
  end if;
  insert into public.movimientos (cliente_id, tipo, hecho_por) values (v_id, 'sello', auth.uid());
end $$;

create function public.quitar_sello(p_token uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare v_id uuid;
begin
  if not public.es_personal() then raise exception 'No autorizado'; end if;
  update public.clientes c
     set sellos = c.sellos - 1, ultimo_sello_en = null
   where c.token = p_token and c.sellos > 0
  returning c.id into v_id;
  if v_id is null then raise exception 'No hay sellos que quitar'; end if;
  insert into public.movimientos (cliente_id, tipo, hecho_por) values (v_id, 'anulacion', auth.uid());
end $$;

create function public.canjear_premio(p_token uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare v_id uuid;
begin
  if not public.es_personal() then raise exception 'No autorizado'; end if;
  update public.clientes c
     set sellos = 0, premios_canjeados = c.premios_canjeados + 1
   where c.token = p_token and c.sellos = 10
  returning c.id into v_id;
  if v_id is null then raise exception 'Todavía no tiene los 10 sellos'; end if;
  insert into public.movimientos (cliente_id, tipo, hecho_por) values (v_id, 'canje', auth.uid());
end $$;

create function public.buscar_clientes(p_texto text)
returns table (token uuid, nombre text, sellos int, creado_en timestamptz)
language plpgsql stable security definer set search_path = '' as $$
begin
  if not public.es_personal() then raise exception 'No autorizado'; end if;
  return query
    select c.token, c.nombre, c.sellos, c.creado_en from public.clientes c
     where strpos(lower(c.nombre), lower(btrim(p_texto))) > 0
     order by c.nombre limit 20;
end $$;

create function public.borrar_cliente(p_token uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not public.es_personal() then raise exception 'No autorizado'; end if;
  delete from public.clientes where token = p_token;
end $$;

-- PERMISOS --------------------------------------------------------------

revoke execute on function
  public.es_personal(), public.registrar_cliente(text, boolean), public.mi_tarjeta(uuid),
  public.sumar_sello(uuid), public.quitar_sello(uuid), public.canjear_premio(uuid),
  public.buscar_clientes(text), public.borrar_cliente(uuid)
from public, anon, authenticated;

grant execute on function
  public.registrar_cliente(text, boolean), public.mi_tarjeta(uuid)
to anon, authenticated;

grant execute on function
  public.es_personal(), public.sumar_sello(uuid), public.quitar_sello(uuid),
  public.canjear_premio(uuid), public.buscar_clientes(text), public.borrar_cliente(uuid)
to authenticated;
