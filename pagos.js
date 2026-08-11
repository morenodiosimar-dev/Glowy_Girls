let listaPagosGlobal = [];

document.addEventListener("DOMContentLoaded", () => {
    cargarModuloPagos();
    configuracionFiltros();
    configurarMenuLateral();
});

// Función para obtener los datos desde el servidor
async function cargarModuloPagos() {
    try {
        const respuesta = await fetch('/api/pagos');
        const data = await respuesta.json();

        // Actualizar las tarjetas superiores con formato de dinero
        document.getElementById('lbl-total-facturado').textContent = `$${data.totales.totalFacturado}`;
        document.getElementById('lbl-total-cobrado').textContent = `$${data.totales.totalCobrado}`;
        document.getElementById('lbl-por-cobrar').textContent = `$${data.totales.porCobrar}`;

        listaPagosGlobal = data.pagos;
        renderizarPagos(listaPagosGlobal);
    } catch (error) {
        console.error("Error al cargar los pagos:", error);
    }
}

// Renderizar las tarjetas de pagos en pantalla
function renderizarPagos(pagos) {
    const contenedor = document.getElementById('lista-pagos-container');
    contenedor.innerHTML = '';

    if (pagos.length === 0) {
        contenedor.innerHTML = `<p class="text-center text-muted mt-4">No hay registros de pagos disponibles.</p>`;
        return;
    }

    pagos.forEach(p => {
        let inicial = p.nombre ? p.nombre.charAt(0).toUpperCase() : '?';
        let total = parseFloat(p.monto_total || 0);
        let pagado = parseFloat(p.monto_pagado || 0);
        let falta = total - pagado;

        let badgeHtml = '';
        let botonRegistrar = '';

        if (p.estado_pago === 'Pagado') {
            badgeHtml = `<span class="badge badge-pagado px-3 py-2 rounded-pill fw-bold"><i class="bi bi-check-circle me-1"></i> Pagado</span>`;
        } else if (p.estado_pago === 'Parcial' || p.estado_pago === 'Pendiente') {
            let claseBadge = p.estado_pago === 'Parcial' ? 'badge-parcial' : 'badge-pendiente';
            let iconoBadge = p.estado_pago === 'Parcial' ? 'bi-diamond-fill' : 'bi-hourglass-split';
            
            badgeHtml = `<span class="badge ${claseBadge} px-3 py-2 rounded-pill fw-bold"><i class="bi ${iconoBadge} me-1"></i> ${p.estado_pago}</span>`;
            
            // Botón inicial de "Registrar Pago" (se oculta si el input está activo)
            botonRegistrar = `
                <div id="contenedor-btn-pago-${p.id}">
                    <button class="btn w-100 text-white fw-bold rounded-pill mt-3 shadow-sm" style="background: linear-gradient(135deg, #e91e63 0%, #ff6f61 100%);" onclick="mostrarInputPago(${p.id})">
                        💳 Registrar Pago
                    </button>
                </div>
                
                <!-- Input y botones de Aplicar / Cancelar (Ocultos por defecto) -->
                <div id="contenedor-input-pago-${p.id}" class="d-none align-items-center gap-2 mt-3">
                    <input type="number" id="input-monto-${p.id}" class="form-control rounded-pill text-center border-pink shadow-sm" placeholder="$0.00" style="border-color: #fce4ec; font-size: 0.9rem;" value="${falta > 0 ? falta.toFixed(2) : '0.00'}">
                    <button class="btn text-white fw-bold rounded-pill shadow-sm px-3 d-flex align-items-center justify-content-center" style="background: linear-gradient(135deg, #e91e63 0%, #ff6f61 100%); white-space: nowrap; height: 38px;" onclick="aplicarPago(${p.id})">
                        <i class="bi bi-check-lg me-1"></i> Aplicar
                    </button>
                    <button class="btn rounded-circle shadow-sm d-flex align-items-center justify-content-center" style="background: #fff0f3; border: 1px solid #fce4ec; color: #e91e63; width: 38px; height: 38px; min-width: 38px;" onclick="ocultarInputPago(${p.id})" title="Cancelar">
                        <i class="bi bi-x-lg"></i>
                    </button>
                </div>`;
        }

        let tarjeta = `
            <div class="card border-0 shadow-sm rounded-4 p-3 mb-3" style="background: #ffffff;">
                <div class="d-flex align-items-center justify-content-between">
                    <div class="d-flex align-items-center">
                        <div class="rounded-circle text-white d-flex align-items-center justify-content-center fw-bold me-3 shadow-sm" 
                             style="width: 48px; height: 48px; background-color: #e6005c; font-size: 1.2rem;">
                            ${inicial}
                        </div>
                        <div>
                            <h6 class="fw-bold mb-0" style="color: #2b1b1f;">${p.nombre}</h6>
                            <small class="text-muted">💅 ${p.nombre_servicio || 'Servicio general'} · ${p.fecha_formateada || 'Sin fecha'}</small>
                        </div>
                    </div>
                    <div>${badgeHtml}</div>
                </div>
                
                <div class="d-flex justify-content-between align-items-center mt-3 pt-2 border-top">
                    <div>
                        <span class="fw-bold fs-5" style="color: #e6005c;">$${pagado.toFixed(2)}</span> 
                        <span class="text-muted">/ $${total.toFixed(2)}</span>
                        ${falta > 0 ? `<br><small class="text-danger fw-semibold">Falta: $${falta.toFixed(2)}</small>` : ''}
                    </div>
                </div>
                ${botonRegistrar}
            </div>
        `;
        contenedor.innerHTML += tarjeta;
    });
}

// Mostrar el campo de entrada de pago y ocultar el botón principal
function mostrarInputPago(id) {
    const btnContainer = document.getElementById(`contenedor-btn-pago-${id}`);
    const inputContainer = document.getElementById(`contenedor-input-pago-${id}`);
    
    if (btnContainer && inputContainer) {
        btnContainer.classList.add('d-none');
        inputContainer.classList.remove('d-none');
        inputContainer.classList.add('d-flex');
    }
}

// Ocultar el campo de entrada y volver a mostrar el botón de Registrar Pago
function ocultarInputPago(id) {
    const btnContainer = document.getElementById(`contenedor-btn-pago-${id}`);
    const inputContainer = document.getElementById(`contenedor-input-pago-${id}`);
    
    if (btnContainer && inputContainer) {
        inputContainer.classList.remove('d-flex');
        inputContainer.classList.add('d-none');
        btnContainer.classList.remove('d-none');
    }
}

// Acción al hacer clic en "Aplicar"
// Acción al hacer clic en "Aplicar"
async function aplicarPago(id) {
    const inputMonto = document.getElementById(`input-monto-${id}`);
    const montoAbonar = parseFloat(inputMonto.value);

    if (isNaN(montoAbonar) || montoAbonar <= 0) {
        alert("Por favor ingresa un monto válido.");
        return;
    }

    try {
        // Encontrar el pago actual en la lista global para calcular los nuevos valores
        const pago = listaPagosGlobal.find(p => p.id === id);
        if (!pago) return;

        let nuevoMontoPagado = parseFloat(pago.monto_pagado || 0) + montoAbonar;
        let montoTotal = parseFloat(pago.monto_total || 0);

        // Determinar el nuevo estado automáticamente según el abono
        let nuevoEstado = 'Pendiente';
        if (nuevoMontoPagado >= montoTotal) {
            nuevoEstado = 'Pagado';
            nuevoMontoPagado = montoTotal; // Evitar sobrepasar el total facturado si se desea
        } else if (nuevoMontoPagado > 0) {
            nuevoEstado = 'Parcial';
        }

        // Realizar la petición PUT real al servidor para guardar en la base de datos
        const respuesta = await fetch(`/api/pagos/${id}`, {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ 
                monto_pagado: nuevoMontoPagado, 
                estado_pago: nuevoEstado 
            })
        });

        if (!respuesta.ok) {
            throw new Error("No se pudo actualizar el pago en el servidor.");
        }

        // Recargar los datos directamente desde la base de datos para sincronizar 
        // las tarjetas de resumen, los estados y los demás módulos (Dashboard y Clientes)
        await cargarModuloPagos();

    } catch (error) {
        console.error("Error al registrar el pago:", error);
        alert("Hubo un error al procesar y guardar el pago en la base de datos.");
    }
}
// Configurar interactividad de los botones de filtro superior
function configuracionFiltros() {
    const botonesFiltro = document.querySelectorAll('.filtro-btn');

    botonesFiltro.forEach(boton => {
        boton.addEventListener('click', (e) => {
            botonesFiltro.forEach(btn => {
                btn.style.background = 'transparent';
                btn.style.color = '#2b1b1f';
                btn.classList.remove('active');
            });
            e.target.style.background = 'linear-gradient(135deg, #e91e63 0%, #ff6f61 100%)';
            e.target.style.color = 'white';
            e.target.classList.add('active');

            const filtro = e.target.getAttribute('data-filtro');
            if (filtro === 'todos') {
                renderizarPagos(listaPagosGlobal);
            } else {
                const filtrados = listaPagosGlobal.filter(p => p.estado_pago === filtro);
                renderizarPagos(filtrados);
            }
        });
    });
}

// ==========================================
// CONTROL DEL MENÚ LATERAL (DRAWER)
// ==========================================
function configurarMenuLateral() {
    const btnMenu = document.getElementById("menu-toggle");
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

    if (btnCerrarSesion) {
        btnCerrarSesion.addEventListener("click", () => {
            window.location.href = "bienvenido.html";
        });
    }
}