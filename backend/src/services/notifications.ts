import { supabaseAdmin } from '../config/supabase.js';
import webpush from 'web-push';

export interface NotificationOptions {
    userId: string;
    type: 'reservation_created' | 'reservation_confirmed' | 'reservation_reminder' | 'reservation_cancelled' | 'review_request' | 'offer' | 'system';
    title: string;
    message: string;
    data?: any;
}

// Ensure VAPID keys are configured if available
if (process.env.VAPID_PUBLIC_KEY && process.env.VAPID_PRIVATE_KEY) {
    webpush.setVapidDetails(
        'mailto:soporte@sittara.com',
        process.env.VAPID_PUBLIC_KEY,
        process.env.VAPID_PRIVATE_KEY
    );
}

export class NotificationService {
    /**
     * Create a notification for a user and optionally send a Web Push
     */
    static async createNotification(options: NotificationOptions): Promise<void> {
        try {
            // 1. Convert any incoming data to be push-friendly
            const payloadData = options.data || {};
            
            // 2. Save notification to DB
            const { data: insertedNotif, error } = await supabaseAdmin
                .from('notifications')
                .insert({
                    user_id: options.userId,
                    type: options.type,
                    title: options.title,
                    message: options.message,
                    data: payloadData,
                    is_read: false,
                    created_at: new Date().toISOString()
                })
                .select()
                .single();

            if (error) {
                console.error('[NotificationService] Error creating notification in DB:', error);
                // We proceed anyway to try the Push, though usually we might return early here.
            }

            // 3. Try sending a Web Push notification if the user has a subscription
            const { data: user, error: userError } = await supabaseAdmin
                .from('users')
                .select('web_push_sub')
                .eq('id', options.userId)
                .single();

            if (!userError && user && user.web_push_sub) {
                try {
                    const pushPayload = JSON.stringify({
                        title: options.title,
                        message: options.message,
                        type: options.type,
                        data: payloadData,
                        notificationId: insertedNotif?.id
                    });

                    await webpush.sendNotification(user.web_push_sub, pushPayload);
                    console.log(`[NotificationService] Web Push envidado exitosamente a userId=${options.userId}`);
                } catch (pushError) {
                    console.error('[NotificationService] Error enviando Web Push:', pushError);
                    // It's common to handle 410 or 404 by removing the invalid subscription
                    if ((pushError as any).statusCode === 410 || (pushError as any).statusCode === 404) {
                        console.log('[NotificationService] Subscription expired or invalid. Removing it...');
                        await supabaseAdmin
                            .from('users')
                            .update({ web_push_sub: null })
                            .eq('id', options.userId);
                    }
                }
            }
        } catch (error) {
            console.error('[NotificationService] Unexpected error:', error);
        }
    }

    /**
     * Trigger a review request notification
     */
    static async requestReview(userId: string, reservationId: string, restaurantName: string): Promise<void> {
        await this.createNotification({
            userId,
            type: 'review_request',
            title: '¿Qué te pareció tu visita?',
            message: `Gracias por visitarnos en ${restaurantName}. ¡Nos encantaría conocer tu opinión!`,
            data: { reservationId }
        });
    }
}
