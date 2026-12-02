document.addEventListener("DOMContentLoaded", async () => {
    const contenedorHorarios = document.getElementById("contenedor-fechas-horarios");
    const formAgregar = document.getElementById("form-agregar-horario");
    const inputFecha = document.getElementById("input-fecha");

    const ahora = new Date();
    const hoyLocal = `${ahora.getFullYear()}-${String(ahora.getMonth() + 1).padStart(2, '0')}-${String(ahora.getDate()).padStart(2, '0')}`;
    if (inputFecha) {
        inputFecha.setAttribute("min", hoyLocal);
    }

    const displayHora = document.getElementById("display-hora");
    const dropdownReloj = document.getElementById("dropdown-reloj");
    const textoHoraSeleccionada = document.getElementById("texto-hora-seleccionada");
    const inputHoraValor = document.getElementById("input-hora-valor");
    
    const colHoras = document.getElementById("col-horas");
    const colMinutos = document.getElementById("col-minutos");
    const colAmpm = document.getElementById("col-ampm");

    let horaSel = "09";
    let minutoSel = "00";
    let ampmSel = "a. m.";

    for (let i = 1; i <= 12; i++) {
        let hStr = i < 10 ? "0" + i : "" + i;
        let div = document.createElement("div");
        div.className = `opcion-tiempo ${hStr === "09" ? "seleccionado" : ""}`;
        div.textContent = hStr;
        div.addEventListener("click", (e) => {
            e.stopPropagation();
            colHoras.querySelectorAll(".opcion-tiempo").forEach(el => el.classList.remove("seleccionado"));
            div.classList.add("seleccionado");
            horaSel = hStr;
            actualizarHoraVisual();
        });
        colHoras.appendChild(div);
    }

    for (let i = 0; i < 60; i += 5) {
        let mStr = i < 10 ? "0" + i : "" + i;
        let div = document.createElement("div");
        div.className = `opcion-tiempo ${mStr === "00" ? "seleccionado" : ""}`;
        div.textContent = mStr;
        div.addEventListener("click", (e) => {
            e.stopPropagation();
            colMinutos.querySelectorAll(".opcion-tiempo").forEach(el => el.classList.remove("seleccionado"));
            div.classList.add("seleccionado");
            minutoSel = mStr;
            actualizarHoraVisual();
        });
        colMinutos.appendChild(div);
    }

    colAmpm.querySelectorAll(".opcion-tiempo").forEach(item => {
        item.addEventListener("click", (e) => {
            e.stopPropagation();
            colAmpm.querySelectorAll(".opcion-tiempo").forEach(el => el.classList.remove("seleccionado"));
            item.classList.add("seleccionado");
            ampmSel = item.getAttribute("data-val");
            actualizarHoraVisual();
        });
    });

    function actualizarHoraVisual() {
        textoHoraSeleccionada.textContent = `${horaSel}:${minutoSel} ${ampmSel}`;
        let h24 = parseInt(horaSel);
        if (ampmSel === "p. m." && h24 < 12) h24 += 12;
        if (ampmSel === "a. m." && h24 === 12) h24 = 0;
        let h24Str = h24 < 10 ? "0" + h24 : "" + h24;
        inputHoraValor.value = `${h24Str}:${minutoSel}`;
    }

    displayHora.addEventListener("click", (e) => {
        e.stopPropagation();
        dropdownReloj.classList.toggle("oculto");
    });

    document.addEventListener("click", () => {
        dropdownReloj.classList.add("oculto");
    });

    dropdownReloj.addEventListener("click", (e) => {
        e.stopPropagation();
    });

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

    function formatearFechaLegible(fechaStr) {
        const [anio, mes, dia] = fechaStr.split('-');
        const fecha = new Date(anio, mes - 1, dia);
        const opciones = { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' };
        let texto = fecha.toLocaleDateString('es-ES', opciones);
        return texto.replace(/^\w/, c => c.toUpperCase());
    }

    let horariosGlobalesCache = [];

    async function cargarHorarios() {
        try {
            const respuesta = await fetch('/api/horarios');
            horariosGlobalesCache = await respuesta.json();

            const vencidos = horariosGlobalesCache.filter(h => {
                const fechaLimpia = String(h.fecha || "").split('T')[0];
                return fechaLimpia && fechaLimpia < hoyLocal;
            });

            if (vencidos.length > 0) {
                await Promise.all(
                    vencidos.map(h => fetch(`/api/horarios/${h.id}`, { method: 'DELETE' }).catch(() => null))
                );
                const respActualizada = await fetch('/api/horarios');
                horariosGlobalesCache = await respActualizada.json();
            }

            contenedorHorarios.innerHTML = "";

            const agrupados = {};
            horariosGlobalesCache.forEach(item => {
                const fechaLimpia = String(item.fecha || "").split('T')[0];
                if (!fechaLimpia) return;
                if (!agrupados[fechaLimpia]) {
                    agrupados[fechaLimpia] = [];
                }
                agrupados[fechaLimpia].push(item);
            });

            let hayHorariosVisibles = false;

            for (const [fecha, lista] of Object.entries(agrupados)) {
                if (fecha < hoyLocal) {
                    continue;
                }

                hayHorariosVisibles = true;
                const tarjetaFecha = document.createElement("div");
                tarjetaFecha.className = "bloque-fecha-card";

                let chipsHTML = lista.map(h => {
                    const estadoClase = h.disponible ? "disponible" : "no-disponible";
                    const iconoEstado = h.disponible ? '✅ 🔓' : '🔒 🔑';
                    const horaLegible = formatearHoraAMPM(h.hora);

                    return `
                        <div class="chip-horario ${estadoClase}">
                            <span>⏰ ${horaLegible}</span>
                            <span>${iconoEstado}</span>
                            <button class="btn-eliminar-chip" data-id="${h.id}">✕</button>
                        </div>
                    `;
                }).join('');

                tarjetaFecha.innerHTML = `
                    <h4 class="fecha-titulo-seccion">📅 ${formatearFechaLegible(fecha)}</h4>
                    <div class="grid-chips-horarios">
                        ${chipsHTML}
                    </div>
                `;

                contenedorHorarios.appendChild(tarjetaFecha);
            }

            if (!hayHorariosVisibles) {
                contenedorHorarios.innerHTML = `<p style="text-align:center; color:#a0aec0; padding:20px; font-size:0.85rem;">No hay horarios activos disponibles a partir de hoy.</p>`;
            }

            document.querySelectorAll(".btn-eliminar-chip").forEach(btn => {
                btn.addEventListener("click", async (e) => {
                    const idHorario = e.target.getAttribute("data-id");
                    await eliminarHorario(idHorario);
                });
            });

        } catch (error) {
            console.error("Error al cargar horarios:", error);
        }
    }

    async function eliminarHorario(id) {
        try {
            const res = await fetch(`/api/horarios/${id}`, {
                method: 'DELETE'
            });
            if (res.ok) {
                cargarHorarios();
            }
        } catch (error) {
            console.error("Error al eliminar el horario:", error);
        }
    }

    const errorHora = document.getElementById("error-hora");
    let enviandoHorario = false;

    if (formAgregar) {
        formAgregar.addEventListener("submit", async (e) => {
            e.preventDefault();
            
            if (enviandoHorario) return;
            
            const ahoraSubmit = new Date();
            const hoySubmit = `${ahoraSubmit.getFullYear()}-${String(ahoraSubmit.getMonth() + 1).padStart(2, '0')}-${String(ahoraSubmit.getDate()).padStart(2, '0')}`;
            const horaActualCorta = `${String(ahoraSubmit.getHours()).padStart(2, '0')}:${String(ahoraSubmit.getMinutes()).padStart(2, '0')}`;

            const fecha = inputFecha.value;
            const hora = document.getElementById("input-hora-valor").value;

            if (fecha < hoySubmit) {
                alert("⚠️ No puedes registrar horarios en una fecha ya pasada.");
                inputFecha.value = "";
                return;
            }

            const horaCorta = hora.substring(0, 5);
            if (fecha === hoySubmit && horaCorta < horaActualCorta) {
                errorHora.textContent = "⚠️ No puedes registrar una hora que ya pasó el día de hoy.";
                errorHora.style.display = "block";
                displayHora.style.borderColor = "#e53e3e";
                return;
            }

            const yaExiste = horariosGlobalesCache.some(h => {
                const fDb = String(h.fecha || "").split('T')[0];
                const hDb = String(h.hora || "").substring(0, 5);
                return fDb === fecha && hDb === horaCorta;
            });

            if (yaExiste) {
                errorHora.textContent = "⚠️ Esta hora ya se encuentra agendada en el sistema.";
                errorHora.style.display = "block";
                displayHora.style.borderColor = "#e53e3e";
                return;
            } else {
                errorHora.style.display = "none";
                displayHora.style.borderColor = "#f8bbd0";
            }

            const btnSubmit = formAgregar.querySelector('button[type="submit"]');
            
            try {
                enviandoHorario = true;
                if (btnSubmit) btnSubmit.disabled = true;

                const res = await fetch('/api/horarios', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ fecha, hora, disponible: true })
                });

                if (res.ok) {
                    formAgregar.reset();
                    errorHora.style.display = "none";
                    inputFecha.setAttribute("min", hoySubmit);
                    await cargarHorarios();
                }
            } catch (error) {
                console.error("Error al agregar horario:", error);
            } finally {
                enviandoHorario = false;
                if (btnSubmit) btnSubmit.disabled = false;
            }
        });
    }

    cargarHorarios();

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
});