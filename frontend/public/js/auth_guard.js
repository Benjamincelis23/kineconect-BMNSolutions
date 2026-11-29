(function () {
    const ACCESS_KEY = 'KineConnect_access_token';
    const REFRESH_KEY = 'KineConnect_refresh_token';
    const USER_KEY = 'KineConnect_user';
    const ROLES_VALIDOS = new Set(['KINE', 'KINESIOLOGO', 'ADMIN']);

    function expulsar() {
        try {
            localStorage.removeItem(ACCESS_KEY);
            localStorage.removeItem(REFRESH_KEY);
            localStorage.removeItem(USER_KEY);
        } catch {}
        document.documentElement.style.visibility = 'hidden';
        window.location.replace('index.html');
    }

    function decodificarPayload(jwt) {
        if (!jwt || typeof jwt !== 'string') return null;
        const partes = jwt.split('.');
        if (partes.length !== 3) return null;
        try {
            const base64 = partes[1].replace(/-/g, '+').replace(/_/g, '/');
            const json = decodeURIComponent(
                atob(base64)
                    .split('')
                    .map((c) => '%' + ('00' + c.charCodeAt(0).toString(16)).slice(-2))
                    .join('')
            );
            return JSON.parse(json);
        } catch {
            return null;
        }
    }

    const access = localStorage.getItem(ACCESS_KEY);
    const payloadAccess = decodificarPayload(access);
    if (!payloadAccess?.exp) {
        expulsar();
        return;
    }

    const ahoraSeg = Math.floor(Date.now() / 1000);
    if (payloadAccess.exp <= ahoraSeg) {
        const payloadRefresh = decodificarPayload(localStorage.getItem(REFRESH_KEY));
        if (!payloadRefresh || (payloadRefresh.exp && payloadRefresh.exp <= ahoraSeg)) {
            expulsar();
            return;
        }
    }

    try {
        const userRaw = localStorage.getItem(USER_KEY);
        if (userRaw) {
            const rol = String(JSON.parse(userRaw)?.rol || '').toUpperCase();
            if (rol && !ROLES_VALIDOS.has(rol)) {
                expulsar();
            }
        }
    } catch {
        expulsar();
    }
})();