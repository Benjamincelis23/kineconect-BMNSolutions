const ESTADO_ALERTA_CONFIG = {
    peligro: {
        bg: '#fee2e2',
        color: '#dc2626',
        border: '#f87171',
        dot: '#dc2626',
        etiqueta: 'Riesgo de Abandono',
        subtexto: (p) => `${p.dias_inactivo} días inactivo (${p.ultima_sesion})`,
    },
    advertencia: {
        bg: '#fef3c7',
        color: '#b45309',
        border: '#fcd34d',
        dot: '#f59e0b',
        etiqueta: 'Inactivo Reciente',
        subtexto: (p) => `${p.dias_inactivo} días (${p.ultima_sesion})`,
    },
    normal: {
        bg: '#dcfce7',
        color: '#15803d',
        border: '#86efac',
        dot: '#16a34a',
        etiqueta: 'Al Día',
        subtexto: (p) => `Última sesión: ${p.ultima_sesion}`,
    },
};

function toggleFormulario() {
    const sec = document.getElementById('seccion-registro');
    if (!sec) return;
    const oculto = sec.style.display === 'none' || sec.style.display === '';
    sec.style.display = oculto ? 'block' : 'none';
}

function renderSemaforoAbandono(paciente) {
    const cfg = ESTADO_ALERTA_CONFIG[paciente.estado_alerta] || ESTADO_ALERTA_CONFIG.normal;
    return `
        <div style="display: flex; flex-direction: column; gap: 4px;">
            <span style="background-color: ${cfg.bg}; color: ${cfg.color}; border: 1px solid ${cfg.border}; font-weight: 600; padding: 3px 8px; border-radius: 9999px; font-size: 0.75rem; display: inline-flex; align-items: center; gap: 4px; width: fit-content;">
                <span style="height: 8px; width: 8px; background-color: ${cfg.dot}; border-radius: 50%; display: inline-block;"></span>
                ${cfg.etiqueta}
            </span>
            <small style="color: #6b7280; font-size: 0.72rem;">${cfg.subtexto(paciente)}</small>
        </div>
    `;
}

async function cargarPacientes() {
    const loading = document.getElementById('loading-pacientes');
    const tabla = document.getElementById('tabla-pacientes');
    const tbody = document.getElementById('tbody-pacientes');
    const noData = document.getElementById('no-pacientes');
    const bannerAlerta = document.getElementById('banner-resumen-churn');

    if (loading) loading.style.display = 'block';
    if (tabla) tabla.style.display = 'none';
    if (noData) noData.style.display = 'none';

    try {
        const data = await api.getAlertasAbandono();
        const pacientes = data.pacientes || [];

        if (loading) loading.style.display = 'none';

        if (pacientes.length === 0) {
            if (noData) noData.style.display = 'block';
            if (bannerAlerta) bannerAlerta.style.display = 'none';
            return;
        }

        if (bannerAlerta) {
            const enRiesgo = Number(data.pacientes_en_riesgo || 0);
            bannerAlerta.style.display = enRiesgo > 0 ? 'block' : 'none';
            if (enRiesgo > 0) {
                bannerAlerta.innerHTML = `
                    <div style="background-color: #fef2f2; border-left: 4px solid #ef4444; padding: 12px 16px; margin-bottom: 16px; border-radius: 6px; display: flex; justify-content: space-between; align-items: center;">
                        <span style="color: #991b1b; font-size: 0.9rem; font-weight: 600;">
                            🚨 Atención: Tienes <strong>${enRiesgo}</strong> paciente(s) con más de 3 días de inactividad clínica.
                        </span>
                    </div>
                `;
            }
        }

        if (tbody) {
            const fragment = document.createDocumentFragment();
            for (const p of pacientes) {
                const tr = document.createElement('tr');
                if (p.en_riesgo_abandono) tr.style.backgroundColor = '#fff5f5';

                tr.innerHTML = `
                    <td>
                        <strong>${p.nombre_completo || 'Sin nombre'}</strong>
                        ${p.en_riesgo_abandono ? '<span title="Riesgo de abandono" style="margin-left: 4px;">⚠️</span>' : ''}
                    </td>
                    <td>${p.rut || 'N/A'}</td>
                    <td>${p.email || 'Sin correo'}</td>
                    <td>${renderSemaforoAbandono(p)}</td>
                    <td>
                        <div style="display: flex; gap: 6px; flex-wrap: wrap;">
                            <a href="pautas.html?paciente=${p.paciente_id}" class="btn btn-secondary btn-sm">
                                <i class='bx bx-line-chart'></i> Evolución
                            </a>
                            <a href="crear_pauta.html?paciente=${p.paciente_id}" class="btn btn-primary btn-sm">
                                <i class='bx bx-plus-circle'></i> Prescribir
                            </a>
                        </div>
                    </td>
                `;
                fragment.appendChild(tr);
            }
            tbody.innerHTML = '';
            tbody.appendChild(fragment);
        }

        if (tabla) tabla.style.display = 'table';
    } catch (err) {
        if (loading) loading.style.display = 'none';
        if (noData) {
            noData.style.display = 'block';
            noData.innerHTML = `<p style="color: var(--rojo-500, #ef4444);">Error al cargar pacientes: ${err.message}</p>`;
        }
    }
}

document.addEventListener('DOMContentLoaded', () => {
    void cargarPacientes();

    const formRegistro = document.getElementById('form-registrar-paciente');
    if (!formRegistro) return;

    formRegistro.addEventListener('submit', async (e) => {
        e.preventDefault();

        const payload = {
            first_name: document.getElementById('first_name').value.trim(),
            last_name: document.getElementById('last_name').value.trim(),
            rut: document.getElementById('rut').value.trim(),
            email: document.getElementById('email').value.trim(),
        };

        const btnSubmit = document.getElementById('btn-guardar-paciente');
        const msgBox = document.getElementById('registro-messages');
        const msgItem = document.getElementById('registro-msg-item');

        btnSubmit.disabled = true;
        btnSubmit.textContent = 'Registrando...';
        msgBox.style.display = 'none';

        try {
            const res = await api.registrarPaciente(payload);
            msgBox.style.display = 'block';
            msgItem.className = 'success';
            msgItem.textContent = res.mensaje || '¡Paciente registrado con éxito!';
            formRegistro.reset();

            setTimeout(() => {
                toggleFormulario();
                void cargarPacientes();
            }, 1200);
        } catch (err) {
            msgBox.style.display = 'block';
            msgItem.className = 'error';
            msgItem.textContent = err.message || 'Error al registrar paciente. Verifica el RUT.';
        } finally {
            btnSubmit.disabled = false;
            btnSubmit.textContent = 'Guardar y Vincular Paciente';
        }
    });
});