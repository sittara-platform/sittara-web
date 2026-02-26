import { createClient } from '@supabase/supabase-js';
import dotenv from 'dotenv';
import path from 'path';

dotenv.config({ path: path.resolve(process.cwd(), '.env') });

const supabaseUrl = process.env.SUPABASE_URL || '';
const supabaseServiceKey = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.SUPABASE_ANON_KEY || '';

const supabaseAdmin = createClient(supabaseUrl, supabaseServiceKey);

async function checkTokens() {
    try {
        console.log('🔍 Revisando qué usuarios tienen un Push Token guardado en la base de datos...');

        const { data, error } = await supabaseAdmin
            .from('users')
            .select('id, name, email, push_token')
            .not('push_token', 'is', null)
            .neq('push_token', '');

        if (error) {
            console.error('❌ Error leyendo la base de datos:', error);
            return;
        }

        if (!data || data.length === 0) {
            console.log('⚠️ NINGÚN usuario tiene un push_token guardado actualmente.');
            console.log('Esto significa que la app móvil no logró enviarlo durante el inicio de sesión.');
        } else {
            console.log(`✅ ¡Encontré ${data.length} usuario(s) con Push Token!`);
            data.forEach(u => console.log(`- ${u.name} (${u.email}): ${u.push_token}`));
        }
    } catch (e) {
        console.error(e);
    }
}

checkTokens();
