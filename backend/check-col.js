import dotenv from 'dotenv';
import { createClient } from '@supabase/supabase-js';

dotenv.config();

const supabaseAdmin = createClient(
  process.env.SUPABASE_URL || '',
  process.env.SUPABASE_SERVICE_ROLE_KEY || ''
);

async function checkCol() {
  const { data, error } = await supabaseAdmin.from('users').select('web_push_sub').limit(1);
  if (error) {
    console.error("Error (columna probablemente no existe):", error.message);
  } else {
    console.log("Exito. Data:", data);
  }
}

checkCol();
