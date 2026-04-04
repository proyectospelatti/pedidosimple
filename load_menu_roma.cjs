const { createClient } = require('@supabase/supabase-js');
const supabase = createClient('https://xkgrfkegqwmbdizhbikw.supabase.co', 'sb_secret__7Cmwu8iuSEgrv9keEdaLQ_JBgMGmEv');

const menu = [
  // EMPANADAS
  { id: 1, cat: "EMPANADAS", nombre: "Roquefort con cebolla", precio: 950, on: true },
  { id: 2, cat: "EMPANADAS", nombre: "Clásica de carne", precio: 950, on: true, descripcion: "Carne picada, cebolla, morrón, huevo, aceituna" },
  { id: 3, cat: "EMPANADAS", nombre: "Humita", precio: 950, on: true, descripcion: "Choclo en grano, salsa bechamel" },
  { id: 4, cat: "EMPANADAS", nombre: "Pollo al verdeo", precio: 950, on: true, descripcion: "Pechuga de pollo, verdeo, salsa bechamel" },
  { id: 5, cat: "EMPANADAS", nombre: "Verduras", precio: 950, on: true, descripcion: "Acelga, cebolla, morrón, salsa bechamel" },
  { id: 6, cat: "EMPANADAS", nombre: "Osobuco al malbec", precio: 950, on: true, descripcion: "Osobuco desmechado, vino tinto, cebolla" },
  { id: 7, cat: "EMPANADAS", nombre: "Jamón y queso", precio: 950, on: true },
  { id: 8, cat: "EMPANADAS", nombre: "Vacío", precio: 950, on: true, descripcion: "Vacío desmechado, cebolla, morrón" },
  { id: 9, cat: "EMPANADAS", nombre: "Calabaza", precio: 950, on: true, descripcion: "Calabaza braseada con mozzarella" },

  // MILANESAS ($14,500)
  { id: 10, cat: "MILANESAS", nombre: "Mila en sandwich", precio: 14500, on: true, descripcion: "Mila de vaca, jamón, queso, lechuga, tomate. Con fritas." },
  { id: 11, cat: "MILANESAS", nombre: "Mila a caballo", precio: 14500, on: true, descripcion: "Mila de vaca, dos huevos fritos. Con fritas." },
  { id: 12, cat: "MILANESAS", nombre: "Mila con roquefort", precio: 14500, on: true, descripcion: "Mila de vaca, roquefort, queso. Con fritas." },
  { id: 13, cat: "MILANESAS", nombre: "Mila napolitana", precio: 14500, on: true, descripcion: "Mila de vaca, queso, jamón, aceitunas, salsa. Con fritas." },

  // SUPREMAS ($12,000)
  { id: 14, cat: "SUPREMAS", nombre: "Suprema en sandwich", precio: 12000, on: true, descripcion: "Con jamón, queso, lechuga, tomate. Con fritas." },
  { id: 15, cat: "SUPREMAS", nombre: "Suprema a caballo", precio: 12000, on: true, descripcion: "Dos huevos fritos. Con fritas." },
  { id: 16, cat: "SUPREMAS", nombre: "Suprema con roquefort", precio: 12000, on: true, descripcion: "Roquefort, queso. Con fritas." },
  { id: 17, cat: "SUPREMAS", nombre: "Suprema napolitana", precio: 12000, on: true, descripcion: "Queso, jamón, aceitunas, salsa. Con fritas." },

  // PASTAS
  { id: 18, cat: "PASTAS", nombre: "Ravioles", precio: 9000, on: true, descripcion: "Con salsa bolognesa y queso" },
  { id: 19, cat: "PASTAS", nombre: "Ñoquis", precio: 8500, on: true, descripcion: "Con salsa bolognesa y queso" },
  { id: 20, cat: "PASTAS", nombre: "Tallarines", precio: 8500, on: true, descripcion: "Con salsa bolognesa y queso" },
  { id: 21, cat: "PASTAS", nombre: "Canelones (4u)", precio: 10000, on: true, descripcion: "Con salsa bolognesa y queso" },

  // PIZZAS
  { id: 22, cat: "PIZZAS", nombre: "Pizza Común", precio: 10000, on: true, descripcion: "Mozzarella, orégano, aceitunas" },
  { id: 23, cat: "PIZZAS", nombre: "Pizza Especial", precio: 12000, on: true, descripcion: "Mozzarella, jamón, aceitunas" },
  { id: 24, cat: "PIZZAS", nombre: "Pizza Calabresa", precio: 13000, on: true },
  { id: 25, cat: "PIZZAS", nombre: "Pizza Roquefort", precio: 13000, on: true },
  { id: 26, cat: "PIZZAS", nombre: "Pizza Huevo", precio: 10000, on: true },

  // MÁS OPCIONES
  { id: 27, cat: "MÁS OPCIONES", nombre: "Sandwich de vacío común", precio: 14000, on: true, descripcion: "Vacío, salsa criolla" },
  { id: 28, cat: "MÁS OPCIONES", nombre: "Sandwich de vacío completo", precio: 16000, on: true, descripcion: "Vacío, jamón, queso, lechuga, tomate, salsa criolla" },
  { id: 29, cat: "MÁS OPCIONES", nombre: "Tartas", precio: 12000, on: true },
  { id: 30, cat: "MÁS OPCIONES", nombre: "Tortilla", precio: 7000, on: true },

  // ESPECIALES DE LA CASA (Suggested Price $15,000)
  { id: 31, cat: "ESPECIALES", nombre: "Matambre de cerdo a la pizza", precio: 15000, on: true },
  { id: 32, cat: "ESPECIALES", nombre: "Pollo al horno", precio: 12000, on: true },
  { id: 33, cat: "ESPECIALES", nombre: "Pollo arrollado", precio: 14000, on: true },
  { id: 34, cat: "ESPECIALES", nombre: "Lasaña", precio: 12000, on: true },
  { id: 35, cat: "ESPECIALES", nombre: "Bondiola al disco", precio: 16000, on: true },
  { id: 36, cat: "ESPECIALES", nombre: "Locro", precio: 11000, on: true },
  { id: 37, cat: "ESPECIALES", nombre: "Costeleta con papa y huevo", precio: 14000, on: true },
  { id: 38, cat: "ESPECIALES", nombre: "Pastel de papas", precio: 10000, on: true },

  // BEBIDAS
  { id: 39, cat: "BEBIDAS", nombre: "Coca Cola 1.5 lt", precio: 2800, on: true },
  { id: 40, cat: "BEBIDAS", nombre: "Coca Cola 0.5 lt", precio: 1600, on: true },
  { id: 41, cat: "BEBIDAS", nombre: "Agua saborizada 1.5 lt", precio: 2500, on: true },
  { id: 42, cat: "BEBIDAS", nombre: "Coca Cola 500cc", precio: 1600, on: true },
  { id: 43, cat: "BEBIDAS", nombre: "Lata de Brahma 500cc", precio: 2000, on: true },
];

async function updateMenu() {
  const { data: comercio, error: fetchError } = await supabase
    .from('comercios')
    .select('*')
    .eq('id', 5)
    .single();

  if (fetchError) {
    console.error('Error fetching comercio:', fetchError);
    process.exit(1);
  }

  const updatedComercio = {
    ...comercio,
    menu: menu,
    contacto: {
      ...comercio.contacto,
      menuCategorias: ["EMPANADAS", "MILANESAS", "SUPREMAS", "PASTAS", "PIZZAS", "MÁS OPCIONES", "ESPECIALES", "BEBIDAS"]
    }
  };

  const { error: updateError } = await supabase
    .from('comercios')
    .update({ 
      menu: updatedComercio.menu,
      contacto: updatedComercio.contacto
    })
    .eq('id', 5);

  if (updateError) {
    console.error('Error updating menu:', updateError);
    process.exit(1);
  }

  console.log('Menú cargado exitosamente para Roma Empanadas.');
  process.exit(0);
}

updateMenu();
