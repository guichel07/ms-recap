export function fmt(n: number) {
  return n.toLocaleString('fr-FR').replace(/,/g, ' ') + ' F';
}
