// Inicio de sesión con Google.
// Android (APK): puente nativo window.AndroidApp → selector de cuentas de Google del teléfono.
// Web: Google Identity Services con el ID de cliente de config.js.
import { GOOGLE_CLIENT_ID } from '../config.js';
const android = () => !!(window.AndroidApp && window.AndroidApp.googleSignIn);
export const googleMode = () => android() ? 'android' : (GOOGLE_CLIENT_ID && location.protocol.startsWith('http')) ? 'web' : null;

function androidSignIn() {
  return new Promise((res, rej) => {
    window.onAndroidGoogle = r => { window.onAndroidGoogle = null; if (r && r.email) res({ email: r.email.toLowerCase(), name: r.email.split('@')[0], provider: 'google' }); else rej(new Error(r && r.error || 'cancel')); };
    try { window.AndroidApp.googleSignIn(); } catch (e) { rej(e); }
  });
}
let gisP = null;
function loadGIS() {
  if (gisP) return gisP;
  gisP = new Promise((res, rej) => { const s = document.createElement('script'); s.src = 'https://accounts.google.com/gsi/client'; s.async = true; s.onload = () => res(window.google); s.onerror = () => { gisP = null; rej(new Error('Sin conexión con Google')); }; document.head.appendChild(s); });
  return gisP;
}
function decodeJwt(t) { const p = t.split('.')[1].replace(/-/g, '+').replace(/_/g, '/'); return JSON.parse(decodeURIComponent(atob(p).split('').map(c => '%' + c.charCodeAt(0).toString(16).padStart(2, '0')).join(''))); }
// Dibuja el botón oficial de Google dentro de `container`; llama onUser({email,name,picture}) al iniciar sesión.
export async function renderGoogleButton(container, onUser, onError) {
  const mode = googleMode();
  if (mode === 'android') {
    const b = document.createElement('button'); b.className = 'btn gbtn'; b.innerHTML = '<span class="g">G</span> Iniciar sesión con Google';
    b.onclick = () => androidSignIn().then(onUser, e => { if (e.message !== 'cancel') onError(e.message); }); container.appendChild(b); return true;
  }
  if (mode === 'web') {
    try {
      const g = await loadGIS();
      g.accounts.id.initialize({ client_id: GOOGLE_CLIENT_ID, callback: r => { try { const p = decodeJwt(r.credential); onUser({ email: p.email.toLowerCase(), name: p.given_name || p.name || p.email.split('@')[0], picture: p.picture, provider: 'google', verified: !!p.email_verified }); } catch (e) { onError('Respuesta de Google inválida'); } }, ux_mode: 'popup', auto_select: false });
      const d = document.createElement('div'); container.appendChild(d);
      g.accounts.id.renderButton(d, { theme: 'filled_blue', size: 'large', shape: 'pill', text: 'signin_with', locale: 'es', width: 280 });
      return true;
    } catch (e) { onError(e.message); return false; }
  }
  return false;
}
export function googleSignOut() { try { window.google && window.google.accounts.id.disableAutoSelect(); } catch (e) { } }
