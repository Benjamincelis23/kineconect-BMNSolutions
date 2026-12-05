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
        vozURI: 'perfil:femenina',
    };

    const PERFILES_VOZ_CLINICOS = [
        {
            id: 'perfil:femenina',
            nombre: 'Voz Clínica Femenina (Clara)',
            preferenciaGenero: 'femenina',
            rate: 0.96,
            pitch: 1.0,
        },
        {
            id: 'perfil:masculina',
            nombre: 'Voz Clínica Masculina (Serena)',
            preferenciaGenero: 'masculina',
            rate: 0.96,
            pitch: 1.0,
        },
        {
            id: 'perfil:pausada',
            nombre: 'Voz Pausada / Adulto Mayor (Lenta y nítida)',
            preferenciaGenero: 'femenina_pausada',
            rate: 0.80,
            pitch: 1.0,
        },
        {
            id: 'perfil:agil',
            nombre: 'Voz Ágil / Resumen Rápido (1.15x)',
            preferenciaGenero: 'masculina_agil',
            rate: 1.15,
            pitch: 1.0,
        },
    ];

    let ultimoElementoLeido = null;
    let ultimoTiempoLecturaFocus = 0;

    const escaparAttr = (txt) => String(txt ?? '').replace(/[&<>"']/g, (c) => (
        { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]
    ));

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
        catch { }
    };

    function obtenerVocesDisponibles() {
        if (!('speechSynthesis' in window)) return [];
        const todas = window.speechSynthesis.getVoices?.() || [];
        const enEspanol = todas.filter((v) => /^es(-|_)?/i.test(v.lang));
        const lista = enEspanol.length > 0 ? enEspanol : todas;

        return [...lista].sort((a, b) => {
            const score = (v) => {
                let s = 0;
                if (/es-CL/i.test(v.lang)) s += 4;
                else if (/es-(MX|AR|ES|US|419)/i.test(v.lang)) s += 3;
                if (/Natural|Online|Neural|Google|Microsoft/i.test(v.name)) s += 2;
                return s;
            };
            return score(b) - score(a);
        });
    }

    function resolverVozParaPerfil(perfil, voces) {
        if (!voces || voces.length === 0) return null;

        const esFemenina = (v) => /Sabina|Laura|Helena|Catalina|Dalia|Paloma|Monica|Paulina|Elvira|Ximena|Camila|Salome|Sofía|Sofia|Female|Mujer/i.test(v.name);
        const esMasculina = (v) => /Raul|Pablo|Lorenzo|Jorge|Alvaro|Tomas|Alonso|Dario|Sebas|Emilio|Male|Hombre/i.test(v.name);

        const femeninas = voces.filter(esFemenina);
        const masculinas = voces.filter(esMasculina);

        if (perfil.preferenciaGenero === 'femenina') {
            return femeninas[0] || voces[0];
        }
        if (perfil.preferenciaGenero === 'masculina') {
            return masculinas[0] || voces.find((v) => !esFemenina(v)) || voces[0];
        }
        if (perfil.preferenciaGenero === 'femenina_pausada') {
            return femeninas[1] || femeninas[0] || voces[0];
        }
        if (perfil.preferenciaGenero === 'masculina_agil') {
            return masculinas[1] || masculinas[0] || voces[voces.length - 1] || voces[0];
        }
        return voces[0];
    }

    function poblarSelectorVoces() {
        const sel = document.getElementById('sel-voz-a11y');
        if (!sel) return false;

        if (!('speechSynthesis' in window)) {
            sel.innerHTML = '<option value="">Lectura por voz no soportada</option>';
            return true;
        }

        let guardada = cargarPrefs().vozURI || 'perfil:femenina';
        if (guardada === 'perfil:estandar' || guardada === 'perfil:aguda') guardada = 'perfil:femenina';
        if (guardada === 'perfil:grave') guardada = 'perfil:masculina';

        const vocesSistema = obtenerVocesDisponibles();

        const grupoPerfiles = `
            <optgroup label="Perfiles Clínicos KineConnect">
                ${PERFILES_VOZ_CLINICOS.map((p) => {
                    const vozMapeada = resolverVozParaPerfil(p, vocesSistema);
                    const sufijo = vozMapeada ? ` · ${vozMapeada.name.replace(/^Microsoft\s+|\s+-\s+Spanish.*$/gi, '')}` : '';
                    const selected = p.id === guardada ? 'selected' : '';
                    return `<option value="${escaparAttr(p.id)}" ${selected}>${escaparAttr(p.nombre + sufijo)}</option>`;
                }).join('')}
            </optgroup>
        `;

        const grupoSistema = vocesSistema.length > 0
            ? `
                <optgroup label="Voces Directas del Sistema / Navegador">
                    ${vocesSistema.map((v) => {
                        const esLocal = v.localService ? ' · Local' : '';
                        const selected = v.voiceURI === guardada ? 'selected' : '';
                        return `<option value="${escaparAttr(v.voiceURI)}" ${selected}>${escaparAttr(`${v.name} (${v.lang})${esLocal}`)}</option>`;
                    }).join('')}
                </optgroup>
            `
            : '';

        sel.innerHTML = grupoPerfiles + grupoSistema;
        return vocesSistema.length > 0;
    }

    function inicializarSelectorVoces() {
        if (!('speechSynthesis' in window)) return;
        poblarSelectorVoces();

        window.speechSynthesis.addEventListener?.('voiceschanged', poblarSelectorVoces);
        let intentos = 0;
        const timer = setInterval(() => {
            intentos++;
            if (poblarSelectorVoces() || intentos >= 15) {
                clearInterval(timer);
            }
        }, 300);
    }

    function actualizarEstadoBotonLeer(hablando) {
        const btn = document.getElementById('btn-leer-pantalla-a11y');
        if (!btn) return;
        btn.dataset.speaking = hablando ? 'true' : 'false';
        btn.innerHTML = hablando
            ? `<i class='bx bx-stop-circle'></i> Detener`
            : `<i class='bx bx-volume-full'></i> Leer ahora`;
    }

    function detenerVozWeb() {
        ultimoElementoLeido = null;
        try {
            if ('speechSynthesis' in window) {
                window.speechSynthesis.cancel();
            }
        } catch { }
        actualizarEstadoBotonLeer(false);
    }

    function hablarTextoWeb(texto) {
        if (!('speechSynthesis' in window)) {
            alert('Tu navegador no soporta lectura por voz (Web Speech API).');
            return;
        }
        const limpio = String(texto ?? '')
            .replace(/\s+/g, ' ')
            .replace(/≥/g, ' mayor o igual a ')
            .replace(/≤/g, ' menor o igual a ')
            .trim();
        if (!limpio) return;

        const ejecutarLocucion = () => {
            try {
                const synth = window.speechSynthesis;
                synth.cancel();
                if (synth.paused) synth.resume();

                const prefs = cargarPrefs();
                const voces = obtenerVocesDisponibles();
                let seleccion = String(prefs.vozURI || 'perfil:femenina');
                if (seleccion === 'perfil:estandar' || seleccion === 'perfil:aguda') seleccion = 'perfil:femenina';
                if (seleccion === 'perfil:grave') seleccion = 'perfil:masculina';

                const perfilClinico = PERFILES_VOZ_CLINICOS.find((p) => p.id === seleccion);

                const vozElegida = perfilClinico
                    ? resolverVozParaPerfil(perfilClinico, voces)
                    : (voces.find((v) => v.voiceURI === seleccion) || voces[0] || null);

                const utter = new SpeechSynthesisUtterance(limpio.slice(0, 1400));
                if (vozElegida) {
                    utter.voice = vozElegida;
                    utter.lang = vozElegida.lang || 'es-CL';
                } else {
                    utter.lang = 'es-CL';
                }

                utter.rate = perfilClinico ? perfilClinico.rate : 0.96;
                utter.pitch = perfilClinico ? perfilClinico.pitch : 1.0;
                utter.volume = 1;

                utter.onstart = () => actualizarEstadoBotonLeer(true);
                utter.onend = () => actualizarEstadoBotonLeer(false);
                utter.onerror = () => actualizarEstadoBotonLeer(false);

                setTimeout(() => {
                    try {
                        if (synth.paused) synth.resume();
                        synth.speak(utter);
                    } catch {
                        actualizarEstadoBotonLeer(false);
                    }
                }, 60);
            } catch {
                actualizarEstadoBotonLeer(false);
            }
        };

        const vocesActuales = window.speechSynthesis.getVoices?.() || [];
        if (vocesActuales.length === 0) {
            let lanzado = false;
            const onReady = () => {
                if (lanzado) return;
                lanzado = true;
                poblarSelectorVoces();
                ejecutarLocucion();
            };
            window.speechSynthesis.addEventListener?.('voiceschanged', onReady, { once: true });
            setTimeout(onReady, 250);
        } else {
            ejecutarLocucion();
        }
    }

    function leerResumenPantallaWeb() {
        const titulo = document.querySelector('h1, .topbar-title')?.textContent?.trim() || document.title || 'Pantalla actual';
        const alertas = Array.from(document.querySelectorAll('.alert, .badge-danger, [class*="alerta"]'))
            .map((el) => el.textContent?.trim())
            .filter(Boolean)
            .slice(0, 2)
            .join('. ');
        const mainEl = document.querySelector('.content, main');
        const clone = mainEl ? mainEl.cloneNode(true) : null;
        if (clone) {
            clone.querySelectorAll('#modal-accesibilidad-kc, script, style, svg').forEach((n) => n.remove());
        }
        const mainText = clone?.innerText || document.body?.innerText || '';
        const extracto = mainText
            .replace(/\s+/g, ' ')
            .trim()
            .slice(0, 480);

        const mensaje = alertas
            ? `${titulo}. Atención: ${alertas}. ${extracto}`
            : `${titulo}. ${extracto || 'Panel clínico de KineConnect listo.'}`;

        hablarTextoWeb(mensaje);
    }

    window.kcLeerPantallaWeb = leerResumenPantallaWeb;
    window.kcDetenerVozWeb = detenerVozWeb;

    function aplicarPrefsAlDocumento(prefs) {
        const root = document.documentElement;
        const sistemaPrefiereReducir = Boolean(window.matchMedia?.('(prefers-reduced-motion: reduce)').matches);
        const movimientoReducido = Boolean(prefs.reducirMovimiento) || sistemaPrefiereReducir;

        root.setAttribute('data-a11y-text', prefs.tamanoTexto || 'normal');
        root.setAttribute('data-a11y-contrast', prefs.altoContraste ? 'true' : 'false');
        root.setAttribute('data-a11y-targets', prefs.botonesGrandes ? 'true' : 'false');
        root.setAttribute('data-a11y-motion', movimientoReducido ? 'true' : 'false');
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
            .kc-switch-slider { position: absolute; inset: 0; border-radius: 999px; background: #64748b; border: 2px solid #94a3b8; pointer-events: none; transition: background-color 0.2s ease, border-color 0.2s ease; }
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
        if (document.body && !document.body.dataset.kcIconObs) {
            document.body.dataset.kcIconObs = 'true';
            new MutationObserver(etiquetarIconos).observe(document.body, { childList: true, subtree: true });
        }

        document.querySelectorAll('.anatomia-zona').forEach((zona) => {
            const titulo = zona.getAttribute('data-titulo') || zona.getAttribute('data-zona') || 'Región muscular';
            zona.setAttribute('tabindex', '0');
            zona.setAttribute('role', 'button');
            zona.setAttribute('aria-label', `Filtrar ejercicios de ${titulo}`);
            if (!zona.dataset.kcKeyBound) {
                zona.dataset.kcKeyBound = 'true';
                zona.addEventListener('keydown', (e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        zona.dispatchEvent(new MouseEvent('click', { bubbles: true }));
                    }
                });
            }
        });

        if (!window.__kcFocusVoiceBound) {
            window.__kcFocusVoiceBound = true;
            document.addEventListener('focusin', (e) => {
                const prefs = cargarPrefs();
                if (!prefs.lecturaVoz) return;
                const el = e.target;
                if (!el || el.closest('#modal-accesibilidad-kc')) return;

                const ahora = Date.now();
                if (el === ultimoElementoLeido && (ahora - ultimoTiempoLecturaFocus) < 1200) return;

                const etiqueta = el.getAttribute('aria-label') || el.innerText?.trim() || el.getAttribute('title') || '';
                if (etiqueta && etiqueta.length <= 160) {
                    ultimoElementoLeido = el;
                    ultimoTiempoLecturaFocus = ahora;
                    hablarTextoWeb(etiqueta);
                }
            });
        }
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
            <div class="modal-card" style="max-width: 570px; width: 94%; padding: 22px 24px;">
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
                        <button type="button" class="btn btn-secondary btn-sm a11y-preset-btn" data-preset="baja_vision"
                            style="justify-content: flex-start; padding: 9px 11px; text-align: left;">
                            <i class='bx bx-low-vision' style="font-size: 1.1rem; color: #a855f7;"></i>
                            <span>Baja Visión</span>
                        </button>
                        <button type="button" class="btn btn-secondary btn-sm a11y-preset-btn" data-preset="solo_voz"
                            style="justify-content: flex-start; padding: 9px 11px; text-align: left;">
                            <i class='bx bx-volume-full' style="font-size: 1.1rem; color: #38bdf8;"></i>
                            <span>Lectura por Voz</span>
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
                    <div style="display: flex; flex-direction: column; gap: 10px; padding: 11px 14px; border-radius: 11px; border: 1px solid var(--gris-200);">
                        <div style="display: flex; justify-content: space-between; align-items: center; gap: 12px;">
                            <div style="flex: 1;">
                                <strong style="display: block; font-size: 0.88rem; color: var(--azul-900);">Lectura por Voz (TTS)</strong>
                                <span style="font-size: 0.77rem; color: var(--gris-600);">Lee el resumen de la pantalla y elementos enfocados</span>
                            </div>
                            <div style="display: flex; align-items: center; gap: 8px;">
                                <button type="button" class="btn btn-secondary btn-sm" id="btn-leer-pantalla-a11y" data-speaking="false" aria-label="Leer contenido de la pantalla en voz alta">
                                    <i class='bx bx-volume-full'></i> Leer ahora
                                </button>
                                <label class="kc-switch" aria-label="Activar o desactivar lectura por voz">
                                    <input type="checkbox" id="chk-a11y-voz">
                                    <span class="kc-switch-slider"></span>
                                </label>
                            </div>
                        </div>

                        <div style="display: flex; justify-content: space-between; align-items: center; gap: 10px; padding-top: 8px; border-top: 1px dashed var(--gris-200);">
                            <label for="sel-voz-a11y" style="font-size: 0.78rem; font-weight: 600; color: var(--gris-600); white-space: nowrap;">
                                Tipo de voz:
                            </label>
                            <select id="sel-voz-a11y" class="form-control" style="max-width: 310px; padding: 5px 10px; font-size: 0.8rem; border-radius: 8px;">
                                <option value="perfil:femenina">Voz Clínica Femenina (Clara)</option>
                            </select>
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
        inicializarSelectorVoces();

        const sincronizarUI = () => {
            const prefs = cargarPrefs();
            document.getElementById('chk-a11y-voz').checked = Boolean(prefs.lecturaVoz);
            document.getElementById('chk-a11y-contraste').checked = Boolean(prefs.altoContraste);
            document.getElementById('chk-a11y-targets').checked = Boolean(prefs.botonesGrandes);
            document.getElementById('chk-a11y-motion').checked = Boolean(prefs.reducirMovimiento);
            poblarSelectorVoces();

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

        const cerrar = () => {
            modal.style.display = 'none';
            if (!cargarPrefs().lecturaVoz) {
                detenerVozWeb();
            }
        };

        document.getElementById('grupo-tamano-texto-a11y')?.addEventListener('click', (e) => {
            const btn = e.target.closest('[data-size]');
            if (btn) actualizar({ tamanoTexto: btn.dataset.size });
        });

        document.getElementById('chk-a11y-voz').addEventListener('change', (e) => actualizar({ lecturaVoz: e.target.checked }));

        document.getElementById('btn-leer-pantalla-a11y').addEventListener('click', (e) => {
            const btn = e.currentTarget;
            if (btn.dataset.speaking === 'true') {
                detenerVozWeb();
                return;
            }
            const prefs = cargarPrefs();
            if (!prefs.lecturaVoz) {
                const nuevas = { ...prefs, lecturaVoz: true };
                guardarPrefs(nuevas);
                aplicarPrefsAlDocumento(nuevas);
                sincronizarUI();
            }
            leerResumenPantallaWeb();
        });

        document.getElementById('sel-voz-a11y').addEventListener('change', (e) => {
            const vozURI = e.target.value;
            const perfil = PERFILES_VOZ_CLINICOS.find((p) => p.id === vozURI);
            const nuevas = { ...cargarPrefs(), vozURI };
            guardarPrefs(nuevas);
            hablarTextoWeb(
                perfil
                    ? `Perfil activado: ${perfil.nombre}.`
                    : 'Voz de lectura actualizada en KineConnect.'
            );
        });

        document.getElementById('chk-a11y-contraste').addEventListener('change', (e) => actualizar({ altoContraste: e.target.checked }));
        document.getElementById('chk-a11y-targets').addEventListener('change', (e) => actualizar({ botonesGrandes: e.target.checked }));
        document.getElementById('chk-a11y-motion').addEventListener('change', (e) => actualizar({ reducirMovimiento: e.target.checked }));

        modal.addEventListener('click', (e) => {
            if (e.target === modal) {
                cerrar();
                return;
            }
            const presetBtn = e.target.closest('[data-preset]');
            if (!presetBtn) return;
            const mapPresets = {
                texto_grande: { tamanoTexto: 'grande' },
                alto_contraste: { altoContraste: true },
                botones_grandes: { botonesGrandes: true },
                baja_vision: {
                    tamanoTexto: 'xl',
                    altoContraste: true,
                    botonesGrandes: true,
                },
                solo_voz: {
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
            if (m && m.style.display === 'flex') {
                m.style.display = 'none';
                if (!cargarPrefs().lecturaVoz) {
                    detenerVozWeb();
                }
            }
        }
    });
})();