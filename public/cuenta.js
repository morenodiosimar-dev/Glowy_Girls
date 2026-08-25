document.addEventListener("DOMContentLoaded", async () => {
    try {
        // Petición a la API creada en Node.js
        const respuesta = await fetch('/api/dashboard');
        const datosDashboard = await respuesta.json();

        // Inyectar Estadísticas Principales
        document.getElementById("ingresos-totales").innerText = datosDashboard.ingresosTotales;
        document.getElementById("pagos-pendientes").innerText = datosDashboard.pagosPendientes;
        document.getElementById("total-clientes").innerText = datosDashboard.totalClientes;
        document.getElementById("citas-pendientes").innerText = datosDashboard.citasPendientes;
        document.getElementById("clientes-directos").innerText = datosDashboard.clientesDirectos;
        document.getElementById("cita-previa").innerText = datosDashboard.citaPrevia;

        // Renderizar Clientes Recientes
        const contenedorClientes = document.getElementById("lista-clientes-container");
        if (contenedorClientes) {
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
        if (contenedorCitas) {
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
    const linkInicio = document.querySelector(".menu-item.activo"); // O el enlace de inicio en el menú

    if (btnMenu && menuOverlay) {
        // Abrir menú al hacer clic en las 3 barras (¡Sin alertas de por medio!)
        btnMenu.addEventListener("click", () => {
            menuOverlay.classList.remove("oculto");
        });

        // Cerrar menú si se hace clic fuera del contenido (en la zona oscura)
        menuOverlay.addEventListener("click", (e) => {
            if (e.target === menuOverlay) {
                menuOverlay.classList.add("oculto");
            }
        });
    }

    // Botón / Enlace "Inicio" dentro del menú para volver al dashboard
    const enlacesMenu = document.querySelectorAll(".menu-item");
    enlacesMenu.forEach(item => {
        item.addEventListener("click", (e) => {
            // Si es el botón de inicio, cerramos el menú para mostrar el dashboard de atrás
            if (item.textContent.includes("Inicio")) {
                e.preventDefault(); // Evita recargas innecesarias
                menuOverlay.classList.add("oculto");
            }
        });
    });

    // Acción del botón de cerrar sesión
    if (btnCerrarSesion) {
        btnCerrarSesion.addEventListener("click", () => {
            window.location.href = "bienvenido.html";
        });
    }
});