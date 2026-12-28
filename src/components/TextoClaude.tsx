/** Texto de Claude: negritas (**así**) y viñetas "- " sin meter HTML. */
export function TextoClaude({ t }: { t: string }) {
  const out: preact.JSX.Element[] = [];
  let lista: string[] = [];
  const negritas = (s: string) => s.split(/\*\*(.+?)\*\*/g).map((x, i) => (i % 2 ? <b>{x}</b> : x));
  const cerrar = () => {
    if (lista.length) out.push(<ul>{lista.map((x) => <li>{negritas(x)}</li>)}</ul>);
    lista = [];
  };
  for (const l of t.split('\n')) {
    const m = l.match(/^\s*[-•*]\s+(.*)$/);
    if (m) {
      lista.push(m[1]);
      continue;
    }
    cerrar();
    if (l.trim()) out.push(<p>{negritas(l.replace(/^#+\s*/, ''))}</p>);
  }
  cerrar();
  return <>{out}</>;
}
