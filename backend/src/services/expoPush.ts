import { Expo } from 'expo-server-sdk';

// Create a new Expo SDK client
// optionally providing an access token if you have enabled push security
const expo = new Expo();

export class ExpoPushService {

    /**
     * Envía una notificación Push a un dispositivo específico usando su Expo Push Token
     * 
     * @param pushToken El token de Expo que guardamos en la tabla users
     * @param title Título de la alerta en el celular
     * @param body Mensaje principal de la alerta
     * @param data Datos ocultos útiles si el celular necesita navegar a un ID específico
     */
    static async sendPushNotification(pushToken: string | null | undefined, title: string, body: string, data?: any): Promise<void> {

        if (!pushToken) {
            console.log(`[ExpoPush] No push token provided. Aborting notification send.`);
            return;
        }

        // Check that all your push tokens appear to be valid Expo push tokens
        if (!Expo.isExpoPushToken(pushToken)) {
            console.error(`[ExpoPush] Push token ${pushToken} is not a valid Expo push token`);
            return;
        }

        // Construct the message payload
        const messages = [{
            to: pushToken,
            sound: 'default' as const,
            title: title,
            body: body,
            data: data || {},
        }];

        // The Expo push service accepts batches of notifications so
        // that you don't need to send 1000 requests to send 1000 notifications.
        // We recommend you batch your notifications to reduce the number of requests
        // and to compress them (notifications with similar content will get compressed).
        const chunks = expo.chunkPushNotifications(messages);

        // Send the chunks to the Expo push notification service. There are
        // different strategies you could use. A simple one is to send one chunk at a
        // time, which nicely spreads the load out over time:
        for (const chunk of chunks) {
            try {
                const ticketChunk = await expo.sendPushNotificationsAsync(chunk);
                console.log('[ExpoPush] Ticket received for push notification:', ticketChunk);
                // NOTE: If a ticket contains an error code in ticket.details.error, you
                // must handle it appropriately. The error codes are listed in the Expo
                // documentation:
                // https://docs.expo.io/push-notifications/sending-notifications/#individual-errors
            } catch (error) {
                console.error('[ExpoPush] Error sending push notification chunk:', error);
            }
        }
    }
}
