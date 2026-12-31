// Personajes: jugables, NPCs, horarios, frases y regalos.
import { S, weekend, hour } from '../core/state.js';

export const LOOK = {
  vale: { hero: 1, skin: '#efbd96', hair: '#3a2620', style: 'braids', ribbon: '#ffffff', shirt: '#2a2430', print: 1, pants: '#25222c', skirt: 1, socks: '#ff7ab8', arms: '#2a2430', shoes: '#ff7ab8', eye: '#5a3420' },
  luna: { skin: '#f2c6a2', hair: '#7a4a30', style: 'long', shirt: '#58b0e0', pants: '#384068', shoes: '#ffffff', jacket: '#ffd34d', eye: '#6b4a2a' },
  matteo: { skin: '#f0c4a0', hair: '#a87048', style: 'swoop', shirt: '#48a090', pants: '#303848', shoes: '#f4f4f4', jacket: '#2c2c3c' },
  victor: { skin: '#f0c8a8', hair: '#6a3a22', style: 'short', shirt: '#b8b8bc', pants: '#8f9096', hood: 1, shoes: '#3a6fd0' },
  mama: { hair: '#2e1e1a', style: 'pony', cap: '#e8dcc0', shirt: '#2a2a32', pants: '#506080', skin: '#f0c8a8', earrings: 1 },
  papa: { hair: '#3a2a22', style: 'short', cap: '#4a5040', shirt: '#3c5058', pants: '#c8b088', skin: '#e8b898', beard: '#2e221c' },
  monica: { hair: '#5a3a28', style: 'bun', shirt: '#f2a65a', pants: '#3a4a6a', skirt: 1, skin: '#f0c4a0', earrings: 1 },
  franco: { hair: '#2a2a2a', style: 'short', shirt: '#e0e0e8', pants: '#2c3a5a', skin: '#e8b48c', glasses: 1 },
  tamara: { hair: '#1e1a20', style: 'pony', shirt: '#ff5fa8', pants: '#2a2a3a', skin: '#b8825a' },
  nina: { hair: '#6a4030', style: 'curly', shirt: '#6890d8', pants: '#d890b8', skirt: 1, glasses: 1, socks: '#ffffff' },
  simon: { hair: '#383038', style: 'short', shirt: '#e8a048', pants: '#384870', skin: '#e8b48c' },
  ambar: { hair: '#f0d060', style: 'long', shirt: '#e070b0', pants: '#f8e8f4', skirt: 1, earrings: 1, socks: '#ffffff' },
  jim: { hair: '#805038', style: 'pony', shirt: '#a880d8', pants: '#5878c0', skirt: 1 },
  tito: { hair: '#d0d0d0', style: 'short', cap: '#f8f8f8', shirt: '#f8f8f8', pants: '#486090', skin: '#e8b088' },
  rosa: { hair: '#a03040', style: 'bun', shirt: '#f8a0b0', pants: '#605070', skirt: 1 },
  pepe: { hair: '#504040', style: 'short', shirt: '#58a058', pants: '#605040', skin: '#c89068' },
  ana: { hair: '#302020', style: 'long', shirt: '#d8c060', pants: '#504060', skirt: 1, glasses: 1 },
  dani: { hair: '#e060a0', style: 'pony', shirt: '#303040', pants: '#303040' },
  sofia: { hair: '#c08040', style: 'pony', shirt: '#f8f8f8', pants: '#58a0a0', skin: '#d8a078' },
  leo: { hair: '#202028', style: 'short', cap: '#e04848', shirt: '#5050c0', pants: '#303040' },
  mica: { hair: '#5838a0', style: 'short', shirt: '#383040', pants: '#505070', skin: '#c08860' },
  bolet: { hair: '#403030', style: 'short', cap: '#3858a8', shirt: '#3858a8', pants: '#283860' },
  flor: { hair: '#e08040', style: 'braids', ribbon: '#ffd34d', shirt: '#f8e070', pants: '#58a0d0', skirt: 1 },
  tomas: { hair: '#f0e0a0', style: 'short', shirt: '#40b8c0', pants: '#f0a040', skin: '#d09868' },
  marta: { hair: '#e8e8e8', style: 'bun', shirt: '#9070a0', pants: '#504868', skirt: 1, glasses: 1 },
  benja: { hair: '#603820', style: 'short', cap: '#48a848', shirt: '#f05050', pants: '#3858a0', skin: '#c88860', kid: 1 },
  raul: { hair: '#504040', style: 'short', cap: '#e8b030', shirt: '#e8b030', pants: '#584830' },
  nico: { hair: '#f8e8a0', style: 'long', shirt: '#f86848', pants: '#3890d0', skin: '#d09060' },
  lola: { hair: '#301818', style: 'braids', ribbon: '#ff5fa8', shirt: '#f8a0c8', pants: '#f8f8f8', skirt: 1, skin: '#b87850', kid: 1 },
  coco: { hair: '#2a1a14', style: 'curly', shirt: '#7a4f2a', pants: '#2a2a2a', skin: '#a86f48', apron: '#f4e3c8' },
  chelo: { hair: '#3a3a3a', style: 'short', cap: '#ff7a3d', shirt: '#ff7a3d', pants: '#2f3b55', skin: '#d8a07a' },
  pili: { hair: '#c0392b', style: 'pony', shirt: '#ff9a5c', pants: '#2f3b55' },
  gonza: { hair: '#1a1a1a', style: 'short', shirt: '#2fb37c', pants: '#2a2a3a', skin: '#c48a5c', beard: '#1a1a1a' },
  carmelo: { hair: '#bbbbbb', style: 'short', cap: '#c0392b', shirt: '#ffd34d', pants: '#7a4f2a', beard: '#bbbbbb' },
  ines: { hair: '#6b4226', style: 'bun', shirt: '#58b0e0', pants: '#3a3a5a', skirt: 1, glasses: 1 },
  kevin: { hair: '#1a1a2a', style: 'swoop', shirt: '#7a4fd0', pants: '#2a2a3a', skin: '#8a5a3a' },
  paula: { hair: '#f2d27a', style: 'long', shirt: '#ffc93c', pants: '#ffffff', skirt: 1, earrings: 1 },
  rosaura: { hair: '#3a2a4a', style: 'curly', shirt: '#ff5fa8', pants: '#4a3a6a', skirt: 1 },
  omar: { hair: '#2a2a2a', style: 'short', cap: '#ffffff', shirt: '#ffffff', pants: '#3a3a3a', skin: '#b07850', apron: '#ffffff' },
  carla: { hair: '#2a1a1a', style: 'bun', shirt: '#3a3a6a', pants: '#3a3a6a', skirt: 1, glasses: 1 },
  gaston: { hair: '#f0f0f0', style: 'swoop', shirt: '#2a2a2a', pants: '#2a2a2a', jacket: '#ffd34d', skin: '#f0c8a8' },
  elena: { hair: '#a0a0a0', style: 'bun', shirt: '#7fd3f5', pants: '#4a4a6a' },
  tomi: { hair: '#f0a020', style: 'short', shirt: '#ff5fa8', pants: '#3a3a6a', cap: '#3fb6ff', kid: 1 },
  lucia: { hair: '#1a1a1a', style: 'pony', shirt: '#38d39f', pants: '#2a2a3a', skin: '#b8825a' },
  hector: { hair: '#5a5a5a', style: 'short', cap: '#2a3a5a', shirt: '#2a3a5a', pants: '#2a3a5a' },
};

/* ---------- Personajes jugables ---------- */
export const PCS = {
  vale: { id: 'vale', name: 'Valentina', short: 'Vale', fem: 1, home: 'home', spawn: [2.5, 5.7], bed: [1, 1], parent: 'mama', desc: 'Soñadora y valiente. Acaba de mudarse al barrio y quiere ser la mejor patinadora de Jam & Roller.', look: LOOK.vale },
  luna: { id: 'luna', name: 'Luna', short: 'Luna', fem: 1, home: 'homeL', spawn: [3.5, 5.7], bed: [1, 1], parent: 'monica', desc: 'La patinadora estrella del barrio. Alegre, creativa y siempre lista para ayudar.', look: LOOK.luna },
  matteo: { id: 'matteo', name: 'Matteo', short: 'Matteo', fem: 0, home: 'homeM', spawn: [3.5, 5.7], bed: [1, 1], parent: 'franco', desc: 'Encantador y un poco presumido. Domina los giros como nadie... y lo sabe.', look: LOOK.matteo },
  victor: { id: 'victor', name: 'Víctor', short: 'Víctor', fem: 0, home: 'home', spawn: [4.5, 5.7], bed: [3, 1], parent: 'mama', desc: 'El hermano de Vale. Fanático de los videojuegos, ingenioso y gran compañero.', look: LOOK.victor },
};
export const pc = () => PCS[S.pc] || PCS.vale;
export const isPC = id => S.pc === id;
// el rol de entrenadora lo hace Luna, salvo que juegues con ella
export const coachId = () => S.pc === 'luna' ? 'tamara' : 'luna';
export const trio = () => S.pc === 'matteo' ? ['nina', 'simon', 'vale'] : ['nina', 'simon', 'matteo'];
export const playerLook = () => {
  const base = { ...pc().look, ...(S.look[S.pc] || {}) };
  if (S.flags.wear === 'vestido') Object.assign(base, S.pc === 'vale' || S.pc === 'luna' ? { shirt: '#b048d8', pants: '#f070c0', print: 0, arms: null, skirt: 1 } : { shirt: '#b048d8', jacket: '#ffd34d', pants: '#2a2a3a', print: 0 });
  if (S.flags.wear === 'uniforme') Object.assign(base, { shirt: '#ff5fa8', jacket: '#7a4fd0', print: 0, arms: null });
  return base;
};
// Texto con marcas: {n}=nombre corto, {N}=nombre completo, {a}=a/o, {la}=la/el, {ella}=ella/él
export function fmt(s) {
  const p = pc(); return String(s).replace(/\{n\}/g, p.short).replace(/\{N\}/g, p.name).replace(/\{a\}/g, p.fem ? 'a' : 'o').replace(/\{la\}/g, p.fem ? 'la' : 'el').replace(/\{La\}/g, p.fem ? 'La' : 'El').replace(/\{ella\}/g, p.fem ? 'ella' : 'él').replace(/\{una\}/g, p.fem ? 'una' : 'un').replace(/\{campeona\}/g, p.fem ? 'campeona' : 'campeón').replace(/\{hija\}/g, p.fem ? 'hija' : 'hijo');
}

export const FRIENDS_ALL = ['nina', 'simon', 'matteo', 'ambar', 'jim', 'vale', 'luna', 'victor'];
export const friends = () => FRIENDS_ALL.filter(f => f !== S.pc && !(f === 'luna') && !(f === 'victor' && (S.pc === 'vale')) && !(f === 'vale' && S.pc === 'victor'));
export const NAMES = { nina: 'Nina', simon: 'Simón', matteo: 'Matteo', ambar: 'Ámbar', jim: 'Jim', vale: 'Vale', luna: 'Luna', victor: 'Víctor' };
export const COLORS = { Papá: '#507060', 'Víctor': '#7880a0', Bartolo: '#8a7458', Merlina: '#403848', Nina: '#5878c8', Simón: '#d08830', Matteo: '#389080', Ámbar: '#d050a0', Jim: '#9068c8', Luna: '#3890c8', Mamá: '#c05068', Valentina: '#e05890', Vale: '#e05890', Mónica: '#e0884a', Franco: '#6a7a9a', 'Profe Tamara': '#ff5fa8', Coco: '#8a5a3a', Chelo: '#ff7a3d', Raúl: '#d8a020', Gastón: '#3a3a3a', 'Jueza Carla': '#3a3a6a' };
export const GIFTS = {
  nina: { love: ['libro'], like: ['helado_f', 'helado_d', 'helado_c', 'cupcake', 'cafe'], hate: ['alimento'] },
  simon: { love: ['pua'], like: ['jugo', 'batido', 'empanada'], hate: ['alimento'] },
  matteo: { love: ['batido', 'helado_c'], like: ['helado_d', 'empanada', 'gafas'], hate: ['flores'] },
  ambar: { love: ['pulsera', 'flores', 'collar'], like: ['gafas', 'cupcake'], hate: ['alimento', 'caracola'] },
  jim: { love: ['caracola', 'gafas'], like: ['batido', 'flores', 'jugo'], hate: [] },
  vale: { love: ['pulsera', 'helado_d'], like: ['flores', 'cupcake', 'libro'], hate: ['alimento'] },
  victor: { love: ['ficha'], like: ['empanada', 'jugo'], hate: ['flores'] },
};
export const LINES = {
  nina: [["¿Sabías que el Colegio tiene una biblioteca enorme?", "A veces escribo un blog... pero es secreto, ¿eh?", "Me encanta leer en la plaza cuando hay sol."], ["¡{n}! Justo estaba pensando en ti.", "Leí un libro sobre una patinadora que viajaba por el mundo.", "¿Vamos por un helado de dulce de leche después?"], ["Eres mi mejor amig{a}, ¿sabes?", "Contigo ya no me da tanta vergüenza patinar.", "Escribí una historia... ¡y tú eres {la} protagonista!"]],
  simon: [["Estoy componiendo una canción para el Open Music.", "La guitarra es mi compañera fiel.", "Si escuchas un acorde lindo por la ciudad, seguro soy yo."], ["¡{n}! ¿Escuchaste mi última canción?", "Patinar y cantar a la vez es más difícil de lo que parece.", "En el estudio tenemos micrófonos nuevos."], ["Contigo las canciones salen solas.", "Cuando sea grande quiero tocar en un estadio lleno.", "Gracias por ayudarme siempre."]],
  matteo: [["¿Sabes hacer un giro de 360? Yo sí, obvio.", "Mi pelo hoy está perfecto, ¿no crees?", "Soy el mejor patinador de la pista. Bueno... uno de los mejores."], ["Admito que patinas bastante bien, {n}.", "El secreto de una buena pirueta es mirar un punto fijo.", "¿Vienes a entrenar a la pista más tarde?"], ["Eres un gran compañer{a} de pista.", "Antes solo pensaba en ganar... ahora pienso en divertirme.", "¡Vamos a brillar en esa competencia!"]],
  ambar: [["Ese atuendo... bueno, podría ser peor.", "En la competencia no habrá piedad.", "La reina de la pista soy yo. Que no se te olvide."], ["Hmm, entrenaste bastante. Lo reconozco.", "La moda es una forma de arte, ¿sabías?", "No le digas a nadie que te saludé, ¿ok?"], ["Está bien... eres mi amig{a}. ¡Pero no lo digas en voz alta!", "Gracias por no rendirte conmigo.", "Si necesitas consejos de moda, aquí estoy."]],
  jim: [["¡La playa es lo mejor del mundo!", "¿Bailamos? ¡Uno, dos, tres!", "Me encantan las caracolas que deja el mar."], ["¡{n}! Te estaba esperando.", "Hoy las olas están perfectas.", "Ámbar dice que odia la playa, pero viene todos los fines de semana."], ["Eres como de mi familia.", "Prometo ir a alentarte a la competencia.", "¡La amistad es el mejor ritmo!"]],
  vale: [["¡Hola! Todavía me estoy acostumbrando al barrio.", "¿Patinamos en la plaza más tarde?", "Bartolo durmió en mi almohada otra vez."], ["¡{n}! Hoy practiqué un giro nuevo.", "Me encanta la ciclovía nueva, se patina genial.", "Mamá hizo medialunas, ¿quieres?"], ["Eres de mis mejores amig{a}s.", "Algún día vamos a patinar en un estadio, ¡juntos!", "Gracias por estar siempre."]],
  victor: [["¿Jugamos en el arcade? Te gano seguro.", "Bartolo es el gato más dormilón del mundo.", "Merlina siempre se sienta en mis dibujos."], ["Batí mi récord en Lluvia de Estrellas.", "El auto de papá hace un ruido raro, ¿no?", "Si ganas la competencia, ¿me prestas el trofeo?"], ["Eres genial, en serio.", "Te armé un truco para el arcade, después te lo paso.", "¡Vamos equipo!"]],
};
export const INTRO = {
  nina: "Ho-hola... soy Nina. Tú eres {n}, ¿no? ¡Me contaron que patinas!", simon: "¡Hola! Soy Simón, músico y patinador. ¡Bienvenid{a} al barrio!",
  matteo: "Soy Matteo. Seguro ya escuchaste de mí: el mejor patinador de Jam & Roller.", ambar: "¿Y tú quién eres? Yo soy Ámbar, la reina de la pista. Encantada... supongo.",
  jim: "¡Holaaa! Soy Jim. ¡Me encanta bailar! ¿Quieres ser mi amig{a}?", vale: "¡Hola! Soy Valentina, pero dime Vale. Me acabo de mudar al barrio. ¿Tú patinas?",
  victor: "Soy Víctor, el hermano de Vale. Rey del arcade, a tu servicio.",
};
export const EVENTS = {
  nina: ["{n}... tengo que contarte algo.", "Yo soy quien escribe el blog 'Patinando entre letras'.", "Nadie lo sabe, pero quería que tú lo supieras. ¡Gracias por ser mi amig{a}!", "Toma, es un libro que me encanta. ¡Para ti!"],
  simon: ["¿Tienes un minuto? Escribí esta melodía pensando en nuestras tardes en la pista.", "♪ La-la-lá... ♪ Se llama 'Sobre ruedas'.", "¡Si algún día cantamos juntos en el Open, sería genial!"],
  matteo: ["Oye, {n}... te voy a enseñar mi truco secreto.", "Primero miras un punto fijo, cuentas hasta tres y... ¡giro!", "Con esto vas a sacar más puntos en la pista. ¡De nada!"],
  ambar: ["No te acostumbres, pero... gracias por ser buen{a} conmigo.", "Le dije a Rosa que te haga precio especial.", "El vestuario de competencia ahora te sale a mitad de precio. ¡Lúcete!"],
  jim: ["¡{n}! Te saqué una foto patinando en la playa, ¡mira!", "Saliste genial. La vamos a colgar en Jam & Roller.", "Toma unas caracolas de recuerdo. ¡Somos un equipo!"],
  vale: ["¿Sabes qué? Cuando llegué al barrio tenía miedo de no hacer amigos.", "Y ahora mírame: ¡tengo los mejores!", "Toma, te hice esta pulsera. Una para ti y otra para mí."],
  victor: ["Te voy a contar un secreto del arcade...", "Si esperas a que la estrella brille dos veces, vale doble.", "Toma estas fichas, ¡invito yo!"],
};

/* ---------- NPCs: [hora, mapa, x, y, radio de paseo] ---------- */
const ch = () => S.main.ch;
export const NPCS = [
  { id: 'mama', name: 'Mamá', look: 'mama', sched: () => [[0, 'home', 13, 4, 1], [11, 'market', 3, 7, 1], [13, 'home', 13, 4, 1]] },
  { id: 'papa', name: 'Papá', look: 'papa', sched: () => [[0, 'home', 9, 6, 1], [10, 'ba', 46, 37, 2], [17, 'home', 9, 6, 1]] },
  { id: 'victor', name: 'Víctor', look: 'victor', friend: 1, sched: () => [[0, 'home', 4, 4, 1], [10, 'arcade', 4, 4, 1], [16, 'ba', 40, 40, 3], [19, 'home', 4, 4, 1]] },
  { id: 'vale', name: 'Vale', look: 'vale', friend: 1, sched: () => [[0, 'home', 2, 4, 1], [9, 'rink', 6, 6, 2], [13, 'ba', 38, 31, 2], [18, 'rink', 17, 7, 1], [21, 'home', 2, 4, 1]] },
  { id: 'monica', name: 'Mónica', look: 'monica', sched: () => [[0, 'homeL', 10, 3, 1]] },
  { id: 'franco', name: 'Franco', look: 'franco', sched: () => [[0, 'homeM', 10, 3, 1], [9, 'ba', 72, 61, 2], [17, 'homeM', 10, 3, 1]] },
  { id: 'bartolo', name: 'Bartolo', animal: 'cat', col: 'tabby', sched: () => [[0, 'home', 6, 7, 2]] },
  { id: 'merlina', name: 'Merlina', animal: 'cat', col: 'tux', sched: () => [[0, 'home', 14, 8, 2], [10, 'ba', 16, 33, 1], [18, 'home', 14, 8, 2]] },
  { id: 'nina', name: 'Nina', look: 'nina', friend: 1, sched: () => [[8, 'ba', 38, 28, 2], [12, 'ice', 9, 7, 1], [15, 'school', 3, 4, 0], [17, 'mall', 4, 8, 2], [19, 'ba', 48, 40, 2], [21, null]] },
  { id: 'simon', name: 'Simón', look: 'simon', friend: 1, sched: () => [[8, 'music', 4, 4, 1], [13, 'ba', 45, 30, 2], [18, 'rink', 3, 11, 1], [22, null]] },
  { id: 'matteo', name: 'Matteo', look: 'matteo', friend: 1, sched: () => [[8, 'rink', 12, 5, 2], [14, 'ba', 23, 47, 1], [16, 'ba', 72, 10, 2], [19, 'rink', 12, 5, 2], [22, null]] },
  { id: 'ambar', name: 'Ámbar', look: 'ambar', friend: 1, sched: () => weekend() ? [[9, 'cds', 10, 16, 2], [18, 'rink', 5, 9, 2], [22, null]] : [[9, 'shop', 3, 7, 1], [13, 'mall', 26, 8, 2], [17, 'rink', 5, 9, 2], [21, null]] },
  { id: 'jim', name: 'Jim', look: 'jim', friend: 1, sched: () => (ch() >= 12 && ch() <= 13) ? [[9, 'ba', 70, 12, 2], [20, null]] : [[9, 'cds', 22, 17, 2], [21, null]] },
  { id: 'luna', name: 'Luna', look: 'luna', fixed: ['rink', 7, 2, 0], role: 'coach' },
  { id: 'tamara', name: 'Profe Tamara', look: 'tamara', fixed: ['rink', 7, 2, 0], role: 'coach' },
  { id: 'tito', name: 'Tito', look: 'tito', fixed: ['ice', 4, 2, 0] },
  { id: 'rosa', name: 'Rosa', look: 'rosa', fixed: ['shop', 9, 2, 0] },
  { id: 'pepe', name: 'Don Pepe', look: 'pepe', fixed: ['market', 9, 2, 0] },
  { id: 'ana', name: 'Profe Ana', look: 'ana', fixed: ['school', 7, 1, 0] },
  { id: 'dani', name: 'Dani', look: 'dani', fixed: ['hair', 8, 3, 0] },
  { id: 'sofia', name: 'Dra. Sofía', look: 'sofia', fixed: ['pets', 8, 2, 0] },
  { id: 'leo', name: 'Leo', look: 'leo', fixed: ['arcade', 9, 4, 0] },
  { id: 'mica', name: 'Mica', look: 'mica', fixed: ['music', 9, 4, 0] },
  { id: 'bolet', name: 'Boletero', look: 'bolet', fixed: ['bus', 2, 2, 0] },
  { id: 'bolet2', name: 'Boletera', look: 'flor', fixed: ['bus2', 2, 2, 0] },
  { id: 'flor', name: 'Flor', look: 'flor', fixed: ['cafe', 4, 2, 0] },
  { id: 'tomas', name: 'Tomás', look: 'tomas', fixed: ['surf', 7, 2, 0] },
  { id: 'coco', name: 'Coco', look: 'coco', fixed: ['rink', 17, 2, 0] },
  { id: 'raul', name: 'Raúl', look: 'raul', fixed: ['correo', 4, 2, 0] },
  { id: 'chelo', name: 'Chelo', look: 'chelo', fixed: ['ba', 66, 54, 1] },
  { id: 'pili', name: 'Pili', look: 'pili', fixed: ['gasshop', 2, 2, 0] },
  { id: 'gonza', name: 'Gonza', look: 'gonza', fixed: ['bikeshop', 7, 2, 0] },
  { id: 'carmelo', name: 'Don Carmelo', look: 'carmelo', fixed: ['ba', 71, 13, 0] },
  { id: 'ines', name: 'Inés', look: 'ines', fixed: ['mall', 3, 2, 0] },
  { id: 'kevin', name: 'Kevin', look: 'kevin', fixed: ['mall', 10, 2, 0] },
  { id: 'paula', name: 'Paula', look: 'paula', fixed: ['mall', 18, 2, 0] },
  { id: 'rosaura', name: 'Rosaura', look: 'rosaura', fixed: ['mall', 25, 2, 0] },
  { id: 'omar', name: 'Chef Omar', look: 'omar', fixed: ['mall', 4, 11, 0] },
  { id: 'hector', name: 'Don Héctor', look: 'hector', fixed: ['ba', 72, 37, 1] },
  { id: 'carla', name: 'Jueza Carla', look: 'carla', fixed: ['arena', 1, 3, 0] },
  { id: 'gaston', name: 'Gastón', look: 'gaston', sched: () => ch() >= 20 && ch() <= 22 ? [[10, 'ba', 47, 41, 2], [15, 'rink', 12, 9, 1], [20, null]] : ch() === 23 ? [[8, 'arena', 18, 10, 1]] : [[0, null]] },
  { id: 'marta', name: 'Señora Marta', look: 'marta', sched: () => [[7, 'ba', 39, 30, 0], [19, null]], lines: ["En mis tiempos patinábamos con ruedas de madera, ¡imagínate!", "Esta plaza es la más linda de la ciudad.", "Las palomas y yo somos viejas amigas."] },
  { id: 'benja', name: 'Benja', look: 'benja', sched: () => [[9, 'ba', 46, 39, 3], [19, null]], lines: ["¡Mira cómo pateo la pelota! ¡Goool!", "Cuando sea grande voy a ser patinador como Matteo.", "¿Viste al perrito de la plaza? Se llama Toby."] },
  { id: 'elena', name: 'Sra. Elena', look: 'elena', sched: () => [[8, 'ba', 72, 58, 2], [12, null], [16, 'ba', 66, 63, 2], [20, null]], lines: ["Vengo al lago todas las mañanas a darle de comer a los patos.", "Dicen que la bencinera da café gratis los lunes.", "Mi nieto trabaja repartiendo paquetes en bici."] },
  { id: 'tomi', name: 'Tomi', look: 'tomi', sched: () => [[10, 'ba', 35, 38, 2], [18, null]], lines: ["¡Mira mi ollie! Bueno... casi.", "La ciclovía es lo mejor que le pasó al barrio.", "Una vez vi a Matteo saltar tres bancos seguidos."] },
  { id: 'lucia', name: 'Lucía', look: 'lucia', sched: () => [[9, 'ba', 66, 21, 1], [14, 'ba', 52, 20, 1], [19, null]], lines: ["Con los scooters de arriendo llego a todos lados.", "Recuerda: el scooter cobra por minuto y por distancia.", "Si lo dejas en una estación no te cobran la multa."] },
  { id: 'nico', name: 'Nico', look: 'nico', sched: () => [[8, 'cds', 14, 20, 2], [19, null]], lines: ["¡Las olas están geniales hoy!", "El muelle es el mejor lugar para ver el atardecer.", "Si encuentras caracolas, Jim las colecciona."] },
  { id: 'lola', name: 'Lola', look: 'lola', sched: () => [[9, 'cds', 23, 19, 0], [18, null]], lines: ["¡Estoy haciendo el castillo de arena más grande del mundo!", "Mi castillo tiene una bandera roja. ¿Te gusta?", "Cuando sea grande quiero ser arquitecta de castillos."] },
  { id: 'toby', name: 'Toby', animal: 'dog', col: '#c98a52', sched: () => S.flags.adopted ? [[0, null]] : [[0, 'ba', 47, 36, 3]] },
  { id: 'mishi', name: 'Mishi', animal: 'cat', col: '#f0a050', sched: () => S.side.gato && S.side.gato.st === 'active' ? [[0, null]] : [[0, 'ba', 52, 31, 2]] },
  { id: 'gato', name: 'Gatito', animal: 'cat', col: '#a0a0a8', fixed: ['pets', 5, 6, 2] },
];
// Quién aparece según el personaje elegido
export function npcActive(n) {
  if (n.id === S.pc) return false;
  if (n.id === 'tamara') return S.pc === 'luna';
  if (n.id === 'luna' && n.role === 'coach') return S.pc !== 'luna';
  return true;
}
export const npcById = id => NPCS.find(n => n.id === id);
export function schedFor(n) {
  if (n.fixed) return { map: n.fixed[0], x: n.fixed[1], y: n.fixed[2], wr: n.fixed[3] };
  const L = n.sched(); let cur = null; for (const e of L) if (hour() >= e[0]) cur = e;
  if (!cur || !cur[1]) return null; return { map: cur[1], x: cur[2], y: cur[3], wr: cur[4] || 0 };
}
