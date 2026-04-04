import { createClient } from '@supabase/supabase-js'

const supabaseUrl = 'https://xkgrfkegqwmbdizhbikw.supabase.co'
const supabaseKey = 'sb_publishable_FAVy_0ExDARx56hqCiWQ-w_Ide5UZB3'
const supabase = createClient(supabaseUrl, supabaseKey)

const generatePedidoId = () => {
  return Number(`${Date.now()}${Math.floor(Math.random() * 1000).toString().padStart(3, "0")}`);
}

async function simulate() {
  // Get commerce
  const { data: comercios } = await supabase.from('comercios').select('id, nombre')
  if (!comercios || comercios.length === 0) {
    console.error('No comercios found')
    return
  }
  
  const comercio = comercios.find(c => c.nombre.includes('Parrilla')) || comercios[0]
  const comercioId = comercio.id
  console.log('Simulating orders for:', comercio.nombre, 'ID:', comercioId)

  const states = ['pendiente', 'en_preparacion', 'despachado', 'entregado']
  const types = ['delivery', 'retiro']
  const payments = ['Efectivo', 'Mercado Pago']

  const orders = []
  for (let i = 0; i < 30; i++) {
    const type = types[Math.floor(Math.random() * types.length)]
    const state = states[Math.floor(Math.random() * states.length)]
    const payment = payments[Math.floor(Math.random() * payments.length)]
    
    // Add a small delay to avoid duplicate IDs from Date.now()
    await new Promise(r => setTimeout(r, 1))

    orders.push({
      id: generatePedidoId(),
      comercio_id: comercioId,
      estado: state,
      total: Math.floor(Math.random() * 10000) + 5000,
      cliente: {
        nombre: `Simulado #${i+1}`,
        telefono: '1122334455',
        direccion: type === 'delivery' ? 'Av. Corrientes 1234' : ''
      },
      envio: {
        tipo: type,
        costo: type === 'delivery' ? 500 : 0,
        direccion: type === 'delivery' ? 'Av. Corrientes 1234' : ''
      },
      pago: {
        metodo: payment,
        status: payment === 'Mercado Pago' ? 'approved' : 'pending'
      },
      items: [
        {
          id: 1,
          nombre: 'Hamburguesa Completa',
          cantidad: 1,
          precio: 8500,
          subtotal: 8500
        }
      ],
      hora: new Date().toISOString(),
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString()
    })
  }

  const { error } = await supabase.from('pedidos').insert(orders)
  if (error) {
    console.error('Error inserting orders:', error)
  } else {
    console.log('Successfully inserted 30 orders')
  }
}

simulate()
