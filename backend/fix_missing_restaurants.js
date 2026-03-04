import { createClient } from '@supabase/supabase-js';
import crypto from 'crypto';
import dotenv from 'dotenv';
dotenv.config();

const supabaseUrl = process.env.SUPABASE_URL || '';
const supabaseKey = process.env.SUPABASE_SERVICE_ROLE_KEY || '';
const supabaseAdmin = createClient(supabaseUrl, supabaseKey);

async function fix() {
    console.log("Checking for admins without restaurants...");

    // Get all users
    const { data: users, error: userErr } = await supabaseAdmin.from('users').select('*');
    if (userErr) {
        console.error("Error fetching users:", userErr);
        return;
    }

    // Get all restaurants
    const { data: restaurants, error: restErr } = await supabaseAdmin.from('restaurants').select('*');
    if (restErr) {
        console.error("Error fetching restaurants:", restErr);
        return;
    }

    const restOwners = new Set(restaurants.map(r => r.owner_id));

    let fixedCount = 0;
    for (const user of users) {
        // If user is super_admin or restaurant_admin and has no restaurant
        if ((user.role === 'super_admin' || user.role === 'restaurant_admin') && !restOwners.has(user.id)) {
            console.log(`Fixing User: ${user.name} (${user.email}) - missing restaurant!`);

            const newRestId = crypto.randomUUID();

            // 1. Create Restaurant
            const { error: insertErr } = await supabaseAdmin.from('restaurants').insert({
                id: newRestId,
                owner_id: user.id,
                name: "Restaurante de " + user.name,
                description: "Restaurante autogenerado para acceso",
                zone: "Centro",
                cuisine_type: "General",
                price_range: "$$",
                open_time: "09:00",
                close_time: "22:00",
            });

            if (insertErr) {
                console.error("Failed to insert restaurant:", insertErr);
                continue;
            }

            console.log(`Created restaurant ID: ${newRestId}`);

            // 2. Create Default Tables
            const defaultTables = [
                { restaurant_id: newRestId, number: 1, capacity: 2, status: 'available', x: 100, y: 100 },
                { restaurant_id: newRestId, number: 2, capacity: 4, status: 'available', x: 200, y: 100 }
            ];

            const { error: tablesError } = await supabaseAdmin.from('tables').insert(defaultTables);
            if (tablesError) {
                console.error('Initial seeding failed for missing restaurant:', tablesError);
            } else {
                console.log("Seeded basic tables.");
            }
            fixedCount++;
        }
    }

    console.log(`Process complete. Fixed ${fixedCount} missing restaurants.`);
}

fix();
