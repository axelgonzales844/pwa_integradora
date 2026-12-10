
// ==========================================
// 01. IMPORTACIONES
// ==========================================

import { auth } from "./firebase.js";

import {
    guardarConfiguracion,
    obtenerConfiguracion
} from "./db.js";

import {
    createUserWithEmailAndPassword,
    signInWithEmailAndPassword,
    signInAnonymously,
    sendPasswordResetEmail,
    updateProfile,
    onAuthStateChanged,
    signOut,
    setPersistence,
    browserLocalPersistence,
    EmailAuthProvider,
    linkWithCredential
} from "https://www.gstatic.com/firebasejs/10.8.0/firebase-auth.js";


// ==========================================
// 02. ELEMENTOS DEL HTML
// ==========================================

const $ = id => document.getElementById(id);

const loginForm = $('login-form');
const registerForm = $('register-form');
const resetForm = $('reset-form');

const guestButton = $('btn-guest');
const logoutButton = $('btn-logout');

const navLogin = $('nav-login');
const navProfile = $('nav-profile');

const profileDetails = $('profile-details');
const profileName = $('profile-name');
const profileEmail = $('profile-email');
const profileLogin = $('profile-login');

let authReady = false;
let busy = false;


// ==========================================
// 03. REGISTRO PENDIENTE SIN CONEXIÓN
// ==========================================

const PENDING_REGISTRATION_KEY = 'registro-pendiente';

let pendingRegistrationPassword = null;


async function savePendingRegistration(name, email) {

    const pending = {
        name,
        email,
        createdAt: new Date().toISOString()
    };

    await guardarConfiguracion(
        PENDING_REGISTRATION_KEY,
        pending
    );
}


async function restorePendingRegistration() {

    return await obtenerConfiguracion(
        PENDING_REGISTRATION_KEY
    );
}


async function clearPendingRegistration() {

    pendingRegistrationPassword = null;

    await guardarConfiguracion(
        PENDING_REGISTRATION_KEY,
        null
    );
}


// ==========================================
// 04. MENSAJES
// ==========================================

function showMessage(id, message, type = '') {

    const element = $(id);

    if (!element) return;

    element.textContent = message;

    element.classList.remove(
        'message-success',
        'message-error',
        'message-warning'
    );

    if (type) {
        element.classList.add(`message-${type}`);
    }
}


// ==========================================
// 05. TRADUCIR ERRORES DE FIREBASE
// ==========================================

function getErrorMessage(error) {

    const code = error?.code;

    switch (code) {

        case 'auth/invalid-email':
            return 'El correo electrónico no es válido.';

        case 'auth/user-not-found':
        case 'auth/wrong-password':
        case 'auth/invalid-credential':
            return 'El correo o la contraseña son incorrectos.';

        case 'auth/email-already-in-use':
        case 'auth/credential-already-in-use':
            return 'Este correo ya está registrado. Inicia sesión con tu cuenta.';

        case 'auth/weak-password':
            return 'La contraseña debe tener al menos 6 caracteres.';

        case 'auth/user-disabled':
            return 'Esta cuenta ha sido deshabilitada.';

        case 'auth/network-request-failed':
            return 'No se pudo conectar con Firebase. Comprueba tu conexión.';

        case 'auth/too-many-requests':
            return 'Demasiados intentos. Intenta nuevamente más tarde.';

        case 'auth/operation-not-allowed':
            return 'Este método de autenticación no está habilitado en Firebase.';

        case 'auth/unauthorized-domain':
            return 'Este dominio no está autorizado en Firebase.';

        default:
            return error?.message ||
                'No se pudo completar la operación. Intenta nuevamente.';
    }
}


// ==========================================
// 06. CONTROL DE BOTONES
// ==========================================

function updateButtons() {

    const registerButton = registerForm?.querySelector(
        'button[type="submit"]'
    );

    const loginButton = loginForm?.querySelector(
        'button[type="submit"]'
    );

    const resetButton = resetForm?.querySelector(
        'button[type="submit"]'
    );

    if (registerButton) {
        registerButton.disabled = !authReady || busy;
    }

    if (loginButton) {
        loginButton.disabled =
            !authReady || busy || !navigator.onLine;
    }

    if (resetButton) {
        resetButton.disabled =
            !authReady || busy || !navigator.onLine;
    }

    if (guestButton) {
        guestButton.disabled =
            !authReady || busy || !navigator.onLine;
    }

    if (logoutButton) {
        logoutButton.disabled = !authReady || busy;
    }
}


function setBusy(value) {

    busy = value;

    updateButtons();
}


function checkConnection(messageId) {

    if (!navigator.onLine) {

        showMessage(
            messageId,
            'Estás sin conexión. Necesitas Internet para continuar.',
            'warning'
        );

        return false;
    }

    return true;
}


// ==========================================
// 07. NAVEGACIÓN
// ==========================================

function navigateTo(view) {

    window.location.hash = view;
}


// ==========================================
// 08. CREAR CUENTA EN FIREBASE
// ==========================================

async function createAccount(name, email, password) {

    let userCredential;

    if (auth.currentUser?.isAnonymous) {

        const credential = EmailAuthProvider.credential(
            email,
            password
        );

        userCredential = await linkWithCredential(
            auth.currentUser,
            credential
        );

    } else {

        userCredential = await createUserWithEmailAndPassword(
            auth,
            email,
            password
        );
    }

    await updateProfile(
        userCredential.user,
        {
            displayName: name
        }
    );

    await clearPendingRegistration();

    updateUserInterface(userCredential.user);

    registerForm.reset();

    showMessage(
        'profile-message',
        '¡Tu cuenta se creó correctamente!',
        'success'
    );

    navigateTo('perfil');
}


// ==========================================
// 09. INICIAR SESIÓN
// ==========================================

loginForm.addEventListener('submit', async event => {

    event.preventDefault();

    if (!authReady || busy) return;

    if (!checkConnection('login-message')) return;

    const email = $('login-email').value.trim();

    const password = $('login-password').value;

    if (!email || !password) {

        showMessage(
            'login-message',
            'Escribe tu correo y contraseña.',
            'error'
        );

        return;
    }

    setBusy(true);

    showMessage(
        'login-message',
        'Iniciando sesión...'
    );

    try {

        const userCredential = await signInWithEmailAndPassword(
            auth,
            email,
            password
        );

        console.log(
            'Inicio de sesión correcto:',
            userCredential.user.uid
        );

        loginForm.reset();

        showMessage('login-message', '');

        navigateTo('inicio');

    } catch (error) {

        // MOSTRAR EL ERROR COMPLETO PARA DIAGNÓSTICO

        console.error(
            'ERROR COMPLETO DE INICIO DE SESIÓN:',
            error
        );

        console.error(
            'Tipo de error:',
            typeof error
        );

        console.error(
            'Código:',
            error?.code
        );

        console.error(
            'Mensaje:',
            error?.message
        );

        showMessage(
            'login-message',
            getErrorMessage(error),
            'error'
        );

    } finally {

        setBusy(false);
    }
});


// ==========================================
// 10. CREAR CUENTA
// ==========================================

registerForm.addEventListener('submit', async event => {

    event.preventDefault();

    if (!authReady || busy) return;

    const name = $('register-name').value.trim();

    const email = $('register-email').value.trim();

    const password = $('register-password').value;

    const confirmPassword = $('register-confirm').value;


    if (name.length < 2 || name.length > 40) {

        showMessage(
            'register-message',
            'Escribe un nombre de entre 2 y 40 caracteres.',
            'error'
        );

        return;
    }


    if (!email) {

        showMessage(
            'register-message',
            'Escribe tu correo electrónico.',
            'error'
        );

        return;
    }


    if (password.length < 6) {

        showMessage(
            'register-message',
            'La contraseña debe tener al menos 6 caracteres.',
            'error'
        );

        return;
    }


    if (password !== confirmPassword) {

        showMessage(
            'register-message',
            'Las contraseñas no coinciden.',
            'error'
        );

        return;
    }


    // REGISTRO SIN INTERNET

    if (!navigator.onLine) {

        setBusy(true);

        try {

            pendingRegistrationPassword = password;

            await savePendingRegistration(name, email);

            showMessage(
                'register-message',
                'No tienes conexión. Tu solicitud quedó guardada. Cuando vuelva Internet intentaremos crear tu cuenta automáticamente.',
                'warning'
            );

        } catch (error) {

            console.error(
                'Error al guardar registro pendiente:',
                error
            );

            pendingRegistrationPassword = null;

            showMessage(
                'register-message',
                'No se pudo guardar tu solicitud. Inténtalo nuevamente.',
                'error'
            );

        } finally {

            setBusy(false);
        }

        return;
    }


    // REGISTRO CON INTERNET

    setBusy(true);

    showMessage(
        'register-message',
        'Creando tu cuenta...'
    );

    try {

        await createAccount(
            name,
            email,
            password
        );

    } catch (error) {

        console.error(
            'ERROR COMPLETO DE REGISTRO:',
            error
        );

        console.error(
            'Código:',
            error?.code
        );

        console.error(
            'Mensaje:',
            error?.message
        );

        if (
            !navigator.onLine ||
            error?.code === 'auth/network-request-failed'
        ) {

            try {

                pendingRegistrationPassword = password;

                await savePendingRegistration(name, email);

                showMessage(
                    'register-message',
                    'Se perdió la conexión. Tu solicitud quedó guardada para reintentar cuando vuelva Internet.',
                    'warning'
                );

            } catch (storageError) {

                console.error(
                    'Error al guardar solicitud:',
                    storageError
                );

                showMessage(
                    'register-message',
                    'No se pudo guardar la solicitud en este dispositivo.',
                    'error'
                );
            }

        } else {

            showMessage(
                'register-message',
                getErrorMessage(error),
                'error'
            );
        }

    } finally {

        setBusy(false);
    }
});


// ==========================================
// 11. PROCESAR REGISTRO AL VOLVER INTERNET
// ==========================================

async function processPendingRegistration() {

    if (!navigator.onLine || !authReady || busy) return;

    let pending;

    try {

        pending = await restorePendingRegistration();

    } catch (error) {

        console.error(
            'No se pudo recuperar el registro pendiente:',
            error
        );

        return;
    }

    if (!pending) return;

    if (pendingRegistrationPassword) {

        setBusy(true);

        showMessage(
            'register-message',
            'Internet volvió. Estamos creando tu cuenta...'
        );

        try {

            await createAccount(
                pending.name,
                pending.email,
                pendingRegistrationPassword
            );

        } catch (error) {

            console.error(
                'ERROR AL PROCESAR REGISTRO PENDIENTE:',
                error
            );

            showMessage(
                'register-message',
                getErrorMessage(error),
                'error'
            );

        } finally {

            setBusy(false);
        }

    } else {

        $('register-name').value = pending.name;

        $('register-email').value = pending.email;

        showMessage(
            'register-message',
            'Tu solicitud está guardada. Internet ya está disponible. Escribe nuevamente tu contraseña y confírmala para terminar el registro.',
            'warning'
        );
    }
}


// ==========================================
// 12. RECUPERAR REGISTRO PENDIENTE AL ABRIR
// ==========================================

async function restoreRegistrationOnStartup() {

    try {

        const pending = await restorePendingRegistration();

        if (!pending) return;

        $('register-name').value = pending.name;

        $('register-email').value = pending.email;

        if (navigator.onLine) {

            showMessage(
                'register-message',
                'Tienes una solicitud de registro pendiente. Escribe nuevamente tu contraseña para continuar.',
                'warning'
            );

        } else {

            showMessage(
                'register-message',
                'Tu solicitud de registro está guardada. Cuando tengas Internet, escribe nuevamente tu contraseña para continuar.',
                'warning'
            );
        }

    } catch (error) {

        console.error(
            'Error al recuperar registro pendiente:',
            error
        );
    }
}


// ==========================================
// 13. ENTRAR COMO INVITADO
// ==========================================

guestButton.addEventListener('click', async () => {

    if (!authReady || busy) return;

    if (!checkConnection('login-message')) return;

    setBusy(true);

    showMessage(
        'login-message',
        'Entrando como invitado...'
    );

    try {

        if (!auth.currentUser) {

            await signInAnonymously(auth);
        }

        loginForm.reset();

        showMessage('login-message', '');

        navigateTo('inicio');

    } catch (error) {

        console.error(
            'ERROR COMPLETO DE ACCESO COMO INVITADO:',
            error
        );

        showMessage(
            'login-message',
            getErrorMessage(error),
            'error'
        );

    } finally {

        setBusy(false);
    }
});


// ==========================================
// 14. RECUPERAR CONTRASEÑA
// ==========================================

resetForm.addEventListener('submit', async event => {

    event.preventDefault();

    if (!authReady || busy) return;

    if (!checkConnection('reset-message')) return;

    const email = $('reset-email').value.trim();

    if (!email) {

        showMessage(
            'reset-message',
            'Escribe tu correo electrónico.',
            'error'
        );

        return;
    }

    const successMessage =
        'Si existe una cuenta con ese correo, recibirás un enlace para recuperar tu contraseña.';

    setBusy(true);

    showMessage(
        'reset-message',
        'Procesando solicitud...'
    );

    try {

        await sendPasswordResetEmail(
            auth,
            email
        );

        resetForm.reset();

        showMessage(
            'reset-message',
            successMessage,
            'success'
        );

    } catch (error) {

        console.error(
            'ERROR COMPLETO DE RECUPERACIÓN:',
            error
        );

        if (error?.code === 'auth/user-not-found') {

            showMessage(
                'reset-message',
                successMessage,
                'success'
            );

        } else {

            showMessage(
                'reset-message',
                getErrorMessage(error),
                'error'
            );
        }

    } finally {

        setBusy(false);
    }
});


// ==========================================
// 15. CERRAR SESIÓN
// ==========================================

logoutButton.addEventListener('click', async () => {

    if (!authReady || busy) return;

    setBusy(true);

    try {

        await signOut(auth);

        loginForm.reset();

        registerForm.reset();

        navigateTo('login');

        showMessage(
            'login-message',
            'Has cerrado sesión correctamente.',
            'success'
        );

    } catch (error) {

        console.error(
            'ERROR COMPLETO AL CERRAR SESIÓN:',
            error
        );

        showMessage(
            'profile-message',
            getErrorMessage(error),
            'error'
        );

    } finally {

        setBusy(false);
    }
});


// ==========================================
// 16. ACTUALIZAR INTERFAZ DEL USUARIO
// ==========================================

function updateUserInterface(user) {

    if (!user) {

        navLogin.hidden = false;

        navLogin.textContent = 'Iniciar sesión';

        navProfile.hidden = true;

        profileDetails.hidden = true;

        profileLogin.hidden = false;

        profileLogin.textContent = 'Iniciar sesión';

        profileLogin.href = '#login';

        profileName.textContent = '';

        profileEmail.textContent = '';

        showMessage(
            'profile-message',
            'Inicia sesión para consultar tu perfil.'
        );

        return;
    }


    // USUARIO INVITADO

    if (user.isAnonymous) {

        navLogin.hidden = false;

        navLogin.textContent = 'Iniciar sesión';

        navProfile.hidden = false;

        navProfile.textContent = 'Invitado';

        profileDetails.hidden = false;

        profileName.textContent = 'Invitado';

        profileEmail.textContent = 'Sin correo registrado';

        profileLogin.hidden = false;

        profileLogin.textContent = 'Crear cuenta';

        profileLogin.href = '#registro';

        showMessage(
            'profile-message',
            'Estás navegando como invitado. Crea una cuenta para acceder a las funciones personales.'
        );

        return;
    }


    // USUARIO REGISTRADO

    navLogin.hidden = true;

    navProfile.hidden = false;

    navProfile.textContent = 'Mi perfil';

    profileDetails.hidden = false;

    profileLogin.hidden = true;

    profileName.textContent =
        user.displayName || 'Jugador';

    profileEmail.textContent =
        user.email || 'Sin correo';

    showMessage('profile-message', '');
}


// ==========================================
// 17. PROTEGER LAS VISTAS
// ==========================================

function checkCurrentView() {

    if (!authReady || busy) return;

    const currentView = window.location.hash;

    const user = auth.currentUser;

    const authViews = [
        '#login',
        '#registro',
        '#recuperar'
    ];

    if (
        user &&
        !user.isAnonymous &&
        authViews.includes(currentView)
    ) {

        navigateTo('perfil');
    }

    if (!user && currentView === '#perfil') {

        navigateTo('login');
    }
}


// ==========================================
// 18. DETECTAR CAMBIOS DE CONEXIÓN
// ==========================================

window.addEventListener('offline', () => {

    updateButtons();
});


window.addEventListener('online', () => {

    updateButtons();

    processPendingRegistration();
});


window.addEventListener(
    'hashchange',
    checkCurrentView
);


// ==========================================
// 19. INICIALIZAR AUTENTICACIÓN
// ==========================================

async function initializeAuthentication() {

    await restoreRegistrationOnStartup();

    try {

        await setPersistence(
            auth,
            browserLocalPersistence
        );

    } catch (error) {

        console.warn(
            'No se pudo configurar la persistencia:',
            error
        );
    }

    onAuthStateChanged(

        auth,

        user => {

            authReady = true;

            updateUserInterface(user);

            updateButtons();

            checkCurrentView();

            processPendingRegistration();
        },

        error => {

            console.error(
                'ERROR COMPLETO DE AUTENTICACIÓN:',
                error
            );

            showMessage(
                'login-message',
                getErrorMessage(error),
                'error'
            );
        }
    );
}


initializeAuthentication();
