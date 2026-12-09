import { AragonLanding } from './components/AragonLanding';
import { LegalPage } from './components/LegalPage';
import { TenantLanding } from './components/TenantLanding';
import { TenantStore } from './components/TenantStore';
import { PRIVACIDAD, TERMINOS } from './lib/legal';

/**
 * Router mínimo por pathname:
 *   `/terminos`, `/privacidad` → documentos legales,
 *   `/v/:slug/tienda` → tienda online (e-commerce) de la verdulería,
 *   `/v/:slug`        → landing de la verdulería,
 *   cualquier otra cosa → landing de Aragon.
 * Son puntos de entrada separados, no hay navegación SPA entre ellos.
 */
export function App() {
  const path = window.location.pathname.replace(/\/$/, '');
  if (path === TERMINOS.ruta) return <LegalPage doc={TERMINOS} />;
  if (path === PRIVACIDAD.ruta) return <LegalPage doc={PRIVACIDAD} />;

  const store = window.location.pathname.match(/^\/v\/([^/]+)\/tienda\/?$/);
  if (store) return <TenantStore slug={decodeURIComponent(store[1])} />;

  const landing = window.location.pathname.match(/^\/v\/([^/]+)\/?$/);
  if (landing) return <TenantLanding slug={decodeURIComponent(landing[1])} />;

  return <AragonLanding />;
}
