(function () {
    if (window.__kcA11yInitialized) return;
    window.__kcA11yInitialized = true;

    const STORAGE_KEY = 'kc_a11y_prefs_v1';
    const DEFAULTS = {
        tamanoTexto: 'normal',
        altoContraste: false,
        botonesGrandes: false,
        reducirMovimiento: false,
        guiaMultimedia: true,
        lecturaVoz: false,
    };

    const cargarPrefs = () => {
        try {
            const raw = localStorage.getItem(STORAGE_KEY);
            return raw ? { ...DEFAULTS, ...JSON.parse(raw) } : { ...DEFAULTS };
        } catch {
            return { ...DEFAULTS };
        }
    };

    const guardarPrefs = (prefs) => {
        try { localStorage.setItem(STORAGE_KEY, JSON.stringify(prefs)); }
        catch {}
    };

    function detenerVozWeb() {
        try {
            if ('speechSynthesis' in window) {
                window.speechSynthesis.cancel();
            }
        } catch {}
    }

    function hablarTextoWeb(texto) {
        if (!('speechSynthesis' in window)) return;
        const limpio = String(texto ?? '')
            .replace(/\s+/g, ' ')
            .replace(/≥/g, ' mayor o igual a ')
            .replace(/≤/g, ' menor o igual a ')
            .trim();
        if (!limpio) return;

        try {
            window.speechSynthesis.cancel();
            const utter = new SpeechSynthesisUtterance(limpio.slice(0, 1200));
            const voces = window.speechSynthesis.getVoices?.() || [];
            const vozEs = voces.find((v) => /es(-|_)?(CL|MX|AR|ES|US)?/i.test(v.lang));
            if (vozEs) utter.voice = vozEs;
            utter.lang = vozEs?.lang || 'es-CL';
            utter.rate = 0.96;
            utter.pitch = 1;
            window.speechSynthesis.speak(utter);
        } catch {}
    }

    function leerResumenPantallaWeb() {
        const titulo = document.querySelector('h1, .topbar-title')?.textContent?.trim() || document.title || 'Pantalla actual';
        const alertas = Array.from(document.querySelectorAll('.alert, .badge-danger, [class*="alerta"]'))
            .map((el) => el.textContent?.trim())
            .filter(Boolean)
            .slice(0, 2)
            .join('. ');
        const mainText = document.querySelector('.content, main')?.innerText || '';
        const extracto = mainText
            .replace(/\s+/g, ' ')
            .trim()
            .slice(0, 420);

        const mensaje = alertas
            ? `${titulo}. Atención: ${alertas}. ${extracto}`
            : `${titulo}. ${extracto}`;

        hablarTextoWeb(mensaje);
    }

    window.kcLeerPantallaWeb = leerResumenPantallaWeb;
    window.kcDetenerVozWeb = detenerVozWeb;

    function aplicarPrefsAlDocumento(prefs) {
        const root = document.documentElement;
        root.setAttribute('data-a11y-text', prefs.tamanoTexto || 'normal');
        root.setAttribute('data-a11y-contrast', prefs.altoContraste ? 'true' : 'false');
        root.setAttribute('data-a11y-targets', prefs.botonesGrandes ? 'true' : 'false');
        root.setAttribute('data-a11y-motion', prefs.reducirMovimiento ? 'true' : 'false');
        root.setAttribute('data-a11y-captions', prefs.guiaMultimedia ? 'true' : 'false');
        root.setAttribute('data-a11y-voice', prefs.lecturaVoz ? 'true' : 'false');

        if (!prefs.lecturaVoz) {
            detenerVozWeb();
        }
    }

    function inyectarEstilosSwitches() {
        if (document.getElementById('kc-a11y-switch-styles')) return;
        const style = document.createElement('style');
        style.id = 'kc-a11y-switch-styles';
        style.textContent = `
            .kc-switch { position: relative; display: inline-flex; align-items: center; width: 46px; height: 26px; flex-shrink: 0; cursor: pointer; }
            .kc-switch input { opacity: 0; width: 0; height: 0; position: absolute; }
            .kc-switch-slider { position: absolute; inset: 0; border-radius: 999px; background: #64748b; border: 2px solid #94a3b8; transition: background-color 0.2s ease, border-color 0.2s ease; }
            [data-theme="dark"] .kc-switch-slider { background: #1e293b; border-color: #475569; }
            .kc-switch-slider::before { content: ""; position: absolute; height: 18px; width: 18px; left: 2px; top: 2px; border-radius: 50%; background: #f8fafc; box-shadow: 0 1px 3px rgba(0, 0, 0, 0.35); transition: transform 0.2s ease; }
            .kc-switch input:checked + .kc-switch-slider { background: #0284c7; border-color: #38bdf8; }
            .kc-switch input:checked + .kc-switch-slider::before { transform: translateX(20px); background: #ffffff; }
            .kc-switch input:focus-visible + .kc-switch-slider { outline: 2px solid #38bdf8; outline-offset: 2px; }
        `;
        document.head.appendChild(style);
    }

    function mejorarSemanticaDOM() {
        document.querySelectorAll('.modal-overlay').forEach((modal) => {
            modal.setAttribute('role', 'dialog');
            modal.setAttribute('aria-modal', 'true');
        });

        document.querySelectorAll('.messages').forEach((box) => {
            box.setAttribute('role', 'alert');
            box.setAttribute('aria-live', 'polite');
        });

        const mapIconos = {
            'bx-edit': 'Editar registro',
            'bx-trash': 'Eliminar o archivar',
            'bx-x': 'Cerrar ventana',
            'bx-refresh': 'Actualizar datos',
        };

        const etiquetarIconos = () => {
            document.querySelectorAll('button, a.btn').forEach((el) => {
                if (el.getAttribute('aria-label') || el.textContent.trim().length > 0) return;
                const icon = el.querySelector('i');
                if (!icon) return;
                const match = Object.keys(mapIconos).find((cls) => icon.classList.contains(cls));
                el.setAttribute('aria-label', el.getAttribute('title') || (match ? mapIconos[match] : 'Acción'));
            });
        };

        etiquetarIconos();
        new MutationObserver(etiquetarIconos).observe(document.body, { childList: true, subtree: true });

        document.querySelectorAll('.anatomia-zona').forEach((zona) => {
            const titulo = zona.getAttribute('data-titulo') || zona.getAttribute('data-zona') || 'Región muscular';
            zona.setAttribute('tabindex', '0');
            zona.setAttribute('role', 'button');
            zona.setAttribute('aria-label', `Filtrar ejercicios de ${titulo}`);
            zona.addEventListener('keydown', (e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    zona.dispatchEvent(new MouseEvent('click', { bubbles: true }));
                }
            });
        });

        document.addEventListener('focusin', (e) => {
            const prefs = cargarPrefs();
            if (!prefs.lecturaVoz) return;
            const el = e.target;
            if (!el || el.closest('#modal-accesibilidad-kc')) return;
            const etiqueta = el.getAttribute('aria-label') || el.innerText?.trim() || el.getAttribute('title') || '';
            if (etiqueta && etiqueta.length <= 160) {
                hablarTextoWeb(etiqueta);
            }
        });
    }

    function crearModalAccesibilidad() {
        if (document.getElementById('modal-accesibilidad-kc')) return;
        inyectarEstilosSwitches();

        const modal = document.createElement('div');
        modal.id = 'modal-accesibilidad-kc';
        modal.className = 'modal-overlay';
        modal.setAttribute('role', 'dialog');
        modal.setAttribute('aria-modal', 'true');
        modal.setAttribute('aria-labelledby', 'titulo-modal-a11y');
        modal.style.display = 'none';
        modal.style.zIndex = '9999';

        modal.innerHTML = `
            <div class="modal-card" style="max-width: 560px; width: 94%; padding: 22px 24px;">
                <div style="display: flex; justify-content: space-between; align-items: flex-start; gap: 12px; margin-bottom: 14px; padding-bottom: 12px; border-bottom: 1px solid var(--gris-200);">
                    <div>
                        <h3 id="titulo-modal-a11y" style="margin: 0; font-size: 1.15rem; color: var(--azul-900); display: flex; align-items: center; gap: 8px;">
                            <i class='bx bx-universal-access' style="font-size: 1.35rem; color: #0284c7;"></i>
                            Comodidad Visual y Accesibilidad Clínica
                        </h3>
                        <p style="margin: 3px 0 0; font-size: 0.82rem; color: var(--gris-600);">
                            Ajusta lectura por voz, tamaño de texto, contraste y controles táctiles o de teclado.
                        </p>
                    </div>
                    <button type="button" class="btn btn-secondary btn-sm" id="btn-cerrar-a11y" aria-label="Cerrar panel de accesibilidad">
                        <i class='bx bx-x' style="font-size: 1.35rem;"></i>
                    </button>
                </div>

                <div style="margin-bottom: 16px;">
                    <span style="display: block; font-size: 0.76rem; font-weight: 800; text-transform: uppercase; letter-spacing: 0.04em; color: var(--gris-600); margin-bottom: 8px;">
                        Perfiles rápidos (un clic)
                    </span>
                    <div style="display: grid; grid-template-columns: repeat(auto-fit, minmax(150px, 1fr)); gap: 8px;">
                        <button type="button" class="btn btn-secondary btn-sm a11y-preset-btn" data-preset="texto_grande"
                            style="justify-content: flex-start; padding: 9px 11px; text-align: left;">
                            <i class='bx bx-font-size' style="font-size: 1.1rem; color: #0284c7;"></i>
                            <span>Texto Grande</span>
                        </button>
                        <button type="button" class="btn btn-secondary btn-sm a11y-preset-btn" data-preset="alto_contraste"
                            style="justify-content: flex-start; padding: 9px 11px; text-align: left;">
                            <i class='bx bx-adjust' style="font-size: 1.1rem; color: #f59e0b;"></i>
                            <span>Alto Contraste</span>
                        </button>
                        <button type="button" class="btn btn-secondary btn-sm a11y-preset-btn" data-preset="botones_grandes"
                            style="justify-content: flex-start; padding: 9px 11px; text-align: left;">
                            <i class='bx bx-pointer' style="font-size: 1.1rem; color: #10b981;"></i>
                            <span>Botones Grandes</span>
                        </button>
                        <button type="button" class="btn btn-secondary btn-sm a11y-preset-btn" data-preset="voz_baja_vision"
                            style="justify-content: flex-start; padding: 9px 11px; text-align: left;">
                            <i class='bx bx-volume-full' style="font-size: 1.1rem; color: #38bdf8;"></i>
                            <span>Voz y Baja Visión</span>
                        </button>
                    </div>
                </div>

                <div style="padding: 12px 14px; border-radius: 11px; border: 1px solid var(--gris-200); background: var(--gris-50); margin-bottom: 12px;">
                    <div style="display: flex; justify-content: space-between; align-items: center; flex-wrap: wrap; gap: 8px;">
                        <div>
                            <strong style="display: block; font-size: 0.88rem; color: var(--azul-900);">Tamaño de Texto</strong>
                            <span style="font-size: 0.77rem; color: var(--gris-600);">Escala fichas clínicas, reportes EVA y pautas</span>
                        </div>
                        <div style="display: flex; gap: 6px;" id="grupo-tamano-texto-a11y">
                            <button type="button" class="btn btn-secondary btn-sm" data-size="normal">Normal</button>
                            <button type="button" class="btn btn-secondary btn-sm" data-size="grande">Grande (A+)</button>
                            <button type="button" class="btn btn-secondary btn-sm" data-size="xl">Extra (A++)</button>
                        </div>
                    </div>
                </div>

                <div style="display: flex; flex-direction: column; gap: 10px; margin-bottom: 16px;">
                    <div style="display: flex; justify-content: space-between; align-items: center; gap: 12px; padding: 11px 14px; border-radius: 11px; border: 1px solid var(--gris-200);">
                        <div style="flex: 1;">
                            <strong style="display: block; font-size: 0.88rem; color: var(--azul-900);">Lectura por Voz (TTS)</strong>
                            <span style="font-size: 0.77rem; color: var(--gris-600);">Lee el resumen de la pantalla y elementos enfocados</span>
                        </div>
                        <div style="display: flex; align-items: center; gap: 8px;">
                            <button type="button" class="btn btn-secondary btn-sm" id="btn-leer-pantalla-a11y" aria-label="Leer contenido de la pantalla en voz alta">
                                <i class='bx bx-volume-high'></i> Leer ahora
                            </button>
                            <span class="kc-switch">
                                <input type="checkbox" id="chk-a11y-voz">
                                <span class="kc-switch-slider"></span>
                            </span>
                        </div>
                    </div>

                    <label style="display: flex; justify-content: space-between; align-items: center; gap: 12px; padding: 11px 14px; border-radius: 11px; border: 1px solid var(--gris-200); cursor: pointer;">
                        <div>
                            <strong style="display: block; font-size: 0.88rem; color: var(--azul-900);">Alto Contraste y Foco Nítido</strong>
                            <span style="font-size: 0.77rem; color: var(--gris-600);">Reduce fatiga ocular y resalta bordes y cuadros</span>
                        </div>
                        <span class="kc-switch">
                            <input type="checkbox" id="chk-a11y-contraste">
                            <span class="kc-switch-slider"></span>
                        </span>
                    </label>

                    <label style="display: flex; justify-content: space-between; align-items: center; gap: 12px; padding: 11px 14px; border-radius: 11px; border: 1px solid var(--gris-200); cursor: pointer;">
                        <div>
                            <strong style="display: block; font-size: 0.88rem; color: var(--azul-900);">Botones y Áreas de Clic Amplias</strong>
                            <span style="font-size: 0.77rem; color: var(--gris-600);">Aumenta el tamaño de botones y selectores</span>
                        </div>
                        <span class="kc-switch">
                            <input type="checkbox" id="chk-a11y-targets">
                            <span class="kc-switch-slider"></span>
                        </span>
                    </label>

                    <label style="display: flex; justify-content: space-between; align-items: center; gap: 12px; padding: 11px 14px; border-radius: 11px; border: 1px solid var(--gris-200); cursor: pointer;">
                        <div>
                            <strong style="display: block; font-size: 0.88rem; color: var(--azul-900);">Reducir Animaciones</strong>
                            <span style="font-size: 0.77rem; color: var(--gris-600);">Evita transiciones y movimientos en pantalla</span>
                        </div>
                        <span class="kc-switch">
                            <input type="checkbox" id="chk-a11y-motion">
                            <span class="kc-switch-slider"></span>
                        </span>
                    </label>
                </div>

                <div style="display: flex; justify-content: space-between; align-items: center; gap: 10px; padding-top: 12px; border-top: 1px solid var(--gris-200);">
                    <button type="button" class="btn btn-secondary btn-sm" id="btn-reset-a11y">
                        <i class='bx bx-reset'></i> Restablecer
                    </button>
                    <button type="button" class="btn btn-primary btn-sm" id="btn-listo-a11y">
                        <i class='bx bx-check'></i> Guardar y Cerrar
                    </button>
                </div>
            </div>
        `;

        document.body.appendChild(modal);

        const sincronizarUI = () => {
            const prefs = cargarPrefs();
            document.getElementById('chk-a11y-voz').checked = Boolean(prefs.lecturaVoz);
            document.getElementById('chk-a11y-contraste').checked = Boolean(prefs.altoContraste);
            document.getElementById('chk-a11y-targets').checked = Boolean(prefs.botonesGrandes);
            document.getElementById('chk-a11y-motion').checked = Boolean(prefs.reducirMovimiento);

            document.querySelectorAll('#grupo-tamano-texto-a11y button').forEach((btn) => {
                btn.className = btn.dataset.size === prefs.tamanoTexto ? 'btn btn-primary btn-sm' : 'btn btn-secondary btn-sm';
            });
        };

        const actualizar = (parcial) => {
            const nuevas = { ...cargarPrefs(), ...parcial };
            guardarPrefs(nuevas);
            aplicarPrefsAlDocumento(nuevas);
            sincronizarUI();
            if (parcial.lecturaVoz) {
                leerResumenPantallaWeb();
            }
        };

        document.getElementById('grupo-tamano-texto-a11y')?.addEventListener('click', (e) => {
            const btn = e.target.closest('[data-size]');
            if (btn) actualizar({ tamanoTexto: btn.dataset.size });
        });

        document.getElementById('chk-a11y-voz').addEventListener('change', (e) => actualizar({ lecturaVoz: e.target.checked }));
        document.getElementById('btn-leer-pantalla-a11y').addEventListener('click', () => leerResumenPantallaWeb());
        document.getElementById('chk-a11y-contraste').addEventListener('change', (e) => actualizar({ altoContraste: e.target.checked }));
        document.getElementById('chk-a11y-targets').addEventListener('change', (e) => actualizar({ botonesGrandes: e.target.checked }));
        document.getElementById('chk-a11y-motion').addEventListener('change', (e) => actualizar({ reducirMovimiento: e.target.checked }));

        modal.addEventListener('click', (e) => {
            if (e.target === modal) {
                modal.style.display = 'none';
                return;
            }
            const presetBtn = e.target.closest('[data-preset]');
            if (!presetBtn) return;
            const mapPresets = {
                texto_grande: { tamanoTexto: 'grande' },
                alto_contraste: { altoContraste: true },
                botones_grandes: { botonesGrandes: true },
                voz_baja_vision: {
                    tamanoTexto: 'xl',
                    altoContraste: true,
                    botonesGrandes: true,
                    lecturaVoz: true,
                },
            };
            if (mapPresets[presetBtn.dataset.preset]) {
                actualizar(mapPresets[presetBtn.dataset.preset]);
            }
        });

        document.getElementById('btn-reset-a11y').addEventListener('click', () => {
            detenerVozWeb();
            guardarPrefs(DEFAULTS);
            aplicarPrefsAlDocumento(DEFAULTS);
            sincronizarUI();
        });

        const cerrar = () => { modal.style.display = 'none'; };
        document.getElementById('btn-cerrar-a11y').addEventListener('click', cerrar);
        document.getElementById('btn-listo-a11y').addEventListener('click', cerrar);

        window.abrirCentroAccesibilidad = () => {
            sincronizarUI();
            modal.style.display = 'flex';
            if (cargarPrefs().lecturaVoz) {
                hablarTextoWeb('Panel de comodidad visual y accesibilidad clínica abierto.');
            }
        };
    }

    function vincularBotonTopbar() {
        const btnTopbar = document.getElementById('btn-toggle-accesibilidad');
        if (btnTopbar && !btnTopbar.dataset.a11yBound) {
            btnTopbar.dataset.a11yBound = 'true';
            btnTopbar.addEventListener('click', (e) => {
                e.preventDefault();
                window.abrirCentroAccesibilidad?.();
            });
        }
    }

    aplicarPrefsAlDocumento(cargarPrefs());

    const init = () => {
        crearModalAccesibilidad();
        vincularBotonTopbar();
        mejorarSemanticaDOM();
        setTimeout(vincularBotonTopbar, 150);
    };

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', init);
    } else {
        init();
    }

    document.addEventListener('keydown', (e) => {
        if (e.altKey && e.key.toLowerCase() === 'a') {
            e.preventDefault();
            window.abrirCentroAccesibilidad?.();
        }
        if (e.key === 'Escape') {
            const m = document.getElementById('modal-accesibilidad-kc');
            if (m && m.style.display === 'flex') m.style.display = 'none';
        }
    });
})();