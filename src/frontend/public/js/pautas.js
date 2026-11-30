const esc = (valor) => String(valor ?? '').replace(/[&<>"']/g, (c) => (
  { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]
));

async function cargarFeedbacks() {
  const loading = document.getElementById('loading-feedback');
  const tabla = document.getElementById('tabla-feedback');
  const tbody = document.getElementById('tbody-feedback');
  const sinDatos = document.getElementById('sin-feedback');
  const alertasCont = document.getElementById('contenedor-alertas-criticas');

  if (!tbody && !sinDatos) return;

  if (loading) loading.style.display = 'block';
  if (tabla) tabla.style.display = 'none';
  if (sinDatos) sinDatos.style.display = 'none';
  if (alertasCont) {
    alertasCont.style.display = 'none';
    alertasCont.innerHTML = '';
  }
  if (tbody) tbody.innerHTML = '';

  try {
    const resp = await api.getReportesDolor();
    const data = Array.isArray(resp) ? resp : (resp?.results || []);
    if (loading) loading.style.display = 'none';

    if (data.length === 0) {
      if (sinDatos) sinDatos.style.display = 'block';
      return;
    }

    if (tabla) tabla.style.display = 'table';
    const alertasAltas = [];
    const fragment = document.createDocumentFragment();

    for (const item of data) {
      const nivel = Number(item.nivel_dolor ?? item.escala_dolor ?? 0);
      const badgeClass = nivel >= 6 ? 'badge-alerta' : nivel >= 4 ? 'badge-neutro' : 'badge-ok';
      const nivelTexto = nivel >= 6 ? `⚠️ Nivel ${nivel} Severo` : nivel >= 4 ? `Nivel ${nivel} Moderado` : `Nivel ${nivel} Leve`;
      if (nivel >= 6) alertasAltas.push(item);

      const fecha = item.fecha_ejecucion
        ? new Date(item.fecha_ejecucion).toLocaleString('es-CL', { dateStyle: 'short', timeStyle: 'short' })
        : 'Reciente';

      const tr = document.createElement('tr');
      tr.innerHTML = `
        <td>${esc(fecha)}</td>
        <td><strong>Pauta #${esc(item.pauta)}</strong></td>
        <td><span class="badge ${badgeClass}">${esc(nivelTexto)}</span></td>
        <td>
          <span class="badge ${item.completado ? 'badge-ok' : 'badge-neutro'}">
            ${item.completado ? '✓ Completada' : 'Incompleta'}
          </span>
        </td>
        <td style="color: var(--gris-600); font-style: italic;">
          ${item.comentario ? `"${esc(item.comentario)}"` : 'Sin comentarios adicionales.'}
        </td>
      `;
      fragment.appendChild(tr);
    }

    if (tbody) tbody.appendChild(fragment);

    if (alertasAltas.length > 0 && alertasCont) {
      alertasCont.style.display = 'block';
      alertasCont.innerHTML = `
        <div class="alert-banner">
          ⚠️ <strong>Atención Clínica:</strong> Se detectaron ${alertasAltas.length} reporte(s) con dolor severo (Escala EVA ≥ 6) enviados desde la app móvil. Evalúa si es necesario contactar al paciente o reprogramar la carga de ejercicios.
        </div>
      `;
    }
  } catch (err) {
    if (loading) loading.style.display = 'none';
    if (sinDatos) {
      sinDatos.style.display = 'block';
      sinDatos.innerHTML = `<p style="color: var(--rojo-500);">Error al consultar feedbacks: ${esc(err.message)}</p>`;
    }
  }
}

async function cargarPautas() {
  const loading = document.getElementById('loading-pautas');
  const container = document.getElementById('lista-pautas');
  const noPautas = document.getElementById('no-pautas');

  if (!container) return;

  if (loading) loading.style.display = 'block';
  container.innerHTML = '';
  if (noPautas) noPautas.style.display = 'none';

  try {
    const resp = await api.getPautas();
    const data = Array.isArray(resp) ? resp : (resp?.results || []);
    if (loading) loading.style.display = 'none';

    if (data.length === 0) {
      if (noPautas) noPautas.style.display = 'block';
      return;
    }

    const fragment = document.createDocumentFragment();

    for (const pauta of data) {
      const card = document.createElement('div');
      card.className = 'card';
      const esPlantilla = pauta.es_plantilla === true;
      const detalles = Array.isArray(pauta.ejercicios_detalle) ? pauta.ejercicios_detalle : [];

      const ejerciciosHtml = detalles.length > 0
        ? detalles.map((item) => {
          const sufijo = String(item.unidad_medida || '').toUpperCase() === 'SEG' ? 'seg' : 'reps';
          return `
              <div style="background: var(--gris-100); padding: 8px 12px; border-radius: 6px; display: flex; justify-content: space-between; align-items: center; font-size: 0.88rem;">
                <span><strong>${esc(item.ejercicio_nombre || item.nombre || `Ejercicio #${item.ejercicio}`)}</strong></span>
                <span style="color: var(--gris-600); font-size: 0.82rem;">${esc(item.series)} series × ${esc(item.repeticiones)} ${sufijo} (Descanso: ${esc(item.tiempo_descanso_segundos ?? 0)}s)</span>
              </div>
            `;
        }).join('')
        : '<p style="color: var(--gris-600); font-size: 0.85rem;">Sin ejercicios detallados.</p>';

      const fecha = pauta.creado_en ? new Date(pauta.creado_en).toLocaleDateString('es-CL') : 'Reciente';
      const tituloLimpio = String(pauta.titulo || 'Rutina de Ejercicios').replace(/^\[Protocolo\]\s*/i, '').trim();
      const tituloHtml = esPlantilla
        ? `<span style="color: #0284c7; display: inline-flex; align-items: center; gap: 6px;"><i class='bx bx-book-bookmark'></i> ${esc(tituloLimpio)}</span>`
        : esc(tituloLimpio);

      const pacienteHtml = esPlantilla
        ? '<strong style="color: #0284c7;">Protocolo Reutilizable</strong>'
        : `<strong>${esc(pauta.paciente_nombre || 'Paciente')}</strong>`;

      const badgeEstado = esPlantilla
        ? '<span class="badge" style="background-color: #e0f2fe; color: #0369a1; font-weight: 600;">Plantilla Maestra</span>'
        : `<span class="badge ${pauta.activo ? 'badge-ok' : 'badge-neutro'}">${pauta.activo ? 'Rutina Activa' : 'Finalizada'}</span>`;

      const notas = (pauta.notas || pauta.descripcion || '').trim();
      const descripcionHtml = notas
        ? `<div style="margin-bottom: 12px; padding: 10px; background: rgba(56, 189, 248, 0.1); border-left: 3px solid #38bdf8; border-radius: 4px; font-size: 0.88rem; color: var(--gris-800);">
             <strong>Objetivo / Instrucciones:</strong> ${esc(notas)}
           </div>`
        : '';

      card.innerHTML = `
        <div style="display: flex; justify-content: space-between; align-items: start; margin-bottom: 12px; border-bottom: 1px solid var(--gris-300); padding-bottom: 10px;">
          <div>
            <h3 style="margin: 0; color: var(--azul-900); font-size: 1.15rem;">${tituloHtml}</h3>
            <div style="font-size: 0.85rem; color: var(--gris-600); margin-top: 4px;">
              Destino: ${pacienteHtml} | Creador: ${esc(pauta.kinesiologo_nombre || 'Kinesiólogo')} | Fecha: ${esc(fecha)}
            </div>
          </div>
          <div style="display: flex; gap: 8px; align-items: center;">
            <a href="crear_pauta.html?plantilla=${encodeURIComponent(pauta.id)}" class="btn btn-secondary btn-sm" title="Usar como base">
              <i class='bx bx-copy'></i> Reutilizar
            </a>
            ${badgeEstado}
          </div>
        </div>
        ${descripcionHtml}
        <div>
          <h4 style="margin: 0 0 8px; font-size: 0.9rem; color: var(--gris-900);">Ejercicios Prescritos en esta pauta:</h4>
          <div style="display: flex; flex-direction: column; gap: 6px;">${ejerciciosHtml}</div>
        </div>
      `;
      fragment.appendChild(card);
    }

    container.appendChild(fragment);
  } catch (err) {
    if (loading) loading.style.display = 'none';
    if (noPautas) {
      noPautas.style.display = 'block';
      noPautas.innerHTML = `<p style="color: var(--rojo-500);">${esc(err.message)}</p>`;
    }
  }
}

document.addEventListener('DOMContentLoaded', () => {
  void cargarFeedbacks();
  void cargarPautas();
});