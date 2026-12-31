// Conversación libre: temas a elegir o texto escrito. Cada personaje entiende lo que escribes (por palabras clave e
// intención) y responde con su propia personalidad. Funciona sin internet. También alimenta el chat del celular.
import { S, hearts, hour, weekend } from '../core/state.js';
import { pick, esc, el, $ } from '../core/util.js';
import { pc, fmt, npcById, NAMES, GIFTS } from './people.js';
import { hintFor, objective } from './story.js';
import { IT } from './items.js';

const norm = s => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9ñ?! ]/g, ' ');
const INTENTS = [
  ['saludo', /\b(hola|holi|buenas|buen dia|buenos dias|buenas tardes|buenas noches|hey|que tal|wena|alo)\b/],
  ['adios', /\b(chao|chau|adios|nos vemos|hasta luego|bye|me voy)\b/],
  ['estado', /(como estas|como te va|como andas|todo bien|que haces|como te sientes)/],
  ['gracias', /\b(gracias|thanks|te pasaste|eres lo maximo)\b/],
  ['quien', /(quien eres|como te llamas|tu nombre|cuentame de ti|hablame de ti|a que te dedicas|que te gusta)/],
  ['pista', /(pista|ayuda|ayudame|donde (esta|queda|encuentro|busco|consigo|hay)|como (consigo|hago|llego)|no se que hacer|mision|perdid|busco)/],
  ['patin', /(patin|pista|jam|roller|girar|giro|pirueta|competencia|campeonato|entrenar|bailar|baile)/],
  ['musica', /(musica|cancion|cantar|guitarra|piano|ritmo|banda|concierto)/],
  ['comida', /(hambre|comer|comida|helado|cafe|empanada|pizza|torta|cupcake|medialuna|batido|dulce|almorzar)/],
  ['gatos', /(gato|gata|bartolo|merlina|perro|toby|mascota|mishi|animal)/],
  ['familia', /(mama|papa|familia|hermano|hermana|victor|casa)/],
  ['escuela', /(colegio|escuela|clase|tarea|profe|estudiar|prueba|libro|leer|blog)/],
  ['moda', /(ropa|moda|vestido|look|pelo|peinado|outfit|estilo|zapatilla|pulsera)/],
  ['playa', /(playa|mar|costa|ola|caracol|surf|arena|sol)/],
  ['ciudad', /(ciudad|barrio|plaza|mall|centro comercial|parque|noria|montana rusa|carrusel|lago|bencinera)/],
  ['vehiculo', /(bici|bicicleta|scooter|auto|manejar|licencia|bencina|ciclovia|bus)/],
  ['dinero', /(plata|dinero|trabajo|trabajar|ganar|pagar|caro|ahorrar|lucas)/],
  ['amistad', /(amig|te quiero|te extrano|quieres ser|eres genial|me caes bien|cariño|abrazo)/],
  ['chiste', /(chiste|broma|algo gracioso|hazme reir|jaja|jeje)/],
  ['triste', /(triste|mal|aburrid|cansad|llorar|deprimid|solo|sola|miedo|nervios)/],
  ['feliz', /(feliz|contento|contenta|genial|increible|bacan|lo logre|gane|yay)/],
  ['hora', /(que hora|hora es|es tarde|temprano)/],
  ['clima', /(clima|tiempo hace|calor|frio|lluvia)/],
  ['regalo', /(regalo|te gusta|favorito|que te gusta mas|que prefieres)/],
  ['si', /^(si|claro|obvio|dale|ok|okey|bueno|ya|vale)\b/],
  ['no', /^(no|nop|nunca|para nada)\b/],
  ['pregunta', /\?$/],
];
export function intent(text) { const t = norm(text).trim(); const hits = INTENTS.filter(([, re]) => re.test(t)).map(([k]) => k); const main = hits.find(k => !['saludo', 'pregunta', 'si', 'no'].includes(k)); return main || hits[0] || 'otro'; }

// personalidad: tono y respuestas propias por tema
const P = {
  nina: { tono: ['Mmm...', 'Ay,', 'Bueno...'], quien: 'Soy Nina. Me encanta leer y escribir... tengo un blog, pero shh.', patin: 'Todavía me da un poco de miedo patinar rápido, pero contigo me animo.', musica: 'Simón toca muy lindo. Yo prefiero escuchar mientras leo.', comida: 'Un helado de dulce de leche y un libro: el plan perfecto.', escuela: '¡Me encanta el colegio! La biblioteca es mi lugar favorito.', moda: 'Yo me visto cómoda. Las gafas son mi accesorio estrella.', chiste: '¿Qué le dice un libro a otro? "Tenemos mucha historia juntos". Jiji.' },
  simon: { tono: ['¡Ey!', 'Mira,', 'Uf,'], quien: 'Soy Simón: músico, patinador y fan de los acordes mayores.', patin: 'Patinar es como tocar: todo es ritmo.', musica: '¡La música es mi vida! Estoy escribiendo una canción nueva.', comida: 'Unas empanadas después de ensayar... ¡lo mejor!', escuela: 'En clases escribo letras en el cuaderno. No le digas a la profe.', chiste: '¿Por qué la guitarra fue al doctor? Porque tenía las cuerdas desafinadas. ¡Ba dum tss!' },
  matteo: { tono: ['Obvio,', 'Mira,', 'Bueno, bueno,'], quien: 'Soy Matteo. El mejor patinador de la ciudad, modestia aparte.', patin: 'El secreto de un buen giro es mirar un punto fijo. Y tener mi talento.', musica: 'Pongo música para entrenar. Mientras más fuerte, mejor.', comida: 'Un batido de frutilla. Siempre.', moda: 'Mi pelo es mi marca registrada. Cinco minutos de peinado, mínimo.', chiste: '¿Sabes cuál es el colmo de un patinador? Que le digan que va sobre ruedas... ¡y que sea verdad! Ja.' },
  ambar: { tono: ['Hmph.', 'Bueno...', 'Obviamente,'], quien: 'Ámbar. La reina de la pista. ¿Algo más?', patin: 'En la pista se nota quién entrena y quién no.', moda: 'La moda es arte. Un buen look puede cambiar tu día.', comida: 'Solo ensaladas... y a veces un cupcake. No le digas a nadie.', playa: 'Odio la arena. Pero el sol me queda divino.', chiste: 'No cuento chistes. ...Está bien: ¿por qué la pulsera fue al psicólogo? Porque se sentía muy apretada. ¿Contenta?' },
  jim: { tono: ['¡Siii!', '¡Ay!', '¡Mira!'], quien: '¡Soy Jim! Bailo, bailo y bailo. ¡Y me encantan las caracolas!', patin: '¡Patinar es bailar con ruedas!', musica: '¡Pon música y verás cómo me muevo!', playa: '¡La playa es lo mejor del mundo! El sol, las olas, las caracolas...', comida: '¡Un batido tropical en la playa, porfa!', chiste: '¿Qué le dijo el mar a la playa? ¡Nada, solo la saludó con la ola! Jajaja.' },
  vale: { tono: ['¡Ay!', 'Mira,', 'Jeje,'], quien: 'Soy Vale. Me acabo de mudar y estoy conociendo todo.', patin: '¡Quiero ser la mejor patinadora de Jam & Roller!', gatos: 'Bartolo duerme en mi almohada y Merlina se sienta en mis cuadernos.', familia: 'Víctor es mi hermano. A veces molesta, pero lo quiero mucho.', chiste: '¿Qué hace un gato en la pista? ¡Miau-patina! Jajaja.' },
  victor: { tono: ['Bro,', 'Oye,', 'Jaja,'], quien: 'Víctor, rey del arcade. Récord absoluto en Lluvia de Estrellas.', gatos: 'Bartolo es un dormilón profesional.', familia: 'Vale es mi hermana. Es buena patinando, no se lo digas.', comida: 'Pizza. O empanadas. O pizza.', chiste: '¿Por qué el videojuego fue a la escuela? Para subir de nivel.' },
  luna: { tono: ['¡Uy!', '¡Mira!', 'Jeje,'], quien: 'Soy Luna, patinadora y entrenadora de Jam & Roller.', patin: '¡Los patines son mi vida! Practica todos los días y verás.', chiste: '¿Qué le dijo una rueda a otra? ¡Nos vemos en la próxima vuelta!' },
  mama: { tono: ['Mi amor,', 'Mira,', 'Ay,'], quien: 'Soy tu mamá, ¿cómo que quién soy? Jaja.', comida: 'Hay medialunas en la cocina. Come algo, ¿ya?', familia: 'Lo más importante es que estemos juntos.' },
  papa: { tono: ['Campeón/a,', 'Mira,', 'Je,'], quien: 'Tu papá, el mejor asador del barrio.', vehiculo: 'Cuando tengas licencia te presto el auto. Con cuidado, eso sí.', familia: 'Estoy orgulloso de ustedes.' },
};
const GEN = {
  saludo: ['¡Hola, {n}!', '¡Holi! ¿Cómo va todo?', '¡Ey! Qué bueno verte.'],
  adios: ['¡Nos vemos!', '¡Chao, cuídate!', '¡Hasta pronto!'],
  estado: () => [hour() < 12 ? 'Recién despertando, pero bien.' : hour() < 19 ? '¡Muy bien! Disfrutando la tarde.' : 'Algo cansad@, fue un día largo.', weekend() ? '¡Feliz porque es fin de semana!' : 'Bien, con muchas ganas de patinar.'],
  gracias: ['¡De nada!', 'Para eso están los amigos.', '¡Cuando quieras!'],
  quien: ['Soy de aquí, del barrio. ¿Y tú?'],
  patin: ['Jam & Roller es el mejor lugar para patinar.', 'Dicen que entrenando todos los días se mejora muchísimo.'],
  musica: ['El estudio musical está junto al colegio.', 'Me gusta la música que ponen en la pista.'],
  comida: ['La heladería de Tito es la mejor.', 'La cafetería de Jam & Roller tiene unos cupcakes increíbles.'],
  gatos: ['¿Conoces a Toby, el perrito de la plaza?', 'Los gatos del barrio son muy curiosos.'],
  familia: ['La familia es lo más importante.', 'Saluda a tu familia de mi parte.'],
  escuela: ['La profe Ana es muy buena.', 'Estudiar también es una aventura.'],
  moda: ['¡Ese look te queda genial!', 'En el mall hay tiendas de ropa preciosas.'],
  playa: ['Costa del Sol es preciosa. El bus sale de la terminal.', 'Las caracolas de la playa son lindísimas.'],
  ciudad: ['Me encanta la noria del parque de diversiones.', 'La plaza es el corazón de la ciudad.', 'El lago del sureste es súper tranquilo.'],
  vehiculo: ['Las ciclovías nuevas son lo máximo.', 'Los scooters de arriendo cobran por minuto y por metro.', 'La bencina se carga en la bencinera Sol.'],
  dinero: ['En la ciudad siempre hay trabajo: heladería, correo, café, bencinera...', 'Ahorrar de a poco funciona.'],
  amistad: ['¡Yo también te aprecio mucho!', 'Eres una persona muy especial.', '¡Somos amig@s, obvio!'],
  chiste: ['¿Qué le dice un semáforo a otro? ¡No me mires, me estoy cambiando!', '¿Por qué el libro de matemáticas estaba triste? Tenía muchos problemas.'],
  triste: ['Ánimo. Un helado y una vuelta en patines arreglan casi todo.', 'Estoy aquí si me necesitas.', 'Mañana será un día mejor, ya verás.'],
  feliz: ['¡Qué alegría! Me encanta verte así.', '¡Eso hay que celebrarlo!'],
  hora: () => [`Son las ${Math.floor(S.min / 60) % 24}:${String(S.min % 60).padStart(2, '0')}.`],
  clima: ['Hace un día precioso para patinar.', 'Ni frío ni calor: perfecto.'],
  si: ['¡Genial!', '¡Así me gusta!', 'Perfecto.'], no: ['Bueno, no importa.', 'Okay, okay.', 'Está bien.'],
  pregunta: ['Mmm, buena pregunta. No sé qué decirte.', '¡Qué pregunta! Déjame pensarlo.', 'No estoy segur@, la verdad.'],
  otro: ['Jaja, no entendí muy bien, pero suena interesante.', 'Mmm... cuéntame más.', '¿En serio? ¡Qué loco!', 'Ajá, ajá.'],
};
function genderize(s, id) { const fem = ['nina', 'ambar', 'jim', 'vale', 'luna', 'mama', 'monica', 'tamara', 'rosa', 'ana', 'dani', 'sofia', 'mica', 'flor', 'marta', 'lola', 'pili', 'ines', 'paula', 'rosaura', 'carla', 'elena', 'lucia'].includes(id); return s.replace(/@/g, fem ? 'a' : 'o').replace(/Campeón\/a/, pc().fem ? 'Campeona' : 'Campeón'); }
export function reply(id, text) {
  const k = intent(text), p = P[id] || {};
  if (k === 'pista') { const h = hintFor(id); return h ? `${pick(p.tono || ['Mmm...'])} ${h}` : pick(['Ahora mismo no sé de nada raro en la ciudad.', 'No escuché nada especial... pregúntale a otra persona.']); }
  if (k === 'regalo') { const g = GIFTS[id]; if (g && g.love.length) return `Me encanta${g.love.length > 1 ? 'n' : ''} ${g.love.map(x => (IT[x]?.n || x).toLowerCase()).join(' y ')}. ¡Pero cualquier detalle se agradece!`; }
  if (k === 'amistad') { S.hearts[id] = Math.min(100, (S.hearts[id] || 0) + (S.flags['aff_' + id] === S.day ? 0 : 2)); S.flags['aff_' + id] = S.day; }
  let r = p[k]; if (!r) { const g = GEN[k] || GEN.otro; r = pick(typeof g === 'function' ? g() : g); }
  if (k === 'quien' && !p.quien && npcById(id)) r = `Soy ${npcById(id).name}. ${pick(GEN.quien)}`;
  return genderize(fmt(r), id);
}
export const TOPICS = [
  { label: '👋 ¿Cómo estás?', t: '¿Cómo estás?' }, { label: '🙋 Cuéntame de ti', t: 'Cuéntame de ti' }, { label: '🔎 ¿Sabes algo útil?', t: '¿Alguna pista? ¿Dónde busco?' },
  { label: '🎁 ¿Qué te gusta?', t: '¿Qué te gusta más?' }, { label: '😂 Cuéntame un chiste', t: 'Cuéntame un chiste' }, { label: '🛼 Hablemos de patinaje', t: 'patinaje' },
];

/* ---------- Escribir un mensaje (teclado del teléfono) ---------- */
export function typeText(placeholder = 'Escribe lo que quieras decir...') {
  return new Promise(res => {
    const wrap = el('div', 'box typebox', $('app'), `<input maxlength="140" placeholder="${esc(placeholder)}"><button class="btn pink">Enviar</button><button class="btn ghost">✕</button>`);
    const inp = wrap.querySelector('input'), [send, x] = wrap.querySelectorAll('button');
    const done = v => { wrap.remove(); res(v); }; send.onclick = () => done(inp.value.trim() || null); x.onclick = () => done(null);
    inp.onkeydown = e => { e.stopPropagation(); if (e.key === 'Enter') send.onclick(); if (e.key === 'Escape') x.onclick(); };
    setTimeout(() => inp.focus(), 50);
  });
}

/* ---------- Chat del celular ---------- */
export const chatFriends = () => ['nina', 'simon', 'matteo', 'ambar', 'jim', 'vale', 'victor', 'luna'].filter(id => id !== S.pc && hearts(id) >= 2 && S.met[id]);
const log = id => (S.chats = S.chats || {}, S.chats[id] = S.chats[id] || []);
export function pushMsg(id, me, text) { const l = log(id); l.push({ me: me ? 1 : 0, t: text, d: S.day, m: S.min }); if (l.length > 60) l.splice(0, l.length - 60); if (!me) { S.unread = S.unread || {}; S.unread[id] = (S.unread[id] || 0) + 1; } }
export const unreadTotal = () => Object.values(S.unread || {}).reduce((a, b) => a + b, 0);
// mensajes espontáneos de los amigos (buenos días, pistas, invitaciones)
export function spontaneous() {
  const fs = chatFriends(); if (!fs.length) return null; const id = pick(fs); const h = hintFor(id);
  const opts = [hour() < 11 ? '¡Buenos días! ☀️ ¿Qué vas a hacer hoy?' : hour() < 19 ? '¿Patinamos más tarde? 🛼' : '¡Buenas noches! Que descanses 🌙', '¿Viste lo linda que está la plaza hoy?', '¡Tengo ganas de un helado! 🍦'];
  if (h && Math.random() < .5) opts.push('Oye, escuché algo: ' + h);
  if (objective() && Math.random() < .3) opts.push('¿Cómo vas con lo tuyo? ¡Tú puedes!');
  const t = genderize(fmt(pick(opts)), id); pushMsg(id, 0, t); return { id, t };
}
export function chatName(id) { return NAMES[id] || npcById(id)?.name || id; }
