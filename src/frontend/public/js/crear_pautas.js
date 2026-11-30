const state = {
    ejercicios: [],
    ejerciciosFiltrados: [],
    pautas: [],
    carrito: [],
    zonaActual: '',
    areaActual: 'todos',
    soloConVideo: false,
    vistaActual: 'frontal',
    pautaEditandoId: null,
};

const ORDEN_ZONAS_CLINICAS = [
    'Cuello',
    'Hombro',
    'Brazos / Muñeca',
    'Pecho',
    'Espalda',
    'Core / Lumbar',
    'Cadera / Glúteos',
    'Piernas / Rodilla',
    'Tobillo / Pie',
    'Otras Zonas',
];

const ALIAS_ZONAS_ANATOMICAS = {
    cuello: ['cuello', 'cabeza', 'cervical', 'nuca'],
    hombros: ['hombro', 'hombros', 'deltoides', 'manguito'],
    pecho: ['pecho', 'pectoral', 'torax'],
    brazos: ['brazo', 'brazos', 'biceps', 'antebrazo'],
    triceps: ['triceps', 'brazo', 'brazos', 'antebrazo'],
    manos: ['mano', 'manos', 'muneca', 'munecas', 'dedos'],
    core: ['core', 'abdomen', 'abdominal', 'lumbar'],
    espalda: ['espalda', 'dorsal', 'trapecio', 'romboides'],
    lumbar: ['lumbar', 'core', 'espalda'],
    cadera: ['cadera', 'pelvis', 'gluteo', 'gluteos'],
    gluteos: ['gluteo', 'gluteos', 'cadera'],
    cuadriceps: ['cuadriceps', 'muslo', 'pierna', 'piernas', 'rodilla'],
    isquiotibiales: ['isquiotibiales', 'isquios', 'muslo', 'pierna', 'piernas', 'rodilla'],
    pantorrillas: ['pantorrilla', 'pantorrillas', 'gemelo', 'gemelos', 'tibial', 'pierna', 'piernas'],
    gemelos: ['gemelo', 'gemelos', 'pantorrilla', 'pantorrillas', 'soleo', 'pierna', 'piernas'],
    tobillo: ['tobillo', 'tobillos', 'pie', 'pies', 'plantar', 'aquiles'],
};

const esc = (valor) => String(valor ?? '').replace(/[&<>"']/g, (c) => (
    { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]
));

const aEntero = (valor, defecto, minimo = 0) => {
    const n = Number.parseInt(valor, 10);
    return Number.isNaN(n) ? defecto : Math.max(minimo, n);
};

const normalizarTexto = (txt) => String(txt ?? '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[-_]+/g, ' ')
    .trim();

function inferirUnidadEjercicio(ejercicio, unidadExplicita = null) {
    if (unidadExplicita) {
        const u = String(unidadExplicita).toUpperCase();
        if (u === 'SEG' || u === 'REPS') return u;
    }
    const nombre = normalizarTexto(ejercicio?.nombre || ejercicio?.titulo);
    const esPorTiempo = ['isometric', 'plancha', 'estiramiento', 'elongacion', 'equilibrio', 'sosten']
        .some((clave) => nombre.includes(clave));
    return esPorTiempo ? 'SEG' : 'REPS';
}

function mostrarToast(mensaje, tipo = 'info', duracion = 3500) {
    let cont = document.getElementById('kc-toast-container');
    if (!cont && document.body) {
        cont = document.createElement('div');
        cont.id = 'kc-toast-container';
        cont.style.cssText = 'position: fixed; top: 20px; right: 20px; z-index: 9999; display: flex; flex-direction: column; gap: 10px; max-width: 380px; pointer-events: none;';
        document.body.appendChild(cont);
    }
    if (!cont) return;

    const estilos = {
        success: { bg: '#065f46', border: '#10b981', icon: 'bx-check-circle' },
        error: { bg: '#7f1d1d', border: '#ef4444', icon: 'bx-error-circle' },
        warning: { bg: '#78350f', border: '#f59e0b', icon: 'bx-error' },
        info: { bg: '#0c4a6e', border: '#0ea5e9', icon: 'bx-info-circle' },
    };
    const cfg = estilos[tipo] || estilos.info;

    const toast = document.createElement('div');
    toast.style.cssText = `
        pointer-events: auto; background: ${cfg.bg}; color: #ffffff;
        border-left: 4px solid ${cfg.border}; border-radius: 10px;
        padding: 12px 14px; box-shadow: 0 10px 25px rgba(0, 0, 0, 0.25);
        display: flex; align-items: center; gap: 10px; font-size: 0.88rem;
        font-weight: 500; opacity: 0; transform: translateY(-8px);
        transition: opacity 0.2s ease, transform 0.2s ease;
    `;
    toast.innerHTML = `<i class='bx ${cfg.icon}' style="font-size: 1.25rem; flex-shrink: 0;"></i><span style="flex: 1; line-height: 1.35;">${esc(mensaje)}</span>`;

    cont.appendChild(toast);
    requestAnimationFrame(() => {
        toast.style.opacity = '1';
        toast.style.transform = 'translateY(0)';
    });

    setTimeout(() => {
        toast.style.opacity = '0';
        toast.style.transform = 'translateY(-8px)';
        setTimeout(() => toast.remove(), 220);
    }, duracion);
}

function obtenerGrupoZona(item) {
    const z = normalizarTexto(item.zona_corporal || item.zona_cuerpo || item.grupo_muscular);
    if (z.includes('cuello') || z.includes('cervical')) return 'Cuello';
    if (z.includes('hombro') || z.includes('escapul')) return 'Hombro';
    if (z.includes('brazo') || z.includes('muneca') || z.includes('mano') || z.includes('antebrazo') || z.includes('biceps')) return 'Brazos / Muñeca';
    if (z.includes('pecho') || z.includes('pectoral') || z.includes('torax') || z.includes('costal')) return 'Pecho';
    if (z.includes('espalda') || z.includes('dorsal') || z.includes('toracic')) return 'Espalda';
    if (z.includes('core') || z.includes('lumbar') || z.includes('pelv')) return 'Core / Lumbar';
    if (z.includes('cadera') || z.includes('gluteo')) return 'Cadera / Glúteos';
    if (z.includes('pierna') || z.includes('rodilla') || z.includes('cuadriceps')) return 'Piernas / Rodilla';
    if (z.includes('tobillo') || z.includes('pie')) return 'Tobillo / Pie';
    return 'Otras Zonas';
}

function resolverUrlMedia(ej) {
    if (!ej || typeof ej !== 'object') return '';
    let rawUrl =
        ej.video ||
        ej.archivo_video ||
        ej.video_file ||
        ej.video_mp4 ||
        ej.url_multimedia ||
        ej.video_url ||
        ej.gif_url ||
        ej.imagen ||
        Object.values(ej).find((v) => typeof v === 'string' && /\.(mp4|webm|mov)($|\?)/i.test(v)) ||
        '';

    if (!rawUrl) return '';
    if (rawUrl.startsWith('http://') || rawUrl.startsWith('https://')) return rawUrl;
    return `${BACKEND_ORIGIN}${rawUrl.startsWith('/') ? '' : '/'}${rawUrl}`;
}

const ordenarListaEjercicios = (lista) => [...lista].sort((a, b) => {
    const diffVideo = (resolverUrlMedia(b) ? 1 : 0) - (resolverUrlMedia(a) ? 1 : 0);
    return diffVideo !== 0 ? diffVideo : (a.nombre || a.titulo || '').localeCompare(b.nombre || b.titulo || '', 'es');
});

function formatearDescripcionClinica(texto) {
    let html = esc(texto || 'Sin descripción disponible para este ejercicio terapéutico.');
    ['Posición inicial:', 'Ejecución:', 'Ritmo y respiración:', 'Precaución postural:'].forEach((titulo, idx) => {
        html = html.replace(titulo, `${idx === 0 ? '' : '<br><br>'}<strong style="color: var(--azul-900);">${titulo}</strong>`);
    });
    return html;
}

const obtenerAreasEjercicio = (item) => {
    if (Array.isArray(item.area_clinica) && item.area_clinica.length > 0) {
        return item.area_clinica.map((a) => (typeof a === 'object' ? (a.nombre || '') : String(a)));
    }
    return typeof item.area_clinica === 'string' && item.area_clinica.trim()
        ? [item.area_clinica]
        : ['Rehabilitación General'];
};

window.cambiarVistaAnatomica = function (vista) {
    state.vistaActual = vista;
    const esFrontal = vista === 'frontal';
    const gFrontal = document.getElementById('grupo-frontal');
    const gDorsal = document.getElementById('grupo-dorsal');
    const btnFrontal = document.getElementById('btn-vista-frontal');
    const btnDorsal = document.getElementById('btn-vista-dorsal');

    if (gFrontal) gFrontal.style.display = esFrontal ? 'inline' : 'none';
    if (gDorsal) gDorsal.style.display = esFrontal ? 'none' : 'inline';
    if (btnFrontal) btnFrontal.className = `btn-vista-toggle ${esFrontal ? 'activo' : 'inactivo'}`;
    if (btnDorsal) btnDorsal.className = `btn-vista-toggle ${esFrontal ? 'inactivo' : 'activo'}`;
};

function actualizarPanelInfoAnatomico(zonaEl = null) {
    const panel = document.getElementById('panel-info-anatomico');
    if (!panel) return;

    const target = zonaEl || (state.zonaActual ? document.querySelector(`.anatomia-zona[data-zona="${state.zonaActual}"]`) : null);
    if (!target) {
        panel.innerHTML = `
            <span style="font-size: 0.78rem; font-weight: 700; color: var(--azul-900);">Explorador Anatómico</span>
            <span style="font-size: 0.74rem; color: var(--gris-600); margin-top: 2px;">
                Pasa el cursor o haz clic sobre una región muscular para filtrar ejercicios.
            </span>
        `;
        return;
    }

    const titulo = target.getAttribute('data-titulo') || 'Región Anatómica';
    const detalle = target.getAttribute('data-detalle') || '';
    const enfoque = target.getAttribute('data-enfoque') || '';

    panel.innerHTML = `
        <div style="display: flex; justify-content: space-between; align-items: center; gap: 6px;">
            <strong style="font-size: 0.82rem; color: var(--azul-900);">${esc(titulo)}</strong>
            ${enfoque ? `<span class="badge badge-neutro" style="font-size: 0.64rem; text-transform: none;">${esc(enfoque)}</span>` : ''}
        </div>
        ${detalle ? `<span style="font-size: 0.75rem; color: var(--gris-600); margin-top: 3px; line-height: 1.35;">${esc(detalle)}</span>` : ''}
    `;
}

function actualizarResaltadoZonas() {
    document.querySelectorAll('.anatomia-zona').forEach((zona) => {
        zona.classList.toggle('active', zona.getAttribute('data-zona') === state.zonaActual);
    });
}

window.resetFiltroZona = function () {
    state.zonaActual = '';
    const labelTxt = document.getElementById('txt-zona-seleccionada');
    if (labelTxt) labelTxt.textContent = 'Cuerpo Completo';
    actualizarResaltadoZonas();
    actualizarPanelInfoAnatomico(null);
    filtrarYRenderizarEjercicios();
};

function inicializarEventosMapa() {
    document.querySelectorAll('.anatomia-zona').forEach((zona) => {
        zona.addEventListener('click', () => {
            const idZona = zona.getAttribute('data-zona') || '';
            const tituloZona = zona.getAttribute('data-titulo') || (idZona.charAt(0).toUpperCase() + idZona.slice(1));

            if (state.zonaActual === idZona) {
                resetFiltroZona();
                return;
            }
            state.zonaActual = idZona;
            actualizarResaltadoZonas();
            const labelTxt = document.getElementById('txt-zona-seleccionada');
            if (labelTxt) labelTxt.textContent = tituloZona;
            actualizarPanelInfoAnatomico(zona);
            filtrarYRenderizarEjercicios();
        });

        zona.addEventListener('mouseenter', () => {
            const idZona = zona.getAttribute('data-zona');
            document.querySelectorAll(`.anatomia-zona[data-zona="${idZona}"]`).forEach((el) => el.classList.add('is-hovered'));
            actualizarPanelInfoAnatomico(zona);
        });

        zona.addEventListener('mouseleave', () => {
            const idZona = zona.getAttribute('data-zona');
            document.querySelectorAll(`.anatomia-zona[data-zona="${idZona}"]`).forEach((el) => el.classList.remove('is-hovered'));
            actualizarPanelInfoAnatomico(null);
        });
    });
}

function inicializarFiltrosBiomecanicos() {
    const pills = document.querySelectorAll('.filtro-biomecanico-pill');
    pills.forEach((pill) => {
        pill.addEventListener('click', () => {
            pills.forEach((p) => { p.className = 'filtro-biomecanico-pill'; });
            pill.classList.add('activo-todos');
            state.areaActual = pill.getAttribute('data-area') || 'todos';
            filtrarYRenderizarEjercicios();
        });
    });
}

function inicializarBarraControlCatalogo() {
    const inputBuscar = document.getElementById('input-buscar-ejercicio');
    if (!inputBuscar || document.getElementById('barra-control-catalogo-pauta')) return;

    const barra = document.createElement('div');
    barra.id = 'barra-control-catalogo-pauta';
    barra.style.cssText = 'display: flex; align-items: center; justify-content: space-between; gap: 8px; margin: 8px 0 12px 0; flex-wrap: wrap;';
    barra.innerHTML = `
        <span id="contador-ejercicios-pauta" style="font-size: 0.78rem; font-weight: 600; color: var(--gris-600);">Cargando...</span>
        <button type="button" id="btn-solo-video-pauta" class="btn btn-secondary btn-sm" style="font-size: 0.75rem; padding: 4px 10px;">
            <i class='bx bx-video'></i> Solo con video
        </button>
    `;
    inputBuscar.insertAdjacentElement('afterend', barra);

    document.getElementById('btn-solo-video-pauta')?.addEventListener('click', (e) => {
        state.soloConVideo = !state.soloConVideo;
        e.currentTarget.className = state.soloConVideo ? 'btn btn-primary btn-sm' : 'btn btn-secondary btn-sm';
        filtrarYRenderizarEjercicios();
    });
}

async function inicializarCatalogo() {
    const loading = document.getElementById('loading-ejercicios');
    const container = document.getElementById('lista-ejercicios-disponibles');
    const noData = document.getElementById('no-ejercicios');

    inicializarBarraControlCatalogo();
    if (loading) loading.style.display = 'flex';
    if (container) container.style.display = 'none';
    if (noData) noData.style.display = 'none';

    try {
        const resp = await api.getEjercicios();
        let acumulados = Array.isArray(resp) ? resp : Array.isArray(resp?.results) ? [...resp.results] : resp ? [resp] : [];
        let siguienteUrl = resp?.next;
        let guard = 0;

        // Recorre paginación DRF si el catálogo excede una página
        while (siguienteUrl && guard < 10 && typeof api.request === 'function') {
            guard++;
            try {
                const urlObj = new URL(siguienteUrl.replace(/^http:\/\//i, 'https://'), BACKEND_ORIGIN);
                const paginaSig = await api.request(urlObj.pathname.replace(/^\/api\/v1/, '') + urlObj.search);
                if (paginaSig && Array.isArray(paginaSig.results)) {
                    acumulados.push(...paginaSig.results);
                    siguienteUrl = paginaSig.next;
                } else {
                    break;
                }
            } catch {
                break;
            }
        }

        state.ejercicios = acumulados;
        const btnVideoPauta = document.getElementById('btn-solo-video-pauta');
        if (btnVideoPauta) {
            btnVideoPauta.style.display = state.ejercicios.some((e) => Boolean(resolverUrlMedia(e))) ? 'inline-flex' : 'none';
        }
        filtrarYRenderizarEjercicios();
    } catch (error) {
        console.error('Error cargando ejercicios:', error);
        if (noData) {
            noData.style.display = 'block';
            const p = noData.querySelector('p');
            if (p) p.textContent = `Error al cargar catálogo: ${error.message}`;
        }
    } finally {
        if (loading) loading.style.display = 'none';
    }
}

function crearItemTarjetaCatalogo(ej, areaClave) {
    const estiloBadgeArea = 'font-size: 0.7rem; padding: 2px 8px; background: #e0f2fe; color: #0369a1; border: 1px solid #bae6fd; border-radius: 999px; font-weight: 600;';
    const div = document.createElement('div');
    div.className = 'ejercicio-item-card';
    div.style.cssText = 'display: flex; flex-direction: column; align-items: stretch; gap: 10px; padding: 13px 14px; text-align: left;';

    const nombre = ej.nombre || ej.titulo || 'Ejercicio';
    const zona = ej.zona_corporal || ej.zona_cuerpo || ej.grupo_muscular || 'General';
    const tieneMedia = Boolean(resolverUrlMedia(ej));
    const yaEnCarrito = state.carrito.some((c) => c.ejercicio.id === ej.id);

    const areas = [...obtenerAreasEjercicio(ej)].sort((a, b) => a.localeCompare(b, 'es'));
    if (state.areaActual !== 'todos') {
        areas.sort((a, b) => (normalizarTexto(b).includes(areaClave) ? 1 : 0) - (normalizarTexto(a).includes(areaClave) ? 1 : 0));
    }

    const visibles = areas.slice(0, 2);
    const ocultas = areas.slice(2);
    let areasHtml = visibles.map((a) => `<span style="${estiloBadgeArea}">${esc(a)}</span>`).join('');
    if (ocultas.length > 0) {
        const labelExtra = `+${ocultas.length} más`;
        areasHtml += `
            <button type="button" data-accion="areas" data-label="${esc(labelExtra)}" title="${esc(ocultas.join(', '))}"
                style="font-size: 0.7rem; padding: 2px 8px; background: #f1f5f9; color: #475569; border: 1px solid #cbd5e1; border-radius: 999px; cursor: pointer; font-weight: 600;">
                ${esc(labelExtra)}
            </button>
            <span style="display: none;">${ocultas.map((a) => `<span style="${estiloBadgeArea}">${esc(a)}</span>`).join('')}</span>
        `;
    }

    div.innerHTML = `
        <div style="display: flex; justify-content: space-between; align-items: flex-start; gap: 10px; width: 100%;">
            <div style="display: flex; flex-direction: column; align-items: flex-start; text-align: left; min-width: 0; flex: 1; gap: 5px;">
                <strong style="color: var(--azul-900); font-size: 0.92rem; line-height: 1.3; word-break: break-word;">${esc(nombre)}</strong>
                <div style="display: flex; flex-wrap: wrap; align-items: center; gap: 5px;">
                    <span class="badge badge-neutro" style="font-size: 0.68rem;">${esc(zona)}</span>
                    ${tieneMedia ? `<span class="badge badge-ok" style="font-size: 0.66rem; white-space: nowrap;">Con Video</span>` : ''}
                </div>
            </div>
            <div style="display: flex; gap: 5px; align-items: center; justify-content: flex-end; flex-shrink: 0;">
                <button type="button" class="btn btn-secondary btn-sm" data-accion="info" data-id="${ej.id}" title="Ver ficha clínica">
                    <i class='bx bx-info-circle'></i>
                </button>
                ${tieneMedia ? `
                    <button type="button" class="btn btn-secondary btn-sm" data-accion="media" data-id="${ej.id}" title="Ver video demostrativo">
                        <i class='bx bx-video'></i>
                    </button>` : ''}
                <button type="button" class="btn ${yaEnCarrito ? 'btn-secondary' : 'btn-primary'} btn-sm" data-accion="agregar" data-id="${ej.id}"
                    title="${yaEnCarrito ? 'Ya está en la pauta' : 'Añadir a la pauta'}" style="white-space: nowrap;">
                    <i class='bx ${yaEnCarrito ? 'bx-check' : 'bx-plus'}'></i> ${yaEnCarrito ? 'Añadido' : 'Añadir'}
                </button>
            </div>
        </div>
        <div style="display: flex; flex-wrap: wrap; justify-content: flex-start; align-items: center; gap: 5px; width: 100%; padding-top: 8px; border-top: 1px solid var(--gris-100); text-align: left;">
            ${areasHtml}
        </div>
    `;
    return div;
}

function filtrarYRenderizarEjercicios() {
    const terminoNorm = normalizarTexto(document.getElementById('input-buscar-ejercicio')?.value || '');
    const areaClave = normalizarTexto(state.areaActual);
    const container = document.getElementById('lista-ejercicios-disponibles');
    const noData = document.getElementById('no-ejercicios');
    const contadorEl = document.getElementById('contador-ejercicios-pauta');

    state.ejerciciosFiltrados = state.ejercicios.filter((item) => {
        const nombre = normalizarTexto(item.nombre || item.titulo);
        const grupo = normalizarTexto(item.zona_corporal || item.zona_cuerpo || item.grupo_muscular);
        const listaAreasNorm = obtenerAreasEjercicio(item).map(normalizarTexto);

        const coincideTexto = !terminoNorm || nombre.includes(terminoNorm) || grupo.includes(terminoNorm) || listaAreasNorm.some((a) => a.includes(terminoNorm));
        const coincideZona = !state.zonaActual || (ALIAS_ZONAS_ANATOMICAS[state.zonaActual] || [normalizarTexto(state.zonaActual)])
            .some((clave) => grupo.includes(clave) || nombre.includes(clave));
        const coincideArea = state.areaActual === 'todos' || listaAreasNorm.some((a) => a.includes(areaClave));
        const coincideVideo = !state.soloConVideo || Boolean(resolverUrlMedia(item));

        return coincideTexto && coincideZona && coincideArea && coincideVideo;
    });

    if (contadorEl) contadorEl.textContent = `${state.ejerciciosFiltrados.length} de ${state.ejercicios.length} ejercicios`;
    if (!container || !noData) return;

    if (state.ejerciciosFiltrados.length === 0) {
        container.style.display = 'none';
        noData.style.display = 'block';
        return;
    }

    noData.style.display = 'none';
    container.style.display = 'flex';
    const fragment = document.createDocumentFragment();

    if (!state.zonaActual && !terminoNorm) {
        const grupos = Object.fromEntries(ORDEN_ZONAS_CLINICAS.map((z) => [z, []]));
        for (const ej of state.ejerciciosFiltrados) {
            const g = obtenerGrupoZona(ej);
            (grupos[g] || grupos['Otras Zonas']).push(ej);
        }

        let primerGrupo = true;
        for (const nombreZona of ORDEN_ZONAS_CLINICAS) {
            const listaZona = grupos[nombreZona];
            if (!listaZona || listaZona.length === 0) continue;

            const cabecera = document.createElement('div');
            cabecera.style.cssText = `
                display: flex; align-items: center; justify-content: space-between;
                padding: 7px 11px; margin-top: ${primerGrupo ? '2px' : '12px'}; margin-bottom: 4px;
                background: rgba(14, 165, 233, 0.12); border-left: 3px solid #0284c7; border-radius: 6px;
            `;
            primerGrupo = false;
            cabecera.innerHTML = `
                <span style="font-size: 0.78rem; font-weight: 700; color: var(--azul-900); text-transform: uppercase; letter-spacing: 0.03em;">${esc(nombreZona)}</span>
                <span style="font-size: 0.72rem; font-weight: 600; color: var(--gris-600);">${listaZona.length}</span>
            `;
            fragment.appendChild(cabecera);

            for (const ej of ordenarListaEjercicios(listaZona)) {
                fragment.appendChild(crearItemTarjetaCatalogo(ej, areaClave));
            }
        }
    } else {
        for (const ej of ordenarListaEjercicios(state.ejerciciosFiltrados)) {
            fragment.appendChild(crearItemTarjetaCatalogo(ej, areaClave));
        }
    }

    container.innerHTML = '';
    container.appendChild(fragment);
}

window.verInfoEjercicio = function (ej) {
    const modal = document.getElementById('modal-multimedia');
    const contenedor = document.getElementById('modal-multimedia-contenedor');
    const titulo = document.getElementById('modal-multimedia-titulo');
    if (!modal || !contenedor) return;

    const zona = ej.zona_corporal || ej.zona_cuerpo || ej.grupo_muscular || 'General';
    const areas = obtenerAreasEjercicio(ej);
    const isDark = document.documentElement.getAttribute('data-theme') === 'dark';

    if (titulo) titulo.textContent = ej.nombre || ej.titulo || 'Ficha Clínica';
    contenedor.style.background = 'transparent';
    contenedor.style.display = 'block';
    contenedor.style.minHeight = 'auto';
    contenedor.innerHTML = `
        <div style="padding: 16px 18px; text-align: left; background: ${isDark ? '#0f1929' : '#f8fafc'}; border: 1px solid var(--gris-200); border-radius: 10px; width: 100%; max-height: 70vh; overflow-y: auto;">
            <div style="display: flex; flex-wrap: wrap; gap: 6px; margin-bottom: 14px; padding-bottom: 12px; border-bottom: 1px solid var(--gris-200);">
                <span class="badge badge-neutro"><i class='bx bx-body'></i> ${esc(zona)}</span>
                ${areas.map((a) => `<span class="badge" style="background: ${isDark ? 'rgba(14, 165, 233, 0.16)' : '#e0f2fe'}; color: ${isDark ? '#7dd3fc' : '#0369a1'}; border: 1px solid ${isDark ? 'rgba(56, 189, 248, 0.35)' : '#bae6fd'};"><i class='bx bx-plus-medical'></i> ${esc(a)}</span>`).join('')}
            </div>
            <div style="font-size: 0.9rem; color: var(--gris-800); line-height: 1.6;">
                ${formatearDescripcionClinica(ej.descripcion)}
            </div>
        </div>
    `;
    modal.style.display = 'flex';
};

window.verMultimedia = function (nombre, url) {
    if (!url) return;
    const modal = document.getElementById('modal-multimedia');
    const contenedor = document.getElementById('modal-multimedia-contenedor');
    const titulo = document.getElementById('modal-multimedia-titulo');
    if (!modal || !contenedor) return;

    if (titulo) titulo.textContent = nombre;
    contenedor.style.background = '#000';
    contenedor.style.display = 'flex';
    contenedor.style.minHeight = '250px';

    const esVideo = /\.(mp4|webm|mov)($|\?)/i.test(url) || url.includes('/video/upload/');

    if (url.includes('youtube.com') || url.includes('youtu.be')) {
        const videoId = url.includes('youtu.be/')
            ? url.split('youtu.be/')[1].split('?')[0]
            : (url.split('watch?v=')[1] || '').split('&')[0];
        contenedor.innerHTML = `<iframe width="100%" height="340" src="https://www.youtube.com/embed/${encodeURIComponent(videoId)}?autoplay=1&mute=1" frameborder="0" allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture" allowfullscreen style="display: block; border: 0;"></iframe>`;
    } else if (esVideo) {
        contenedor.innerHTML = `<video src="${esc(url)}" width="100%" controls autoplay muted playsinline style="display: block; max-height: 420px; background: #000;">Tu navegador no soporta la reproducción de video.</video>`;
    } else {
        contenedor.innerHTML = `<img src="${esc(url)}" alt="${esc(nombre)}" style="max-width: 100%; max-height: 380px; object-fit: contain; padding: 10px;">`;
    }
    modal.style.display = 'flex';
};

window.cerrarModalMultimedia = function () {
    const modal = document.getElementById('modal-multimedia');
    const contenedor = document.getElementById('modal-multimedia-contenedor');
    if (contenedor) {
        const videoEl = contenedor.querySelector('video');
        if (videoEl) {
            videoEl.pause();
            videoEl.removeAttribute('src');
            videoEl.load();
        }
        contenedor.innerHTML = '';
    }
    if (modal) modal.style.display = 'none';
};

window.agregarAlCarrito = function (idEjercicio, dosificacion = null, silencioso = false) {
    const ejercicio = state.ejercicios.find((e) => e.id === idEjercicio);
    if (!ejercicio) return;

    const unidadInferida = inferirUnidadEjercicio(ejercicio, dosificacion?.unidad_medida);
    const existente = state.carrito.find((item) => item.ejercicio.id === idEjercicio);

    if (existente) {
        if (dosificacion) {
            existente.series = dosificacion.series ?? existente.series;
            existente.repeticiones = dosificacion.repeticiones ?? existente.repeticiones;
            existente.unidad_medida = unidadInferida;
            existente.descanso = dosificacion.descanso ?? existente.descanso;
        } else if (!silencioso) {
            mostrarToast('Este ejercicio ya está en la pauta. Ajustarás sus series al continuar.', 'info', 2200);
        }
    } else {
        state.carrito.push({
            ejercicio,
            series: dosificacion?.series ?? 3,
            repeticiones: dosificacion?.repeticiones ?? (unidadInferida === 'SEG' ? 30 : 12),
            unidad_medida: unidadInferida,
            descanso: dosificacion?.descanso ?? 60,
        });
        if (!silencioso) {
            mostrarToast(`"${ejercicio.nombre || ejercicio.titulo}" añadido a la pauta.`, 'success', 1800);
        }
    }

    if (!silencioso) {
        renderizarCarrito();
        filtrarYRenderizarEjercicios();
    }
};

window.eliminarDelCarrito = function (index) {
    state.carrito.splice(index, 1);
    renderizarCarrito();
    filtrarYRenderizarEjercicios();
    if (document.getElementById('modal-dosificacion-pauta')?.style.display === 'flex') {
        if (state.carrito.length === 0) cerrarModalDosificacion();
        else renderizarListaModalDosificacion();
    }
};

function renderizarCarrito() {
    const contenedor = document.getElementById('carrito-items-container');
    const badgeTotal = document.getElementById('badge-total-items');
    const btnSubmit = document.getElementById('btn-confirmar-pauta');

    if (badgeTotal) badgeTotal.textContent = `${state.carrito.length} ${state.carrito.length === 1 ? 'Ejercicio' : 'Ejercicios'}`;
    if (btnSubmit) {
        btnSubmit.disabled = state.carrito.length === 0;
        btnSubmit.innerHTML = `<i class='bx bx-sliders-alt'></i> Dosificar y Confirmar (${state.carrito.length})`;
    }
    if (!contenedor) return;

    if (state.carrito.length === 0) {
        contenedor.innerHTML = `
            <div class="empty-state" id="carrito-vacio-msg" style="padding: 16px;">
                <p style="margin: 0; font-size: 0.85rem;">Aún no has agregado ejercicios. Selecciónalos desde el catálogo central.</p>
            </div>
        `;
        return;
    }

    contenedor.innerHTML = state.carrito.map((item, index) => {
        const nombre = item.ejercicio.nombre || item.ejercicio.titulo || 'Ejercicio';
        const zona = item.ejercicio.zona_corporal || item.ejercicio.zona_cuerpo || 'General';
        const sufijo = item.unidad_medida === 'SEG' ? 'seg' : 'reps';

        return `
            <div style="display: flex; align-items: center; justify-content: space-between; gap: 8px; padding: 9px 11px; border-radius: 10px; border: 1px solid var(--gris-200); background: var(--gris-50, #f8fafc);">
                <div style="min-width: 0; flex: 1;">
                    <strong style="display: block; font-size: 0.84rem; color: var(--azul-900); line-height: 1.25;">${index + 1}. ${esc(nombre)}</strong>
                    <span style="font-size: 0.73rem; color: var(--gris-600);">${esc(zona)} • ${item.series}×${item.repeticiones} ${sufijo} • Desc. ${item.descanso}s</span>
                </div>
                <button type="button" data-remove-idx="${index}"
                    style="background: none; border: none; color: #ef4444; cursor: pointer; padding: 4px; flex-shrink: 0;" title="Quitar">
                    <i class='bx bx-trash' style="font-size: 1rem;"></i>
                </button>
            </div>
        `;
    }).join('');
}

function asegurarModalDosificacion() {
    let modal = document.getElementById('modal-dosificacion-pauta');
    if (modal) return modal;

    if (!document.getElementById('kc-modal-dosif-styles')) {
        const styleEl = document.createElement('style');
        styleEl.id = 'kc-modal-dosif-styles';
        styleEl.textContent = `
            .kc-dosif-shell { background: #ffffff; color: #0f172a; border: 1px solid #e2e8f0; }
            .kc-dosif-summary-strip { background: #f8fafc; border-bottom: 1px solid #e2e8f0; padding: 12px 22px; display: flex; flex-wrap: wrap; gap: 14px; align-items: center; font-size: 0.82rem; }
            .kc-dosif-row { background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 12px; padding: 12px 14px; display: grid; grid-template-columns: minmax(210px, 1.45fr) repeat(4, minmax(86px, 1fr)) auto; align-items: end; gap: 10px; }
            .kc-dosif-row label { color: #475569; font-size: 0.72rem; font-weight: 700; display: block; margin-bottom: 4px; }
            .kc-dosif-row input, .kc-dosif-row select { background: #ffffff; color: #0f172a; border: 1px solid #cbd5e1; border-radius: 8px; width: 100%; padding: 6px 8px; font-size: 0.85rem; }
            [data-theme="dark"] .kc-dosif-shell { background: #162236 !important; color: #f8fafc !important; border-color: #24344d !important; }
            [data-theme="dark"] .kc-dosif-summary-strip { background: #0f1929 !important; border-color: #24344d !important; }
            [data-theme="dark"] .kc-dosif-row { background: #0f1929 !important; border-color: #24344d !important; }
            [data-theme="dark"] .kc-dosif-row label { color: #94a3b8 !important; }
            [data-theme="dark"] .kc-dosif-row input, [data-theme="dark"] .kc-dosif-row select { background: #162236 !important; color: #f8fafc !important; border-color: #334155 !important; }
            @media (max-width: 780px) { .kc-dosif-row { grid-template-columns: 1fr 1fr; } .kc-dosif-row > div:first-child { grid-column: 1 / -1; } }
        `;
        document.head.appendChild(styleEl);
    }

    modal = document.createElement('div');
    modal.id = 'modal-dosificacion-pauta';
    modal.className = 'modal-overlay';
    modal.style.cssText = 'display: none; position: fixed; inset: 0; background: rgba(7, 13, 24, 0.78); backdrop-filter: blur(2px); z-index: 9998; align-items: center; justify-content: center; padding: 16px;';
    modal.innerHTML = `
        <div class="card kc-dosif-shell" style="width: 100%; max-width: 900px; max-height: 92vh; display: flex; flex-direction: column; padding: 0; overflow: hidden; border-radius: 16px;">
            <div style="padding: 16px 22px; border-bottom: 1px solid var(--gris-200); display: flex; justify-content: space-between; align-items: center; gap: 12px; flex-shrink: 0;">
                <div>
                    <h3 style="margin: 0; font-size: 1.12rem; color: var(--azul-900); display: flex; align-items: center; gap: 8px;">
                        <i class='bx bx-sliders-alt' style="color: #38bdf8;"></i> Dosificación por Ejercicio
                    </h3>
                    <p style="margin: 3px 0 0; font-size: 0.82rem; color: var(--gris-600);">Ajusta series, repeticiones o tiempo de sostén y descanso antes de confirmar.</p>
                </div>
                <button type="button" class="btn btn-secondary btn-sm" onclick="cerrarModalDosificacion()" aria-label="Cerrar ventana" title="Cerrar">
                    <i class='bx bx-x' style="font-size: 1.35rem;"></i>
                </button>
            </div>
            <div id="modal-dosif-resumen" class="kc-dosif-summary-strip" style="flex-shrink: 0;"></div>
            <div style="padding: 12px 22px 6px; display: flex; justify-content: space-between; align-items: center; flex-shrink: 0;">
                <strong style="font-size: 0.88rem; color: var(--azul-900);">Ejercicios Prescritos</strong>
                <span id="modal-dosif-contador" class="badge badge-ok">0 Ejercicios</span>
            </div>
            <div id="modal-dosif-lista" style="padding: 8px 22px 18px; overflow-y: auto; flex: 1; display: flex; flex-direction: column; gap: 10px;"></div>
            <div style="padding: 13px 22px; border-top: 1px solid var(--gris-200); display: flex; justify-content: space-between; align-items: center; flex-wrap: wrap; gap: 10px; flex-shrink: 0;">
                <button type="button" class="btn btn-secondary" onclick="cerrarModalDosificacion()">
                    <i class='bx bx-plus'></i> Seguir añadiendo ejercicios
                </button>
                <button type="button" id="btn-finalizar-prescripcion" class="btn btn-primary" onclick="confirmarGuardadoFinal()">
                    <i class='bx bx-check-circle'></i> Confirmar y Asignar Pauta
                </button>
            </div>
        </div>
    `;

    modal.addEventListener('click', (e) => {
        if (e.target === modal) cerrarModalDosificacion();
        const btnRemove = e.target.closest('[data-remove-idx]');
        if (btnRemove) eliminarDelCarrito(Number(btnRemove.dataset.removeIdx));
    });

    modal.addEventListener('change', (e) => {
        const ctrl = e.target.closest('[data-dosif-idx]');
        if (!ctrl) return;
        const idx = Number(ctrl.dataset.dosifIdx);
        const campo = ctrl.dataset.dosifCampo;
        if (!state.carrito[idx]) return;

        if (campo === 'unidad_medida') {
            state.carrito[idx].unidad_medida = ctrl.value === 'SEG' ? 'SEG' : 'REPS';
            renderizarListaModalDosificacion();
        } else {
            const minimo = campo === 'descanso' ? 0 : 1;
            state.carrito[idx][campo] = aEntero(ctrl.value, minimo, minimo);
        }
        renderizarCarrito();
    });

    document.body.appendChild(modal);
    return modal;
}

function renderizarListaModalDosificacion() {
    const lista = document.getElementById('modal-dosif-lista');
    const contador = document.getElementById('modal-dosif-contador');
    if (contador) contador.textContent = `${state.carrito.length} ${state.carrito.length === 1 ? 'Ejercicio' : 'Ejercicios'}`;
    if (!lista) return;

    lista.innerHTML = state.carrito.map((item, idx) => {
        const nombre = item.ejercicio.nombre || item.ejercicio.titulo || 'Ejercicio';
        const zona = item.ejercicio.zona_corporal || item.ejercicio.zona_cuerpo || 'General';
        const esTiempo = item.unidad_medida === 'SEG';

        return `
            <div class="kc-dosif-row">
                <div style="min-width: 0; align-self: center;">
                    <strong style="display: block; font-size: 0.9rem; color: var(--azul-900); line-height: 1.3;">${idx + 1}. ${esc(nombre)}</strong>
                    <span class="badge badge-neutro" style="font-size: 0.66rem; margin-top: 4px; display: inline-block;">${esc(zona)}</span>
                </div>
                <div>
                    <label>Series</label>
                    <input type="number" min="1" max="20" value="${item.series}" data-dosif-idx="${idx}" data-dosif-campo="series">
                </div>
                <div>
                    <label>Modalidad</label>
                    <select data-dosif-idx="${idx}" data-dosif-campo="unidad_medida">
                        <option value="REPS" ${!esTiempo ? 'selected' : ''}>Repeticiones</option>
                        <option value="SEG" ${esTiempo ? 'selected' : ''}>Tiempo (seg)</option>
                    </select>
                </div>
                <div>
                    <label>${esTiempo ? 'Duración (seg)' : 'Cantidad'}</label>
                    <input type="number" min="1" max="300" value="${item.repeticiones}" data-dosif-idx="${idx}" data-dosif-campo="repeticiones">
                </div>
                <div>
                    <label>Descanso (seg)</label>
                    <input type="number" min="0" max="300" step="5" value="${item.descanso}" data-dosif-idx="${idx}" data-dosif-campo="descanso">
                </div>
                <button type="button" class="btn btn-secondary btn-sm" style="color: #f87171; padding: 7px 10px;" data-remove-idx="${idx}" title="Quitar ejercicio">
                    <i class='bx bx-trash'></i>
                </button>
            </div>
        `;
    }).join('');
}

window.abrirModalDosificacion = function () {
    const checkSoloPlantilla = document.getElementById('check-solo-plantilla');
    const selectPaciente = document.getElementById('select-paciente-pauta');
    const inputNombre = document.getElementById('pauta-nombre');
    const selectFrecuencia = document.getElementById('pauta-frecuencia');

    const esSoloPlantilla = checkSoloPlantilla?.checked || false;
    const pacienteId = selectPaciente?.value || '';
    const titulo = (inputNombre?.value || '').trim();

    if (!esSoloPlantilla && !pacienteId) {
        mostrarToast('Selecciona un paciente en "Asignar a Paciente" o marca "Guardar como Plantilla Maestra".', 'warning');
        selectPaciente?.focus();
        return;
    }
    if (!titulo) {
        mostrarToast('Ingresa un nombre para la pauta antes de continuar.', 'warning');
        inputNombre?.focus();
        return;
    }
    if (state.carrito.length === 0) {
        mostrarToast('Selecciona al menos un ejercicio en el catálogo.', 'warning');
        return;
    }

    const modal = asegurarModalDosificacion();
    const pacTexto = esSoloPlantilla ? 'Plantilla Maestra Reutilizable' : (selectPaciente?.options[selectPaciente.selectedIndex]?.text || 'Paciente seleccionado');
    const frecTexto = selectFrecuencia?.options[selectFrecuencia.selectedIndex]?.text || '3x / semana';

    const resumenEl = document.getElementById('modal-dosif-resumen');
    if (resumenEl) {
        resumenEl.innerHTML = `
            <span><strong style="color: var(--azul-900);">Pauta:</strong> ${esc(titulo)}</span>
            <span>•</span>
            <span><strong style="color: var(--azul-900);">Paciente:</strong> ${esc(pacTexto)}</span>
            <span>•</span>
            <span><strong style="color: var(--azul-900);">Frecuencia:</strong> ${esc(frecTexto)}</span>
        `;
    }

    const btnFinal = document.getElementById('btn-finalizar-prescripcion');
    if (btnFinal) {
        btnFinal.disabled = false;
        btnFinal.innerHTML = state.pautaEditandoId
            ? "<i class='bx bx-check-circle'></i> Confirmar Cambios de Pauta"
            : esSoloPlantilla
                ? "<i class='bx bx-bookmark-alt'></i> Confirmar y Guardar Plantilla"
                : "<i class='bx bx-check-circle'></i> Confirmar y Asignar Pauta";
    }

    renderizarListaModalDosificacion();
    modal.style.display = 'flex';
};

window.cerrarModalDosificacion = function () {
    const modal = document.getElementById('modal-dosificacion-pauta');
    if (modal) modal.style.display = 'none';
};

window.confirmarGuardadoFinal = async function () {
    const esSoloPlantilla = document.getElementById('check-solo-plantilla')?.checked || false;
    const pacienteId = document.getElementById('select-paciente-pauta')?.value || '';
    const titulo = (document.getElementById('pauta-nombre')?.value || '').trim();
    const notas = (document.getElementById('pauta-descripcion')?.value || '').trim();
    const frecuenciaSemanal = aEntero(document.getElementById('pauta-frecuencia')?.value, 3, 1);

    if (!titulo) {
        mostrarToast('El nombre de la pauta no puede quedar vacío.', 'warning');
        return;
    }
    if (!esSoloPlantilla && !pacienteId) {
        mostrarToast('Debes seleccionar un paciente antes de guardar.', 'warning');
        return;
    }

    const btnFinal = document.getElementById('btn-finalizar-prescripcion');
    if (btnFinal) {
        btnFinal.disabled = true;
        btnFinal.innerHTML = "<i class='bx bx-loader-alt bx-spin'></i> Guardando...";
    }

    const payload = {
        paciente: esSoloPlantilla ? null : Number.parseInt(pacienteId, 10),
        titulo,
        notas,
        frecuencia_semanal: frecuenciaSemanal,
        es_plantilla: esSoloPlantilla,
        guardar_como_plantilla: false,
        ejercicios_detalle: state.carrito.map((item) => ({
            ejercicio: item.ejercicio.id,
            series: aEntero(item.series, 3, 1),
            repeticiones: aEntero(item.repeticiones, 10, 1),
            unidad_medida: item.unidad_medida || 'REPS',
            tiempo_descanso_segundos: aEntero(item.descanso, 60, 0),
        })),
    };

    try {
        if (state.pautaEditandoId) {
            payload.ejercicios = payload.ejercicios_detalle;
            if (typeof api.actualizarPauta === 'function') {
                await api.actualizarPauta(state.pautaEditandoId, payload);
            } else {
                await api.request(`/pautas/${state.pautaEditandoId}/`, { method: 'PATCH', body: JSON.stringify(payload) });
            }
        } else {
            await api.crearPauta(payload);
        }

        cerrarModalDosificacion();
        mostrarToast(
            state.pautaEditandoId
                ? '¡Pauta clínica actualizada con éxito!'
                : esSoloPlantilla
                    ? '¡Protocolo maestro guardado con éxito!'
                    : '¡Pauta clínica creada y asignada con éxito!',
            'success',
            1600
        );
        setTimeout(() => { window.location.href = 'pautas.html'; }, 900);
    } catch (error) {
        console.error('Error al guardar pauta:', error);
        mostrarToast(`Error al guardar: ${error.message || 'Comprueba los datos ingresados.'}`, 'error', 4500);
        if (btnFinal) {
            btnFinal.disabled = false;
            btnFinal.innerHTML = state.pautaEditandoId
                ? "<i class='bx bx-check-circle'></i> Confirmar Cambios de Pauta"
                : esSoloPlantilla
                    ? "<i class='bx bx-bookmark-alt'></i> Confirmar y Guardar Plantilla"
                    : "<i class='bx bx-check-circle'></i> Confirmar y Asignar Pauta";
        }
    }
};

try {
    if (state.pautaEditandoId) {
        payload.ejercicios = payload.ejercicios_detalle;
        if (typeof api.actualizarPauta === 'function') {
            await api.actualizarPauta(state.pautaEditandoId, payload);
        } else {
            await api.request(`/pautas/${state.pautaEditandoId}/`, { method: 'PATCH', body: JSON.stringify(payload) });
        }
    } else {
        await api.crearPauta(payload);
    }

    cerrarModalDosificacion();
    mostrarToast(
        state.pautaEditandoId
            ? '¡Pauta clínica actualizada con éxito!'
            : esSoloPlantilla
                ? '¡Protocolo maestro guardado con éxito!'
                : '¡Pauta clínica creada y asignada con éxito!',
        'success',
        1600
    );
    setTimeout(() => { window.location.href = 'pautas.html'; }, 900);
} catch (error) {
    console.error('Error al guardar pauta:', error);
    mostrarToast(`Error al guardar: ${error.message || 'Comprueba los datos ingresados.'}`, 'error', 4500);
    if (btnFinal) {
        btnFinal.disabled = false;
        btnFinal.innerHTML = state.pautaEditandoId
            ? "<i class='bx bx-check-circle'></i> Confirmar Cambios de Pauta"
            : esSoloPlantilla
                ? "<i class='bx bx-bookmark-alt'></i> Confirmar y Guardar Plantilla"
                : "<i class='bx bx-check-circle'></i> Confirmar y Asignar Pauta";
    }
}

function aplicarPautaAlFormulario(pauta) {
    const inputNombre = document.getElementById('pauta-nombre');
    if (inputNombre) inputNombre.value = (pauta.titulo || '').replace(/\[Protocolo\]\s*/i, '').trim();

    const textarea = document.getElementById('pauta-descripcion');
    if (textarea) textarea.value = pauta.notas || '';

    const selectFrec = document.getElementById('pauta-frecuencia');
    if (selectFrec && pauta.frecuencia_semanal) selectFrec.value = String(pauta.frecuencia_semanal);

    state.carrito = [];
    const detalles = Array.isArray(pauta.ejercicios_detalle) ? pauta.ejercicios_detalle : [];
    for (const d of detalles) {
        const idEj = Number(d.ejercicio_id ?? (d.ejercicio && typeof d.ejercicio === 'object' ? d.ejercicio.id : d.ejercicio));
        agregarAlCarrito(idEj, {
            series: aEntero(d.series, 3, 1),
            repeticiones: aEntero(d.repeticiones, 12, 1),
            unidad_medida: d.unidad_medida || 'REPS',
            descanso: aEntero(d.tiempo_descanso_segundos ?? d.descanso_seg, 60, 0),
        }, true);
    }
    renderizarCarrito();
    filtrarYRenderizarEjercicios();
}

async function cargarSelectorPlantillas() {
    const select = document.getElementById('select-plantilla-predefinida');
    const params = new URLSearchParams(window.location.search);

    try {
        const resp = typeof api.getPautas === 'function' ? await api.getPautas() : [];
        state.pautas = Array.isArray(resp) ? resp : (resp?.results || []);
        const plantillas = state.pautas.filter((p) => p.es_plantilla === true);

        if (select) {
            select.innerHTML = '<option value="">-- Sin plantilla (Prescripción manual) --</option>' +
                plantillas.map((pl) => `<option value="${pl.id}">📋 ${esc(pl.titulo)}</option>`).join('');

            select.addEventListener('change', (e) => {
                const id = Number.parseInt(e.target.value, 10);
                const pauta = id ? state.pautas.find((p) => p.id === id) : null;
                if (pauta) aplicarPautaAlFormulario(pauta);
            });
        }

        const idUrl = Number.parseInt(params.get('plantilla'), 10);
        if (idUrl) {
            const pauta = state.pautas.find((p) => p.id === idUrl);
            if (pauta) {
                if (select && pauta.es_plantilla) select.value = String(pauta.id);
                aplicarPautaAlFormulario(pauta);
            }
        }

        const editarId = Number.parseInt(params.get('editar'), 10);
        if (editarId) {
            state.pautaEditandoId = editarId;
            let pautaEditar = state.pautas.find((p) => p.id === editarId);
            if (!pautaEditar && typeof api.request === 'function') {
                pautaEditar = await api.request(`/pautas/${editarId}/`);
            }
            if (pautaEditar) {
                aplicarPautaAlFormulario(pautaEditar);

                const checkSoloPlantilla = document.getElementById('check-solo-plantilla');
                const selectPac = document.getElementById('select-paciente-pauta');
                const h2 = document.getElementById('titulo-pagina-pauta');

                if (pautaEditar.es_plantilla === true) {
                    if (checkSoloPlantilla) {
                        checkSoloPlantilla.checked = true;
                        checkSoloPlantilla.dispatchEvent(new Event('change'));
                        checkSoloPlantilla.disabled = true;
                    }
                    if (h2) h2.textContent = `Editar Plantilla Maestra #${editarId}`;
                } else {
                    if (checkSoloPlantilla) {
                        checkSoloPlantilla.checked = false;
                        checkSoloPlantilla.dispatchEvent(new Event('change'));
                        checkSoloPlantilla.disabled = true;
                    }
                    if (selectPac && pautaEditar.paciente) {
                        const idPac = typeof pautaEditar.paciente === 'object' ? pautaEditar.paciente.id : pautaEditar.paciente;
                        selectPac.value = String(idPac);
                    }
                    if (h2) h2.textContent = `Editar Pauta Prescrita #${editarId}`;
                }

                document.getElementById('btn-volver-pautas')?.classList.remove('is-hidden');
            }
        }
    } catch (error) {
        console.error('Error al cargar selector de plantillas:', error);
    }
}


async function cargarSelectorPacientes() {
    const select = document.getElementById('select-paciente-pauta');
    if (!select) return;

    try {
        const resp = await api.getMisPacientes();
        const pacientes = Array.isArray(resp) ? resp : Array.isArray(resp?.results) ? resp.results : resp ? [resp] : [];
        const pacienteUrlParam = new URLSearchParams(window.location.search).get('paciente');

        select.innerHTML = '<option value="">-- Seleccionar Paciente --</option>' +
            pacientes.map((p) => {
                const userId = p.user_id || ((p.user && typeof p.user === 'object') ? p.user.id : (p.user || p.id));
                const nombre = p.nombre_completo || (p.user && typeof p.user === 'object' ? `${p.user.first_name} ${p.user.last_name}`.trim() : '') || 'Paciente';
                const sel = pacienteUrlParam && (String(userId) === String(pacienteUrlParam) || String(p.id) === String(pacienteUrlParam)) ? 'selected' : '';
                return `<option value="${esc(userId)}" ${sel}>${esc(nombre)} (${esc(api.formatearRut(p.rut, 'Sin RUT'))})</option>`;
            }).join('');
    } catch (error) {
        console.error('Error al cargar selector de pacientes:', error);
    }
}

document.addEventListener('DOMContentLoaded', async () => {
    if (typeof api !== 'undefined' && !api.isAuthenticated()) {
        window.location.href = 'index.html';
        return;
    }

    inicializarEventosMapa();
    inicializarFiltrosBiomecanicos();

    document.getElementById('lista-ejercicios-disponibles')?.addEventListener('click', (e) => {
        const btn = e.target.closest('button[data-accion]');
        if (!btn) return;
        const { accion, id } = btn.dataset;
        if (accion === 'agregar') agregarAlCarrito(Number(id));
        else if (accion === 'media') {
            const ej = state.ejercicios.find((x) => x.id === Number(id));
            if (ej) verMultimedia(ej.nombre || ej.titulo || 'Ejercicio', resolverUrlMedia(ej));
        } else if (accion === 'info') {
            const ej = state.ejercicios.find((x) => x.id === Number(id));
            if (ej) verInfoEjercicio(ej);
        } else if (accion === 'areas') {
            const extra = btn.nextElementSibling;
            if (!extra) return;
            const oculto = extra.style.display === 'none';
            extra.style.display = oculto ? 'contents' : 'none';
            btn.textContent = oculto ? 'Ver menos' : btn.dataset.label;
        }
    });

    document.getElementById('carrito-items-container')?.addEventListener('click', (e) => {
        const btn = e.target.closest('[data-remove-idx]');
        if (btn) eliminarDelCarrito(Number(btn.dataset.removeIdx));
    });

    const checkSoloPlantilla = document.getElementById('check-solo-plantilla');
    const selectPaciente = document.getElementById('select-paciente-pauta');
    checkSoloPlantilla?.addEventListener('change', () => {
        if (!selectPaciente) return;
        selectPaciente.disabled = checkSoloPlantilla.checked;
        selectPaciente.style.opacity = checkSoloPlantilla.checked ? '0.5' : '1';
        if (checkSoloPlantilla.checked) selectPaciente.value = '';
    });

    document.getElementById('form-guardar-pauta')?.addEventListener('submit', (e) => {
        e.preventDefault();
        abrirModalDosificacion();
    });

    document.getElementById('input-buscar-ejercicio')?.addEventListener('input', filtrarYRenderizarEjercicios);

    await Promise.all([
        inicializarCatalogo(),
        cargarSelectorPacientes(),
    ]);
    await cargarSelectorPlantillas();
});