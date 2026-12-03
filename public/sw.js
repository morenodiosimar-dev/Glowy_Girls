self.addEventListener("push", (event) => {
    let data = {
        title: "Glowy Girls ✨",
        body: "¡Tienes una nueva clienta agendada!",
        url: "/clientes.html"
    };

    if (event.data) {
        try {
            data = { ...data, ...event.data.json() };
        } catch (e) {
            data.body = event.data.text();
        }
    }

    const options = {
        body: data.body,
        icon: "/favicon.ico",
        badge: "/favicon.ico",
        vibrate: [200, 100, 200],
        data: { url: data.url || "/clientes.html" }
    };

    event.waitUntil(
        self.registration.showNotification(data.title, options)
    );
});

self.addEventListener("notificationclick", (event) => {
    event.notification.close();
    const destino = (event.notification.data && event.notification.data.url) || "/clientes.html";

    event.waitUntil(
        clients.matchAll({ type: "window", includeUncontrolled: true }).then((clientList) => {
            for (const client of clientList) {
                if ("focus" in client) {
                    client.navigate(destino);
                    return client.focus();
                }
            }
            if (clients.openWindow) {
                return clients.openWindow(destino);
            }
        })
    );
});