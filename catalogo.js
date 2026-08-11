// Variable global para almacenar temporalmente el ID que se va a eliminar
let idServicioAEliminar = null;
let listaServiciosActuales = [];

document.addEventListener("DOMContentLoaded", () => {
    // Control del menú lateral
    const btnMenu = document.getElementById("btn-menu");
    const menuOverlay = document.getElementById("menu-overlay");
    const btnCerrarSesion = document.getElementById("btn-cerrar-sesion");
    // --- VALIDACIONES EN TIEMPO REAL ---
    const inputPrecio = document.getElementById("precio-servicio");
    const errorPrecio = document.getElementById("error-precio");
    const inputDuracion = document.getElementById("duracion-servicio");
    const errorDuracion = document.getElementById("error-duracion");
    const btnGuardar = document.getElementById("btn-guardar");

    // Validar Precio: Solo números y un punto decimal
    inputPrecio.addEventListener("input", (e) => {
        let valorOriginal = e.target.value;
        // Remover cualquier letra o caracteres no permitidos
        let valorLimpio = valorOriginal.replace(/[^0-9.]/g, '');
        
        // Evitar múltiples puntos decimales
        const partes = valorLimpio.split('.');
        if (partes.length > 2) {
            valorLimpio = partes[0] + '.' + partes.slice(1).join('');
        }

        if (valorOriginal !== valorLimpio) {
            errorPrecio.textContent = "⚠️ No se permiten letras en el precio.";
            errorPrecio.style.display = "block";
            inputPrecio.style.borderColor = "#e53e3e";
        } else if (valorLimpio === "") {
            errorPrecio.textContent = "⚠️ Este campo es obligatorio.";
            errorPrecio.style.display = "block";
            inputPrecio.style.borderColor = "#e53e3e";
        } else {
            errorPrecio.style.display = "none";
            inputPrecio.style.borderColor = "#f8bbd0";
        }
        e.target.value = valorLimpio;
    });

    // Validar Duración: Solo números enteros (minutos)
    inputDuracion.addEventListener("input", (e) => {
        let valorOriginal = e.target.value;
        // Remover estrictamente cualquier letra o símbolo que no sea número
        let valorLimpio = valorOriginal.replace(/[^0-9]/g, '');

        if (valorOriginal !== valorLimpio) {
            errorDuracion.textContent = "⚠️ La duración solo debe contener números (ej. 60).";
            errorDuracion.style.display = "block";
            inputDuracion.style.borderColor = "#e53e3e";
        } else if (valorLimpio === "") {
            errorDuracion.textContent = "⚠️ Este campo es obligatorio.";
            errorDuracion.style.display = "block";
            inputDuracion.style.borderColor = "#e53e3e";
        } else {
            errorDuracion.style.display = "none";
            inputDuracion.style.borderColor = "#f8bbd0";
        }
        e.target.value = valorLimpio;
    });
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

    // Pestañas (Manos / Pies)
    const pestanas = document.querySelectorAll(".pestana");
    pestanas.forEach(pestana => {
        pestana.addEventListener("click", () => {
            pestanas.forEach(p => p.classList.remove("active"));
            pestana.classList.add("active");
            
            const categoriaSeleccionada = pestana.getAttribute("data-categoria");
            cargarServiciosDesdeBD(categoriaSeleccionada);
        });
    });

    // --- LÓGICA DEL FORMULARIO NUEVO / EDITAR ---
    const btnNuevoServicio = document.getElementById("btn-nuevo-servicio");
    const contenedorFormulario = document.getElementById("contenedor-formulario");
    const btnCancelar = document.getElementById("btn-cancelar");
    const formServicio = document.getElementById("form-servicio");

    btnNuevoServicio.addEventListener("click", () => {
        // Limpiar formulario para modo Nuevo
        document.getElementById("servicio-id").value = "";
        document.getElementById("form-titulo-texto").textContent = "Nuevo Servicio";
        document.getElementById("form-titulo-icono").textContent = "✨";
        formServicio.reset();
        document.getElementById("emoji-servicio").value = "💅";
        
        contenedorFormulario.classList.remove("oculto");
        contenedorFormulario.scrollIntoView({ behavior: 'smooth' });
    });

    btnCancelar.addEventListener("click", () => {
        contenedorFormulario.classList.add("oculto");
    });

    // Envío del formulario (Guardar en BD: Crear o Actualizar)
    formServicio.addEventListener("submit", async (e) => {
        e.preventDefault();

        const id = document.getElementById("servicio-id").value;
        const datosServicio = {
            nombre: document.getElementById("nombre-servicio").value,
            descripcion: document.getElementById("descripcion-servicio").value,
            precio: parseFloat(document.getElementById("precio-servicio").value),
            duracion_minutos: document.getElementById("duracion-servicio").value,
            icono: document.getElementById("emoji-servicio").value,
            categoria: document.getElementById("categoria-servicio").value,
            es_popular: document.getElementById("popular-servicio").checked ? 1 : 0
        };

        const metodo = id ? "PUT" : "POST";
        const url = id ? `/api/servicios/${id}` : "/api/servicios";

        try {
            const respuesta = await fetch(url, {
                method: metodo,
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify(datosServicio)
            });

            if (!respuesta.ok) throw new Error("Error al guardar en la base de datos.");

            contenedorFormulario.classList.add("oculto");
            // Recargar la categoría actual
            const categoriaActiva = document.querySelector(".pestana.active").getAttribute("data-categoria");
            cargarServiciosDesdeBD(categoriaActiva);
        } catch (error) {
            console.error("Error:", error);
            alert("Hubo un error al guardar el servicio en la base de datos.");
        }
    });

    // --- LÓGICA DEL MODAL DE ELIMINACIÓN ---
    const modalEliminar = document.getElementById("modal-eliminar");
    const btnNoEliminar = document.getElementById("btn-no-eliminar");
    const btnSiEliminar = document.getElementById("btn-si-eliminar");

    btnNoEliminar.addEventListener("click", () => {
        modalEliminar.classList.add("oculto");
        idServicioAEliminar = null;
    });

    btnSiEliminar.addEventListener("click", async () => {
        if (!idServicioAEliminar) return;

        try {
            const respuesta = await fetch(`/api/servicios/${idServicioAEliminar}`, {
                method: "DELETE"
            });

            if (!respuesta.ok) throw new Error("No se pudo eliminar el servicio.");

            modalEliminar.classList.add("oculto");
            idServicioAEliminar = null;

            // Recargar lista
            const categoriaActiva = document.querySelector(".pestana.active").getAttribute("data-categoria");
            cargarServiciosDesdeBD(categoriaActiva);
        } catch (error) {
            console.error("Error al eliminar:", error);
            alert("No se pudo eliminar el servicio de la base de datos.");
        }
    });

    // Carga inicial por defecto (Manos)
    cargarServiciosDesdeBD("Manos");

});

// Función que consulta los datos reales de la Base de Datos
async function cargarServiciosDesdeBD(categoria) {
    const contenedor = document.getElementById("lista-servicios");
    contenedor.innerHTML = "<p style='text-align:center; color:#880e4f; padding: 20px;'>Cargando servicios de la base de datos...</p>";

    try {
        const respuesta = await fetch(`/api/servicios?categoria=${categoria}`);
        if (!respuesta.ok) throw new Error("No se pudo conectar con el servidor.");

        listaServiciosActuales = await respuesta.json();

        contenedor.innerHTML = "";
        
        if (listaServiciosActuales.length === 0) {
            contenedor.innerHTML = "<p style='text-align:center; color:#7f8c8d; padding: 20px;'>No hay servicios registrados en esta categoría.</p>";
            return;
        }

        listaServiciosActuales.forEach(s => {
            const tarjeta = document.createElement("div");
            tarjeta.className = "tarjeta-servicio";
            
            const esPopular = s.es_popular == 1 || s.es_popular === true;

            tarjeta.innerHTML = `
                ${esPopular ? '<span class="etiqueta-popular">⭐ Popular</span>' : ''}
                <div class="servicio-info">
                    <h3>${s.icono || '💅'} ${s.nombre}</h3>
                    <p>${s.descripcion}</p>
                </div>
                <div class="servicio-footer">
                    <div class="servicio-precio">
                        $${Number(s.precio).toFixed(2)} <span>· ${s.duracion_minutos}</span>
                    </div>
                    <div class="acciones-servicio">
                        <button class="btn-accion editar" onclick="prepararEdicion(${s.id})">✏️</button>
                        <button class="btn-accion eliminar" onclick="abrirModalEliminar(${s.id})">🗑️</button>
                    </div>
                </div>
            `;
            contenedor.appendChild(tarjeta);
        });

    } catch (error) {
        console.error("Error al obtener la BD:", error);
        contenedor.innerHTML = `
            <div style='text-align:center; padding: 20px; color: #d81b60;'>
                <p>⚠️ No se pudo cargar la tabla de servicios.</p>
                <p style='font-size: 12px; color: #7f8c8d; margin-top: 5px;'>Verifica tu conexión con el servidor backend y MySQL.</p>
            </div>`;
    }
}

// Rellena el formulario con los datos existentes para editar
function prepararEdicion(id) {
    const servicio = listaServiciosActuales.find(s => s.id == id);
    if (!servicio) return;

    document.getElementById("servicio-id").value = servicio.id;
    document.getElementById("form-titulo-texto").textContent = "Editar Servicio";
    document.getElementById("form-titulo-icono").textContent = "✏️";

    document.getElementById("nombre-servicio").value = servicio.nombre;
    document.getElementById("descripcion-servicio").value = servicio.descripcion;
    document.getElementById("precio-servicio").value = servicio.precio;
    document.getElementById("duracion-servicio").value = servicio.duracion_minutos;
    document.getElementById("emoji-servicio").value = servicio.icono || '💅';
    document.getElementById("categoria-servicio").value = servicio.categoria || 'Manos';
    document.getElementById("popular-servicio").checked = (servicio.es_popular == 1 || servicio.es_popular === true);

    const contenedorFormulario = document.getElementById("contenedor-formulario");
    contenedorFormulario.classList.remove("oculto");
    contenedorFormulario.scrollIntoView({ behavior: 'smooth' });
}

// Muestra el panel bonito y decorado de eliminación
function abrirModalEliminar(id) {
    idServicioAEliminar = id;
    const modalEliminar = document.getElementById("modal-eliminar");
    modalEliminar.classList.remove("oculto");
}