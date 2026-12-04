(function () {
    const savedTheme = localStorage.getItem('KineConnect_theme') || 'dark';
    const root = document.documentElement;
    root.setAttribute('data-theme', savedTheme);
    root.style.backgroundColor = savedTheme === 'dark' ? '#0b1220' : '#f8fafc';
    root.style.colorScheme = savedTheme;
})();

const RUTAS_MENU = [
    { id: 'inicio', href: 'inicio.html', icon: 'bx-home-alt', label: 'Inicio', title: 'Resumen Clínico', match: (p) => p.endsWith('/inicio.html') || p.endsWith('/') || p.endsWith('/frontend/') },
    { id: 'crear_pauta', href: 'crear_pauta.html', icon: 'bx-body', label: 'Prescribir Pauta', title: 'Prescribir Pauta', match: (p) => p.includes('crear_pauta') },
    { id: 'ejercicios', href: 'ejercicios.html', icon: 'bx-dumbbell', label: 'Catálogo Ejercicios', title: 'Catálogo de Ejercicios', match: (p) => p.includes('ejercicios') },
    { id: 'mensajes', href: 'mensajes.html', icon: 'bx-message-square-detail', label: 'Bandeja de Reportes', title: 'Bandeja de Reportes', match: (p) => p.includes('mensajes') },
    { id: 'pautas', href: 'pautas.html', icon: 'bx-clipboard', label: 'Pautas y Plantillas', title: 'Pautas y Plantillas', match: (p) => p.includes('pautas') },
    { id: 'pacientes', href: 'pacientes.html', icon: 'bx-group', label: 'Gestión Pacientes', title: 'Gestión de Pacientes', match: (p) => p.includes('pacientes') },
];

const TOURS_POR_PAGINA = {
    inicio: [
        {
            selector: '#card-kpi-alertas, .kpi-grid .card:nth-child(2)',
            emoji: '🚨',
            titulo: '1. Prioriza alertas clínicas (EVA ≥ 7)',
            texto: 'Revisa primero si algún paciente reportó dolor alto o detención tras entrenar en la app móvil para ajustar su pauta a tiempo.',
        },
        {
            selector: '#chart-eva, .chart-container, .content .grid-2 .card:first-child',
            emoji: '📈',
            titulo: '2. Evalúa la evolución del dolor',
            texto: 'Compara los últimos reportes EVA para verificar si el dolor disminuye entre sesiones antes de aumentar cargas.',
        },
        {
            selector: '#lista-pacientes-recientes, .content .grid-2:last-of-type .card:last-child',
            emoji: '👥',
            titulo: '3. Detecta incumplimiento de frecuencia',
            texto: 'Filtra con un clic a quienes superaron su ventana de frecuencia semanal y toca Prescribir para asignarles una rutina.',
        },
        {
            selector: '#btn-toggle-accesibilidad',
            emoji: '♿',
            titulo: '4. Accesibilidad visual inmediata',
            texto: 'Amplía el tamaño de texto o activa alto contraste en cualquier pantalla desde este panel.',
        },
    ],
    crear_pauta: [
        {
            selector: '#select-paciente, #select-plantilla, .prescribir-top-bar',
            emoji: '👤',
            titulo: '1. Elige paciente o Plantilla Maestra',
            texto: 'Selecciona al paciente destinatario o carga una plantilla guardada para precargar ejercicios en segundos.',
        },
        {
            selector: '#svg-map-wrapper',
            emoji: '🧍',
            titulo: '2. Explora el mapa anatómico inclusivo',
            texto: 'Cambia entre silueta Masculina, Femenina, Neutra o No binaria, alterna vista Frontal/Posterior y toca una zona muscular.',
        },
        {
            selector: '#input-buscar-ejercicio',
            emoji: '🔍',
            titulo: '3. Filtra entre 104 ejercicios clínicos',
            texto: 'Combina zona corporal, área clínica o búsqueda por nombre y pulsa + Añadir para sumar ejercicios a la pauta.',
        },
        {
            selector: '#panel-resumen-pauta',
            emoji: '📋',
            titulo: '4. Dosifica y guarda como pauta o plantilla',
            texto: 'Ajusta series, repeticiones o segundos de sostén, descanso e indicaciones, y asigna directo al móvil del paciente.',
        },
    ],
    ejercicios: [
        {
            selector: '.content input[type="text"], #buscar-ejercicio, .toolbar-pills-scroll',
            emoji: '🔎',
            titulo: '1. Filtra la biblioteca de 104 ejercicios',
            texto: 'Busca por nombre o filtra por zona anatómica y área clínica (Traumatología, Neurorehab, Adulto Mayor, VIH/SIDA, etc.).',
        },
        {
            selector: '.content .card',
            emoji: '🎥',
            titulo: '2. Ficha técnica y demostración visual',
            texto: 'Revisa los videos demostrativos y las 4 fases posturales que el paciente verá adaptadas en lenguaje claro en su celular.',
        },
        {
            selector: 'a[href*="crear_pauta"], .content .card button',
            emoji: '➕',
            titulo: '3. Prescribe directo desde el catálogo',
            texto: 'Envía cualquier ejercicio directamente al constructor de pautas sin perder tus filtros.',
        },
    ],
    mensajes: [
        {
            selector: '.content .kpi-grid, .content .stats-row, .content .card:first-of-type',
            emoji: '🚨',
            titulo: '1. Resumen y alertas EVA ≥ 7',
            texto: 'Revisa de un vistazo cuántos reportes están sin revisar, cuántas alertas de dolor alto existen y el promedio EVA.',
        },
        {
            selector: '.filter-tabs, .toolbar-pills-scroll, .content select',
            emoji: '🗂️',
            titulo: '2. Filtra por paciente o estado',
            texto: 'Usa estas pestañas para alternar entre Sin Revisar, Todos, Alertas EVA ≥ 7 o Revisados, o filtra por un paciente específico.',
        },
        {
            selector: '#lista-reportes .card, .feed-reportes .card, .reporte-card, .content .card:nth-of-type(2)',
            emoji: '📋',
            titulo: '3. Revisa cada registro clínico y registra revisión',
            texto: 'Aquí ves el detalle completo de cada sesión: dolor EVA (y su comparación previa), esfuerzo Borg, series completadas y comentarios. Registra la acción clínica y la nota de auditoría.',
            onBeforeEnter: () => {
                const botones = Array.from(document.querySelectorAll('button, .tab-btn, .pill'));
                const btnTodos = botones.find((b) => /^todos$/i.test(b.textContent.trim()));
                const sinPendientes = document.body.innerText.includes('No hay reportes pendientes en esta vista');
                if (sinPendientes && btnTodos) {
                    btnTodos.click();
                }
            },
        },
    ],
    pautas: [
        {
            selector: '.tab-btn, .toolbar-pills-scroll, .content .card:first-of-type',
            emoji: '📋',
            titulo: '1. Asignadas, Plantillas y Archivadas',
            texto: 'Supervisa las pautas asignadas a cada paciente, administra tus protocolos base reutilizables o restaura pautas archivadas.',
        },
        {
            selector: 'a[href*="crear_pauta"]',
            emoji: '➕',
            titulo: '2. Crea una nueva prescripción',
            texto: 'Abre el mapa anatómico para diseñar una rutina desde cero o a partir de una plantilla existente.',
        },
    ],
    pacientes: [
        {
            selector: '#btn-nuevo-paciente, .content button.btn-primary',
            emoji: '🧑‍⚕️',
            titulo: '1. Alta rápida con credenciales automáticas',
            texto: 'Registra pacientes con RUT o Pasaporte y género inclusivo; el sistema genera su usuario y clave temporal al instante.',
        },
        {
            selector: '#buscar-paciente, .content input[type="text"]',
            emoji: '🔍',
            titulo: '2. Busca por nombre, RUT o diagnóstico',
            texto: 'Localiza rápidamente cualquier ficha clínica dentro de tu cartera asignada.',
        },
        {
            selector: 'table, .table-responsive, .content .card',
            emoji: '📄',
            titulo: '3. Seguimiento clínico e Informe PDF',
            texto: 'Monitorea alertas EVA e incumplimiento de frecuencia, prescribe pautas o descarga el Informe PDF listo para ficha médica.',
        },
    ],
};

function actualizarBotonTema(theme) {
    const root = document.documentElement;
    const isDark = theme === 'dark';
    root.style.backgroundColor = isDark ? '#0b1220' : '#f8fafc';
    root.style.colorScheme = theme;

    const btnTheme = document.getElementById('btn-toggle-theme');
    if (!btnTheme) return;
    btnTheme.innerHTML = isDark
        ? "<i class='bx bx-sun' style='font-size: 1.15rem; color: #fbbf24;'></i>"
        : "<i class='bx bx-moon' style='font-size: 1.15rem;'></i>";
    btnTheme.setAttribute('title', isDark ? 'Cambiar a Modo Claro' : 'Cambiar a Modo Oscuro');
}

function actualizarBadgeAlertasSidebar(cantidad) {
    const badge = document.getElementById('kc-sidebar-alertas-badge');
    if (!badge) return;
    const n = Number(cantidad || 0);
    if (n > 0) {
        badge.textContent = n > 99 ? '99+' : String(n);
        badge.style.display = 'inline-flex';
    } else {
        badge.textContent = '0';
        badge.style.display = 'none';
    }
}

const escaparHtmlLayout = (texto) => String(texto ?? '').replace(/[&<>"']/g, (c) => (
    { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]
));

function capitalizarNombreProfesional(user) {
    if (!user || typeof user !== 'object') return 'Kinesiólogo';
    const fullFromParts = `${user.first_name || ''} ${user.last_name || ''}`.trim();
    const raw = (user.nombre_completo || fullFromParts || user.username || 'Kinesiólogo')
        .replace(/^@+\s*/, '')
        .trim();

    if (!raw) return 'Kinesiólogo';
    return raw
        .split(/\s+/)
        .map((parte) => parte.charAt(0).toUpperCase() + parte.slice(1).toLowerCase())
        .join(' ');
}

function obtenerPaginaActualId() {
    const path = window.location.pathname;
    const ruta = RUTAS_MENU.find((r) => r.match(path));
    return ruta ? ruta.id : 'inicio';
}

function resolverElementoVisible(selectorLista) {
    if (!selectorLista) return null;
    const partes = selectorLista.split(',').map((s) => s.trim()).filter(Boolean);
    for (const sel of partes) {
        try {
            const candidatos = document.querySelectorAll(sel);
            for (const el of candidatos) {
                const rect = el.getBoundingClientRect();
                if (rect.width > 0 && rect.height > 0) return el;
            }
        } catch {}
    }
    return null;
}

function asegurarEstilosYBurbujaTourWeb() {
    if (!document.getElementById('kc-tour-coachmark-styles')) {
        const style = document.createElement('style');
        style.id = 'kc-tour-coachmark-styles';
        style.textContent = `
            .kc-tour-backdrop {
                position: fixed;
                inset: 0;
                background: rgba(2, 6, 23, 0.65);
                z-index: 9998;
                display: none;
            }
            .kc-tour-backdrop.is-open {
                display: block;
            }
            .kc-tour-highlight {
                position: relative !important;
                z-index: 9999 !important;
                outline: 3px solid #38bdf8 !important;
                outline-offset: 4px !important;
                border-radius: 12px;
                box-shadow: 0 0 0 8px rgba(56, 189, 248, 0.24) !important;
                transition: outline 0.2s ease, box-shadow 0.2s ease;
            }
            .kc-coachmark-bubble {
                position: fixed;
                z-index: 10000;
                width: min(380px, calc(100vw - 24px));
                background: #0f172a;
                color: #f8fafc;
                border: 2px solid #38bdf8;
                border-radius: 16px;
                padding: 16px 18px;
                box-shadow: 0 20px 45px rgba(2, 6, 23, 0.72), 0 0 0 1px rgba(56, 189, 248, 0.25);
                display: none;
            }
            .kc-coachmark-bubble.is-open {
                display: block;
            }
            .kc-coachmark-arrow {
                position: absolute;
                width: 14px;
                height: 14px;
                background: #0f172a;
                border-left: 2px solid #38bdf8;
                border-top: 2px solid #38bdf8;
                transform: rotate(45deg);
            }
            .kc-coachmark-bubble[data-pos="bottom"] .kc-coachmark-arrow {
                top: -8px;
                left: var(--arrow-left, 28px);
                transform: rotate(45deg);
            }
            .kc-coachmark-bubble[data-pos="top"] .kc-coachmark-arrow {
                bottom: -8px;
                left: var(--arrow-left, 28px);
                transform: rotate(225deg);
            }
            .kc-coachmark-bubble[data-pos="center"] .kc-coachmark-arrow {
                display: none;
            }
            .kc-coachmark-header {
                display: flex;
                align-items: center;
                justify-content: space-between;
                gap: 8px;
                margin-bottom: 8px;
            }
            .kc-coachmark-badge {
                font-size: 0.74rem;
                font-weight: 800;
                padding: 3px 10px;
                border-radius: 999px;
                background: rgba(56, 189, 248, 0.18);
                color: #7dd3fc;
            }
            .kc-coachmark-dots {
                display: flex;
                gap: 5px;
                margin: 12px 0 14px;
            }
            .kc-coachmark-dot {
                height: 5px;
                flex: 1;
                border-radius: 999px;
                background: #1e293b;
            }
            .kc-coachmark-dot.is-active {
                background: #38bdf8;
            }
            .kc-coachmark-footer {
                display: flex;
                align-items: center;
                justify-content: space-between;
                gap: 8px;
            }
            .btn-topbar-labeled {
                display: inline-flex;
                align-items: center;
                gap: 6px;
                font-weight: 700;
                font-size: 0.8rem;
                white-space: nowrap;
            }
            .kc-sidebar-badge {
                margin-left: auto;
                display: none;
                align-items: center;
                justify-content: center;
                min-width: 20px;
                height: 20px;
                padding: 0 6px;
                border-radius: 999px;
                background: #ef4444;
                color: #ffffff;
                font-size: 0.72rem;
                font-weight: 800;
                line-height: 1;
            }

            /* ─── Responsive Móvil Global (≤ 768px) ─── */
            @media (max-width: 768px) {
                html, body {
                    overflow-x: hidden !important;
                    max-width: 100vw !important;
                }
                .app-shell, .main {
                    width: 100% !important;
                    max-width: 100vw !important;
                    margin-left: 0 !important;
                    overflow-x: hidden !important;
                }
                .topbar {
                    display: flex !important;
                    flex-wrap: wrap !important;
                    align-items: center !important;
                    justify-content: space-between !important;
                    gap: 8px !important;
                    height: auto !important;
                    min-height: 0 !important;
                    padding: 10px 12px !important;
                    position: sticky !important;
                    top: 0 !important;
                    z-index: 900 !important;
                }
                .topbar-left {
                    width: 100% !important;
                    flex: 1 1 100% !important;
                    display: flex !important;
                    align-items: center !important;
                    gap: 10px !important;
                    min-width: 0 !important;
                }
                .topbar-title {
                    font-size: 1.08rem !important;
                    line-height: 1.25 !important;
                    white-space: nowrap !important;
                    overflow: hidden !important;
                    text-overflow: ellipsis !important;
                    flex: 1 !important;
                }
                .topbar-right {
                    width: 100% !important;
                    flex: 1 1 100% !important;
                    display: flex !important;
                    align-items: center !important;
                    justify-content: flex-start !important;
                    gap: 6px !important;
                    position: static !important;
                    transform: none !important;
                    overflow-x: auto !important;
                    padding-top: 2px !important;
                    scrollbar-width: none;
                }
                .topbar-right::-webkit-scrollbar {
                    display: none;
                }
                .topbar-right .btn-topbar-labeled {
                    padding: 6px 10px !important;
                    font-size: 0.76rem !important;
                    flex-shrink: 0 !important;
                }
                .topbar-right #btn-toggle-theme {
                    padding: 6px 9px !important;
                    flex-shrink: 0 !important;
                }
                .topbar-right .user-tag {
                    margin-left: auto !important;
                    max-width: 135px !important;
                    overflow: hidden !important;
                    text-overflow: ellipsis !important;
                    white-space: nowrap !important;
                    font-size: 0.76rem !important;
                    flex-shrink: 0 !important;
                }
                .content {
                    padding: 14px 12px 32px !important;
                    max-width: 100vw !important;
                }
                .sidebar {
                    height: 100dvh !important;
                    max-height: 100dvh !important;
                    z-index: 1500 !important;
                }
                .kc-coachmark-bubble {
                    left: 12px !important;
                    right: 12px !important;
                    bottom: 14px !important;
                    top: auto !important;
                    width: auto !important;
                    max-width: calc(100vw - 24px) !important;
                }
                .kc-coachmark-arrow {
                    display: none !important;
                }
            }
        `;
        document.head.appendChild(style);
    }

    if (!document.getElementById('kc-tour-backdrop')) {
        const backdrop = document.createElement('div');
        backdrop.id = 'kc-tour-backdrop';
        backdrop.className = 'kc-tour-backdrop';
        document.body.appendChild(backdrop);
    }

    if (!document.getElementById('kc-onboarding-modal')) {
        const bubble = document.createElement('div');
        bubble.id = 'kc-onboarding-modal';
        bubble.className = 'kc-coachmark-bubble';
        bubble.setAttribute('role', 'dialog');
        bubble.setAttribute('aria-modal', 'true');
        bubble.setAttribute('aria-labelledby', 'kc-tour-titulo');
        bubble.innerHTML = `
            <div class="kc-coachmark-arrow" aria-hidden="true"></div>
            <div class="kc-coachmark-header">
                <span class="kc-coachmark-badge" id="kc-tour-badge">💡 Tip 1 de 3</span>
                <button type="button" id="kc-tour-btn-cerrar"
                    aria-label="Cerrar guía rápida"
                    style="background: transparent; border: none; color: #94a3b8; font-size: 1.15rem; cursor: pointer; padding: 2px 6px;">
                    ✕
                </button>
            </div>
            <h3 id="kc-tour-titulo" style="margin: 0 0 6px; font-size: 1.02rem; font-weight: 800; color: #f8fafc;"></h3>
            <p id="kc-tour-texto" style="margin: 0; font-size: 0.86rem; line-height: 1.5; color: #cbd5e1;"></p>
            <div class="kc-coachmark-dots" id="kc-tour-dots-wrap" aria-hidden="true"></div>
            <div class="kc-coachmark-footer">
                <button type="button" id="kc-tour-btn-saltar"
                    style="background: transparent; border: none; color: #94a3b8; font-size: 0.8rem; font-weight: 700; cursor: pointer; padding: 6px 4px;">
                    Saltar guía
                </button>
                <div style="display: flex; gap: 6px;">
                    <button type="button" class="btn btn-secondary btn-sm" id="kc-tour-btn-anterior">
                        Anterior
                    </button>
                    <button type="button" class="btn btn-primary btn-sm" id="kc-tour-btn-siguiente">
                        Siguiente 👉
                    </button>
                </div>
            </div>
        `;
        document.body.appendChild(bubble);
    }
}

let indiceTourWeb = 0;
let pasosTourWebActivos = [];
let elementoResaltadoActual = null;

function limpiarResaltadoTourWeb() {
    if (elementoResaltadoActual) {
        elementoResaltadoActual.classList.remove('kc-tour-highlight');
        elementoResaltadoActual = null;
    }
}

function posicionarBurbujaSobreElemento(elTarget) {
    const bubble = document.getElementById('kc-onboarding-modal');
    if (!bubble) return;

    const vw = window.innerWidth;
    const vh = window.innerHeight;

    if (vw <= 768) {
        bubble.setAttribute('data-pos', 'center');
        return;
    }

    const rectBubble = bubble.getBoundingClientRect();
    const bWidth = rectBubble.width || Math.min(380, vw - 24);
    const bHeight = rectBubble.height || 205;

    if (!elTarget) {
        bubble.setAttribute('data-pos', 'center');
        bubble.style.left = `${Math.max(12, (vw - bWidth) / 2)}px`;
        bubble.style.top = `${Math.max(16, (vh - bHeight) / 2)}px`;
        return;
    }

    const rect = elTarget.getBoundingClientRect();
    const espacioAbajo = vh - rect.bottom;
    const espacioArriba = rect.top;

    let pos = 'bottom';
    let top = rect.bottom + 14;

    if (espacioAbajo < bHeight + 24 && espacioArriba > bHeight + 24) {
        pos = 'top';
        top = rect.top - bHeight - 14;
    } else if (espacioAbajo < bHeight + 24) {
        pos = 'center';
        top = Math.max(16, (vh - bHeight) / 2);
    }

    const centroTarget = rect.left + rect.width / 2;
    let left = centroTarget - bWidth / 2;
    left = Math.max(12, Math.min(vw - bWidth - 12, left));

    const arrowLeft = Math.max(18, Math.min(bWidth - 32, centroTarget - left - 7));

    bubble.setAttribute('data-pos', pos);
    bubble.style.left = `${Math.round(left)}px`;
    bubble.style.top = `${Math.round(top)}px`;
    bubble.style.setProperty('--arrow-left', `${Math.round(arrowLeft)}px`);
}

function renderizarPasoTourWeb(indice) {
    if (!pasosTourWebActivos.length) return;
    indiceTourWeb = Math.max(0, Math.min(pasosTourWebActivos.length - 1, indice));
    const pasoObj = pasosTourWebActivos[indiceTourWeb];
    const esUltimo = indiceTourWeb === pasosTourWebActivos.length - 1;

    limpiarResaltadoTourWeb();

    if (typeof pasoObj.onBeforeEnter === 'function') {
        try { pasoObj.onBeforeEnter(); } catch {}
    }

    const target = resolverElementoVisible(pasoObj.selector);
    if (target) {
        target.scrollIntoView({ behavior: 'smooth', block: 'center' });
        target.classList.add('kc-tour-highlight');
        elementoResaltadoActual = target;
    }

    const badge = document.getElementById('kc-tour-badge');
    const titulo = document.getElementById('kc-tour-titulo');
    const texto = document.getElementById('kc-tour-texto');
    const dotsWrap = document.getElementById('kc-tour-dots-wrap');
    const btnAnterior = document.getElementById('kc-tour-btn-anterior');
    const btnSiguiente = document.getElementById('kc-tour-btn-siguiente');

    if (badge) badge.textContent = `${pasoObj.emoji || '💡'} Paso ${indiceTourWeb + 1} de ${pasosTourWebActivos.length}`;
    if (titulo) titulo.textContent = pasoObj.titulo;
    if (texto) texto.textContent = pasoObj.texto;

    if (dotsWrap) {
        dotsWrap.innerHTML = pasosTourWebActivos
            .map((_, idx) => `<span class="kc-coachmark-dot ${idx === indiceTourWeb ? 'is-active' : ''}"></span>`)
            .join('');
    }

    if (btnAnterior) {
        btnAnterior.style.display = indiceTourWeb > 0 ? 'inline-flex' : 'none';
    }

    if (btnSiguiente) {
        btnSiguiente.textContent = esUltimo ? '¡Entendido! 👍' : 'Siguiente 👉';
    }

    requestAnimationFrame(() => posicionarBurbujaSobreElemento(target));
    setTimeout(() => posicionarBurbujaSobreElemento(target), 260);
}

function cerrarTourWeb(marcarComoVisto = true) {
    const pageId = obtenerPaginaActualId();
    if (marcarComoVisto) {
        try {
            localStorage.setItem(`kc_tour_v2_${pageId}`, '1');
            localStorage.setItem('kc_tour_v2', '1');
        } catch {}
    }
    limpiarResaltadoTourWeb();
    document.getElementById('kc-tour-backdrop')?.classList.remove('is-open');
    document.getElementById('kc-onboarding-modal')?.classList.remove('is-open');
    document.getElementById('btn-guia-rapida')?.focus();
}

window.abrirGuiaRapidaWeb = function (pasoInicial = 0) {
    const pageId = obtenerPaginaActualId();
    pasosTourWebActivos = TOURS_POR_PAGINA[pageId] || TOURS_POR_PAGINA.inicio;
    asegurarEstilosYBurbujaTourWeb();
    document.getElementById('kc-tour-backdrop')?.classList.add('is-open');
    document.getElementById('kc-onboarding-modal')?.classList.add('is-open');
    renderizarPasoTourWeb(pasoInicial);
    document.getElementById('kc-tour-btn-siguiente')?.focus();
};

document.addEventListener('DOMContentLoaded', () => {
    const path = window.location.pathname;
    const rutaActiva = RUTAS_MENU.find((r) => r.match(path));
    const tituloPagina = rutaActiva ? rutaActiva.title : 'Panel Clínico';
    const pageId = obtenerPaginaActualId();

    const navLinks = RUTAS_MENU.map((r) => {
        const badgeHtml = r.id === 'mensajes'
            ? `<span id="kc-sidebar-alertas-badge" class="kc-sidebar-badge" aria-label="Alertas críticas pendientes">0</span>`
            : '';
        return `
            <a href="${r.href}" class="${r === rutaActiva ? 'active' : ''}">
                <i class='bx ${r.icon}'></i>
                <span>${r.label}</span>
                ${badgeHtml}
            </a>
        `;
    }).join('');

    const sidebarHTML = `
        <aside class="sidebar" id="sidebar">
            <div class="sidebar-brand-row" style="display: flex; align-items: center; justify-content: space-between; gap: 8px; padding: 6px 12px 18px; margin: 0 12px 18px; border-bottom: 1px solid rgba(255, 255, 255, 0.08);">
                <a href="inicio.html" style="display: flex; align-items: center; justify-content: flex-start; gap: 10px; text-decoration: none; background: transparent;">
                    <svg width="36" height="36" viewBox="3 3 58 58" fill="none" xmlns="http://www.w3.org/2000/svg" style="flex-shrink: 0; display: block;" aria-hidden="true">
                        <defs>
                            <linearGradient id="waveCyanSidebar" x1="14" y1="14" x2="46" y2="38" gradientUnits="userSpaceOnUse">
                                <stop offset="0%" stop-color="#7DD3FC" />
                                <stop offset="100%" stop-color="#38BDF8" />
                            </linearGradient>
                            <linearGradient id="waveWhiteSidebar" x1="50" y1="50" x2="18" y2="26" gradientUnits="userSpaceOnUse">
                                <stop offset="0%" stop-color="#FFFFFF" />
                                <stop offset="100%" stop-color="#BAE6FD" />
                            </linearGradient>
                        </defs>
                        <circle cx="32" cy="32" r="28" fill="#FFFFFF" fill-opacity="0.07" stroke="#38BDF8" stroke-opacity="0.32" stroke-width="1.5" />
                        <path d="M16 36C16 20 26 14 46 20C36 21 27 27 24 38C20.5 38.5 17.5 37.5 16 36Z" fill="url(#waveCyanSidebar)" />
                        <path d="M48 28C48 44 38 50 18 44C28 43 37 37 40 26C43.5 25.5 46.5 26.5 48 28Z" fill="url(#waveWhiteSidebar)" />
                        <circle cx="32" cy="32" r="7.5" fill="#38BDF8" fill-opacity="0.24" />
                        <circle cx="32" cy="32" r="4.3" fill="#38BDF8" />
                    </svg>
                    <div class="brand" style="margin: 0; padding: 0; width: auto; border: none; text-align: left; font-size: 1.38rem; line-height: 1; display: inline-flex; align-items: center; transform: translateY(1px);">Kine<span>Connect</span></div>
                </a>
                <button type="button" id="btn-close-sidebar" class="btn-close-sidebar-mobile" title="Cerrar Menú" aria-label="Cerrar Menú">
                    <i class='bx bx-x'></i>
                </button>
            </div>
            <nav>${navLinks}</nav>
            <div class="sidebar-footer">
                <button type="button" class="btn-logout" onclick="api.logout()">
                    <i class='bx bx-log-out'></i> Cerrar Sesión
                </button>
            </div>
        </aside>
    `;

    const topbarHTML = `
        <header class="topbar">
            <div class="topbar-left" style="display: flex; align-items: center; gap: 10px; min-width: 0; flex: 1;">
                <button id="btn-toggle-sidebar" class="btn btn-secondary btn-sm" title="Ocultar/Mostrar Menú" aria-label="Menú">
                    <i class='bx bx-menu' style="font-size: 1.2rem;"></i>
                </button>
                <h1 class="topbar-title" style="margin: 0; font-size: 1.35rem; font-weight: 700; color: var(--azul-900);">${tituloPagina}</h1>
            </div>
            <div class="topbar-right" style="display: flex; align-items: center; gap: 8px; flex-shrink: 0;">
                <button type="button" id="btn-guia-rapida" class="btn btn-secondary btn-sm btn-topbar-labeled"
                    title="Abrir guía interactiva de esta página" aria-label="Guía rápida">
                    <span aria-hidden="true">💡</span>
                    <span>Guía rápida</span>
                </button>
                <button type="button" id="btn-toggle-accesibilidad" class="btn btn-secondary btn-sm btn-topbar-labeled"
                    title="Opciones de Accesibilidad" aria-label="Accesibilidad" aria-expanded="false">
                    <span aria-hidden="true">♿</span>
                    <span>Accesibilidad</span>
                </button>
                <button type="button" id="btn-toggle-theme" class="btn btn-secondary btn-sm" title="Cambiar Tema" aria-label="Cambiar Tema">
                    <i class='bx bx-moon' style="font-size: 1.15rem;"></i>
                </button>
                <div class="user-tag" id="user-display">
                    <i class='bx bx-user-circle'></i> <span>Cargando...</span>
                </div>
            </div>
        </header>
    `;

    const appShell = document.querySelector('.app-shell');
    const main = document.querySelector('.main');

    if (appShell && !document.getElementById('sidebar')) appShell.insertAdjacentHTML('afterbegin', sidebarHTML);
    if (main && !document.querySelector('.topbar')) main.insertAdjacentHTML('afterbegin', topbarHTML);

    const matchTitulo = document.title.match(/^\((\d+)\s+alerta/);
    if (matchTitulo) actualizarBadgeAlertasSidebar(Number(matchTitulo[1]));

    window.addEventListener('kc:alertas-actualizadas', (e) => {
        actualizarBadgeAlertasSidebar(e.detail?.alertasCriticas ?? 0);
    });

    asegurarEstilosYBurbujaTourWeb();

    document.getElementById('btn-guia-rapida')?.addEventListener('click', () => {
        window.abrirGuiaRapidaWeb(0);
    });

    document.getElementById('kc-tour-btn-saltar')?.addEventListener('click', () => cerrarTourWeb(true));
    document.getElementById('kc-tour-btn-cerrar')?.addEventListener('click', () => cerrarTourWeb(true));
    document.getElementById('kc-tour-btn-anterior')?.addEventListener('click', () => {
        renderizarPasoTourWeb(indiceTourWeb - 1);
    });
    document.getElementById('kc-tour-btn-siguiente')?.addEventListener('click', () => {
        if (indiceTourWeb < pasosTourWebActivos.length - 1) {
            renderizarPasoTourWeb(indiceTourWeb + 1);
        } else {
            cerrarTourWeb(true);
        }
    });

    document.getElementById('kc-tour-backdrop')?.addEventListener('click', () => cerrarTourWeb(true));

    window.addEventListener('resize', () => {
        if (window.innerWidth > 768) sidebar?.classList.remove('is-open');
        if (document.getElementById('kc-onboarding-modal')?.classList.contains('is-open')) {
            posicionarBurbujaSobreElemento(elementoResaltadoActual);
        }
    });

    document.addEventListener('keydown', (e) => {
        if (e.key === 'Escape') {
            const modal = document.getElementById('kc-onboarding-modal');
            if (modal?.classList.contains('is-open')) cerrarTourWeb(true);
        }
    });

    try {
        if (!localStorage.getItem(`kc_tour_v2_${pageId}`)) {
            setTimeout(() => window.abrirGuiaRapidaWeb(0), 500);
        }
    } catch {}

    const sidebar = document.getElementById('sidebar');
    document.getElementById('btn-toggle-sidebar')?.addEventListener('click', (e) => {
        e.preventDefault();
        if (!sidebar) return;
        if (window.innerWidth <= 768) {
            sidebar.classList.toggle('is-open');
        } else {
            sidebar.classList.toggle('is-collapsed');
            main?.classList.toggle('sidebar-collapsed');
        }
    });

    document.getElementById('btn-close-sidebar')?.addEventListener('click', (e) => {
        e.preventDefault();
        sidebar?.classList.remove('is-open');
    });

    sidebar?.querySelector('nav')?.addEventListener('click', (e) => {
        if (e.target.closest('a') && window.innerWidth <= 768) {
            sidebar.classList.remove('is-open');
        }
    });

    const currentTheme = document.documentElement.getAttribute('data-theme') || 'dark';
    actualizarBotonTema(currentTheme);

    document.getElementById('btn-toggle-theme')?.addEventListener('click', () => {
        const activeTheme = document.documentElement.getAttribute('data-theme') || 'dark';
        const nextTheme = activeTheme === 'dark' ? 'light' : 'dark';
        document.documentElement.setAttribute('data-theme', nextTheme);
        localStorage.setItem('KineConnect_theme', nextTheme);
        actualizarBotonTema(nextTheme);
    });

    window.addEventListener('storage', (e) => {
        if ((e.key === 'KineConnect_theme' || e.key === 'kineconnect_theme') && e.newValue) {
            document.documentElement.setAttribute('data-theme', e.newValue);
            actualizarBotonTema(e.newValue);
        }
        if (e.key === 'KineConnect_access_token' && !e.newValue) {
            window.location.replace('index.html');
        }
    });

    if (typeof api !== 'undefined') {
        const userTag = document.getElementById('user-display');
        const pintarUsuario = (u) => {
            if (!u || !userTag) return;
            userTag.innerHTML = `<i class='bx bx-user-circle'></i> <span>${escaparHtmlLayout(capitalizarNombreProfesional(u))}</span>`;
        };

        pintarUsuario(api.getUser?.());
        api.validarSesionReal?.().then(pintarUsuario).catch(() => {});
    }
});

(function cargarScriptAccesibilidad() {
    if (document.querySelector('script[src*="accesibilidad.js"]')) return;
    const scriptActual = document.currentScript || document.querySelector('script[src*="layout.js"]');
    const base = scriptActual ? scriptActual.src.replace(/layout\.js(\?.*)?$/, '') : '/js/';
    const s = document.createElement('script');
    s.src = base + 'accesibilidad.js?v=3';
    document.body.appendChild(s);
})();