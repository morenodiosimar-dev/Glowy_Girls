document.addEventListener("DOMContentLoaded", async () => {
    try {
        // Petición a la API creada en Node.js
        const respuesta = await fetch('/api/dashboard');
        const datosDashboard = await respuesta.json();

        // Inyectar Estadísticas Principales
        const setTexto = (id, valor) => {
            const el = document.getElementById(id);
            if (el) el.innerText = valor;
        };

        setTexto("ingresos-totales", datosDashboard.ingresosTotales);
        setTexto("pagos-pendientes", datosDashboard.pagosPendientes);
        setTexto("total-clientes", datosDashboard.totalClientes);
        setTexto("citas-pendientes", datosDashboard.citasPendientes);
        setTexto("clientes-directos", datosDashboard.clientesDirectos);
        setTexto("cita-previa", datosDashboard.citaPrevia);

        // Renderizar Clientes Recientes
        const contenedorClientes = document.getElementById("lista-clientes-container");
        if (contenedorClientes && Array.isArray(datosDashboard.clientesRecientes)) {
            contenedorClientes.innerHTML = datosDashboard.clientesRecientes.map(cliente => `
                <div class="cliente-item">
                    <div class="cliente-info-wrapper">
                        <div class="cliente-avatar">${cliente.inicial}</div>
                        <div class="cliente-detalles">
                            <h4>${cliente.nombre}</h4>
                            <p>${cliente.servicio}</p>
                        </div>
                    </div>
                    <div class="cliente-monto-estado">
                        <span class="cliente-precio">${cliente.monto}</span>
                        <span class="badge ${cliente.claseEstado}">
                            ${cliente.estado === 'Pendiente' ? '⏳ Pendiente' : cliente.estado === 'Pagado' ? '✅ Pagado' : '🔸 Parcial'}
                        </span>
                    </div>
                </div>
            `).join('');
        }

        // Renderizar Próximas Citas
        const contenedorCitas = document.getElementById("lista-citas-container");
        if (contenedorCitas && Array.isArray(datosDashboard.proximasCitas)) {
            contenedorCitas.innerHTML = datosDashboard.proximasCitas.map(cita => `
                <div class="cita-card-item">
                    <div class="cita-info-left">
                        <span class="cita-icono-mini">💅</span>
                        <div class="cita-datos">
                            <h4>${cita.nombre}</h4>
                            <p>${cita.servicio}</p>
                            <p class="cita-fecha-hora">${cita.fechaHora}</p>
                        </div>
                    </div>
                    <div>
                        <span class="badge ${cita.claseEstado}">
                            ${cita.estado === 'Confirmada' ? '✓ Confirmada' : '⏳ Pendiente'}
                        </span>
                    </div>
                </div>
            `).join('');
        }

    } catch (error) {
        console.error("Error al cargar los datos del dashboard:", error);
    }

    // --- CONTROL DEL MENÚ LATERAL (DRAWER) ---
    const btnMenu = document.getElementById("btn-menu");
    const menuOverlay = document.getElementById("menu-overlay");
    const btnCerrarSesion = document.getElementById("btn-cerrar-sesion");

    if (btnMenu && menuOverlay) {
        btnMenu.addEventListener("click", () => {
            menuOverlay.classList.remove("oculto");
        });

        menuOverlay.addEventListener("click", (e) => {
            if (e.target === menuOverlay) {
                menuOverlay.classList.add("oculto");
            }
        });
    }

    const enlacesMenu = document.querySelectorAll(".menu-item");
    enlacesMenu.forEach(item => {
        item.addEventListener("click", (e) => {
            if (item.textContent.includes("Inicio")) {
                e.preventDefault();
                if (menuOverlay) menuOverlay.classList.add("oculto");
            }
        });
    });

    if (btnCerrarSesion) {
        btnCerrarSesion.addEventListener("click", () => {
            window.location.href = "bienvenido.html";
        });
    }

    // --- NOTIFICACIONES PUSH (SERVICE WORKER) ---
    const btnNoti = document.getElementById("btn-activar-noti");

    function marcarCampanaActiva() {
        if (btnNoti) {
            btnNoti.classList.add("activa");
            btnNoti.textContent = "✓ Push activo";
            btnNoti.title = "Notificaciones push activadas";
        }
    }

    if (btnNoti && "Notification" in window && Notification.permission === "granted") {
        marcarCampanaActiva();
    }

    function urlBase64ToUint8Array(base64String) {
        const padding = "=".repeat((4 - (base64String.length % 4)) % 4);
        const base64 = (base64String + padding).replace(/-/g, "+").replace(/_/g, "/");
        const rawData = window.atob(base64);
        return Uint8Array.from([...rawData].map((char) => char.charCodeAt(0)));
    }

    async function activarNotificacionesPush() {
        if (!("serviceWorker" in navigator) || !("PushManager" in window)) {
            alert("Este navegador no soporta notificaciones push.");
            return;
        }

        const permiso = await Notification.requestPermission();
        if (permiso !== "granted") {
            alert("Debes permitir las notificaciones en el teléfono para recibir avisos.");
            return;
        }

        const registro = await navigator.serviceWorker.register("/sw.js");
        await navigator.serviceWorker.ready;

        const resKey = await fetch("/api/push/public-key");
        const { publicKey } = await resKey.json();
        if (!publicKey) {
            alert("Falta configurar la clave VAPID en el servidor.");
            return;
        }

        const suscripcion = await registro.pushManager.subscribe({
            userVisibleOnly: true,
            applicationServerKey: urlBase64ToUint8Array(publicKey)
        });

        const resSave = await fetch("/api/push/suscribir", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(suscripcion)
        });

        if (resSave.ok) {
            marcarCampanaActiva();
            alert("✅ ¡Notificaciones activadas! Te avisará cuando agenden una cita.");
        } else {
            alert("No se pudo guardar la suscripción.");
        }
    }

    // --- PANEL DE NOTIFICACIONES (TIPO FACEBOOK) ---
    const btnCampana = document.getElementById("btn-notificaciones");
    const panelNoti = document.getElementById("panel-notificaciones");
    const listaNotiPanel = document.getElementById("lista-notificaciones-panel");

    function actualizarPelotitaVerde(sinLeer) {
        if (!btnCampana) return;
        if (sinLeer > 0) {
            btnCampana.classList.add("tiene-sin-leer");
            btnCampana.title = `Tienes ${sinLeer} notificación(es) sin ver`;
        } else {
            btnCampana.classList.remove("tiene-sin-leer");
            btnCampana.title = "Notificaciones";
        }
    }

    function renderizarNotificaciones(notificaciones) {
        if (!listaNotiPanel) return;

        if (!Array.isArray(notificaciones) || notificaciones.length === 0) {
            listaNotiPanel.innerHTML = `<p class="noti-vacia">Aún no tienes notificaciones.</p>`;
            return;
        }

        listaNotiPanel.innerHTML = notificaciones.map(n => `
            <a href="${n.url || '/clientes.html'}" class="noti-item ${n.leida ? '' : 'no-leida'}">
                <div class="noti-item-titulo">${n.titulo}</div>
                <div class="noti-item-mensaje">${n.mensaje}</div>
            </a>
        `).join('');
    }

    async function cargarNotificacionesCampana() {
        try {
            const res = await fetch("/api/notificaciones");
            if (!res.ok) return;
            const data = await res.json();
            actualizarPelotitaVerde(data.sinLeer || 0);
            renderizarNotificaciones(data.notificaciones || []);
        } catch (err) {
            console.error("Error cargando notificaciones:", err);
        }
    }

    async function marcarNotificacionesLeidas() {
        actualizarPelotitaVerde(0);
        try {
            await fetch("/api/notificaciones/marcar-leidas", { method: "POST" });
        } catch (err) {
            console.error("Error al marcar notificaciones leídas:", err);
        }
    }

    if (btnCampana && panelNoti) {
        btnCampana.addEventListener("click", async (e) => {
            e.stopPropagation();
            const seVaAAbrir = panelNoti.classList.contains("oculto");
            panelNoti.classList.toggle("oculto");

            if (seVaAAbrir) {
                await cargarNotificacionesCampana();
                await marcarNotificacionesLeidas();
            }
        });

        document.addEventListener("click", (e) => {
            if (!panelNoti.classList.contains("oculto") &&
                !panelNoti.contains(e.target) &&
                e.target !== btnCampana) {
                panelNoti.classList.add("oculto");
            }
        });
    }

    // Cargar estado inicial de la pelotita verde al abrir cuenta.html
    cargarNotificacionesCampana();
    btnNoti?.addEventListener("click", activarNotificacionesPush);
});