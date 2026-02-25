import { createClient } from '@supabase/supabase-js';
import dotenv from 'dotenv';
import fs from 'fs';
dotenv.config();

const supabase = createClient(
    process.env.SUPABASE_URL,
    process.env.SUPABASE_KEY
);

async function check() {
    const { data: rests } = await supabase.from('restaurants').select('*').limit(1);
    const { data: menu } = await supabase.from('menu_items').select('*').limit(1);

    fs.writeFileSync('schema-test.json', JSON.stringify({ rests, menu }, null, 2));
}

check().catch(console.error);
