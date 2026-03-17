import { useState, useCallback } from 'react';
import { useAuth } from '../contexts/AuthContext';
import { toast } from 'sonner';

/**
 * Convierte la VAPID public key de base64 a Uint8Array
 */
function urlBase64ToUint8Array(base64String: string) {
    const padding = '='.repeat((4 - base64String.length % 4) % 4);
    const base64 = (base64String + padding)
        .replace(/\-/g, '+')
        .replace(/_/g, '/');

    const rawData = window.atob(base64);
    const outputArray = new Uint8Array(rawData.length);

    for (let i = 0; i < rawData.length; ++i) {
        outputArray[i] = rawData.charCodeAt(i);
    }
    return outputArray;
}

export function usePushNotifications() {
    const { token } = useAuth();
    const [isSubscribed, setIsSubscribed] = useState(false);
    const [isSupported] = useState('serviceWorker' in navigator && 'PushManager' in window);

    const subscribeToPush = useCallback(async () => {
        if (!isSupported || !token) return;

        try {
            // 1. Pedir permisos
            const permission = await Notification.requestPermission();
            if (permission !== 'granted') {
                console.log('Permiso de notificaciones denegado.');
                return;
            }

            // 2. Registrar Service Worker
            const registration = await navigator.serviceWorker.register('/sw.js');
            await navigator.serviceWorker.ready;

            // 3. Suscribirse a Push
            const vapidPublicKey = import.meta.env.VITE_VAPID_PUBLIC_KEY;
            
            if (!vapidPublicKey) {
                console.error('No VAPID public key found in environment.');
                return;
            }

            const convertedVapidKey = urlBase64ToUint8Array(vapidPublicKey);

            const subscription = await registration.pushManager.subscribe({
                userVisibleOnly: true,
                applicationServerKey: convertedVapidKey
            });

            // 4. Enviar subscripción al backend
            const response = await fetch(`${import.meta.env.VITE_API_URL}/notifications/subscribe`, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'Authorization': `Bearer ${token}`
                },
                body: JSON.stringify(subscription)
            });

            if (response.ok) {
                setIsSubscribed(true);
                console.log('Push subscription saved successfully.');
            } else {
                console.error('Failed to save push subscription to backend.');
            }

        } catch (error) {
            console.error('Error subscribing to push notifications:', error);
        }
    }, [isSupported, token]);

    return {
        isSupported,
        isSubscribed,
        subscribeToPush
    };
}
