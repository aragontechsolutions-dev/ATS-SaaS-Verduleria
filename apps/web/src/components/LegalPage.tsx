import { Fragment, useEffect, type ReactNode } from 'react';
import { EMPRESA, LEGAL_ACTUALIZADO, PRIVACIDAD, TERMINOS, type LegalBloque, type LegalDoc } from '../lib/legal';

/** Convierte los enlaces [texto](/ruta) de un párrafo en <a>. */
function conEnlaces(texto: string): ReactNode {
  const partes = texto.split(/(\[[^\]]+\]\([^)]+\))/g);
  return partes.map((p, i) => {
    const m = p.match(/^\[([^\]]+)\]\(([^)]+)\)$/);
    return m ? <a key={i} href={m[2]}>{m[1]}</a> : <Fragment key={i}>{p}</Fragment>;
  });
}

function Bloque({ b }: { b: LegalBloque }) {
  if (typeof b === 'string') return <p>{conEnlaces(b)}</p>;
  return <ul>{b.lista.map((item, i) => <li key={i}>{conEnlaces(item)}</li>)}</ul>;
}

/** Página de un documento legal (Términos o Privacidad), con el estilo de la landing. */
export function LegalPage({ doc }: { doc: LegalDoc }) {
  useEffect(() => { document.title = `${doc.titulo} · ${EMPRESA.producto}`; }, [doc]);
  const otro = doc.ruta === '/terminos' ? PRIVACIDAD : TERMINOS;

  return (
    <div className="ar">
      <header className="site">
        <div className="wrap nav">
          <a className="brand legal__home" href="/">
            <div className="brand__mark">A</div>
            <div className="brand__name">{EMPRESA.producto}<small>{EMPRESA.marca}</small></div>
          </a>
          <a className="btn btn--ghost btn--sm" href="/">← Volver al inicio</a>
        </div>
      </header>

      <main className="wrap wrap--narrow legal">
        <p className="sec-eyebrow">Legal</p>
        <h1>{doc.titulo}</h1>
        <p className="legal__fecha">Última actualización: {LEGAL_ACTUALIZADO}</p>
        <p className="legal__intro">{doc.intro}</p>

        <nav className="legal__toc" aria-label="Contenido">
          <h2>Contenido</h2>
          <ol>
            {doc.secciones.map((s) => <li key={s.id}><a href={`#${s.id}`}>{s.titulo}</a></li>)}
          </ol>
        </nav>

        <ol className="legal__secciones">
          {doc.secciones.map((s) => (
            <li key={s.id} id={s.id} className="legal__sec">
              <h2>{s.titulo}</h2>
              {s.bloques.map((b, i) => <Bloque key={i} b={b} />)}
            </li>
          ))}
        </ol>

        <p className="legal__otro">Ver también: <a href={otro.ruta}>{otro.titulo}</a></p>
      </main>

      <footer className="ar-foot">
        <div className="wrap foot__legal legal__foot">
          <span>© {new Date().getFullYear()} {EMPRESA.marca}</span>
          <span><a href="/terminos">Términos y Condiciones</a> · <a href="/privacidad">Política de Privacidad</a></span>
        </div>
      </footer>
    </div>
  );
}
