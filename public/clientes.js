document.addEventListener("DOMContentLoaded", async () => {
    const contenedorClientes = document.getElementById("contenedor-clientes");
    const botonesFiltro = document.querySelectorAll(".filtro-btn");
    const btnMostrarForm = document.getElementById("btn-mostrar-form");
    const formContainer = document.getElementById("form-registro-container");
    const btnCancelarForm = document.getElementById("btn-cancelar-form");
    const formNuevoCliente = document.getElementById("form-nuevo-cliente");
    
    let listaClientesGlobal = [];
    let filtroActual = "todos";
    let idClienteAEliminar = null;

    // --- VALIDACIONES EN TIEMPO REAL ---
    const inputTelefono = document.getElementById("reg-telefono");
    const errorTelefono = document.getElementById("error-telefono");
    const inputCedula = document.getElementById("reg-cedula");
    const errorCedula = document.getElementById("error-cedula");
    const chkCedulaNoAplica = document.getElementById("chk-cedula-no-aplica");
    const inputTotal = document.getElementById("reg-total");
    const errorTotal = document.getElementById("error-total");
    const inputPagado = document.getElementById("reg-pagado");
    const errorPagado = document.getElementById("error-pagado");
    const inputNombre = document.getElementById("reg-nombre");
    const errorNombre = document.getElementById("error-nombre");
    const btnGuardar = document.getElementById("btn-guardar");

    // Validar telefono: Solo números
    inputTelefono.addEventListener("input", (e) => {
        let valorOriginal = e.target.value;
        let valorLimpio = valorOriginal.replace(/[^0-9]/g, '');

        if (valorOriginal !== valorLimpio) {
            errorTelefono.textContent = "⚠️ El telefono solo debe contener números (ej. 04121111111).";
            errorTelefono.style.display = "block";
            inputTelefono.style.borderColor = "#e53e3e";
        } else if (valorLimpio === "") {
            errorTelefono.textContent = "⚠️ Este campo es obligatorio.";
            errorTelefono.style.display = "block";
            inputTelefono.style.borderColor = "#e53e3e";
        } else {
            errorTelefono.style.display = "none";
            inputTelefono.style.borderColor = "#f8bbd0";
        }
        e.target.value = valorLimpio;
    });

    // Checkbox "No aplica" para cédula
    if (chkCedulaNoAplica) {
        chkCedulaNoAplica.addEventListener("change", () => {
            if (chkCedulaNoAplica.checked) {
                inputCedula.value = "No aplica";
                inputCedula.disabled = true;
                inputCedula.removeAttribute("required");
                errorCedula.style.display = "none";
                inputCedula.style.borderColor = "#f8bbd0";
                inputCedula.style.backgroundColor = "#f7fafc";
            } else {
                inputCedula.value = "";
                inputCedula.disabled = false;
                inputCedula.setAttribute("required", "true");
                inputCedula.style.backgroundColor = "";
                inputCedula.focus();
            }
        });
    }

    // Validar cedula: Solo números cuando el checkbox no está marcado
    inputCedula.addEventListener("input", (e) => {
        if (chkCedulaNoAplica && chkCedulaNoAplica.checked) return;

        let valorOriginal = e.target.value;
        let valorLimpio = valorOriginal.replace(/[^0-9]/g, '');

        if (valorOriginal !== valorLimpio) {
            errorCedula.textContent = "⚠️ La cédula solo debe contener números (o marca 'No aplica').";
            errorCedula.style.display = "block";
            inputCedula.style.borderColor = "#e53e3e";
        } else if (valorLimpio === "") {
            errorCedula.textContent = "⚠️ Este campo es obligatorio.";
            errorCedula.style.display = "block";
            inputCedula.style.borderColor = "#e53e3e";
        } else {
            errorCedula.style.display = "none";
            inputCedula.style.borderColor = "#f8bbd0";
        }
        e.target.value = valorLimpio;
    });

    // Validar Total a pagar: Solo números y punto decimal
    inputTotal.addEventListener("input", (e) => {
        let valorOriginal = e.target.value;
        let valorLimpio = valorOriginal.replace(/[^0-9.]/g, '');
        
        const partes = valorLimpio.split('.');
        if (partes.length > 2) {
            valorLimpio = partes[0] + '.' + partes.slice(1).join('');
        }

        if (valorOriginal !== valorLimpio) {
            errorTotal.textContent = "⚠️ No se permiten letras en el total a pagar.";
            errorTotal.style.display = "block";
            inputTotal.style.borderColor = "#e53e3e";
        } else if (valorLimpio === "") {
            errorTotal.textContent = "⚠️ Este campo es obligatorio.";
            errorTotal.style.display = "block";
            inputTotal.style.borderColor = "#e53e3e";
        } else {
            errorTotal.style.display = "none";
            inputTotal.style.borderColor = "#f8bbd0";
        }
        e.target.value = valorLimpio;
    });

    // Validar Monto pagado: Solo números y punto decimal
    inputPagado.addEventListener("input", (e) => {
        let valorOriginal = e.target.value;
        let valorLimpio = valorOriginal.replace(/[^0-9.]/g, '');
        
        const partes = valorLimpio.split('.');
        if (partes.length > 2) {
            valorLimpio = partes[0] + '.' + partes.slice(1).join('');
        }

        if (valorOriginal !== valorLimpio) {
            errorPagado.textContent = "⚠️ No se permiten letras en el monto pagado.";
            errorPagado.style.display = "block";
            inputPagado.style.borderColor = "#e53e3e";
        } else if (valorLimpio === "") {
            errorPagado.textContent = "⚠️ Este campo es obligatorio.";
            errorPagado.style.display = "block";
            inputPagado.style.borderColor = "#e53e3e";
        } else {
            errorPagado.style.display = "none";
            inputPagado.style.borderColor = "#f8bbd0";
        }
        e.target.value = valorLimpio;
    });

    // Validar Nombre: Solo letras y espacios
    inputNombre.addEventListener("input", (e) => {
        let valorOriginal = e.target.value;
        let valorLimpio = valorOriginal.replace(/[^a-zA-ZáéíóúÁÉÍÓÚñÑ\s]/g, '');

        if (valorOriginal !== valorLimpio) {
            errorNombre.textContent = "⚠️ El nombre solo debe contener letras (sin números ni puntos).";
            errorNombre.style.display = "block";
            inputNombre.style.borderColor = "#e53e3e";
        } else if (valorLimpio.trim() === "") {
            errorNombre.textContent = "⚠️ Este campo es obligatorio.";
            errorNombre.style.display = "block";
            inputNombre.style.borderColor = "#e53e3e";
        } else {
            errorNombre.style.display = "none";
            inputNombre.style.borderColor = "#f8bbd0";
        }
        e.target.value = valorLimpio;
    });

    // 1. Cargar clientes desde el servidor
    async function cargarClientes() {
        try {
            const respuesta = await fetch('/api/clientes');
            listaClientesGlobal = await respuesta.json();
            aplicarFiltroYRenderizar();
        } catch (error) {
            console.error("Error al cargar los clientes:", error);
        }
    }

    // 2. Cargar selects de Servicios y Horarios (Una sola vez al iniciar)
    async function cargarDatosFormulario() {
        try {
            const resServicios = await fetch('/api/servicios');
            const servicios = await resServicios.json();
            const selectServicio = document.getElementById("reg-servicio");
            selectServicio.innerHTML = '<option value="">Seleccionar servicio</option>';
            servicios.forEach(s => {
                selectServicio.innerHTML += `<option value="${s.id}">${s.nombre} ($${s.precio})</option>`;
            });

            const resHorarios = await fetch('/api/horarios');
            const horarios = await resHorarios.json();
            const selectHorario = document.getElementById("reg-horario");
            selectHorario.innerHTML = '<option value="">Seleccionar horario</option>';

            const ahora = new Date();
            const hoyLocal = `${ahora.getFullYear()}-${String(ahora.getMonth() + 1).padStart(2, '0')}-${String(ahora.getDate()).padStart(2, '0')}`;
            const horaActualCorta = `${String(ahora.getHours()).padStart(2, '0')}:${String(ahora.getMinutes()).padStart(2, '0')}`;

            horarios
                .filter(h => {
                    const rawFecha = h.fecha || h.fecha_ || h.dia || "";
                    const soloFecha = String(rawFecha).split('T')[0];
                    const horaCorta = String(h.hora || "").substring(0, 5);
                    const estaDisponible = h.disponible === 1 || h.disponible === true;

                    if (!soloFecha || !estaDisponible) return false;
                    if (soloFecha > hoyLocal) return true;
                    if (soloFecha === hoyLocal && horaCorta >= horaActualCorta) return true;
                    return false;
                })
                .forEach(h => {
                    const rawFecha = h.fecha || h.fecha_ || h.dia || "";
                    const soloFecha = String(rawFecha).split('T')[0];
                    const fechaFormateada = soloFecha.replace(/-/g, '/');
                    const horaFormateada = formatearHoraAMPM(h.hora);
                    selectHorario.innerHTML += `<option value="${h.id}">${fechaFormateada} - ${horaFormateada}</option>`;
                });
        } catch (e) {
            console.error("Error al cargar opciones del formulario:", e);
        }
    }

    // Función auxiliar para formatear la hora en formato AM/PM
    function formatearHoraAMPM(horaStr) {
        if (!horaStr) return "";
        const partes = horaStr.substring(0, 5).split(':');
        let h = parseInt(partes[0]);
        const m = partes[1];
        const ampm = h >= 12 ? 'p. m.' : 'a. m.';
        h = h % 12;
        h = h ? h : 12;
        const hStr = h < 10 ? '0' + h : h;
        return `${hStr}:${m} ${ampm}`;
    }

    // 3. Renderizar las tarjetas de clientes
    function renderizarClientes(clientes) {
        contenedorClientes.innerHTML = "";

        if (clientes.length === 0) {
            contenedorClientes.innerHTML = `<p style="text-align:center; color:#a0aec0; padding:20px;">No hay clientes registrados.</p>`;
            return;
        }

        clientes.forEach(c => {
            const inicial = c.nombre ? c.nombre.charAt(0).toUpperCase() : "C";
            
            let fechaFormateada = "Sin fecha";
            const rawFecha = c.fecha_cita || c.fecha;
            if (rawFecha) {
                const partes = rawFecha.split('T')[0].split('-');
                if(partes.length === 3) {
                    fechaFormateada = `${parseInt(partes[2])}/${parseInt(partes[1])}/${partes[0]}`;
                }
            }

            let claseEstado = "pendiente";
            let iconoEstado = "⏳";
            if (c.estado_pago === "Pagado") {
                claseEstado = "pagado";
                iconoEstado = "✅";
            } else if (c.estado_pago === "Parcial") {
                claseEstado = "parcial";
                iconoEstado = "🔶";
            }

            const notaHtml = c.nota ? `<p class="cliente-nota">💬 ${c.nota}</p>` : '';
            const tipoTexto = c.tipo_cita === "Directa" ? "🚶 Directa" : "📅 Con cita";

            const tarjeta = document.createElement("div");
            tarjeta.className = "tarjeta-cliente";
            tarjeta.innerHTML = `
                <div class="cliente-header-card">
                    <div class="avatar-circulo">${inicial}</div>
                    <div class="cliente-info-principal">
                        <h3 class="cliente-nombre">${c.nombre}</h3>
                        <p class="cliente-detalles">📞 ${c.telefono || 'N/A'} · 🪪 ${c.cedula || 'N/A'}</p>
                        <p class="cliente-detalles">${tipoTexto} · 💅 ${c.nombre_servicio || 'Servicio General'}</p>
                        <p class="cliente-detalles">📅 ${fechaFormateada} ${c.hora ? '· ⏰ ' + formatearHoraAMPM(c.hora) : ''}</p>
                        ${notaHtml}
                    </div>
                </div>

                <div class="cliente-footer-card">
                    <div class="caja-montos">
                        <span class="monto-principal">$${parseFloat(c.monto_total || 0).toFixed(2)}</span>
                        <span class="monto-secundario">Pagado: $${parseFloat(c.monto_pagado || 0).toFixed(2)}</span>
                    </div>
                    <div class="caja-acciones-estado">
                        <span class="badge-estado ${claseEstado}">${iconoEstado} ${c.estado_pago || 'Pendiente'}</span>
                        <button class="btn-eliminar-cliente" data-id="${c.id}">🗑️ Eliminar</button>
                    </div>
                </div>
            `;
            
            const btnEliminar = tarjeta.querySelector('.btn-eliminar-cliente');
            btnEliminar.addEventListener("click", () => {
                abrirModalEliminar(c.id);
            });

            contenedorClientes.appendChild(tarjeta);
        });
    }
    
    function aplicarFiltroYRenderizar() {
        if (filtroActual === "todos") {
            renderizarClientes(listaClientesGlobal);
        } else if (filtroActual === "Con cita") {
            const filtrados = listaClientesGlobal.filter(c => 
                c.tipo_cita === "Con cita" || c.tipo_cita === "Cita Previa"
            );
            renderizarClientes(filtrados);
        } else {
            const filtrados = listaClientesGlobal.filter(c => c.tipo_cita === filtroActual);
            renderizarClientes(filtrados);
        }
    }

    botonesFiltro.forEach(btn => {
        btn.addEventListener("click", () => {
            botonesFiltro.forEach(b => b.classList.remove("activo"));
            btn.classList.add("activo");
            filtroActual = btn.getAttribute("data-filtro");
            aplicarFiltroYRenderizar();
        });
    });

    btnMostrarForm.addEventListener("click", () => {
        formContainer.classList.toggle("oculto");
    });

    btnCancelarForm.addEventListener("click", () => {
        formContainer.classList.add("oculto");
    });

    // Envío del formulario protegido contra doble clic
    formNuevoCliente.addEventListener("submit", async (e) => {
        e.preventDefault();

        const btnSubmit = formNuevoCliente.querySelector('button[type="submit"]');
        if (btnSubmit.disabled) return;

        const total = parseFloat(document.getElementById("reg-total").value) || 0;
        const pagado = parseFloat(document.getElementById("reg-pagado").value) || 0;

        let estado = "Pendiente";
        if (pagado >= total && total > 0) estado = "Pagado";
        else if (pagado > 0) estado = "Parcial";

        const cedulaFinal = (chkCedulaNoAplica && chkCedulaNoAplica.checked)
            ? "No aplica"
            : inputCedula.value.trim();

        const nuevoCliente = {
            nombre: document.getElementById("reg-nombre").value,
            telefono: document.getElementById("reg-telefono").value,
            cedula: cedulaFinal,
            tipo_cita: document.getElementById("reg-tipo").value,
            servicio_id: document.getElementById("reg-servicio").value,
            horario_id: document.getElementById("reg-horario").value,
            monto_total: total,
            monto_pagado: pagado,
            estado_pago: estado,
            nota: document.getElementById("reg-nota").value
        };

        try {
            btnSubmit.disabled = true;
            const res = await fetch('/api/clientes', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(nuevoCliente)
            });

            if (res.ok) {
                formNuevoCliente.reset();
                inputCedula.disabled = false;
                inputCedula.setAttribute("required", "true");
                inputCedula.style.backgroundColor = "";
                errorCedula.style.display = "none";
                formContainer.classList.add("oculto");
                await cargarClientes();
                await cargarDatosFormulario(); // Refresca horarios disponibles tras asignar uno
            } else {
                alert("Error al guardar el cliente.");
            }
        } catch (err) {
            console.error("Error en la petición:", err);
        } finally {
            btnSubmit.disabled = false;
        }
    });

    // --- LÓGICA DEL MODAL DE ELIMINACIÓN ---
    const modalEliminar = document.getElementById("modal-eliminar");
    const btnNoEliminar = document.getElementById("btn-no-eliminar");
    const btnSiEliminar = document.getElementById("btn-si-eliminar");

    window.abrirModalEliminar = function(id) {
        idClienteAEliminar = id;
        modalEliminar.classList.remove("oculto");
    };

    btnNoEliminar.addEventListener("click", () => {
        modalEliminar.classList.add("oculto");
        idClienteAEliminar = null;
    });

    btnSiEliminar.addEventListener("click", async () => {
        if (!idClienteAEliminar) return;

        try {
            const respuesta = await fetch(`/api/clientes/${idClienteAEliminar}`, {
                method: "DELETE"
            });

            if (!respuesta.ok) {
                throw new Error("El servidor respondió con un error al intentar eliminar.");
            }

            modalEliminar.classList.add("oculto");
            idClienteAEliminar = null;
            cargarClientes();
        } catch (error) {
            console.error("Error al eliminar:", error);
            alert("No se pudo eliminar el cliente de la base de datos.");
        }
    });

    // Menú lateral y cierre de sesión
    const btnMenu = document.getElementById("btn-menu");
    const menuOverlay = document.getElementById("menu-overlay");
    const btnCerrarSesion = document.getElementById("btn-cerrar-sesion");

    if (btnMenu && menuOverlay) {
        btnMenu.addEventListener("click", () => menuOverlay.classList.remove("oculto"));
        menuOverlay.addEventListener("click", (e) => {
            if (e.target === menuOverlay) menuOverlay.classList.add("oculto");
        });
    }

    if (btnCerrarSesion) {
        btnCerrarSesion.addEventListener("click", () => {
            window.location.href = "bienvenido.html";
        });
    }

    // Carga inicial al cargar la página
    cargarClientes();
    cargarDatosFormulario();
});