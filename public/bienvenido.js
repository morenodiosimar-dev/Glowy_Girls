document.addEventListener("DOMContentLoaded", () => {
    // --- 1. CARGAR CATÁLOGO DINÁMICO DESDE LA BASE DE DATOS ---
    const contenedorManos = document.getElementById("tab-manos");
    const contenedorPies = document.getElementById("tab-pies");
    const contenedorSelectServicios = document.querySelector(".contenedor-lista-seleccionable");

    async function cargarServiciosBD() {
        try {
            const respuesta = await fetch('/api/servicios');
            const servicios = await respuesta.json();

            if (contenedorManos) contenedorManos.innerHTML = "";
            if (contenedorPies) contenedorPies.innerHTML = "";
            if (contenedorSelectServicios) contenedorSelectServicios.innerHTML = "";

            if (!Array.isArray(servicios)) return;

            servicios.forEach(serv => {
                const categoria = String(serv.categoria || "").toLowerCase();
                const precioNum = parseFloat(serv.precio || 0);
                const duracion = serv.duracion_minutos || 0;
                const nombreServ = serv.nombre || "Servicio";
                const descServ = serv.descripcion || "";
                const iconoServ = serv.icono || "💅";

                const tarjetaHTML = `
                    <div class="tarjeta-servicio ${serv.es_popular ? 'destacado' : ''}">
                        ${serv.es_popular ? '<div class="etiqueta-popular">⭐ MÁS POPULAR</div>' : ''}
                        <div class="icono-servicio">${iconoServ}</div>
                        <div class="info-servicio">
                            <h3 class="nombre-servicio">${nombreServ}</h3>
                            <p class="detalle-servicio">${descServ}</p>
                            <div class="pie-servicio">
                                <span class="tiempo-servicio">⏱ ${duracion} min · $${precioNum.toFixed(2)}</span>
                            </div>
                        </div>
                        <button class="boton-agendar" data-id="${serv.id}" data-nombre="${nombreServ}" data-precio="${precioNum}">Agendar</button>
                    </div>
                `;

                if (categoria === 'manos' && contenedorManos) {
                    contenedorManos.innerHTML += tarjetaHTML;
                } else if (categoria === 'pies' && contenedorPies) {
                    contenedorPies.innerHTML += tarjetaHTML;
                } else if (contenedorManos) {
                    contenedorManos.innerHTML += tarjetaHTML;
                }

                const optionHTML = `
                    <label class="tarjeta-seleccion-servicio">
                        <input type="radio" name="servicio" value="${nombreServ} — $${precioNum.toFixed(2)}" data-id="${serv.id}">
                        <div class="contenido-opcion-servicio">
                            <span class="icono-opcion">${iconoServ}</span>
                            <div class="info-opcion">
                                <h4>${nombreServ}</h4>
                                <p class="detalle-meta">${duracion} min · <strong>$${precioNum.toFixed(2)}</strong></p>
                                <span class="etiqueta-categoria">${categoria === 'pies' ? '🦶 Pies' : '💅 Manos'}</span>
                            </div>
                        </div>
                    </label>
                `;
                if (contenedorSelectServicios) contenedorSelectServicios.innerHTML += optionHTML;
            });

            activarBotonesAgendarCatalogo();
            activarSeleccionRadios();

        } catch (error) {
            console.error("Error al cargar los servicios de la BD:", error);
        }
    }

    cargarServiciosBD();

    // --- 2. BOTÓN "AGENDAR" DEL CATÁLOGO LLEVA AL PASO 2 CON EL SERVICIO SELECCIONADO ---
    function activarBotonesAgendarCatalogo() {
        document.querySelectorAll(".boton-agendar").forEach(boton => {
            boton.addEventListener("click", (e) => {
                const nombreServicio = e.target.getAttribute("data-nombre");
                const seccionReserva = document.getElementById("reserva");
                if (seccionReserva) {
                    seccionReserva.scrollIntoView({ behavior: 'smooth' });
                }

                document.querySelectorAll('input[name="servicio"]').forEach(radio => {
                    if (nombreServicio && radio.value.includes(nombreServicio)) {
                        radio.checked = true;
                        const btnCont2 = document.getElementById("btn-continuar-2");
                        if (btnCont2) btnCont2.removeAttribute("disabled");
                        actualizarResumenCita();
                    }
                });
            });
        });
    }

    function activarSeleccionRadios() {
        const radiosServicio = document.querySelectorAll('input[name="servicio"]');
        const btnContinuar2 = document.getElementById("btn-continuar-2");

        radiosServicio.forEach(radio => {
            radio.addEventListener("change", () => {
                if (btnContinuar2) btnContinuar2.removeAttribute("disabled");
                actualizarResumenCita();
            });
        });
    }

    // --- 3. LÓGICA DEL MODAL DE INICIO DE SESIÓN ---
    const modalLogin = document.getElementById("modal-login");
    const btnAbrirLogin = document.getElementById("btn-abrir-login");
    const btnCerrarLogin = document.getElementById("btn-cerrar-login");
    const btnIngresar = document.querySelector(".boton-ingresar-modal");

    if (btnAbrirLogin) {
        btnAbrirLogin.addEventListener("click", () => {
            if (modalLogin) modalLogin.classList.remove("oculto");
        });
    }

    if (btnCerrarLogin) {
        btnCerrarLogin.addEventListener("click", () => {
            if (modalLogin) modalLogin.classList.add("oculto");
        });
    }

    if (btnIngresar) {
        btnIngresar.addEventListener("click", async (e) => {
            e.preventDefault();

            const inputUsuario = document.querySelector("#modal-login input[type='text'], #modal-login input[type='email']");
            const inputPassword = document.querySelector("#modal-login input[type='password']");

            const usuario = inputUsuario ? inputUsuario.value.trim() : "";
            const password = inputPassword ? inputPassword.value.trim() : "";

            try {
                const respuesta = await fetch('/api/login', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ usuario, password })
                });

                const resultado = await respuesta.json();

                if (respuesta.ok && resultado.exito) {
                    window.location.href = resultado.redirect || "/cuenta.html";
                } else {
                    alert(resultado.error || "Credenciales incorrectas");
                }
            } catch (error) {
                console.error("Error en el login:", error);
                alert("No se pudo conectar con el servidor para iniciar sesión.");
            }
        });
    }

    // Pestañas catálogo (Manos / Pies)
    const pestanasBtn = document.querySelectorAll(".pestana-btn");
    const tabManos = document.getElementById("tab-manos");
    const tabPies = document.getElementById("tab-pies");

    pestanasBtn.forEach(btn => {
        btn.addEventListener("click", (e) => {
            pestanasBtn.forEach(b => b.classList.remove("activo"));
            e.target.classList.add("activo");
            const tabSeleccionada = e.target.getAttribute("data-tab");
            if (tabSeleccionada === "manos") {
                if (tabManos) tabManos.classList.remove("oculto");
                if (tabPies) tabPies.classList.add("oculto");
            } else {
                if (tabPies) tabPies.classList.remove("oculto");
                if (tabManos) tabManos.classList.add("oculto");
            }
        });
    });

    // Validación y Pasos del Formulario
    const inputNombre = document.getElementById("nombre");
    const inputTelefono = document.getElementById("telefono");
    const btnContinuar1 = document.getElementById("btn-continuar-1");

    function validarPaso1() {
        if (inputNombre && inputTelefono && btnContinuar1) {
            if (inputNombre.value.trim() !== "" && inputTelefono.value.trim() !== "") {
                btnContinuar1.removeAttribute("disabled");
            } else {
                btnContinuar1.setAttribute("disabled", "true");
            }
        }
    }

    if (inputNombre && inputTelefono) {
        inputNombre.addEventListener("input", validarPaso1);
        inputTelefono.addEventListener("input", validarPaso1);
    }

    const panelPaso1 = document.getElementById("panel-paso-1");
    const panelPaso2 = document.getElementById("panel-paso-2");
    const panelPaso3 = document.getElementById("panel-paso-3");
    const indicador1 = document.getElementById("indicador-paso-1");
    const indicador2 = document.getElementById("indicador-paso-2");
    const indicador3 = document.getElementById("indicador-paso-3");
    const etiquetaP1 = document.getElementById("etiqueta-p1");
    const etiquetaP2 = document.getElementById("etiqueta-p2");
    const etiquetaP3 = document.getElementById("etiqueta-p3");

    if (btnContinuar1) {
        btnContinuar1.addEventListener("click", () => {
            if (panelPaso1) panelPaso1.classList.add("oculto");
            if (panelPaso2) panelPaso2.classList.remove("oculto");
            if (indicador1) indicador1.classList.remove("activo");
            if (indicador2) indicador2.classList.add("activo");
            if (etiquetaP1) etiquetaP1.classList.remove("activo");
            if (etiquetaP2) etiquetaP2.classList.add("activo");
        });
    }

    document.getElementById("btn-atras-2")?.addEventListener("click", () => {
        if (panelPaso2) panelPaso2.classList.add("oculto");
        if (panelPaso1) panelPaso1.classList.remove("oculto");
        if (indicador2) indicador2.classList.remove("activo");
        if (indicador1) indicador1.classList.add("activo");
        if (etiquetaP2) etiquetaP2.classList.remove("activo");
        if (etiquetaP1) etiquetaP1.classList.add("activo");
    });

    const btnContinuar2 = document.getElementById("btn-continuar-2");
    if (btnContinuar2) {
        btnContinuar2.addEventListener("click", () => {
            if (panelPaso2) panelPaso2.classList.add("oculto");
            if (panelPaso3) panelPaso3.classList.remove("oculto");
            if (indicador2) indicador2.classList.remove("activo");
            if (indicador3) indicador3.classList.add("activo");
            if (etiquetaP2) etiquetaP2.classList.remove("activo");
            if (etiquetaP3) etiquetaP3.classList.add("activo");
            cargarHorariosDisponibles();
            actualizarResumenCita();
        });
    }

    document.getElementById("btn-atras-3")?.addEventListener("click", () => {
        if (panelPaso3) panelPaso3.classList.add("oculto");
        if (panelPaso2) panelPaso2.classList.remove("oculto");
        if (indicador3) indicador3.classList.remove("activo");
        if (indicador2) indicador2.classList.add("activo");
        if (etiquetaP3) etiquetaP3.classList.remove("activo");
        if (etiquetaP2) etiquetaP2.classList.add("activo");
    });

    // --- CARGAR FECHAS Y HORAS DISPONIBLES DESDE LA BD EN EL PASO 3 ---
    let fechaElegida = null;
    let horaElegida = null;
    const contenedorFechas = document.getElementById("contenedor-fechas");
    const contenedorHoras = document.getElementById("contenedor-horas");
    const seccionHoras = document.getElementById("seccion-horas");
    const btnConfirmarCita = document.getElementById("btn-confirmar-cita");
    const resumenCita = document.getElementById("resumen-cita");

    let horariosGlobales = [];

    function obtenerFechaHoraLocal() {
        const ahora = new Date();
        const hoyLocal = `${ahora.getFullYear()}-${String(ahora.getMonth() + 1).padStart(2, '0')}-${String(ahora.getDate()).padStart(2, '0')}`;
        const horaActualCorta = `${String(ahora.getHours()).padStart(2, '0')}:${String(ahora.getMinutes()).padStart(2, '0')}`;
        return { hoyLocal, horaActualCorta };
    }

    function esHorarioVigente(fechaStr, horaStr) {
        const { hoyLocal, horaActualCorta } = obtenerFechaHoraLocal();
        const soloFecha = String(fechaStr || "").split('T')[0];
        const horaCorta = String(horaStr || "").substring(0, 5);

        if (!soloFecha || !horaCorta) return false;
        if (soloFecha > hoyLocal) return true;
        if (soloFecha === hoyLocal && horaCorta >= horaActualCorta) return true;
        return false;
    }

    async function cargarHorariosDisponibles() {
        try {
            const respuesta = await fetch('/api/horarios');
            const data = await respuesta.json();

            if (!Array.isArray(data)) return;

            horariosGlobales = data.filter(h =>
                (h.disponible === true || h.disponible === 1) &&
                esHorarioVigente(h.fecha, h.hora)
            );

            if (contenedorFechas) contenedorFechas.innerHTML = "";
            if (contenedorHoras) contenedorHoras.innerHTML = "";
            if (seccionHoras) seccionHoras.classList.add("oculto");
            if (resumenCita) resumenCita.classList.add("oculto");
            if (btnConfirmarCita) btnConfirmarCita.setAttribute("disabled", "true");
            fechaElegida = null;
            horaElegida = null;

            const fechasUnicas = [...new Set(horariosGlobales.map(h => String(h.fecha).split('T')[0]))];

            if (!contenedorFechas) return;

            if (fechasUnicas.length === 0) {
                contenedorFechas.innerHTML = `<p style="grid-column: span 2; font-size: 0.8rem; color: #a0aec0; text-align: center;">No hay fechas y horas disponibles por el momento.</p>`;
                return;
            }

            fechasUnicas.forEach(fechaStr => {
                const btnFecha = document.createElement("button");
                btnFecha.type = "button";
                btnFecha.className = "btn-fecha";
                btnFecha.setAttribute("data-fecha", fechaStr);

                const [anio, mes, dia] = fechaStr.split('-');
                const fechaObj = new Date(anio, mes - 1, dia);
                btnFecha.textContent = fechaObj.toLocaleDateString('es-ES', { weekday: 'short', day: 'numeric', month: 'short' });

                btnFecha.addEventListener("click", () => {
                    document.querySelectorAll(".btn-fecha").forEach(b => b.classList.remove("seleccionado"));
                    btnFecha.classList.add("seleccionado");
                    fechaElegida = fechaStr;

                    mostrarHorasDeFecha(fechaStr);
                });

                contenedorFechas.appendChild(btnFecha);
            });

        } catch (error) {
            console.error("Error al cargar horarios disponibles:", error);
        }
    }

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

    function actualizarResumenCita() {
        const servicioSeleccionado = document.querySelector('input[name="servicio"]:checked');
        if (document.getElementById("resumen-cliente")) {
            document.getElementById("resumen-cliente").innerHTML = `👤 <strong>${inputNombre ? inputNombre.value : ''}</strong> · 📞 ${inputTelefono ? inputTelefono.value : ''}`;
        }
        if (document.getElementById("resumen-servicio")) {
            document.getElementById("resumen-servicio").innerHTML = `💅 ${servicioSeleccionado ? servicioSeleccionado.value : 'Servicio general'}`;
        }
        if (fechaElegida && horaElegida) {
            const horaLegibleAMPM = formatearHoraAMPM(horaElegida + ":00");
            if (document.getElementById("resumen-fechahora")) {
                document.getElementById("resumen-fechahora").innerHTML = `📅 ${fechaElegida} a las ${horaLegibleAMPM}`;
            }
            if (resumenCita) resumenCita.classList.remove("oculto");
            if (btnConfirmarCita) btnConfirmarCita.removeAttribute("disabled");
        }
    }

    function mostrarHorasDeFecha(fechaSeleccionada) {
        if (!contenedorHoras) return;
        contenedorHoras.innerHTML = "";
        if (seccionHoras) seccionHoras.classList.remove("oculto");
        horaElegida = null;
        if (resumenCita) resumenCita.classList.add("oculto");
        if (btnConfirmarCita) btnConfirmarCita.setAttribute("disabled", "true");

        const horasFiltradas = horariosGlobales.filter(h =>
            String(h.fecha).split('T')[0] === fechaSeleccionada &&
            esHorarioVigente(h.fecha, h.hora)
        );

        if (horasFiltradas.length === 0) {
            contenedorHoras.innerHTML = `<p style="grid-column: span 2; font-size: 0.8rem; color: #a0aec0; text-align: center;">Ya no quedan horas disponibles para este día.</p>`;
            return;
        }

        horasFiltradas.forEach(h => {
            const btnHora = document.createElement("button");
            btnHora.type = "button";
            btnHora.className = "btn-hora";
            const horaFormateada24 = String(h.hora || "").substring(0, 5);
            const horaLegibleAMPM = formatearHoraAMPM(h.hora);

            btnHora.setAttribute("data-hora", horaFormateada24);
            btnHora.textContent = horaLegibleAMPM;

            btnHora.addEventListener("click", () => {
                document.querySelectorAll(".btn-hora").forEach(b => b.classList.remove("seleccionado"));
                btnHora.classList.add("seleccionado");
                horaElegida = horaFormateada24;

                actualizarResumenCita();
            });

            contenedorHoras.appendChild(btnHora);
        });
    }

    cargarHorariosDisponibles();

    // --- 4. GUARDAR EN LA DB AL CONFIRMAR CITA ---
    const panelExito = document.getElementById("panel-exito");

    if (btnConfirmarCita) {
        btnConfirmarCita.addEventListener("click", async () => {
            if (!fechaElegida || !horaElegida || !esHorarioVigente(fechaElegida, horaElegida)) {
                alert("⚠️ Ese horario ya no está disponible o ya pasó. Selecciona otro.");
                await cargarHorariosDisponibles();
                return;
            }

            const servicioSeleccionado = document.querySelector('input[name="servicio"]:checked');
            const servicioId = servicioSeleccionado ? servicioSeleccionado.getAttribute("data-id") : 1;

            const datosCita = {
                nombre: inputNombre ? inputNombre.value.trim() : "",
                telefono: inputTelefono ? inputTelefono.value.trim() : "",
                servicio_id: servicioId,
                fecha: fechaElegida,
                hora: horaElegida + ":00"
            };

            try {
                btnConfirmarCita.disabled = true;
                const response = await fetch('/api/citas/agendar', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify(datosCita)
                });

                const resultado = await response.json();
                if (response.ok) {
                    if (panelPaso3) panelPaso3.classList.add("oculto");
                    if (document.getElementById("exito-fechahora")) {
                        document.getElementById("exito-fechahora").innerText = `${fechaElegida} a las ${formatearHoraAMPM(horaElegida + ":00")}`;
                    }
                    if (document.getElementById("exito-servicio") && servicioSeleccionado) {
                        document.getElementById("exito-servicio").innerText = servicioSeleccionado.value.split("—")[0].trim();
                    }
                    if (panelExito) panelExito.classList.remove("oculto");
                } else {
                    alert("Error al registrar la cita: " + resultado.error);
                    btnConfirmarCita.disabled = false;
                }
            } catch (error) {
                console.error("Error de red:", error);
                alert("No se pudo conectar con el servidor para guardar la cita.");
                btnConfirmarCita.disabled = false;
            }
        });
    }

    document.getElementById("btn-reiniciar-cita")?.addEventListener("click", () => {
        window.location.reload();
    });
});