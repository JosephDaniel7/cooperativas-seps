-- Modelo de datos: un saldo por entidad, mes y cuenta contable.

create schema if not exists seps;

create table if not exists seps.entidad (
  ruc    text primary key check (ruc ~ '^\d{13}$'),
  nombre text not null
);

create table if not exists seps.cuenta (
  codigo      text primary key check (codigo ~ '^[1-7](\d|\d{3}|\d{5})?$'),
  descripcion text not null
);

-- Qué entidades reportaron cada mes. El segmento va aquí y no en «entidad» porque cambia con los años.
create table if not exists seps.corte (
  fecha    date not null check (extract(day from fecha + 1) = 1),
  ruc      text not null references seps.entidad,
  segmento text not null check (segmento in ('1', '2', '3', 'M')),
  primary key (fecha, ruc)
);

-- Solo se guardan los saldos distintos de cero: en los archivos de la SEPS, tres de cada cuatro
-- filas valen cero o vienen vacías. Hay una partición por año, igual que hay un archivo por año:
-- actualizar un año es cargar su partición aparte y cambiarla por la anterior.
create table if not exists seps.saldo (
  cuenta text not null references seps.cuenta,
  fecha  date not null,
  ruc    text not null,
  saldo  numeric(18, 2) not null check (saldo <> 0),
  primary key (cuenta, fecha, ruc),
  foreign key (fecha, ruc) references seps.corte
) partition by range (fecha);

-- Un registro por archivo cargado, para saber qué se leyó y cuándo.
create table if not exists seps.carga (
  anio       smallint primary key,
  archivo    text not null,
  sha256     text not null,
  leidas     integer not null,
  guardadas  integer not null,
  en_cero    integer not null,
  vacias     integer not null,
  cortes     smallint not null,
  entidades  smallint not null,
  cargado_en timestamptz not null default now(),
  check (leidas = guardadas + en_cero + vacias)
);
