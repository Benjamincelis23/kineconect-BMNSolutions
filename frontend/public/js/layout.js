(function () {
    const savedTheme = localStorage.getItem('KineConnect_theme') || 'dark';
    const root = document.documentElement;
    root.setAttribute('data-theme', savedTheme);
    root.style.backgroundColor = savedTheme === 'dark' ? '#0b1220' : '#f8fafc';
    root.style.colorScheme = savedTheme;
})();

const RUTAS_MENU = [
    { href: 'inicio.html', icon: 'bx-home-alt', label: 'Inicio', title: 'Resumen Clínico', match: (p) => p.endsWith('/inicio.html') || p.endsWith('/') || p.endsWith('/frontend/') },
    { href: 'crear_pauta.html', icon: 'bx-body', label: 'Prescribir Pauta', title: 'Prescribir Pauta', match: (p) => p.includes('crear_pauta') },
    { href: 'ejercicios.html', icon: 'bx-dumbbell', label: 'Catálogo Ejercicios', title: 'Catálogo de Ejercicios', match: (p) => p.includes('ejercicios') },
    { href: 'mensajes.html', icon: 'bx-message-square-detail', label: 'Bandeja de Reportes', title: 'Bandeja de Reportes', match: (p) => p.includes('mensajes') },
    { href: 'pautas.html', icon: 'bx-clipboard', label: 'Pautas y Plantillas', title: 'Pautas y Plantillas', match: (p) => p.includes('pautas') },
    { href: 'pacientes.html', icon: 'bx-group', label: 'Gestión Pacientes', title: 'Gestión de Pacientes', match: (p) => p.includes('pacientes') },
];

const TOUR_WEB_PASOS = [
    {
        paso: 1,
        badge: 'Paso 1 de 3',
        icono: 'bx-group',
        titulo: 'Gestiona tus pacientes',
        texto: 'Registra a tus pacientes y revisa de un vistazo quién lleva más de 3 días sin entrenar.',
        accion: 'Ir a Gestión de Pacientes',
        href: 'pacientes.html',
    },
    {
        paso: 2,
        badge: 'Paso 2 de 3',
        icono: 'bx-body',
        titulo: 'Prescribe con el mapa anatómico',
        texto: 'Selecciona la zona del cuerpo, filtra entre 104 ejercicios y arma pautas o plantillas en segundos.',
        accion: 'Ir a Prescribir Pauta',
        href: 'crear_pauta.html',
    },
    {
        paso: 3,
        badge: 'Paso 3 de 3',
        icono: 'bx-error-circle',
        titulo: 'Monitorea alertas clínicas',
        texto: 'La Bandeja de Reportes prioriza automáticamente los casos con dolor elevado (EVA ≥ 6) para que ajustes a tiempo.',
        accion: 'Ver Bandeja de Reportes',
        href: 'mensajes.html',
    },
];

const KEY_TOUR_WEB = 'kc_tour_visto';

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

function asegurarEstilosYModalTour() {
    if (!document.getElementById('kc-tour-web-styles')) {
        const style = document.createElement('style');
        style.id = 'kc-tour-web-styles';
        style.textContent = `
            .kc-tour-backdrop {
                position: fixed;
                inset: 0;
                background: rgba(2, 6, 23, 0.74);
                backdrop-filter: blur(3px);
                z-index: 10000;
                display: none;
                align-items: center;
                justify-content: center;
                padding: 16px;
            }
            .kc-tour-backdrop.is-open {
                display: flex;
            }
            .kc-tour-card {
                width: 100%;
                max-width: 470px;
                background: #ffffff;
                color: #0f172a;
                border: 1px solid #cbd5e1;
                border-radius: 16px;
                padding: 22px 24px;
                box-shadow: 0 24px 50px rgba(2, 6, 23, 0.45);
            }
            [data-theme="dark"] .kc-tour-card {
                background: #131d31;
                color: #f8fafc;
                border-color: #24344d;
            }
            .kc-tour-top {
                display: flex;
                align-items: center;
                justify-content: space-between;
                gap: 12px;
                margin-bottom: 14px;
            }
            .kc-tour-step-pill {
                font-size: 0.75rem;
                font-weight: 700;
                padding: 4px 10px;
                border-radius: 999px;
                background: rgba(2, 132, 199, 0.14);
                color: #0284c7;
            }
            [data-theme="dark"] .kc-tour-step-pill {
                background: rgba(56, 189, 248, 0.16);
                color: #38bdf8;
            }
            .kc-tour-icon-wrap {
                width: 44px;
                height: 44px;
                border-radius: 12px;
                display: inline-flex;
                align-items: center;
                justify-content: center;
                background: rgba(2, 132, 199, 0.14);
                color: #0284c7;
                font-size: 1.5rem;
                margin-bottom: 12px;
            }
            [data-theme="dark"] .kc-tour-icon-wrap {
                background: rgba(56, 189, 248, 0.16);
                color: #38bdf8;
            }
            .kc-tour-dots {
                display: flex;
                gap: 6px;
                margin: 16px 0 18px;
            }
            .kc-tour-dot {
                height: 6px;
                flex: 1;
                border-radius: 999px;
                background: #cbd5e1;
                transition: background 0.2s ease;
            }
            [data-theme="dark"] .kc-tour-dot {
                background: #24344d;
            }
            .kc-tour-dot.is-active {
                background: #0284c7;
            }
            [data-theme="dark"] .kc-tour-dot.is-active {
                background: #38bdf8;
            }
            .kc-tour-footer {
                display: flex;
                align-items: center;
                justify-content: space-between;
                gap: 10px;
                flex-wrap: wrap;
            }
            .kc-tour-nav-group {
                display: flex;
                align-items: center;
                gap: 8px;
                margin-left: auto;
            }
            .btn-topbar-labeled {
                display: inline-flex;
                align-items: center;
                gap: 6px;
                font-weight: 600;
                font-size: 0.8rem;
                white-space: nowrap;
            }
        `;
        document.head.appendChild(style);
    }

    if (!document.getElementById('kc-onboarding-modal')) {
        const modal = document.createElement('div');
        modal.id = 'kc-onboarding-modal';
        modal.className = 'kc-tour-backdrop';
        modal.setAttribute('role', 'dialog');
        modal.setAttribute('aria-modal', 'true');
        modal.setAttribute('aria-labelledby', 'kc-tour-titulo');
        modal.innerHTML = `
            <div class="kc-tour-card">
                <div class="kc-tour-top">
                    <span class="kc-tour-step-pill" id="kc-tour-badge">Paso 1 de 3</span>
                    <button type="button" class="btn btn-secondary btn-sm" id="kc-tour-btn-cerrar"
                        aria-label="Cerrar guía rápida" title="Cerrar guía">
                        <i class='bx bx-x' style="font-size: 1.2rem;"></i>
                    </button>
                </div>

                <div class="kc-tour-icon-wrap">
                    <i class='bx bx-group' id="kc-tour-icono"></i>
                </div>

                <h3 id="kc-tour-titulo" style="margin: 0 0 8px; font-size: 1.15rem; font-weight: 700;"></h3>
                <p id="kc-tour-texto" style="margin: 0; font-size: 0.92rem; line-height: 1.55; opacity: 0.9;"></p>

                <div class="kc-tour-dots" aria-hidden="true">
                    <span class="kc-tour-dot" data-dot="0"></span>
                    <span class="kc-tour-dot" data-dot="1"></span>
                    <span class="kc-tour-dot" data-dot="2"></span>
                </div>

                <div class="kc-tour-footer">
                    <button type="button" class="btn btn-secondary btn-sm" id="kc-tour-btn-saltar">
                        Saltar guía
                    </button>
                    <div class="kc-tour-nav-group">
                        <button type="button" class="btn btn-secondary btn-sm" id="kc-tour-btn-anterior">
                            Anterior
                        </button>
                        <button type="button" class="btn btn-primary btn-sm" id="kc-tour-btn-siguiente">
                            Siguiente (1/3)
                        </button>
                    </div>
                </div>
            </div>
        `;
        document.body.appendChild(modal);
    }
}

let indiceTourActual = 0;

function renderizarPasoTour(indice) {
    indiceTourActual = Math.max(0, Math.min(TOUR_WEB_PASOS.length - 1, indice));
    const pasoObj = TOUR_WEB_PASOS[indiceTourActual];
    const esUltimo = indiceTourActual === TOUR_WEB_PASOS.length - 1;

    const badge = document.getElementById('kc-tour-badge');
    const icono = document.getElementById('kc-tour-icono');
    const titulo = document.getElementById('kc-tour-titulo');
    const texto = document.getElementById('kc-tour-texto');
    const btnAnterior = document.getElementById('kc-tour-btn-anterior');
    const btnSiguiente = document.getElementById('kc-tour-btn-siguiente');

    if (badge) badge.textContent = pasoObj.badge;
    if (icono) icono.className = `bx ${pasoObj.icono}`;
    if (titulo) titulo.textContent = pasoObj.titulo;
    if (texto) texto.textContent = pasoObj.texto;

    if (btnAnterior) {
        btnAnterior.style.display = indiceTourActual > 0 ? 'inline-flex' : 'none';
    }

    if (btnSiguiente) {
        btnSiguiente.textContent = esUltimo
            ? '¡Entendido, empezar!'
            : `Siguiente (${indiceTourActual + 1}/3)`;
    }

    document.querySelectorAll('#kc-onboarding-modal .kc-tour-dot').forEach((dot, idx) => {
        dot.classList.toggle('is-active', idx === indiceTourActual);
    });
}

function cerrarTourWeb(marcarComoVisto = true) {
    if (marcarComoVisto) {
        try { localStorage.setItem(KEY_TOUR_WEB, '1'); } catch {}
    }
    const modal = document.getElementById('kc-onboarding-modal');
    if (modal) modal.classList.remove('is-open');
    document.getElementById('btn-guia-rapida')?.focus();
}

window.abrirGuiaRapidaWeb = function (pasoInicial = 0) {
    asegurarEstilosYModalTour();
    renderizarPasoTour(pasoInicial);
    const modal = document.getElementById('kc-onboarding-modal');
    if (modal) {
        modal.classList.add('is-open');
        document.getElementById('kc-tour-btn-siguiente')?.focus();
    }
};

document.addEventListener('DOMContentLoaded', () => {
    const path = window.location.pathname;
    const rutaActiva = RUTAS_MENU.find((r) => r.match(path));
    const tituloPagina = rutaActiva ? rutaActiva.title : 'Panel Clínico';

    const navLinks = RUTAS_MENU.map((r) => `
        <a href="${r.href}" class="${r === rutaActiva ? 'active' : ''}">
            <i class='bx ${r.icon}'></i> ${r.label}
        </a>
    `).join('');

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
                    title="Abrir guía rápida de uso" aria-label="Guía rápida">
                    <i class='bx bx-help-circle' style="font-size: 1.12rem;"></i>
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

    asegurarEstilosYModalTour();

    document.getElementById('btn-guia-rapida')?.addEventListener('click', () => {
        window.abrirGuiaRapidaWeb(0);
    });

    document.getElementById('kc-tour-btn-saltar')?.addEventListener('click', () => cerrarTourWeb(true));
    document.getElementById('kc-tour-btn-cerrar')?.addEventListener('click', () => cerrarTourWeb(true));
    document.getElementById('kc-tour-btn-anterior')?.addEventListener('click', () => {
        renderizarPasoTour(indiceTourActual - 1);
    });
    document.getElementById('kc-tour-btn-siguiente')?.addEventListener('click', () => {
        if (indiceTourActual < TOUR_WEB_PASOS.length - 1) {
            renderizarPasoTour(indiceTourActual + 1);
        } else {
            cerrarTourWeb(true);
        }
    });

    document.getElementById('kc-onboarding-modal')?.addEventListener('click', (e) => {
        if (e.target === e.currentTarget) cerrarTourWeb(true);
    });

    document.addEventListener('keydown', (e) => {
        if (e.key === 'Escape') {
            const modal = document.getElementById('kc-onboarding-modal');
            if (modal?.classList.contains('is-open')) cerrarTourWeb(true);
        }
    });

    try {
        if (!localStorage.getItem(KEY_TOUR_WEB)) {
            window.abrirGuiaRapidaWeb(0);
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

    window.addEventListener('resize', () => {
        if (window.innerWidth > 768) sidebar?.classList.remove('is-open');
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