import { buscar } from './busqueda';

const ENTIDADES = [
  'Vicentina Manuel Esteban Godoy Ortega',
  'Juventud Ecuatoriana Progresista',
  'Educadores de Loja – CACEL',
  'CACPE Loja',
  'Pequeña Empresa de Cotopaxi',
  'Servidores Públicos del Ministerio de Educación y Cultura',
  'San José',
].map((nombre) => ({ nombre }));

const hallar = (texto: string) => buscar(ENTIDADES, texto).map(({ nombre }) => nombre);

describe('Búsqueda', () => {
  it('no distingue tildes ni mayúsculas', () => {
    expect(hallar('JOSE')).toEqual(['San José']);
    expect(hallar('san jósé')).toEqual(['San José']);
  });

  it('admite las palabras en cualquier orden y a medio escribir', () => {
    expect(hallar('loja educad')).toEqual(['Educadores de Loja – CACEL']);
    expect(hallar('loja')).toEqual(['Educadores de Loja – CACEL', 'CACPE Loja']);
  });

  it('solo mira el comienzo de cada palabra', () => {
    expect(hallar('oja')).toEqual([]);
  });

  it('encuentra las cooperativas por sus siglas', () => {
    expect(hallar('jep')).toEqual(['Juventud Ecuatoriana Progresista']);
    expect(hallar('coopmego')).toEqual(['Vicentina Manuel Esteban Godoy Ortega']);
    expect(hallar('cacspmec')).toEqual([
      'Servidores Públicos del Ministerio de Educación y Cultura',
    ]);
  });

  it('sabe que CACPE es «pequeña empresa»', () => {
    expect(hallar('cacpe')).toEqual(['CACPE Loja', 'Pequeña Empresa de Cotopaxi']);
    expect(hallar('cacpe cotopaxi')).toEqual(['Pequeña Empresa de Cotopaxi']);
    expect(hallar('cacpeco')).toEqual(['Pequeña Empresa de Cotopaxi']);
  });

  it('no propone nada sin texto', () => {
    expect(hallar('  ')).toEqual([]);
  });
});
