// Historia principal (24 capítulos), misiones secundarias y pistas sutiles que dan los personajes.
import { S, has, hearts } from '../core/state.js';
import { pc, coachId, trio, fmt } from './people.js';
import { rhythmGame, orderGame, timingGame, changeGame } from './mini.js';

// Roles que cambian según el personaje elegido
export function R(k) {
  if (!k || k[0] !== '@') return k;
  switch (k) {
    case '@parent': return pc().parent;
    case '@coach': return coachId();
    case '@m': return S.pc === 'matteo' ? 'vale' : 'matteo';
    case '@v': return S.pc === 'victor' ? 'vale' : 'victor';
    case '@sib': return S.pc === 'vale' ? 'victor' : 'vale';
    case '@f1': return trio()[0]; case '@f2': return trio()[1]; case '@f3': return trio()[2];
  }
  return k;
}
const jobsTotal = () => Object.values(S.jobs).reduce((a, b) => a + b, 0);
const mark = (k, v = true) => () => { S.main.d[k] = v; };
const D = () => S.main.d;
const homeName = () => ({ home: 'la casa', homeL: 'el departamento', homeM: 'la casa' })[pc().home];

/* =================== HISTORIA PRINCIPAL =================== */
export const CHAPTERS = [
  // -------- Parte 1: Sobre ruedas --------
  { t: 'Bienvenid{a} al barrio', steps: [
    { o: 'Habla con tu familia en casa.', talk: '@parent', say: ['¡Buenos días, {n}! ¿Dormiste bien?', 'Hoy es un gran día: el barrio está lleno de chicos de tu edad.', 'Toma, para que te compres algo rico. ¡Sal a conocer la ciudad!'], give: { money: 20 }, h: ['Seguro alguien en tu casa quiere desearte buenos días.'] },
    { o: 'Conoce a dos chicos del barrio.', check: () => ['nina', 'simon', R('@m'), 'ambar'].filter(i => S.met[i]).length >= 2, h: ['En la plaza del centro siempre hay chicos conversando.', 'Nina suele leer en la plaza por las mañanas.', 'Si escuchas una guitarra, sigue el sonido.'], hn: { marta: 'A los jóvenes les encanta juntarse alrededor de la fuente.' } },
    { o: 'Visita la pista de patinaje.', talk: '@coach', say: ['¡Hola! Bienvenid{a} a Jam & Roller, la mejor pista de la ciudad.', 'Aquí patinamos, bailamos y, desde hoy, ¡también tenemos cafetería!', 'Si quieres entrenar conmigo, primero necesitas tus propios patines.'], h: ['Dicen que la pista tiene un letrero rosado que brilla de noche.', 'Al noroeste de la ciudad hay un edificio morado enorme...', 'Los patinadores siempre salen del lado de la heladería.'], hn: { tito: 'Mis mejores clientes salen del edificio de al lado, con los patines colgando del hombro.' } },
  ] },
  { t: 'Patines nuevos', steps: [
    { o: 'Consigue unos patines.', check: () => has('patines'), h: ['Una tienda de moda también vende patines... si tienes con qué pagarlos.', 'Rosa siempre tiene la vitrina llena de ruedas de colores.', 'Si te falta dinero, quizás alguien necesite ayuda en su local.'], hn: { tito: 'Cuando hace calor no doy abasto. ¡Me vendría bien una mano detrás del mostrador!', '@parent': 'El dinero no crece en los árboles... pero en la heladería buscan ayudantes.' } },
    { o: 'Entrena en la pista.', talk: '@coach', say: ['¡Esos patines te quedan geniales!', 'Vamos a calentar. Sigue el ritmo de la música.'], mini: () => rhythmGame({ title: 'Primer entrenamiento', track: 'rink', bars: 4, speed: .9 }), min: .4, retry: ['Casi, casi. ¡Respira y vuelve a intentarlo!'], after: ['¡Muy bien! Tienes ritmo natural.', 'Recuerda: con B puedes ponerte o sacarte los patines en la calle.'], give: { stars: 1 } },
  ] },
  { t: 'El blog secreto', steps: [
    { o: 'Pregunta qué le pasa a Nina.', talk: 'nina', say: ['Ay, {n}... perdí mi libreta. Ahí escribo todo para mi blog.', 'Estuve leyendo en la plaza, cerca de algo brillante... no me acuerdo bien.'], h: ['Nina se ve preocupada últimamente.'] },
    { o: 'Encuentra la libreta de Nina.', at: { map: 'ba', x: 50.5, y: 34, r: 1.4 }, found: 'libreta', say: [['me', '¡Aquí está! Una libreta con stickers de estrellas, junto a la estatua dorada.']], h: ['Vi a una chica sentada junto a la estatua, leyendo.', 'Algo dorado brilla en la plaza al este de la fuente.', 'Las palomas se juntan al lado de la estatua... y hoy picoteaban un cuaderno.'], hn: { marta: 'Esta mañana una niña dejó algo junto a la estatua. Mis ojos ya no son lo que eran...' } },
    { o: 'Devuélvele la libreta a Nina.', talk: 'nina', need: { item: 'libreta', take: 1 }, say: ['¡Mi libreta! ¡No sabes lo feliz que me haces!', 'Te voy a contar un secreto: yo escribo el blog "Patinando entre letras".', 'Toma, es mi libro favorito. ¡Gracias, de verdad!'], give: { item: 'libro', hearts: { nina: 15 } } },
  ] },
  { t: 'Canción para el Open', steps: [
    { o: 'Habla con Simón.', talk: 'simon', say: ['¡{n}! Estoy por tocar en la plaza, pero se me rompió la púa.', 'Sin púa no hay canción...'], h: ['Simón anda buscando algo pequeño, pero importante para su guitarra.'] },
    { o: 'Consigue una púa de guitarra.', check: () => has('pua'), h: ['Donde se graban canciones seguro venden cosas para guitarra.', 'Al sur, junto al colegio, hay un estudio con paredes acolchadas.', 'Mica sabe todo de instrumentos.'], hn: { ana: 'Mis alumnos que tocan música van al estudio de al lado después de clases.' } },
    { o: 'Lleva la púa a Simón.', talk: 'simon', need: { item: 'pua', take: 1 }, say: ['¡La púa! Eres lo máximo.', '¿Me acompañas con el ritmo? ¡Vamos!'], mini: () => rhythmGame({ title: 'Concierto en la plaza', track: 'town', bars: 4 }), min: .35, retry: ['¡Otra vez desde el coro!'], after: ['¡La gente aplaudió! Toma, la mitad de las propinas es tuya.'], give: { money: 12, hearts: { simon: 15 } } },
  ] },
  { t: 'Ámbar y la moda', steps: [
    { o: 'Habla con Ámbar.', talk: 'ambar', say: ['¿Tú otra vez? Hmm... Te propongo algo.', 'Si de verdad quieres ser parte de la pista, demuestra que tienes estilo.', 'Tráeme una pulsera de la joyería del centro comercial. Las de aquí son de plástico.'], h: ['Ámbar quiere verte con algo de estilo.'] },
    { o: 'Consigue una pulsera de la joyería.', check: () => has('pulsera'), h: ['El centro comercial tiene vitrinas que brillan.', 'Paula atiende la joyería, al fondo del mall.', 'El edificio de vidrio al este es imposible de no ver.'], hn: { kevin: 'La tienda de al lado vende joyas. A veces me encandila con tanto brillo.', lucia: 'Al centro comercial llego en scooter en dos minutos.' } },
    { o: 'Entrégale la pulsera a Ámbar.', talk: 'ambar', need: { item: 'pulsera', take: 1 }, say: ['...Es preciosa. No me lo esperaba.', 'Está bien, admito que tienes buen gusto.', 'Que no se te suba a la cabeza, ¿eh? Pero gracias.'], give: { hearts: { ambar: 20 } } },
  ] },
  { t: 'Trabajo de verano', steps: [
    { o: 'Habla con tu familia sobre el verano.', talk: '@parent', say: ['El verano es largo, {n}. ¿Qué tal si aprendes a ganar tu propio dinero?', 'En la ciudad siempre hay alguien que necesita ayuda: heladería, correo, bencinera...', 'Completa tres trabajos y te tengo una sorpresa.'], start: () => { S.main.d.j0 = jobsTotal(); } },
    { o: 'Completa 3 trabajos en la ciudad.', check: () => jobsTotal() - (S.main.d.j0 || 0) >= 3, prog: () => `${Math.min(3, jobsTotal() - (S.main.d.j0 || 0))}/3`, h: ['Tito siempre necesita ayuda con los helados.', 'En el correo buscan repartidores con buenas piernas.', 'En la cafetería de la pista a veces faltan manos.', 'La bencinera contrata ayudantes por turno.'], hn: { raul: 'Si tienes bici, repartir es pan comido.', chelo: 'Llenar estanques no es difícil: solo hay que tener buen pulso.' } },
    { o: 'Vuelve a casa a contar cómo te fue.', talk: '@parent', say: ['¡Tres trabajos! Estoy muy orgullos{a} de ti.', 'Aquí está tu sorpresa: un pase para el bus a Costa del Sol.', 'Dicen que allá vive una chica que baila increíble.'], give: { flag: 'busPass' } },
  ] },
  { t: 'Viaje a Costa del Sol', steps: [
    { o: 'Viaja a Costa del Sol.', check: () => S.map === 'cds' || S.map === 'bus2' || S.map === 'cafe' || S.map === 'surf', h: ['Los buses salen de la terminal, al sur de la plaza.', 'El boletero conoce todos los horarios.'], hn: { bolet: 'El bus a la costa sale cada vez que alguien tiene pasaje. ¡Así de fácil!' } },
    { o: 'Encuentra a la chica que baila en la playa.', check: () => S.met.jim, h: ['En la arena siempre hay alguien bailando.', 'Busca música y risas cerca del castillo de arena.'], hn: { flor: 'Jim viene por un batido cada mañana y se va bailando a la playa.' } },
    { o: 'Junta 3 caracolas para Jim.', talk: 'jim', need: { item: 'caracola', n: 3, take: 1 }, wait: ['¡Me encantan las caracolas! ¿Me traes tres?', 'Las rocas de la playa esconden las más lindas.'], say: ['¡Son preciosas! Las voy a poner en mi ventana.', '¡Ahora somos amigas de verdad! Si vas a competir, iré a alentarte.'], give: { hearts: { jim: 20 } }, h: ['Las rocas de la playa esconden tesoros del mar.', 'Cuando baja la marea aparecen caracolas junto a las piedras.'] },
  ] },
  { t: 'Primera competencia', steps: [
    { o: 'Habla con tu entrenadora en Jam & Roller.', talk: '@coach', say: ['¡Llegó el día! La competencia del barrio es hoy.', 'Ámbar también compite. Concéntrate en disfrutar.', '¿List{a}? ¡A la pista!'], mini: () => rhythmGame({ title: 'Competencia del barrio', track: 'rink', bars: 8, speed: 1.05, diff: 1.2 }), min: .5, retry: ['Los nervios son normales. ¡Respira y vuelve a la pista!'], after: ['¡GANASTE! ¡{N} es la nueva estrella de Jam & Roller!', 'Ámbar te aplaude... ¡y hasta sonríe!'], give: { item: 'trofeo', money: 30, stars: 3 }, h: [] },
  ] },
  // -------- Parte 2: La ciudad en movimiento --------
  { t: 'Ruedas nuevas', steps: [
    { o: 'Pregunta en casa por las ciclovías nuevas.', talk: '@parent', say: ['¿Viste las ciclovías verdes entre la vereda y la calle?', 'Son perfectas para moverse rápido y seguro.', 'Con una bici llegarías a todas partes. ¡Ahorra y cómprate una!'] },
    { o: 'Compra una bicicleta.', check: () => !!S.veh.bike, h: ['Hay una tienda de bicis cerca de la bencinera.', 'Al sureste, junto al lago, venden bicis de colores.', 'Gonza arregla bicis desde que tenía tu edad.'], hn: { lucia: 'Las ciclovías llegan hasta la bicicletería del sureste.', elena: 'Junto al lago hay una tienda que huele a goma nueva.' } },
    { o: 'Recorre 100 metros en bici por la ciudad.', start: () => { S.main.d.b0 = S.stats.bike || 0; }, check: () => (S.stats.bike || 0) - (S.main.d.b0 || 0) >= 100, prog: () => `${Math.floor(Math.min(100, (S.stats.bike || 0) - (S.main.d.b0 || 0)))}/100 m`, h: ['Con B te subes o bajas de la bici.', 'En la ciclovía se pedalea más rápido.'] },
  ] },
  { t: 'Scooter express', steps: [
    { o: 'Habla con Lucía, la chica del scooter.', talk: 'lucia', say: ['¿Sabías que puedes arrendar un scooter eléctrico?', 'Cuesta $2 desbloquearlo, y luego se cobra por minuto y por distancia.', 'Si lo devuelves en una estación verde, no hay multa. ¡Prueba ir al parque de diversiones!'], h: ['Hay una chica que anda en scooter por las ciclovías del norte.'], hn: { gonza: 'Lucía pasa por aquí todos los días en un scooter verde.' } },
    { o: 'Llega en scooter arrendado al parque de diversiones.', check: () => S.map === 'ba' && S.veh.mode === 'scooter' && S.x > 62 && S.y < 18, h: ['Las estaciones verdes de scooters están junto a las veredas.', 'La noria gigante se ve desde casi toda la ciudad.'] },
    { o: 'Devuelve el scooter en una estación.', check: () => S.veh.mode !== 'scooter' && !S.veh.rent, after: [['lucia', '¡Bien hecho! Te regalo dos cupones para viajes gratis.']], give: { item: 'cupon', n: 2 }, h: ['Las estaciones verdes aceptan el scooter de vuelta.'] },
  ] },
  { t: 'Correo Express', steps: [
    { o: 'Pide trabajo en el Correo Express.', talk: 'raul', say: ['¡Necesito repartidores urgente! Las tiendas nuevas reciben paquetes todo el día.', 'Te pago por cada entrega, y más si llegas rápido.'], start: () => { S.main.d.d0 = S.jobs.delivery; }, h: ['El correo está en la plaza, con techo amarillo.'] },
    { o: 'Haz 2 repartos para el correo.', check: () => S.jobs.delivery - (S.main.d.d0 || 0) >= 2, prog: () => `${Math.min(2, S.jobs.delivery - (S.main.d.d0 || 0))}/2`, h: ['Raúl siempre tiene paquetes esperando.', 'Con bici o scooter los repartos son más fáciles.'] },
  ] },
  { t: 'La gran feria', steps: [
    { o: 'Busca a Jim, que vino de visita a la ciudad.', talk: 'jim', say: ['¡{n}! ¡Vine a ver el parque de diversiones!', 'Pero la boletería está colapsada... ¿ayudamos a Don Carmelo?'], h: ['Jim dijo que quería subirse a la noria.', 'Una chica de la costa anda mirando la montaña rusa.'], hn: { benja: '¡Una chica bailaba en la fila de la montaña rusa!' } },
    { o: 'Ayuda en la boletería del parque.', talk: 'carmelo', say: ['¡Ay, gracias! Ayúdame a dar el vuelto, que la fila no avanza.'], mini: () => changeGame({ title: 'Boletería del parque', rounds: 4 }), min: .5, retry: ['Tranquil{a}, cuenta con calma.'], after: ['¡Eres un genio de los números! Tomen, entradas gratis para los dos.'], give: { item: 'ticket', n: 2, money: 10 } },
    { o: 'Disfruta un juego con Jim.', check: () => (S.stats.rides || 0) > (S.main.d.r0 ?? -1), start: () => { S.main.d.r0 = S.stats.rides || 0; }, after: [['jim', '¡Qué vértigo! ¡Fue el mejor día!']], give: { hearts: { jim: 15 } }, h: ['La noria, el carrusel y la montaña rusa aceptan entradas.'] },
  ] },
  { t: 'Gata perdida', steps: [
    { o: 'Merlina no volvió a casa. Pregunta por ella.', talk: '@sib', say: ['¡Merlina no aparece desde la mañana!', 'Ayúdame a buscarla, por favor. Ya sabes que le encantan los lugares tranquilos...'], start: () => { S.flags.merlinaLost = 1; }, h: [] },
    { o: 'Encuentra a Merlina.', at: { map: 'ba', x: 70.5, y: 58.5, r: 1.6 }, say: [['me', '¡Merlina! Estaba mirando a los patos del lago.'], ['Merlina', 'Miau.']], h: ['Vi un gato blanco y negro muy interesado en unos patos.', 'Los gatos adoran mirar el agua tranquila.', 'En el parque del sureste hay patos... y quien los mira.'], hn: { elena: '¡Hoy un gatito blanco y negro no le quitaba los ojos de encima a mis patos!', gonza: 'Pasó un gato con cara de detective rumbo al lago.' } },
    { o: 'Lleva a Merlina de vuelta a casa.', start: () => { S.flags.merlinaFollow = 1; }, check: () => S.map === 'home', after: [['@sib', '¡Merlina! ¡Gracias, {n}! Eres {la} mejor.']], give: { money: 10 }, done: () => { S.flags.merlinaFollow = 0; S.flags.merlinaLost = 0; } },
  ] },
  { t: 'Licencia para soñar', steps: [
    { o: 'Pregunta por el auto de la familia.', talk: '@parent', say: ['El auto está en el estacionamiento, pero necesitas licencia para usarlo.', 'Primero estudia las señales con la Profe Ana y después da el examen práctico.'], h: [] },
    { o: 'Estudia las señales de tránsito.', talk: 'ana', say: ['¡Así me gusta! Repasemos las señales de tránsito.'], mini: () => orderGame({ title: 'Señales de tránsito', items: [{ e: '🛑', n: 'Pare' }, { e: '🚸', n: 'Escolares' }, { e: '🚲', n: 'Ciclovía' }, { e: '⛔', n: 'No entrar' }, { e: '🚦', n: 'Semáforo' }, { e: '🅿️', n: 'Estacionar' }, { e: '⚠️', n: 'Peligro' }, { e: '🚶', n: 'Peatones' }], rounds: 3, len: 3, color: '#3fb6ff' }), min: .6, retry: ['Repasemos una vez más.'], after: ['¡Aprobado! Ahora ve al estacionamiento del centro comercial: Don Héctor toma el examen práctico.'], h: ['La profe Ana enseña señales de tránsito en el colegio.'] },
    { o: 'Da el examen práctico de conducir.', talk: 'hector', say: ['Súbete al auto de práctica. Pasa por los cuatro conos del estacionamiento.'], course: 1, h: ['El estacionamiento del centro comercial es grande y tranquilo.'], hn: { ines: 'Don Héctor toma exámenes en el estacionamiento todos los días.' } },
    { o: 'Termina el recorrido del examen.', check: () => D().courseDone, after: [['hector', '¡Felicitaciones! Aquí está tu licencia. Maneja con cuidado.']], give: { item: 'licencia' }, done: () => { S.veh.car = { c: '#e2655f', fuel: 6 }; } },
  ] },
  { t: 'Bencina y ruedas', steps: [
    { o: 'El auto tiene poca bencina. Llénalo en la bencinera.', check: () => S.veh.car && S.veh.car.fuel >= 20, prog: () => `${Math.floor(S.veh.car?.fuel || 0)}/20 L`, h: ['El auto está en el estacionamiento junto a tu casa.', 'La bencinera tiene un techo naranja al sureste.', 'Acércate a un surtidor con el auto y presiona A.'], hn: { chelo: 'Los surtidores no muerden, ¡acércate con el auto!' } },
    { o: 'Ayuda a Chelo con un turno.', talk: 'chelo', say: ['¡Gracias por la visita! ¿Me ayudas a atender un auto?'], mini: () => timingGame({ title: 'Llenar el estanque', label: 'Detén la aguja en la zona verde', rounds: 3, icon: '⛽' }), min: .4, retry: ['¡Uy, se rebalsó! Otra vez.'], after: ['¡Eres rapidísim{a}! Toma, una tarjeta de descuento: bencina 20% más barata.'], give: { flag: 'fuelCard', money: 8 } },
  ] },
  { t: 'Inauguración del mall', steps: [
    { o: 'Paula necesita un joyero que está en el correo.', talk: 'paula', say: ['¡Hoy inauguramos la joyería nueva y el joyero no ha llegado!', 'Raúl lo tiene en el correo. ¿Me lo traes? ¡Rápido!'], h: [] },
    { o: 'Retira el joyero en el correo.', talk: 'raul', say: ['¡El joyero de Paula! Cuidado, es delicado.'], give: { item: 'joyero' }, start: () => { }, h: ['El correo de techo amarillo está en la plaza.'] },
    { o: 'Lleva el joyero a Paula.', talk: 'paula', need: { item: 'joyero', take: 1 }, say: ['¡Llegó justo a tiempo! Ahora, ¿me ayudas a ordenar la vitrina para la gran apertura?'], mini: () => orderGame({ title: 'Vitrina de la joyería', items: [{ e: '💍', n: 'Anillo' }, { e: '📿', n: 'Pulsera' }, { e: '💎', n: 'Diamante' }, { e: '⌚', n: 'Reloj' }, { e: '👑', n: 'Corona' }, { e: '🐚', n: 'Collar' }], rounds: 3, len: 3, color: '#ffc93c' }), min: .3, after: ['¡Quedó preciosa! Toma, un collar de regalo.'], give: { item: 'collar', money: 15 } },
  ] },
  // -------- Parte 3: Gira Jam & Roller --------
  { t: 'Café sobre ruedas', steps: [
    { o: 'Habla con Coco en la cafetería de Jam & Roller.', talk: 'coco', say: ['¡La cafetería de la pista está llenísima! Los patinadores tienen mucha sed.', '¿Te animas a un turno de barista?'], mini: () => orderGame({ title: 'Turno de barista', items: [{ e: '☕', n: 'Café' }, { e: '🥤', n: 'Batido' }, { e: '🧁', n: 'Cupcake' }, { e: '🥐', n: 'Medialuna' }, { e: '🍪', n: 'Galleta' }, { e: '🧃', n: 'Jugo' }], rounds: 3, len: 3, color: '#a0703a' }), min: .3, retry: ['¡Pedido equivocado! No pasa nada, otra vez.'], after: ['¡Excelente! La pista quiere juntar fondos para ir al Campeonato Nacional.', 'Tu entrenadora te está buscando...'], give: { money: 12 }, h: ['La cafetería está dentro de Jam & Roller, al lado de la pista.'] },
    { o: 'Habla con tu entrenadora.', talk: '@coach', say: ['¡{n}! Nos invitaron al Campeonato Nacional en Costa del Sol.', 'Pero necesitamos un equipo completo. ¡Convoca a tus amigos!'] },
  ] },
  { t: 'Equipo completo', steps: [
    { o: 'Invita a tus amigos al equipo (Nina, Simón, Ámbar y uno más).', check: () => ['nina', 'simon', 'ambar', R('@m')].every(i => S.main.d['team_' + i]), prog: () => `${['nina', 'simon', 'ambar', R('@m')].filter(i => S.main.d['team_' + i]).length}/4`, team: 1, h: ['Tus amigos están repartidos por toda la ciudad. Mira la hora: cada uno tiene su rutina.', 'Ámbar pasa las tardes en el centro comercial.', 'Simón practica en el estudio por las mañanas.', 'Nina lee en la plaza o en la heladería.'] },
    { o: 'Cuéntale a tu entrenadora que el equipo está listo.', talk: '@coach', say: ['¡Equipo completo! Ahora necesitamos uniformes.', 'Rosa podría hacerlos si le llevamos tela brillante.'] },
  ] },
  { t: 'Uniformes brillantes', steps: [
    { o: 'Consigue tela brillante.', check: () => has('tela'), h: ['En el centro comercial hay una tienda de telas.', 'Rosaura vende telas de todos los colores, al fondo a la derecha del mall.'], hn: { rosa: 'La mejor tela de la ciudad la vende Rosaura, en el centro comercial.' } },
    { o: 'Lleva la tela a Rosa.', talk: 'rosa', need: { item: 'tela', take: 1 }, say: ['¡Qué tela tan linda! Dame un momento...', '¡Listo! Uniformes rosados y morados para todo el equipo.'], give: { item: 'uniforme', flag: 'uniforme' }, after: [['me', '¡Nos vemos increíbles!']] },
  ] },
  { t: 'Rival inesperado', steps: [
    { o: 'Alguien te busca en la plaza.', talk: 'gaston', say: ['Así que tú eres {la} famos{a} {N}. Soy Gastón, entrenador de Los Relámpagos.', 'Te desafío a una carrera en patines por la plaza. Si pierdes, no vayas al Nacional.'], h: ['Un hombre de chaqueta amarilla pregunta por ti en la plaza.'], hn: { marta: 'Un señor muy serio de chaqueta amarilla anda preguntando por ti.' } },
    { o: 'Gana la carrera en patines (pasa por los 4 puntos).', race: 1, check: () => D().raceWon, after: [['gaston', '¡Imposible! ...Está bien, nos vemos en el Nacional.']], give: { stars: 2 }, h: ['Ponte los patines con B para ir más rápido.'] },
  ] },
  { t: 'Fondos para la gira', steps: [
    { o: 'Junta $80 para el viaje del equipo y entrégaselos a tu entrenadora.', talk: '@coach', need: { money: 80, take: 1 }, wait: ['Nos faltan fondos para el viaje: $80 en total.', 'Trabajar en la ciudad es la mejor forma de juntarlos.'], say: ['¡Lo lograste! Con esto pagamos el viaje y la inscripción.', '¡Al Campeonato Nacional!'], h: ['Repartos, helados, café, bencinera... hay muchas formas de ganar dinero.', 'En el parque de diversiones pagan bien en la boletería.', 'Las latas de la calle se pueden vender en el súper.'] },
  ] },
  { t: 'Ensayo general', steps: [
    { o: 'Ensaya la coreografía final en Jam & Roller.', talk: '@coach', say: ['Último ensayo. Gastón vino a espiar, ¡demostremos de qué estamos hechos!'], mini: () => rhythmGame({ title: 'Ensayo general', track: 'rink', bars: 8, speed: 1.15, diff: 1.4 }), min: .55, retry: ['Repitamos desde el principio.'], after: ['¡Perfecto! Están listos.', 'Mañana viajamos a Costa del Sol. ¡Descansen!'], give: { stars: 2 } },
  ] },
  { t: 'Rumbo al Nacional', steps: [
    { o: 'Viaja a Costa del Sol (en bus o en auto).', check: () => ['cds', 'bus2', 'cafe', 'surf', 'arena'].includes(S.map), h: ['Si vas en auto, revisa la bencina: el viaje gasta 8 litros.', 'El bus sale desde la terminal.'] },
    { o: 'Inscríbete en la Arena del Sol.', talk: 'carla', say: ['Bienvenidos al Campeonato Nacional de Patinaje.', 'Equipo Jam & Roller... ¡inscrito! La final es cuando estén listos.'], h: ['La Arena del Sol es el edificio rosado gigante de la costa.'] },
  ] },
  { t: 'Campeonato Nacional', steps: [
    { o: 'Compite en la gran final.', talk: '@coach', say: ['Es ahora, {n}. Todo lo que vivimos nos trajo hasta aquí.', '¡A brillar!'], mini: () => rhythmGame({ title: 'Final del Campeonato Nacional', track: 'rink', bars: 12, speed: 1.2, diff: 1.6 }), min: .6, retry: ['Te quedan fuerzas. ¡Una vez más!'], after: ['¡¡GANAMOS EL CAMPEONATO NACIONAL!!', '{N} y Jam & Roller son l{a}s mejores del país.'], give: { money: 100, stars: 5, flag: 'champion' }, ending: 1 },
  ] },
];
CHAPTERS.forEach((c, i) => { c.n = i; c.part = i < 8 ? 1 : i < 16 ? 2 : 3; });

/* =================== MISIONES SECUNDARIAS =================== */
export const SIDE = [
  { id: 'huerta', t: 'La huerta familiar', giver: '@parent', min: 1, intro: ['¿Me ayudas con la huerta? Planta semillas, riégalas cada día y cosecha.'], steps: [{ o: 'Cosecha 3 verduras de la huerta.', check: () => (S.harvest || 0) >= 3, prog: () => `${Math.min(3, S.harvest || 0)}/3`, h: ['Las semillas se compran en el supermercado.', 'Las plantas crecen si las riegas cada día.'] }], end: ['¡Qué verduras tan lindas! Toma, te lo ganaste.'], rew: { money: 15, item: 'flores' } },
  { id: 'toby', t: 'La pelota de Toby', giver: 'benja', min: 1, intro: ['¡Toby perdió su pelota! Estábamos jugando cerca del agua...'], steps: [{ o: 'Encuentra la pelota de Toby.', at: { map: 'ba', x: 76.5, y: 60.5, r: 1.5 }, found: 'pelota', h: ['Toby corre siempre hacia los bancos del lago.', 'Algo amarillo rebotó hacia el banco del lago.'], hn: { elena: 'Una pelotita amarilla quedó junto al banco del lago.' } }, { o: 'Devuélvele la pelota a Benja.', talk: 'benja', need: { item: 'pelota', take: 1 }, say: ['¡La pelota! ¡Toby, mira!'] }], end: ['¡Gracias! Toma, mis ahorros.'], rew: { money: 6, hearts: { benja: 10 } } },
  { id: 'caracolas', t: 'Colección del mar', giver: 'jim', min: 7, intro: ['¡Estoy armando una colección! ¿Me traes 5 caracolas más?'], steps: [{ o: 'Lleva 5 caracolas a Jim.', talk: 'jim', need: { item: 'caracola', n: 5, take: 1 }, wait: ['¿Ya tienes las 5 caracolas?'], say: ['¡Mi colección está completa!'], h: ['Las rocas de la playa tienen caracolas nuevas cada día.'] }], end: ['Te hice este collar con las más bonitas.'], rew: { item: 'collar', hearts: { jim: 15 } } },
  { id: 'receta', t: 'La receta del chef', giver: 'omar', min: 5, intro: ['Estoy creando un postre nuevo: necesito una verdura fresca y un helado de frutilla.'], steps: [{ o: 'Lleva una verdura y un helado de frutilla al Chef Omar.', talk: 'omar', need: { item: 'verdura', item2: 'helado_f', take: 1 }, wait: ['Una verdura fresca y un helado de frutilla, ¡no lo olvides!'], say: ['¡Perfecto! Torta de zanahoria con helado... ¡deliciosa!'], h: ['La huerta da verduras, Tito da helados.'] }], end: ['Toma tu pago, ¡y una empanada recién hecha!'], rew: { money: 20, item: 'empanada' } },
  { id: 'fotos', t: 'Ciudad en fotos', giver: 'nina', min: 9, intro: ['¡Quiero fotos para mi blog! La noria, la fuente, el lago y el castillo de arena de la costa.', 'Necesitarás una cámara...'], steps: [{ o: 'Toma 4 fotos: noria, fuente, lago y castillo de arena.', check: () => ['ferris', 'fountain', 'lake', 'castle'].every(k => (S.stats.photos || []).includes(k)), prog: () => `${['ferris', 'fountain', 'lake', 'castle'].filter(k => (S.stats.photos || []).includes(k)).length}/4`, h: ['La tienda de tecnología del mall vende cámaras.', 'Acércate a cada lugar y usa la cámara desde el teléfono (MENÚ).'] }], end: ['¡Fotos preciosas! Van directo al blog.'], rew: { money: 25, hearts: { nina: 15 } } },
  { id: 'arcade', t: 'Récord en el arcade', giver: 'leo', min: 3, intro: ['Nadie le gana a mi récord en Lluvia de Estrellas. ¿Te atreves?'], steps: [{ o: 'Consigue "excelente" en una máquina del arcade.', check: () => S.flags.arcadeAce, h: ['Las máquinas del arcade cuestan una ficha.'] }], end: ['¡Increíble! Toma, fichas para toda la semana.'], rew: { item: 'ficha', n: 5, money: 10 } },
  { id: 'urgente', t: 'Carta urgente', giver: 'raul', min: 10, intro: ['¡Una carta urgente para la Señora Marta, en la plaza! Tienes 3 horas.'], steps: [{ o: 'Entrega la carta a la Señora Marta.', start: () => { S.items.carta = 1; S.flags.urgT = S.day * 1440 + S.min; }, talk: 'marta', need: { item: 'carta', take: 1 }, say: ['¡Una carta de mi nieta! Gracias, tesoro.'], h: ['La Señora Marta alimenta palomas en la plaza por las mañanas.'] }], end: ['¡Gracias por la entrega!'], rew: { money: 15 } },
  { id: 'patos', t: 'Los patos del lago', giver: 'elena', min: 9, intro: ['Mis patitos tienen hambre y yo olvidé el pan... ¿Me ayudas?'], steps: [{ o: 'Lleva pan a la Sra. Elena.', talk: 'elena', need: { item: 'pan', take: 1 }, say: ['¡Miren, patitos! ¡Pan fresco!'], h: ['El pan se vende en el supermercado.'] }], end: ['Eres un amor. Toma unas monedas.'], rew: { money: 8 } },
  { id: 'castillo', t: 'El castillo de Lola', giver: 'lola', min: 7, intro: ['¡Mi castillo necesita decoración! ¿Me traes 3 caracolas?'], steps: [{ o: 'Lleva 3 caracolas a Lola.', talk: 'lola', need: { item: 'caracola', n: 3, take: 1 }, say: ['¡Quedó precioso!'], h: ['Busca entre las rocas de la playa.'] }], end: ['Toma, ¡una pulsera de la amistad!'], rew: { item: 'pulsera' } },
  { id: 'truco', t: 'El truco de Tomi', giver: 'tomi', min: 2, intro: ['¿Me enseñas a patinar al ritmo? ¡Siempre me caigo!'], steps: [{ o: 'Practica con Tomi.', talk: 'tomi', say: ['¡Vamos!'], mini: () => rhythmGame({ title: 'Clase para Tomi', track: 'park', bars: 4 }), min: .35, retry: ['¡Otra vez!'] }], end: ['¡Ya no me caigo! Toma, mis gafas de la suerte.'], rew: { item: 'gafas' } },
  { id: 'librob', t: 'El libro olvidado', giver: 'ana', min: 7, intro: ['Un alumno olvidó un libro de la biblioteca en un café de la costa.'], steps: [{ o: 'Busca el libro olvidado en la costa.', talk: 'flor', say: ['¡Sí! Alguien lo dejó en la mesa. Aquí tienes.'], give: { item: 'libro' }, h: ['En la costa hay un solo café.'] }, { o: 'Devuelve el libro a la Profe Ana.', talk: 'ana', need: { item: 'libro', take: 1 }, say: ['¡El libro! Muchas gracias.'] }], end: ['Toma, por tu responsabilidad.'], rew: { money: 10 } },
  { id: 'bidon', t: 'Sin bencina', giver: 'hector', min: 13, intro: ['¡Mi auto se quedó sin bencina en el estacionamiento! ¿Me traes un bidón?'], steps: [{ o: 'Lleva un bidón de bencina a Don Héctor.', talk: 'hector', need: { item: 'bidon', take: 1 }, say: ['¡Salvad{a}! Ya puedo volver a casa.'], h: ['En el minimarket de la bencinera venden bidones.'] }], end: ['Toma, por la molestia.'], rew: { money: 18 } },
  { id: 'tour', t: 'Tour en scooter', giver: 'lucia', min: 10, intro: ['¡Recorre 150 metros en scooter y te regalo cupones!'], steps: [{ o: 'Recorre 150 metros en scooter.', start: () => { S.flags.sc0 = S.stats.scooter || 0; }, check: () => (S.stats.scooter || 0) - (S.flags.sc0 || 0) >= 150, prog: () => `${Math.floor(Math.min(150, (S.stats.scooter || 0) - (S.flags.sc0 || 0)))}/150 m` }], end: ['¡Eres fan de los scooters! Toma.'], rew: { item: 'cupon', n: 3 } },
  { id: 'cadena', t: 'Repuesto a la costa', giver: 'gonza', min: 9, intro: ['Nico, el surfista, me encargó una cadena nueva para su bici. ¿Se la llevas a la costa?'], steps: [{ o: 'Lleva la cadena a Nico en Costa del Sol.', start: () => { S.items.cadena = 1; }, talk: 'nico', need: { item: 'cadena', take: 1 }, say: ['¡Mi cadena! Ahora sí, ¡a pedalear por la costanera!'], h: ['Nico pasa las mañanas en la playa.'] }], end: [['nico', 'Toma, para el pasaje de vuelta.']], rew: { money: 20 } },
  { id: 'mishi', t: 'Una casa para Mishi', giver: 'mishi', min: 3, intro: ['Miau... (Mishi parece tener hambre)'], steps: [{ o: 'Dale alimento a Mishi.', talk: 'mishi', need: { item: 'alimento', take: 1 }, say: [['Mishi', '¡Miau! ♥']], h: ['El centro de mascotas vende alimento.'] }, { o: 'Lleva a Mishi al centro de mascotas.', start: () => { S.flags.mishiFollow = 1; }, check: () => S.map === 'pets', h: ['El centro de mascotas está al sur, junto al arcade.'] }], end: [['sofia', '¡Qué gatita tan linda! Le encontraremos una familia. Gracias.']], rew: { money: 5, flag: 'mishiSafe' }, done: () => { S.flags.mishiFollow = 0; } },
  { id: 'noria', t: 'Vuelta en la noria', giver: 'benja', min: 9, intro: ['¡Nunca me he subido a la noria! ¿Vamos juntos?'], steps: [{ o: 'Súbete a la noria.', check: () => S.flags.rodeFerris, h: ['La noria está en el parque de diversiones, al noreste.'] }], end: ['¡Se veía toda la ciudad!'], rew: { hearts: { benja: 15 }, stars: 1 } },
  { id: 'celular', t: 'El celular perdido', giver: 'kevin', min: 5, intro: ['¡Perdí mi celular! Creo que fue en el cine...'], steps: [{ o: 'Busca el celular en el cine.', check: () => has('celular'), h: ['Revisa las butacas del cine.'] }, { o: 'Devuélvele el celular a Kevin.', talk: 'kevin', need: { item: 'celular', take: 1 }, say: ['¡Mi celular! ¡Gracias!'] }], end: ['Toma, te lo ganaste.'], rew: { money: 15 } },
  { id: 'leche', t: 'Dulce de leche casero', giver: 'tito', min: 2, intro: ['Me quedé sin leche para el dulce de leche. ¿Me traes una?'], steps: [{ o: 'Lleva leche a Tito.', talk: 'tito', need: { item: 'leche', take: 1 }, say: ['¡Ahora sí sale el mejor dulce de leche!'], h: ['El supermercado vende leche.'] }], end: ['Toma, tres helados de regalo.'], rew: { item: 'helado_d', n: 3 } },
  { id: 'serenata', t: 'Inspiración', giver: 'simon', min: 4, intro: ['Necesito inspiración para una canción. ¿Me cuentas qué dice la gente de la ciudad?'], steps: [{ o: 'Conversa con Marta, Elena y Nico para inspirar a Simón.', check: () => ['marta', 'elena', 'nico'].every(i => S.flags['insp_' + i]), insp: 1, prog: () => `${['marta', 'elena', 'nico'].filter(i => S.flags['insp_' + i]).length}/3` }, { o: 'Cuéntale a Simón lo que escuchaste.', talk: 'simon', say: ['¡Perfecto! Ya tengo la letra.'], mini: () => rhythmGame({ title: 'Serenata', track: 'home', bars: 4 }), min: .3 }], end: ['¡Gracias! Esta canción es para ti.'], rew: { hearts: { simon: 15 }, money: 10 } },
  { id: 'desfile', t: 'Desfile de moda', giver: 'rosa', min: 5, intro: ['¡Hoy hay desfile en la tienda! ¿Me ayudas a vestir a las modelos?'], steps: [{ o: 'Ayuda a Rosa con el desfile.', talk: 'rosa', say: ['¡A vestir!'], mini: () => orderGame({ title: 'Desfile de moda', items: [{ e: '👗', n: 'Vestido' }, { e: '👟', n: 'Zapatillas' }, { e: '🧢', n: 'Gorra' }, { e: '👜', n: 'Cartera' }, { e: '🕶️', n: 'Gafas' }, { e: '🛼', n: 'Patines' }], rounds: 3 }), min: .3 }], end: ['¡Un éxito! Toma tu pago.'], rew: { money: 20 } },
  { id: 'reciclaje', t: 'Ciudad limpia', giver: 'pepe', min: 3, intro: ['¡Hay latas por toda la ciudad! Si las juntas, te las compro.'], start: () => { S.flags.recycler = 1; }, steps: [{ o: 'Junta 6 latas y véndelas a Don Pepe.', check: () => (S.flags.cansSold || 0) >= 6, prog: () => `${Math.min(6, S.flags.cansSold || 0)}/6`, h: ['Las latas suelen quedar en veredas y plazas.'] }], end: ['¡La ciudad está más limpia gracias a ti!'], rew: { money: 10 } },
  { id: 'corazon', t: 'Corazón de oro', giver: '@parent', min: 4, intro: ['Los amigos se cuidan. Pasa tiempo con ellos y hazles regalos.'], steps: [{ o: 'Llega a 4 corazones con un amigo.', check: () => ['nina', 'simon', 'matteo', 'ambar', 'jim', 'vale', 'victor'].some(i => hearts(i) >= 4), h: ['Hablar todos los días y hacer regalos que les gusten ayuda mucho.'] }], end: ['Tienes un corazón de oro.'], rew: { money: 20, stars: 1 } },
  { id: 'estrellas', t: 'Coleccionista de estrellas', giver: '@coach', min: 3, intro: ['Cada actuación perfecta te da estrellas. ¡Junta 10!'], steps: [{ o: 'Junta 10 estrellas.', check: () => S.stars >= 10, prog: () => `${Math.min(10, S.stars)}/10` }], end: ['¡Eres una estrella!'], rew: { money: 30 } },
  { id: 'vuelta', t: 'La gran vuelta', giver: '@coach', min: 8, intro: ['Patina 300 metros por la ciudad y te daré algo especial.'], steps: [{ o: 'Patina 300 metros.', start: () => { S.flags.sk0 = S.stats.skate || 0; }, check: () => (S.stats.skate || 0) - (S.flags.sk0 || 0) >= 300, prog: () => `${Math.floor(Math.min(300, (S.stats.skate || 0) - (S.flags.sk0 || 0)))}/300 m` }], end: ['Toma, patines profesionales. ¡Más rápidos que el viento!'], rew: { item: 'patines_pro' } },
];

/* =================== Motor de misiones =================== */
export const curCh = () => CHAPTERS[S.main.ch];
// En línea: si un jugador va adelantado, su etapa queda "en espera" hasta que el compañero la complete.
export const LOCK = { main: null, side: null };
export const realStep = () => { const c = curCh(); return c ? c.steps[S.main.step] : null; };
export const curStep = () => { const w = LOCK.main && LOCK.main(); return w || realStep(); };
export function objective() { const s = curStep(); if (!s) return S.flags.champion ? '¡Campeona/ón nacional! Disfruta la ciudad.' : ''; return fmt(s.o) + (s.prog ? ` (${s.prog()})` : ''); }
export function realSideStep(q) { const st = S.side[q.id]; if (!st || st.st !== 'active') return null; return q.steps[st.step]; }
export function sideStep(q) { const st = S.side[q.id]; if (!st || st.st !== 'active') return null; const w = LOCK.side && LOCK.side(q); return w || q.steps[st.step]; }
export function realObjective() { const s = realStep(); return s ? fmt(s.o) : ''; }
export const activeSides = () => SIDE.filter(q => S.side[q.id]?.st === 'active');
export const availSide = npcId => SIDE.find(q => R(q.giver) === npcId && !S.side[q.id] && S.main.ch >= q.min);
// pista sutil para el paso actual (main primero, luego secundarias)
export function hintFor(npcId) {
  const out = []; const s = curStep();
  const add = (st) => { if (!st) return; const hn = st.hn && Object.entries(st.hn).find(([k]) => R(k) === npcId); if (hn) out.unshift(hn[1]); else if (st.h && st.h.length) out.push(st.h[Math.floor(Math.random() * st.h.length)]); };
  add(s); for (const q of activeSides()) add(sideStep(q));
  return out.length ? fmt(out[0]) : null;
}
export { jobsTotal, homeName };
