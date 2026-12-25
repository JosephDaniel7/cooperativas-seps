-- Qué cuentas contables forman cada partida.
--
-- Fuente: SEPS, «Ficha metodológica de indicadores financieros», versión 3.0, 31 de julio de 2026.
-- https://estadisticas.seps.gob.ec/wp-content/uploads/2026/07/Fichas-Metodologicas-de-Indicadores-Financieros_V3.0.pdf
-- La página que acompaña a cada partida es la de su sintaxis en ese documento.

create table if not exists seps.partida (
  nombre text not null,
  cuenta text not null,
  signo  smallint not null check (signo in (-1, 1)),
  primary key (nombre, cuenta)
);

truncate seps.partida;

insert into seps.partida (nombre, cuenta, signo) values
  ('activo',                '1',       1),  -- ficha 55, p. 240
  ('pasivo',                '2',       1),  -- solo para comprobar que el balance cuadra
  ('patrimonio',            '3',       1),  -- ficha 55, p. 240
  ('gastos',                '4',       1),  -- ficha 55, p. 240
  ('ingresos',              '5',       1),  -- ficha 55, p. 241
  ('otros_ingresos',        '56',      1),  -- ficha 55, p. 240
  ('fondos_disponibles',    '11',      1),  -- ficha 52, p. 225
  ('cartera_bruta',         '14',      1),  -- ficha 5, p. 29
  ('cartera_bruta',         '1499',   -1),  -- ficha 5, p. 29: la provisión es negativa y se quita
  ('provisiones',           '1499',   -1),  -- ficha 18, p. 83
  ('depositos',             '21',      1),  -- obligaciones con el público
  ('depositos_corto_plazo', '2101',    1),  -- ficha 52, p. 225
  ('depositos_corto_plazo', '2102',    1),
  ('depositos_corto_plazo', '210305',  1),
  ('depositos_corto_plazo', '210310',  1);

-- Cartera improductiva: la vencida más la que no devenga intereses (ficha 5, p. 29, «a partir de mayo 2021»).
insert into seps.partida (nombre, cuenta, signo)
select 'cartera_improductiva', cuenta, 1
from unnest(array[
  '1425', '1433', '1441', '1449', '1457', '1465',  -- productivo
  '1426', '1434', '1442', '1450', '1458', '1466',  -- consumo
  '1427', '1435', '1443', '1451', '1459', '1467',  -- inmobiliario
  '1432', '1440', '1448', '1456', '1464', '1472',  -- vivienda de interés social y público
  '1428', '1436', '1444', '1452', '1460', '1468',  -- microcrédito
  '1479', '1481', '1483', '1485', '1487', '1489'   -- educativo
]) as cuenta;
