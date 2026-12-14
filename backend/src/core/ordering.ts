/**
 * Distribuye N elementos uniformemente en el rango [0, 1000].
 * Al cambiar la posición de un elemento, los demás se recalculan automáticamente.
 */
export function computeBalancedWeights(count: number): number[] {
  if (count <= 0) return [];
  if (count === 1) return [0];
  return Array.from({ length: count }, (_, idx) =>
    Math.round((idx / (count - 1)) * 1000)
  );
}
