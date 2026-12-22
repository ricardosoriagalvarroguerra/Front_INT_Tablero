/** Mismo contenido, mejor tipografía: signo menos de verdad, plazos en palabras y nombres cortos. */
const pulir = (t: string) =>
  t
    .replace(/(^|[\s(/:→])-(?=\d)/g, '$1−')
    .replace(/(?:Tesoro|UST) 10A/g, 'Tesoro a 10 años')
    .replace(/10A–2A/g, '10–2 años')
    .replace(/10A–3M/g, '10 años–3 meses')
    .replace(/Emiratos Árabes Unidos/g, 'Emiratos Árabes')
    .replace(/en 1 economía\(s\)/g, 'en una economía')
    .replace(/economía\(s\)/g, 'economías')
    .replace(/región\(es\)/g, 'región');
export function pulirTodo<T>(v: T): T {
  if (typeof v === 'string') return (/^\d{4}-\d\d/.test(v) ? v : pulir(v)) as T;
  if (Array.isArray(v)) return v.map(pulirTodo) as T;
  if (v && typeof v === 'object') return Object.fromEntries(Object.entries(v).map(([k, x]) => [k, pulirTodo(x)])) as T;
  return v;
}
