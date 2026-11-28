(function () {
    const ACCESS_KEY = 'KineConnect_access_token';
    const REFRESH_KEY = 'KineConnect_refresh_token';
    const USER_KEY = 'KineConnect_user';

    function expulsar() {
        try {
            localStorage.removeItem(ACCESS_KEY);
            localStorage.removeItem(REFRESH_KEY);
            localStorage.removeItem(USER_KEY);
        } catch (e) {}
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
    const refresh = localStorage.getItem(REFRESH_KEY);

    if (!access) {
        expulsar();
        return;
    }

    const payloadAccess = decodificarPayload(access);
    if (!payloadAccess || !payloadAccess.exp) {
        expulsar();
        return;
    }

    const ahoraSeg = Math.floor(Date.now() / 1000);
    const accessVencido = payloadAccess.exp <= ahoraSeg;

    if (accessVencido) {
        if (!refresh) {
            expulsar();
            return;
        }
        const payloadRefresh = decodificarPayload(refresh);
        if (!payloadRefresh || (payloadRefresh.exp && payloadRefresh.exp <= ahoraSeg)) {
            expulsar();
            return;
        }
    }

    try {
        const userRaw = localStorage.getItem(USER_KEY);
        if (userRaw) {
            const user = JSON.parse(userRaw);
            const rol = String(user?.rol || '').toUpperCase();
            if (rol && rol !== 'KINE' && rol !== 'KINESIOLOGO' && rol !== 'ADMIN') {
                expulsar();
                return;
            }
        }
    } catch {
        expulsar();
    }
})();