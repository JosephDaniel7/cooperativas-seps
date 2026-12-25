-- Indicadores por entidad y por segmento.
--
-- En todas las vistas, las filas con «ruc» nulo son el total del segmento: se suman los saldos de sus
-- entidades y se aplica la misma fórmula. Es la media ponderada que la SEPS publica en sus boletines.

drop view if exists seps.crecimiento, seps.indicadores, seps.descuadres, seps.resumen_contable;

create view seps.resumen_contable as
select
  c.fecha,
  c.segmento,
  c.ruc,
  coalesce(sum(s.saldo * p.signo) filter (where p.nombre = 'activo'), 0)                as activo,
  coalesce(sum(s.saldo * p.signo) filter (where p.nombre = 'pasivo'), 0)                as pasivo,
  coalesce(sum(s.saldo * p.signo) filter (where p.nombre = 'patrimonio'), 0)            as patrimonio,
  coalesce(sum(s.saldo * p.signo) filter (where p.nombre = 'gastos'), 0)                as gastos,
  coalesce(sum(s.saldo * p.signo) filter (where p.nombre = 'ingresos'), 0)              as ingresos,
  coalesce(sum(s.saldo * p.signo) filter (where p.nombre = 'otros_ingresos'), 0)        as otros_ingresos,
  coalesce(sum(s.saldo * p.signo) filter (where p.nombre = 'fondos_disponibles'), 0)    as fondos_disponibles,
  coalesce(sum(s.saldo * p.signo) filter (where p.nombre = 'cartera_bruta'), 0)         as cartera_bruta,
  coalesce(sum(s.saldo * p.signo) filter (where p.nombre = 'cartera_improductiva'), 0)  as cartera_improductiva,
  coalesce(sum(s.saldo * p.signo) filter (where p.nombre = 'provisiones'), 0)           as provisiones,
  coalesce(sum(s.saldo * p.signo) filter (where p.nombre = 'depositos'), 0)             as depositos,
  coalesce(sum(s.saldo * p.signo) filter (where p.nombre = 'depositos_corto_plazo'), 0) as depositos_corto_plazo
from seps.corte c
join seps.saldo s using (fecha, ruc)
join seps.partida p using (cuenta)
group by grouping sets ((c.fecha, c.segmento, c.ruc), (c.fecha, c.segmento));

-- Control de calidad: activo = pasivo + patrimonio + resultado del año. En diciembre el resultado
-- ya está dentro del patrimonio. Una carga con filas aquí se rechaza.
create view seps.descuadres as
select fecha, ruc, diferencia
from (
  select fecha, ruc,
    activo - pasivo - patrimonio
      - case when extract(month from fecha) = 12 then 0 else ingresos - gastos end as diferencia
  from seps.resumen_contable
  where ruc is not null
) balance
where abs(diferencia) > 0.01;

create view seps.indicadores as
with anualizado as (
  select r.*,
    extract(month from fecha) as mes,
    -- Desde marzo de 2025 los resultados se llevan a un año completo (ficha 55, p. 240).
    case when fecha >= date '2025-03-01' then 12 / extract(month from fecha) else 1 end as factor
  from seps.resumen_contable r
), ajustado as (
  select a.*,
    -- FK, ficha 55, p. 241: en diciembre no se suma el resultado.
    patrimonio
      + case when mes = 12 then 0 else (ingresos - gastos) * factor end
      - otros_ingresos * factor as patrimonio_ajustado
  from anualizado a
)
select
  fecha, segmento, ruc,
  activo, cartera_bruta, cartera_improductiva, depositos, patrimonio,

  -- Ficha 5, p. 29: cartera improductiva / cartera bruta
  case when cartera_improductiva > 0 and cartera_bruta > 0
    then cartera_improductiva / cartera_bruta else 0 end as morosidad,

  -- Ficha 18, p. 84: provisiones / cartera improductiva
  case when cartera_improductiva > 0
    then abs(provisiones) / cartera_improductiva else 0 end as cobertura,

  -- Ficha 52, p. 225: fondos disponibles / depósitos a corto plazo
  case when fondos_disponibles > 0 and depositos_corto_plazo > 0
    then fondos_disponibles / depositos_corto_plazo else 0 end as liquidez,

  -- Ficha 55, p. 241: (patrimonio + resultados - ingresos extraordinarios) / activo
  case when patrimonio_ajustado > 0 and activo > 0
    then patrimonio_ajustado / activo else 0 end as patrimonio_activo
from ajustado;

-- Variación anual: saldo del mes / saldo del mismo mes del año anterior - 1.
-- Las fichas no incluyen el crecimiento. Es la «tasa de variación» que la SEPS publica en
-- «Actualidad y Cifras EPS». En el total del segmento entran solo las entidades con dato en las
-- dos fechas, para que un cambio de segmento no parezca crecimiento.
create view seps.crecimiento as
select
  a.fecha, a.segmento, a.ruc,
  sum(a.activo)        / nullif(sum(b.activo), 0) - 1        as activo,
  sum(a.cartera_bruta) / nullif(sum(b.cartera_bruta), 0) - 1 as cartera_bruta,
  sum(a.depositos)     / nullif(sum(b.depositos), 0) - 1     as depositos,
  sum(a.patrimonio)    / nullif(sum(b.patrimonio), 0) - 1    as patrimonio
from seps.resumen_contable a
join seps.resumen_contable b
  on b.ruc = a.ruc
  and b.fecha = (date_trunc('month', a.fecha) - interval '11 months 1 day')::date
group by grouping sets ((a.fecha, a.segmento, a.ruc), (a.fecha, a.segmento));
