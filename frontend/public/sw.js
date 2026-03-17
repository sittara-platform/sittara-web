self.addEventListener('push', function(event) {
    if (event.data) {
        const data = event.data.json();
        
        const options = {
            body: data.message,
            icon: '/sittara-logo.jpg',
            badge: '/sittara-logo.jpg',
            data: data,
            vibrate: [100, 50, 100],
        };

        event.waitUntil(
            self.registration.showNotification(data.title || 'Mesa Feliz', options)
        );
    }
});

self.addEventListener('notificationclick', function(event) {
    event.notification.close();
    
    // Al hacer click, abre la app si no está abierta, o enfoca la pestaña
    event.waitUntil(
        clients.matchAll({ type: 'window' }).then(windowClients => {
            for (let i = 0; i < windowClients.length; i++) {
                const client = windowClients[i];
                if (client.url === '/' && 'focus' in client) {
                    return client.focus();
                }
            }
            if (clients.openWindow) {
                return clients.openWindow('/');
            }
        })
    );
});
