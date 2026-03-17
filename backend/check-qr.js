import dotenv from 'dotenv';
import { createClient } from '@supabase/supabase-js';

dotenv.config();

const supabaseAdmin = createClient(
  process.env.SUPABASE_URL || '',
  process.env.SUPABASE_SERVICE_ROLE_KEY || ''
);

async function debugReservations() {
  const code = '96C05835';
  console.log('Searching for:', code);
  
  // What does the actual reservations table have?
  const { data: allRes } = await supabaseAdmin.from('reservations').select('id, qr_code, restaurant_id').order('created_at', { ascending: false }).limit(5);
  console.log("Recent reservations:", allRes);

  // Try the exact query
  const { data: byPartial, error } = await supabaseAdmin
  .from('reservations')
  .select('*')
  .or(`qr_code.ilike.%${code}%,id.ilike.%${code}%`)

  console.log("Query result:", byPartial, "Error:", error);
}

debugReservations();
