/** Minúsculas, sin tildes ni signos: «Educación–Loja» pasa a «educacion loja». */
export function simplificar(texto: string): string {
  return texto
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

/** Palabras que no cuentan en unas siglas. */
const ENLACES = new Set(['de', 'del', 'el', 'la', 'las', 'los', 'para', 'y']);

/**
 * Busca por el comienzo de cualquier palabra, en cualquier orden, y también por siglas: «jep»
 * encuentra Juventud Ecuatoriana Progresista; «coopmego», Vicentina Manuel Esteban Godoy Ortega,
 * y «cacpeco», Pequeña Empresa de Cotopaxi.
 */
export function buscar<T extends { nombre: string }>(entidades: readonly T[], texto: string): T[] {
  // CACPE son las siglas de «Cooperativa de Ahorro y Crédito de la Pequeña Empresa».
  const pedidas = simplificar(texto)
    .replace(/\bcacpe(?=[a-z])/, 'cacpe ')
    .split(' ')
    .filter(Boolean);
  if (!pedidas.length) return [];

  const siglas = pedidas.join('').replace(/^(coop|coac|cac)(?=...)/, '');
  return entidades.filter(({ nombre }) => {
    const palabras = simplificar(nombre).replace('pequena empresa', 'cacpe $&').split(' ');
    const iniciales = palabras
      .filter((palabra) => !ENLACES.has(palabra))
      .map((palabra) => palabra[0])
      .join('');
    return (
      pedidas.every((pedida) => palabras.some((palabra) => palabra.startsWith(pedida))) ||
      (siglas.length > 2 && iniciales.includes(siglas))
    );
  });
}
