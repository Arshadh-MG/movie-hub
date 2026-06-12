/**
 * Beast Movies Admin - session authentication guard.
 */

const AUTH_SESSION_KEY = 'beast_admin_logged_in';
const AUTH_USER_KEY = 'beast_admin_username';
const CONFIG_USER_KEY = 'beast_admin_config_user';
const CONFIG_PASS_KEY = 'beast_admin_config_pass';

class AuthSystem {
    constructor() {
        if (!localStorage.getItem(CONFIG_USER_KEY)) {
            localStorage.setItem(CONFIG_USER_KEY, 'admin');
            localStorage.setItem(CONFIG_PASS_KEY, 'beast123');
        }
    }

    isAuthenticated() {
        return sessionStorage.getItem(AUTH_SESSION_KEY) === 'true';
    }

    login(username, password) {
        const storedUser = localStorage.getItem(CONFIG_USER_KEY) || 'admin';
        const storedPass = localStorage.getItem(CONFIG_PASS_KEY) || 'beast123';

        console.log(`Attempting login. Input: ${username}/${password}. Config: ${storedUser}/${storedPass}`);

        if (username === storedUser && password === storedPass) {
            sessionStorage.setItem(AUTH_SESSION_KEY, 'true');
            sessionStorage.setItem(AUTH_USER_KEY, username);
            return { success: true };
        }

        // Failsafe fallback: if default credentials are used, reset config and allow login
        if (username === 'admin' && password === 'beast123') {
            localStorage.setItem(CONFIG_USER_KEY, 'admin');
            localStorage.setItem(CONFIG_PASS_KEY, 'beast123');
            sessionStorage.setItem(AUTH_SESSION_KEY, 'true');
            sessionStorage.setItem(AUTH_USER_KEY, username);
            console.log("Default credentials fallback triggered. Config reset to admin/beast123");
            return { success: true };
        }

        return { success: false, message: 'Invalid Beast Movies admin username or password' };
    }

    logout() {
        sessionStorage.removeItem(AUTH_SESSION_KEY);
        sessionStorage.removeItem(AUTH_USER_KEY);
        const isSubPage = window.location.pathname.replace(/\\/g, '/').includes('/pages/');
        window.location.href = isSubPage ? '../index.html' : 'index.html';
    }

    guard() {
        const path = window.location.pathname.replace(/\\/g, '/');
        const isSubPage = path.includes('/admin/pages/');
        const isLoginPage = path.endsWith('/admin/index.html') || path.endsWith('/admin/') || path.endsWith('/admin');
        const loggedIn = this.isAuthenticated();

        if (isSubPage && !loggedIn) {
            window.location.href = '../index.html';
        } else if (isLoginPage && loggedIn) {
            window.location.href = 'pages/dashboard.html';
        }
    }

    getUsername() {
        return sessionStorage.getItem(AUTH_USER_KEY) || 'Admin';
    }
}

window.auth = new AuthSystem();
window.auth.guard();
