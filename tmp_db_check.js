import { createClient } from '@supabase/supabase-js'

const supabaseUrl = 'https://xkgrfkegqwmbdizhbikw.supabase.co'
const supabaseAnonKey = 'sb_publishable_FAVy_0ExDARx56hqCiWQ-w_Ide5UZB3'

const supabase = createClient(supabaseUrl, supabaseAnonKey)

async function checkState() {
  const { data: pedidos, error: pError } = await supabase.from('pedidos').select('*').order('created_at', { ascending: false }).limit(5)
  const { data: deliveryUsers, error: dError } = await supabase.from('delivery_users').select('*')
  
  if (pError) console.error('P Error:', pError)
  if (dError) console.error('D Error:', dError)

  console.log('--- RECENT PEDIDOS ---')
  console.log(JSON.stringify(pedidos, null, 2))
  console.log('--- DELIVERY USERS ---')
  console.log(JSON.stringify(deliveryUsers, null, 2))
}

checkState()
