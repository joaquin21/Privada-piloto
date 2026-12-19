-- Extensiones necesarias
create extension if not exists "pgcrypto";

-- Tipos de dominio
do $$ begin
  create type public.estatus_pago_enum as enum ('AL_CORRIENTE', 'EN_TOLERANCIA', 'ADEUDO');
exception when duplicate_object then null; end $$;

do $$ begin
  create type public.rol_privada_enum as enum ('ADMIN', 'COMITE', 'GUARDIA', 'RESIDENTE');
exception when duplicate_object then null; end $$;

do $$ begin
  create type public.tipo_acceso_enum as enum ('BIOMETRICO', 'TAG');
exception when duplicate_object then null; end $$;

do $$ begin
  create type public.tipo_recurso_enum as enum ('PALAPA', 'ESCALERA_CHICA', 'ESCALERA_GRANDE', 'OTRO');
exception when duplicate_object then null; end $$;

do $$ begin
  create type public.estado_reserva_enum as enum ('RESERVADO', 'ENTREGADO', 'DEVUELTO', 'CANCELADO');
exception when duplicate_object then null; end $$;

do $$ begin
  create type public.estado_pago_enum as enum ('PENDIENTE', 'VALIDADO', 'RECHAZADO');
exception when duplicate_object then null; end $$;

-- 1. Tenants (privadas / condominios)
create table if not exists public.privadas (
  id uuid primary key default gen_random_uuid(),
  nombre text not null,
  slug text not null unique,
  dias_tolerancia integer not null default 10 check (dias_tolerancia >= 0),
  activa boolean not null default true,
  created_at timestamptz not null default now()
);

-- 2. Casas / lotes
create table if not exists public.casas (
  id uuid primary key default gen_random_uuid(),
  privada_id uuid not null references public.privadas(id) on delete cascade,
  numero_casa text not null,
  calle text,
  estatus_pago public.estatus_pago_enum not null default 'AL_CORRIENTE',
  ultimo_pago_at timestamptz,
  created_at timestamptz not null default now(),
  unique (privada_id, numero_casa)
);

-- 3. Membresías y roles por privada
create table if not exists public.usuarios_privada (
  id uuid primary key default gen_random_uuid(),
  privada_id uuid not null references public.privadas(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  casa_id uuid references public.casas(id) on delete set null,
  rol public.rol_privada_enum not null default 'RESIDENTE',
  activo boolean not null default true,
  created_at timestamptz not null default now(),
  unique (privada_id, user_id)
);

-- 4. Padrón de accesos físicos (biométricos y tags - auditoría sin borrar historial)
create table if not exists public.accesos_fisicos (
  id uuid primary key default gen_random_uuid(),
  privada_id uuid not null references public.privadas(id) on delete cascade,
  casa_id uuid not null references public.casas(id) on delete cascade,
  tipo public.tipo_acceso_enum not null,
  identificador_externo text not null,
  activo boolean not null default true,
  motivo_baja text,
  updated_at timestamptz not null default now(),
  unique (privada_id, tipo, identificador_externo)
);

-- 5. Recursos compartidos (palapa, escaleras chica/grande, etc.)
create table if not exists public.recursos (
  id uuid primary key default gen_random_uuid(),
  privada_id uuid not null references public.privadas(id) on delete cascade,
  nombre text not null,
  tipo public.tipo_recurso_enum not null,
  cantidad_total integer not null default 1 check (cantidad_total > 0),
  requiere_al_corriente boolean not null default true,
  activo boolean not null default true
);

-- 6. Reservas y préstamos (check-in / check-out)
create table if not exists public.reservas_prestamos (
  id uuid primary key default gen_random_uuid(),
  privada_id uuid not null references public.privadas(id) on delete cascade,
  recurso_id uuid not null references public.recursos(id) on delete restrict,
  casa_id uuid not null references public.casas(id) on delete cascade,
  estado public.estado_reserva_enum not null default 'RESERVADO',
  fecha_inicio timestamptz not null,
  fecha_fin timestamptz not null,
  devuelto_at timestamptz,
  notas text,
  created_by uuid references auth.users(id),
  created_at timestamptz not null default now(),
  check (fecha_fin > fecha_inicio)
);

-- 7. Movimientos de cuotas y comprobantes
create table if not exists public.pagos_movimientos (
  id uuid primary key default gen_random_uuid(),
  privada_id uuid not null references public.privadas(id) on delete cascade,
  casa_id uuid not null references public.casas(id) on delete cascade,
  periodo text not null, -- ej. '2026-12'
  monto numeric(12,2) not null check (monto > 0),
  estado public.estado_pago_enum not null default 'PENDIENTE',
  comprobante_url text,
  validado_por uuid references auth.users(id),
  validado_at timestamptz,
  created_at timestamptz not null default now()
);

-- Índices multi-tenant
create index if not exists idx_casas_privada_estatus on public.casas(privada_id, estatus_pago);
create index if not exists idx_usuarios_privada_user on public.usuarios_privada(user_id, privada_id);
create index if not exists idx_accesos_privada_casa on public.accesos_fisicos(privada_id, casa_id, activo);
create index if not exists idx_reservas_privada_estado on public.reservas_prestamos(privada_id, estado, fecha_inicio);
create index if not exists idx_pagos_privada_casa_periodo on public.pagos_movimientos(privada_id, casa_id, periodo);

-- Helper para RLS: verifica pertenencia a la privada
create or replace function public.es_miembro_privada(p_privada_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.usuarios_privada up
    where up.privada_id = p_privada_id
      and up.user_id = auth.uid()
      and up.activo = true
  );
$$;

-- Helper para RLS: verifica rol administrativo/comité/guardia
create or replace function public.tiene_rol_privada(p_privada_id uuid, p_roles public.rol_privada_enum[])
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.usuarios_privada up
    where up.privada_id = p_privada_id
      and up.user_id = auth.uid()
      and up.activo = true
      and up.rol = any(p_roles)
  );
$$;

-- Habilitar RLS en todas las tablas
alter table public.privadas enable row level security;
alter table public.casas enable row level security;
alter table public.usuarios_privada enable row level security;
alter table public.accesos_fisicos enable row level security;
alter table public.recursos enable row level security;
alter table public.reservas_prestamos enable row level security;
alter table public.pagos_movimientos enable row level security;

-- Políticas base (lectura por tenant; escritura acotada por rol)
create policy "privadas_select_miembro" on public.privadas
  for select using (public.es_miembro_privada(id));

create policy "casas_select_miembro" on public.casas
  for select using (public.es_miembro_privada(privada_id));

create policy "casas_write_admin" on public.casas
  for all using (public.tiene_rol_privada(privada_id, array['ADMIN','COMITE']::public.rol_privada_enum[]))
  with check (public.tiene_rol_privada(privada_id, array['ADMIN','COMITE']::public.rol_privada_enum[]));

create policy "usuarios_privada_select_self_or_admin" on public.usuarios_privada
  for select using (
    user_id = auth.uid()
    or public.tiene_rol_privada(privada_id, array['ADMIN','COMITE','GUARDIA']::public.rol_privada_enum[])
  );

create policy "accesos_select_staff_or_casa" on public.accesos_fisicos
  for select using (
    public.tiene_rol_privada(privada_id, array['ADMIN','COMITE','GUARDIA']::public.rol_privada_enum[])
    or exists (
      select 1 from public.usuarios_privada up
      where up.privada_id = accesos_fisicos.privada_id
        and up.user_id = auth.uid()
        and up.casa_id = accesos_fisicos.casa_id
    )
  );

create policy "accesos_write_admin" on public.accesos_fisicos
  for all using (public.tiene_rol_privada(privada_id, array['ADMIN','COMITE']::public.rol_privada_enum[]))
  with check (public.tiene_rol_privada(privada_id, array['ADMIN','COMITE']::public.rol_privada_enum[]));

create policy "recursos_select_miembro" on public.recursos
  for select using (public.es_miembro_privada(privada_id));

create policy "recursos_write_admin" on public.recursos
  for all using (public.tiene_rol_privada(privada_id, array['ADMIN','COMITE']::public.rol_privada_enum[]))
  with check (public.tiene_rol_privada(privada_id, array['ADMIN','COMITE']::public.rol_privada_enum[]));

create policy "reservas_select_miembro" on public.reservas_prestamos
  for select using (public.es_miembro_privada(privada_id));

create policy "reservas_insert_residente_o_staff" on public.reservas_prestamos
  for insert with check (
    public.tiene_rol_privada(privada_id, array['ADMIN','COMITE','GUARDIA']::public.rol_privada_enum[])
    or exists (
      select 1 from public.usuarios_privada up
      join public.casas c on c.id = reservas_prestamos.casa_id
      where up.privada_id = reservas_prestamos.privada_id
        and up.user_id = auth.uid()
        and up.casa_id = reservas_prestamos.casa_id
        and c.estatus_pago in ('AL_CORRIENTE', 'EN_TOLERANCIA')
    )
  );

create policy "reservas_update_staff" on public.reservas_prestamos
  for update using (public.tiene_rol_privada(privada_id, array['ADMIN','COMITE','GUARDIA']::public.rol_privada_enum[]));

create policy "pagos_select_staff_or_casa" on public.pagos_movimientos
  for select using (
    public.tiene_rol_privada(privada_id, array['ADMIN','COMITE']::public.rol_privada_enum[])
    or exists (
      select 1 from public.usuarios_privada up
      where up.privada_id = pagos_movimientos.privada_id
        and up.user_id = auth.uid()
        and up.casa_id = pagos_movimientos.casa_id
    )
  );

create policy "pagos_insert_casa" on public.pagos_movimientos
  for insert with check (
    exists (
      select 1 from public.usuarios_privada up
      where up.privada_id = pagos_movimientos.privada_id
        and up.user_id = auth.uid()
        and up.casa_id = pagos_movimientos.casa_id
    )
  );

create policy "pagos_update_admin" on public.pagos_movimientos
  for update
  using (public.tiene_rol_privada(privada_id, array['ADMIN','COMITE']::public.rol_privada_enum[]))
  with check (public.tiene_rol_privada(privada_id, array['ADMIN','COMITE']::public.rol_privada_enum[]));
