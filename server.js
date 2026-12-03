const express = require('express');
const path = require('path');
const mysql = require('mysql2');
const cors = require('cors');
require('dotenv').config();

const app = express();
const PORT = process.env.PORT || 3000;

app.use(cors());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

app.use((req, res, next) => {
    const blocked = ['server.js', 'package.json', 'package-lock.json', '.env'];
    if (blocked.includes(path.basename(req.path))) {
        return res.status(404).json({ error: 'Not found' });
    }
    next();
});

const publicPath = path.join(__dirname, 'public');
app.use(express.static(publicPath));

let db;

try {
    const dbHost = process.env.DB_HOST || 'gateway01.us-east-1.prod.aws.tidbcloud.com';
    const isLocalhost = dbHost === 'localhost' || dbHost === '127.0.0.1';

    const dbConfig = {
        host: dbHost,
        user: process.env.DB_USER || '4MKf1YJWuT8pqd2.root',
        password: process.env.DB_PASSWORD ?? 'GDr6T7Rl46kwiIXj',
        database: process.env.DB_NAME || 'lin',
        port: parseInt(process.env.DB_PORT) || 4000,
        ...(isLocalhost ? {} : { ssl: { rejectUnauthorized: false } }),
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

const sendHtml = (filename) => (req, res) => {
    res.sendFile(path.join(publicPath, filename));
};

app.get('/', sendHtml('bienvenido.html'));
app.get('/bienvenido.html', sendHtml('bienvenido.html'));
app.get('/catalogo.html', sendHtml('catalogo.html'));
app.get('/cuenta.html', sendHtml('cuenta.html'));
app.get('/horarios.html', sendHtml('horarios.html'));
app.get('/clientes.html', sendHtml('clientes.html'));
app.get('/pagos.html', sendHtml('pagos.html'));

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
        FROM clientes
        WHERE estado_pago = 'Pendiente'
    `;

    const queryClientesRecientes = `
        SELECT c.id, c.nombre, MAX(s.nombre) AS servicio, c.monto_total, c.estado_pago, MAX(h.fecha) AS fecha, MAX(h.hora) AS hora 
        FROM clientes c
        LEFT JOIN servicios s ON c.servicio_id = s.id
        LEFT JOIN horarios h ON c.horario_id = h.id
        WHERE TIMESTAMP(h.fecha, h.hora) < NOW()
        GROUP BY c.id, c.nombre, c.monto_total, c.estado_pago
        ORDER BY fecha DESC, hora DESC, c.id DESC
        LIMIT 4
    `;

    const queryProximasCitas = `
        SELECT c.id, c.nombre, MAX(s.nombre) AS servicio, MAX(h.fecha) AS fecha, MAX(h.hora) AS hora, c.estado_pago
        FROM clientes c
        LEFT JOIN servicios s ON c.servicio_id = s.id
        LEFT JOIN horarios h ON c.horario_id = h.id
        WHERE TIMESTAMP(h.fecha, h.hora) >= NOW()
        GROUP BY c.id, c.nombre, c.estado_pago
        ORDER BY fecha ASC, hora ASC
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

app.get('/api/clientes', (req, res) => {
    const consulta = `
        SELECT 
            c.id,
            MAX(c.nombre) AS nombre,
            MAX(c.telefono) AS telefono,
            MAX(c.cedula) AS cedula,
            MAX(c.tipo_cita) AS tipo_cita,
            MAX(c.servicio_id) AS servicio_id,
            MAX(c.horario_id) AS horario_id,
            MAX(c.monto_total) AS monto_total,
            MAX(c.monto_pagado) AS monto_pagado,
            MAX(c.estado_pago) AS estado_pago,
            MAX(c.nota) AS nota,
            MAX(s.nombre) AS nombre_servicio, 
            MAX(h.fecha) AS fecha_cita, 
            MAX(h.hora) AS hora 
        FROM clientes c
        LEFT JOIN servicios s ON c.servicio_id = s.id
        LEFT JOIN horarios h ON c.horario_id = h.id
        GROUP BY c.id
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
    const {
        nombre,
        telefono,
        cedula,
        tipo_cita,
        servicio_id,
        horario_id,
        monto_total,
        monto_pagado,
        estado_pago,
        nota
    } = req.body;

    const servicioIdLimpio = servicio_id ? Number(servicio_id) : null;
    const horarioIdLimpio = horario_id ? Number(horario_id) : null;

    const consulta = `
        INSERT INTO clientes (nombre, telefono, cedula, tipo_cita, servicio_id, horario_id, monto_total, monto_pagado, estado_pago, nota) 
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `;

    db.query(
        consulta,
        [
            nombre,
            telefono,
            cedula,
            tipo_cita,
            servicioIdLimpio,
            horarioIdLimpio,
            monto_total,
            monto_pagado,
            estado_pago,
            nota || null
        ],
        (error, resultado) => {
            if (error) {
                console.error("Error al registrar cliente:", error);
                return res.status(500).json({ error: "Error al registrar el cliente" });
            }

            if (horarioIdLimpio) {
                db.query(
                    'UPDATE horarios SET disponible = 0 WHERE id = ?',
                    [horarioIdLimpio],
                    (errUp) => {
                        if (errUp) {
                            console.error("Error al marcar horario como ocupado:", errUp);
                        }
                        return res.json({ mensaje: "Cliente registrado con éxito", id: resultado.insertId });
                    }
                );
            } else {
                return res.json({ mensaje: "Cliente registrado con éxito", id: resultado.insertId });
            }
        }
    );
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

app.get('/api/pagos', (req, res) => {
    const consulta = `
        SELECT 
            c.id, 
            MAX(c.nombre) AS nombre, 
            MAX(c.monto_total) AS monto_total, 
            MAX(c.monto_pagado) AS monto_pagado, 
            MAX(c.estado_pago) AS estado_pago, 
            MAX(s.nombre) AS nombre_servicio, 
            DATE_FORMAT(MAX(h.fecha), '%d/%m/%Y') AS fecha_formateada
        FROM clientes c
        LEFT JOIN servicios s ON c.servicio_id = s.id
        LEFT JOIN horarios h ON c.horario_id = h.id
        GROUP BY c.id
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

app.post('/api/citas/agendar', async (req, res) => {
    const { nombre, telefono, cedula, servicio_id, fecha, hora } = req.body;
    
    const horaCorta = hora ? hora.substring(0, 5) : "";
    const fechaLimpia = fecha ? fecha.split('T')[0] : "";

    const queryHorario = 'SELECT id, disponible FROM horarios WHERE DATE(fecha) = ? AND TIME_FORMAT(hora, "%H:%i") = ? AND disponible = 1 LIMIT 1';
    
    db.query(queryHorario, [fechaLimpia, horaCorta], (err, resultadosHorario) => {
        if (err) {
            console.error("Error al buscar horario:", err);
            return res.status(500).json({ error: "Error al consultar horarios disponibles" });
        }

        if (resultadosHorario.length === 0) {
            return res.status(400).json({ error: "Lo sentimos, este horario ya no está disponible." });
        }

        const horarioId = resultadosHorario[0].id;

        const queryVerificar = `SELECT id FROM clientes WHERE telefono = ? AND horario_id = ?`;
        db.query(queryVerificar, [telefono, horarioId], (errVer, results) => {
            if (errVer) {
                console.error("Error al verificar cita duplicada:", errVer);
                return res.status(500).json({ error: "Error al verificar la cita" });
            }

            if (results.length > 0) {
                return res.status(400).json({ error: "Este cliente ya tiene una cita registrada para este horario." });
            }

            const queryCliente = `
                INSERT INTO clientes (nombre, telefono, cedula, tipo_cita, servicio_id, horario_id, monto_total, monto_pagado, estado_pago) 
                VALUES (?, ?, ?, 'Con cita', ?, ?, (SELECT precio FROM servicios WHERE id = ? LIMIT 1), 0.00, 'Pendiente')
            `;
            db.query(
                queryCliente,
                [nombre, telefono, cedula || 'No aplica', servicio_id, horarioId, servicio_id],
                (errCli, resultadoCli) => {
                    if (errCli) {
                        console.error("Error al registrar cliente:", errCli);
                        return res.status(500).json({ error: "Error al guardar el cliente" });
                    }

                    const actualizarHorario = 'UPDATE horarios SET disponible = 0 WHERE id = ?';
                    db.query(actualizarHorario, [horarioId], async (errUp) => {
                        if (errUp) {
                            console.error("Error al actualizar disponibilidad de horario:", errUp);
                        }
                        await enviarNotificacionNuevaCita(nombre, fechaLimpia, horaCorta);
                        return res.json({ mensaje: "¡Cita agendada con éxito!", id: resultadoCli.insertId });
                    });
                }
            );
        });
    });
});

app.get("/api/push/public-key", (req, res) => {
    res.json({ publicKey: process.env.VAPID_PUBLIC_KEY || "" });
});

app.post("/api/push/suscribir", (req, res) => {
    const { endpoint, keys } = req.body || {};
    if (!endpoint || !keys?.p256dh || !keys?.auth) {
        return res.status(400).json({ error: "Suscripción push incompleta" });
    }

    const sql = `
        INSERT INTO suscripciones_push (endpoint, p256dh, auth)
        VALUES (?, ?, ?)
        ON DUPLICATE KEY UPDATE p256dh = VALUES(p256dh), auth = VALUES(auth)
    `;

    db.query(sql, [endpoint, keys.p256dh, keys.auth], (err) => {
        if (err) {
            console.error("Error al guardar suscripción push:", err);
            return res.status(500).json({ error: "Error al guardar suscripción" });
        }
        res.json({ ok: true, mensaje: "Notificaciones activadas en este dispositivo" });
    });
});

// Obtener historial y contador de no leídas
app.get('/api/notificaciones', (req, res) => {
    const sqlLista = `
        SELECT id, titulo, mensaje, url, leida, creada_en
        FROM notificaciones_push
        ORDER BY id DESC
        LIMIT 15
    `;
    const sqlConteo = `
        SELECT COUNT(*) AS sinLeer
        FROM notificaciones_push
        WHERE leida = 0
    `;

    db.query(sqlLista, (err, filas) => {
        if (err) {
            console.error("Error al consultar notificaciones:", err);
            return res.status(500).json({ error: "Error al obtener notificaciones" });
        }

        db.query(sqlConteo, (err2, conteoRes) => {
            if (err2) {
                console.error("Error al contar notificaciones:", err2);
                return res.status(500).json({ error: "Error al contar notificaciones" });
            }

            res.json({
                sinLeer: Number(conteoRes[0]?.sinLeer || 0),
                notificaciones: filas
            });
        });
    });
});

// Marcar todas como leídas al abrir la campana
app.post('/api/notificaciones/marcar-leidas', (req, res) => {
    db.query("UPDATE notificaciones_push SET leida = 1 WHERE leida = 0", (err) => {
        if (err) {
            console.error("Error al marcar notificaciones como leídas:", err);
            return res.status(500).json({ error: "Error al actualizar notificaciones" });
        }
        res.json({ ok: true, sinLeer: 0 });
    });
});

let webpushClient = null;
let vapidConfigurado = false;

async function obtenerWebPush() {
    if (!process.env.VAPID_PUBLIC_KEY || !process.env.VAPID_PRIVATE_KEY) {
        return null;
    }

    if (!webpushClient) {
        const mod = await import('web-push');
        webpushClient = mod.default || mod;
    }

    if (!vapidConfigurado) {
        webpushClient.setVapidDetails(
            process.env.VAPID_SUBJECT || 'mailto:morenodiosimar@gmail.com',
            process.env.VAPID_PUBLIC_KEY,
            process.env.VAPID_PRIVATE_KEY
        );
        vapidConfigurado = true;
    }

    return webpushClient;
}

function enviarNotificacionNuevaCita(nombreCliente, fecha, horaCorta) {
    const titulo = "Glowy Girls — Nueva clienta 💅";
    const cuerpo = `${nombreCliente} agendó para ${fecha} a las ${horaCorta}`;
    const destino = "/clientes.html";

    // Guardar en historial de la base de datos y mantener solo las últimas 30
    db.query(
        "INSERT INTO notificaciones_push (titulo, mensaje, url, leida) VALUES (?, ?, ?, 0)",
        [titulo, cuerpo, destino],
        (errIns) => {
            if (errIns) {
                console.error("Error guardando notificación en BD:", errIns);
                return;
            }

            db.query(
                `DELETE FROM notificaciones_push
                 WHERE id NOT IN (
                     SELECT id FROM (
                         SELECT id FROM notificaciones_push ORDER BY id DESC LIMIT 30
                     ) AS ultimas
                 )`,
                (errClean) => {
                    if (errClean) {
                        console.error("Error limpiando notificaciones antiguas:", errClean);
                    }
                }
            );
        }
    );

    return obtenerWebPush()
        .then((wp) => {
            if (!wp) return;

            const payload = JSON.stringify({
                title: titulo,
                body: cuerpo,
                url: destino
            });

            return new Promise((resolve) => {
                db.query("SELECT id, endpoint, p256dh, auth FROM suscripciones_push", (err, filas) => {
                    if (err || !Array.isArray(filas) || filas.length === 0) {
                        return resolve();
                    }

                    const envios = filas.map((sub) => {
                        const pushConfig = {
                            endpoint: sub.endpoint,
                            keys: {
                                p256dh: sub.p256dh,
                                auth: sub.auth
                            }
                        };

                        return wp.sendNotification(pushConfig, payload).catch((error) => {
                            if (error.statusCode === 410 || error.statusCode === 404) {
                                db.query("DELETE FROM suscripciones_push WHERE id = ?", [sub.id], () => {});
                            } else {
                                console.error("Error enviando push:", error.message);
                            }
                        });
                    });

                    Promise.allSettled(envios).then(() => resolve());
                });
            });
        })
        .catch((err) => {
            console.error("Error cargando web-push:", err.message);
        });
}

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

if (require.main === module) {
    app.listen(PORT, () => {
        console.log(`🚀 Servidor corriendo en http://localhost:${PORT}`);
    });
}

module.exports = app;