import { supabaseAdmin } from './config/supabase.js';

async function testPushNotification() {
    try {
        console.log('🔄 Iniciando prueba forzada de Notificación Push...');

        // 1. Obtener la reserva que acabamos de crear (la que está pending)
        const reservationId = '7ac76b9c-0256-45cd-94d2-ee97f2c5a649'; // Tu ID de los logs locales

        const { data: reservation, error: fetchError } = await supabaseAdmin
            .from('reservations')
            .select('user_id, status, push_token:users!reservations_user_id_fkey(push_token)')
            .eq('id', reservationId)
            .single();

        if (fetchError || !reservation) {
            console.error('❌ Error: No se encontró la reserva (Probablemente no se creó en la DB a la que apunta tu .env actual). Revisa Supabase.', fetchError);
            process.exit(1);
        }

        const pushToken = (reservation.push_token as any)?.push_token;

        if (!pushToken) {
            console.error('❌ Error: El usuario de esta reserva NO tiene un Expo Push Token guardado en la base de datos.');
            process.exit(1);
        }

        console.log(`✅ Push Token encontrado: ${pushToken}`);
        console.log('🚀 Simulando que el restaurante cambia el estado a "confirmed"...');

        // 2. Simular el servicio ejecutando el Push
        const { ExpoPushService } = await import('./services/expoPush.js');

        await ExpoPushService.sendPushNotification(
            pushToken,
            '¡Prueba Exitosa!',
            'Tu celular ha recibido la notificación desde el backend local.'
        );

        console.log('✅ Mensaje Push enviado a Expo. Revisa tu celular.');
        process.exit(0);

    } catch (e) {
        console.error('❌ Error inesperado durante la prueba:', e);
        process.exit(1);
    }
}

testPushNotification();
