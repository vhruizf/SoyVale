// Objetos, tiendas y trabajos.
export const IT = {
  helado_f: { n: 'Helado de frutilla', e: '🍓', p: 3 }, helado_d: { n: 'Helado de dulce de leche', e: '🍦', p: 3 }, helado_c: { n: 'Helado de chocolate', e: '🍫', p: 4 },
  cupcake: { n: 'Cupcake', e: '🧁', p: 3 }, cafe: { n: 'Café con leche', e: '☕', p: 2 }, medialuna: { n: 'Medialuna', e: '🥐', p: 2 }, batido: { n: 'Batido', e: '🥤', p: 3 }, jugo: { n: 'Jugo natural', e: '🧃', p: 2 },
  empanada: { n: 'Empanada', e: '🥟', p: 3 }, pan: { n: 'Pan', e: '🍞', p: 1 }, leche: { n: 'Leche', e: '🥛', p: 2 }, semillas: { n: 'Semillas', e: '🌱', p: 2 }, verdura: { n: 'Verdura de la huerta', e: '🥕', p: 0, sell: 4 },
  libro: { n: 'Libro', e: '📘', p: 6 }, pua: { n: 'Púa de guitarra', e: '🎸', p: 5 }, gafas: { n: 'Gafas de sol', e: '🕶️', p: 8 }, flores: { n: 'Ramo de flores', e: '💐', p: 4 },
  pulsera: { n: 'Pulsera', e: '📿', p: 15 }, collar: { n: 'Collar de caracolas', e: '🐚', p: 18 }, caracola: { n: 'Caracola', e: '🐚', p: 0, sell: 2 }, almeja: { n: 'Almeja', e: '🦪', p: 0, sell: 3 }, choro: { n: 'Choro', e: '🦪', p: 0, sell: 3 }, estrella: { n: 'Estrella de mar', e: '⭐', p: 0, sell: 5 }, cangrejo: { n: 'Cangrejito', e: '🦀', p: 0, sell: 4 }, pejerrey: { n: 'Pejerrey', e: '🐟', p: 0, sell: 5 }, jurel: { n: 'Jurel', e: '🐟', p: 0, sell: 6 }, corvina: { n: 'Corvina', e: '🐠', p: 0, sell: 10 }, bota: { n: 'Bota vieja', e: '🥾', p: 0, sell: 0 }, helado_l: { n: 'Helado de limón', e: '🍋', p: 3 }, jugo_p: { n: 'Jugo de piña', e: '🍍', p: 2 }, ficha: { n: 'Ficha de arcade', e: '🪙', p: 1 },
  alimento: { n: 'Alimento para mascotas', e: '🦴', p: 4 }, patines: { n: 'Patines', e: '🛼', p: 25 }, patines_pro: { n: 'Patines profesionales', e: '⭐', p: 0 }, vestido: { n: 'Vestuario de competencia', e: '👗', p: 30 },
  camara: { n: 'Cámara instantánea', e: '📷', p: 12 }, tela: { n: 'Tela brillante', e: '🧵', p: 20 }, bidon: { n: 'Bidón de bencina (5 L)', e: '⛽', p: 10 }, pelota: { n: 'Pelota de Toby', e: '🎾', p: 0 },
  libreta: { n: 'Libreta de Nina', e: '📓', p: 0 }, paquete: { n: 'Paquete', e: '📦', p: 0 }, carta: { n: 'Carta urgente', e: '✉️', p: 0 }, cadena: { n: 'Cadena de bici', e: '⛓️', p: 0 }, celular: { n: 'Celular perdido', e: '📱', p: 0 },
  joyero: { n: 'Joyero del correo', e: '🎁', p: 0 }, licencia: { n: 'Licencia de conducir', e: '🪪', p: 0 }, cupon: { n: 'Cupón de scooter', e: '🎟️', p: 0 }, uniforme: { n: 'Uniforme del equipo', e: '👕', p: 0 }, lata: { n: 'Lata', e: '🥫', p: 0, sell: 2 },
  ticket: { n: 'Entrada del parque', e: '🎟️', p: 5 }, trofeo: { n: 'Trofeo', e: '🏆', p: 0 }, foto: { n: 'Foto', e: '🖼️', p: 0 },
};
export const SHOPS = {
  tito: ['helado_f', 'helado_d', 'helado_c'], rosa: ['patines', 'vestido', 'gafas'], pepe: ['semillas', 'pan', 'leche', 'jugo', 'empanada'], mica: ['pua'], sofia: ['alimento'],
  coco: ['cafe', 'medialuna', 'batido', 'cupcake'], flor: ['batido', 'jugo', 'cupcake'], tomas: ['gafas'], pili: ['bidon', 'jugo', 'empanada'], ines: ['libro'], kevin: ['camara'], paula: ['pulsera', 'collar'],
  rosaura: ['tela'], omar: ['empanada', 'cupcake', 'jugo'], leo: ['ficha'], carmelo: ['ticket'], dani: [], gonza: [],
};
export const SELLERS = { pepe: ['verdura', 'caracola', 'lata'], tomas: ['caracola', 'almeja', 'choro', 'estrella', 'cangrejo', 'pejerrey', 'jurel', 'corvina'] };
