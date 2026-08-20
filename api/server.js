const express = require('express');
const path = require('path');
const mysql = require('mysql2'); 
const app = express();
const PORT = process.env.PORT || 3000;
const cors = require('cors');

// ==========================================
// 1. CONFIGURACIÓN DE MIDDLEWARES (PRIMERO)
// ==========================================
app.use(cors());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));



// Bloquear archivos sensibles para que no se descarguen desde el navegador
app.use((req, res, next) => {
    const blocked = ['server.js', 'package.json', 'package-lock.json'];
    if (blocked.includes(path.basename(req.path))) {
        return res.status(404).json({ error: 'Not found' });
    }
    next();
});

// Servir archivos estáticos (CSS, JS, imágenes) desde la raíz del proyecto
app.use(express.static(path.join(process.cwd(), './')));// ==========================================
// 2. CONFIGURACIÓN DE LA BASE DE DATOS
// ==========================================
let db;

try {
    const dbConfig = {
        host: process.env.DB_HOST || 'gateway01.us-east-1.prod.aws.tidbcloud.com', 
        user: process.env.DB_USER || '4MKf1YJWuT8pqd2.root',
        password: process.env.DB_PASSWORD || 'GDr6T7Rl46kwiIXj',
        database: process.env.DB_NAME || 'lin',
        port: parseInt(process.env.DB_PORT) || 4000,
        ssl: { rejectUnauthorized: false }, 
        waitForConnections: true,
        connectionLimit: 10
    };

    db = mysql.createPool(dbConfig);
    console.log('✅ Pool de conexión creado exitosamente');

} catch (error) {
    console.error('❌ Error al configurar el pool:', error.message);
}

db.getConnection((err, connection) => {
    if (err) {
        console.error('❌ Error al conectar a MySQL:', err.message);
        console.error('Detalles:', err);
    } else {
        console.log('✅ Conectado a MySQL (Pool activo)');
        connection.release();
    }
});

db.on('error', (err) => {
    console.error('❌ Error en el pool de MySQL:', err.message);
    if (err.code === 'PROTOCOL_CONNECTION_LOST') {
        console.error('⚠️ Conexión perdida. El pool intentará reconectar automáticamente.');
    }
});

// ==========================================
// 3. RUTA RAÍZ
// ==========================================
app.get('/', (req, res) => {
    res.sendFile(path.join(__dirname, './bienvenido.html'));
});

app.listen(PORT, () => {
    console.log(`Servidor corriendo en puerto ${PORT}`);
});
// ==========================================
// 4. API ENDPOINTS: DASHBOARD
// ==========================================
app.get('/api/dashboard', (req, res) => {
    const queryStats = `
        SELECT 
            COALESCE(SUM(monto_total), 0) AS ingresosTotales,
            COALESCE(SUM(monto_total - monto_pagado), 0) AS pagosPendientes,
            COUNT(*) AS totalClientes,
            SUM(CASE WHEN tipo_cita = 'Directa' THEN 1 ELSE 0 END) AS clientesDirectos,
            SUM(CASE WHEN tipo_cita != 'Directa' THEN 1 ELSE 0 END) AS citaPrevia
        FROM clientes
    `;

    const queryCitasPendientes = `
        SELECT COUNT(*) AS citasPendientes 
        FROM clientes c
        LEFT JOIN horarios h ON c.horario_id = h.id
        WHERE c.estado_pago = 'Pendiente'
    `;

    const queryClientesRecientes = `
        SELECT c.nombre, s.nombre AS servicio, c.monto_total, c.estado_pago, h.fecha, h.hora 
        FROM clientes c
        LEFT JOIN servicios s ON c.servicio_id = s.id
        LEFT JOIN horarios h ON c.horario_id = h.id
        WHERE TIMESTAMP(h.fecha, h.hora) < NOW()
        ORDER BY h.fecha DESC, h.hora DESC, c.id DESC
        LIMIT 4
    `;

    const queryProximasCitas = `
        SELECT c.nombre, s.nombre AS servicio, h.fecha, h.hora, c.estado_pago
        FROM clientes c
        LEFT JOIN servicios s ON c.servicio_id = s.id
        LEFT JOIN horarios h ON c.horario_id = h.id
        WHERE TIMESTAMP(h.fecha, h.hora) >= NOW()
        ORDER BY h.fecha ASC, h.hora ASC
        LIMIT 3
    `;

    db.query(queryStats, (err, statsRes) => {
        if (err) {
            console.error("Error en stats dashboard:", err);
            return res.status(500).json({ error: "Error al consultar la base de datos" });
        }

        db.query(queryCitasPendientes, (err2, citasPendRes) => {
            if (err2) {
                console.error("Error en citas pendientes:", err2);
                return res.status(500).json({ error: "Error al consultar la base de datos" });
            }

            db.query(queryClientesRecientes, (err3, clientesRecRes) => {
                if (err3) {
                    console.error("Error en clientes recientes:", err3);
                    return res.status(500).json({ error: "Error al consultar la base de datos" });
                }

                db.query(queryProximasCitas, (err4, proximasCitasRes) => {
                    if (err4) {
                        console.error("Error en próximas citas:", err4);
                        return res.status(500).json({ error: "Error al consultar la base de datos" });
                    }

                    const stats = statsRes[0];

                    const clientesRecientesFormatted = clientesRecRes.map(cli => {
                        let claseEstado = "pendiente";
                        if (cli.estado_pago === "Pagado") claseEstado = "pagado";
                        if (cli.estado_pago === "Parcial") claseEstado = "parcial";

                        return {
                            nombre: cli.nombre,
                            servicio: cli.servicio || "Servicio General",
                            monto: `$${Number(cli.monto_total || 0).toFixed(2)}`,
                            estado: cli.estado_pago,
                            claseEstado: claseEstado,
                            inicial: cli.nombre ? cli.nombre.charAt(0).toUpperCase() : "C"
                        };
                    });

                    const proximasCitasFormatted = proximasCitasRes.map(cita => {
                        const fechaFormateada = cita.fecha ? new Date(cita.fecha).toLocaleDateString('es-ES', { day: 'numeric', month: 'short' }) : 'Pronto';
                        
                        let horaFormateada = '';
                        if (cita.hora) {
                            const partesHora = cita.hora.substring(0, 5).split(':');
                            let h = parseInt(partesHora[0]);
                            const m = partesHora[1];
                            const ampm = h >= 12 ? 'p. m.' : 'a. m.';
                            h = h % 12;
                            h = h ? h : 12;
                            const hStr = h < 10 ? '0' + h : h;
                            horaFormateada = `${hStr}:${m} ${ampm}`;
                        }

                        let textoEstado = '⏳ Pendiente';
                        let claseBadge = 'pendiente';
                        if (cita.estado_pago === 'Pagado') {
                            textoEstado = '✓ Pagado';
                            claseBadge = 'confirmada';
                        } else if (cita.estado_pago === 'Parcial') {
                            textoEstado = '🔸 Parcial';
                            claseBadge = 'parcial';
                        }

                        return {
                            nombre: cita.nombre,
                            servicio: cita.servicio || "Cita de Belleza",
                            fechaHora: `📅 ${fechaFormateada} · ⏰ ${horaFormateada}`,
                            estado: textoEstado,
                            claseEstado: claseBadge
                        };
                    });

                    res.json({
                        ingresosTotales: `$${Number(stats.ingresosTotales).toFixed(2)}`,
                        pagosPendientes: `$${Number(stats.pagosPendientes).toFixed(2)}`,
                        totalClientes: stats.totalClientes,
                        citasPendientes: citasPendRes[0].citasPendientes,
                        clientesDirectos: stats.clientesDirectos,
                        citaPrevia: stats.citaPrevia,
                        clientesRecientes: clientesRecientesFormatted,
                        proximasCitas: proximasCitasFormatted
                    });
                });
            });
        });
    });
});

// ==========================================
// API ENDPOINTS: SERVICIOS (CRUD Completo)
// ==========================================
app.get('/api/servicios', (req, res) => {
    const categoria = req.query.categoria; 
    let consulta = 'SELECT * FROM servicios';
    let parametros = [];

    if (categoria) {
        consulta += ' WHERE categoria = ?';
        parametros.push(categoria);
    }
    
    consulta += ' ORDER BY nombre ASC';

    db.query(consulta, parametros, (error, resultados) => {
        if (error) {
            console.error("Error al obtener servicios:", error);
            return res.status(500).json({ error: "Error al consultar la base de datos" });
        }
        res.json(resultados);
    });
});

app.post('/api/servicios', (req, res) => {
    const { nombre, descripcion, precio, duracion_minutos, icono, categoria, es_popular } = req.body;
    const query = `INSERT INTO servicios (nombre, descripcion, precio, duracion_minutos, icono, categoria, es_popular) VALUES (?, ?, ?, ?, ?, ?, ?)`;
    
    db.query(query, [nombre, descripcion, precio, duracion_minutos, icono, categoria, es_popular], (err, resultado) => {
        if (err) {
            console.error("Error al crear servicio:", err);
            return res.status(500).json({ error: "Error al guardar en la base de datos" });
        }
        res.json({ message: "Servicio creado exitosamente", id: resultado.insertId });
    });
});

app.put('/api/servicios/:id', (req, res) => {
    const { id } = req.params;
    const { nombre, descripcion, precio, duracion_minutos, icono, categoria, es_popular } = req.body;
    const query = `UPDATE servicios SET nombre = ?, descripcion = ?, precio = ?, duracion_minutos = ?, icono = ?, categoria = ?, es_popular = ? WHERE id = ?`;
    
    db.query(query, [nombre, descripcion, precio, duracion_minutos, icono, categoria, es_popular, id], (err, resultado) => {
        if (err) {
            console.error("Error al actualizar servicio:", err);
            return res.status(500).json({ error: "Error al actualizar en la base de datos" });
        }
        res.json({ message: "Servicio actualizado correctamente" });
    });
});

app.delete('/api/servicios/:id', (req, res) => {
    const { id } = req.params;
    const query = 'DELETE FROM servicios WHERE id = ?';
    
    db.query(query, [id], (err, resultado) => {
        if (err) {
            console.error("Error al eliminar servicio:", err);
            return res.status(500).json({ error: "Error al eliminar de la base de datos" });
        }
        res.json({ message: "Servicio eliminado correctamente" });
    });
});

// ==========================================
// API ENDPOINTS: HORARIOS
// ==========================================
app.get('/api/horarios', (req, res) => {
    const consulta = `
        SELECT id, fecha, DATE_FORMAT(fecha, '%d/%m/%Y') AS fecha_formateada, hora, disponible 
        FROM horarios 
        ORDER BY fecha ASC, hora ASC
    `;
    db.query(consulta, (error, resultados) => {
        if (error) {
            console.error("Error al obtener horarios:", error);
            return res.status(500).json({ error: "Error al consultar la base de datos" });
        }
        res.json(resultados);
    });
});

app.post('/api/horarios', (req, res) => {
    const { fecha, hora, disponible } = req.body;
    const consulta = 'INSERT INTO horarios (fecha, hora, disponible) VALUES (?, ?, ?)';
    
    db.query(consulta, [fecha, hora, disponible ? 1 : 0], (error, resultado) => {
        if (error) {
            console.error("Error al guardar horario:", error);
            return res.status(500).json({ error: "Error al guardar en la base de datos" });
        }
        res.json({ mensaje: "Horario guardado con éxito", id: resultado.insertId });
    });
});

app.delete('/api/horarios/:id', (req, res) => {
    const { id } = req.params;
    const consulta = 'DELETE FROM horarios WHERE id = ?';
    
    db.query(consulta, [id], (error, resultado) => {
        if (error) {
            console.error("Error al eliminar horario:", error);
            return res.status(500).json({ error: "Error al eliminar de la base de datos" });
        }
        res.json({ mensaje: "Horario eliminado con éxito" });
    });
});

// ==========================================
// API ENDPOINTS: CLIENTES
// ==========================================
app.get('/api/clientes', (req, res) => {
    const consulta = `
        SELECT c.*, s.nombre AS nombre_servicio, h.fecha AS fecha_cita, h.hora AS hora 
        FROM clientes c
        LEFT JOIN servicios s ON c.servicio_id = s.id
        LEFT JOIN horarios h ON c.horario_id = h.id
        ORDER BY c.id DESC
    `;
    db.query(consulta, (error, resultados) => {
        if (error) {
            console.error("Error al obtener clientes:", error);
            return res.status(500).json({ error: "Error al consultar la base de datos" });
        }
        res.json(resultados);
    });
});

app.post('/api/clientes', (req, res) => {
    const { nombre, telefono, cedula, tipo_cita, servicio_id, horario_id, monto_total, monto_pagado, estado_pago, nota } = req.body;
    const consulta = `
        INSERT INTO clientes (nombre, telefono, cedula, tipo_cita, servicio_id, horario_id, monto_total, monto_pagado, estado_pago, nota) 
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `;
    
    db.query(consulta, [nombre, telefono, cedula, tipo_cita, servicio_id, horario_id, monto_total, monto_pagado, estado_pago, nota], (error, resultado) => {
        if (error) {
            console.error("Error al registrar cliente:", error);
            return res.status(500).json({ error: "Error al registrar el cliente" });
        }
        res.json({ mensaje: "Cliente registrado con éxito", id: resultado.insertId });
    });
});

app.delete('/api/clientes/:id', (req, res) => {
    const { id } = req.params;
    db.query("DELETE FROM clientes WHERE id = ?", [id], (error, resultado) => {
        if (error) {
            console.error("Error al eliminar cliente:", error);
            return res.status(500).json({ error: "Error al eliminar" });
        }
        res.json({ mensaje: "Cliente eliminado correctamente" });
    });
});

// ==========================================
// API ENDPOINTS: PAGOS / FINANZAS
// ==========================================
app.get('/api/pagos', (req, res) => {
    const consulta = `
        SELECT c.id, c.nombre, c.monto_total, c.monto_pagado, c.estado_pago, 
               s.nombre AS nombre_servicio, 
               DATE_FORMAT(h.fecha, '%d/%m/%Y') AS fecha_formateada
        FROM clientes c
        LEFT JOIN servicios s ON c.servicio_id = s.id
        LEFT JOIN horarios h ON c.horario_id = h.id
        ORDER BY c.id DESC
    `;
    db.query(consulta, (error, resultados) => {
        if (error) {
            console.error("Error al obtener pagos:", error);
            return res.status(500).json({ error: "Error al consultar la base de datos" });
        }

        let facturadoTotal = 0;
        let cobradoTotal = 0;

        resultados.forEach(item => {
            facturadoTotal += parseFloat(item.monto_total || 0);
            cobradoTotal += parseFloat(item.monto_pagado || 0);
        });

        let porCobrar = facturadoTotal - cobradoTotal;

        res.json({
            totales: {
                totalFacturado: facturadoTotal.toFixed(2),
                totalCobrado: cobradoTotal.toFixed(2),
                porCobrar: porCobrar.toFixed(2)
            },
            pagos: resultados
        });
    });
});

app.put('/api/pagos/:id', (req, res) => {
    const { id } = req.params;
    const { monto_pagado, estado_pago } = req.body;

    const consulta = `UPDATE clientes SET monto_pagado = ?, estado_pago = ? WHERE id = ?`;
    db.query(consulta, [monto_pagado, estado_pago, id], (error, resultado) => {
        if (error) {
            console.error("Error al actualizar pago:", error);
            return res.status(500).json({ error: "Error al actualizar el pago" });
        }
        res.json({ mensaje: "Pago actualizado con éxito" });
    });
});

// ==========================================
// API ENDPOINT: REGISTRAR CITA / CLIENTE NUEVO
// ==========================================
app.post('/api/citas/agendar', (req, res) => {
    const { nombre, telefono, servicio_id, fecha, hora } = req.body;

    const horaCorta = hora ? hora.substring(0, 5) : "";
    const fechaLimpia = fecha ? fecha.split('T')[0] : "";

    const queryHorario = 'SELECT id, disponible FROM horarios WHERE DATE(fecha) = ? AND TIME_FORMAT(hora, "%H:%i") = ?';
    db.query(queryHorario, [fechaLimpia, horaCorta], (err, resultadosHorario) => {
        if (err) {
            console.error("Error al buscar horario:", err);
            return res.status(500).json({ error: "Error en el servidor" });
        }

        const registrarClienteConHorario = (hId) => {
            const queryCliente = `
                INSERT INTO clientes (nombre, telefono, tipo_cita, servicio_id, horario_id, monto_total, monto_pagado, estado_pago) 
                VALUES (?, ?, 'Con cita', ?, ?, (SELECT precio FROM servicios WHERE id = ?), 0.00, 'Pendiente')
            `;
            db.query(queryCliente, [nombre, telefono, servicio_id, hId, servicio_id], (errCli, resultadoCli) => {
                if (errCli) {
                    console.error("Error al registrar cliente:", errCli);
                    return res.status(500).json({ error: "Error al guardar el cliente" });
                }

                const actualizarHorario = 'UPDATE horarios SET disponible = 0 WHERE id = ?';
                db.query(actualizarHorario, [hId], (errUp) => {
                    if (errUp) {
                        console.error("Error al actualizar disponibilidad de horario:", errUp);
                    }
                    res.json({ mensaje: "¡Cita agendada con éxito!", id: resultadoCli.insertId });
                });
            });
        };

        if (resultadosHorario.length > 0) {
            const horarioId = resultadosHorario[0].id;
            registrarClienteConHorario(horarioId);
        } else {
            const insertarHorario = 'INSERT INTO horarios (fecha, hora, disponible) VALUES (?, ?, 0)';
            db.query(insertarHorario, [fechaLimpia, horaCorta], (errIns, resIns) => {
                if (errIns) {
                    console.error("Error al crear horario:", errIns);
                    return res.status(500).json({ error: "Error al registrar la fecha y hora" });
                }
                registrarClienteConHorario(resIns.insertId);
            });
        }
    });
});

// ==========================================
// ENDPOINT: VALIDAR INICIO DE SESIÓN
// ==========================================
app.post('/api/login', (req, res) => {
    const { usuario, password } = req.body;

    const USUARIO_VALIDO = "31221225";
    const PASSWORD_VALIDO = "Lin12**";

    if (usuario === USUARIO_VALIDO && password === PASSWORD_VALIDO) {
        res.json({ exito: true, mensaje: "Bienvenida", redirect: "/cuenta.html" });
    } else {
        res.status(401).json({ exito: false, error: "Usuario o contraseña incorrectos" });
    }
});

app.use((err, req, res, next) => {
    console.error('❌ Error no manejado:', err.message, err.stack);
    if (!res.headersSent) {
        return res.status(500).json({ error: 'Error interno del servidor.' });
    }
});
/*
app.listen(PORT, () => {
    console.log(`🚀 Servidor corriendo en http://localhost:${PORT}`);
});*/

// Exportar la aplicación para Vercel
module.exports = app;
