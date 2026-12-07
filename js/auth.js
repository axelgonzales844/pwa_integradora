
// ==========================================
// 01. IMPORTACIONES
// ==========================================

import { auth } from "./firebase.js";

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
// 03. MENSAJES DE RETROALIMENTACIÓN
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
// 04. TRADUCIR ERRORES DE FIREBASE
// ==========================================

function getErrorMessage(error) {

    switch (error.code) {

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
            return 'La contraseña no cumple los requisitos de seguridad.';

        case 'auth/user-disabled':
            return 'Esta cuenta ha sido deshabilitada.';

        case 'auth/network-request-failed':
            return 'No se pudo conectar con Firebase. Revisa tu conexión.';

        case 'auth/too-many-requests':
            return 'Demasiados intentos. Intenta nuevamente más tarde.';

        case 'auth/operation-not-allowed':
            return 'Este método de autenticación no está habilitado.';

        case 'auth/unauthorized-domain':
            return 'Este dominio no está autorizado en Firebase.';

        default:
            return 'No se pudo completar la operación. Intenta nuevamente.';

    }

}


// ==========================================
// 05. CONTROL DE BOTONES Y CONEXIÓN
// ==========================================

function updateButtons() {

    const disabled =
        !authReady ||
        busy ||
        !navigator.onLine;

    document.querySelectorAll(
        '.auth-form button[type="submit"]'
    ).forEach(button => {

        button.disabled = disabled;

    });

    guestButton.disabled = disabled;

    // El cierre de sesión local puede realizarse
    // aunque no exista conexión a internet.

    logoutButton.disabled =
        !authReady || busy;

}


function setBusy(value) {

    busy = value;

    updateButtons();

}


function checkConnection(messageId) {

    if (!navigator.onLine) {

        showMessage(
            messageId,
            'Estás sin conexión. Necesitas internet para continuar.',
            'warning'
        );

        return false;

    }

    return true;

}


// ==========================================
// 06. NAVEGACIÓN ENTRE VISTAS
// ==========================================

function navigateTo(view) {

    window.location.hash = view;

}


// ==========================================
// 07. INICIAR SESIÓN
// ==========================================

loginForm.addEventListener('submit', async event => {

    event.preventDefault();

    if (!authReady || busy) return;

    if (!checkConnection('login-message')) return;

    const email = $('login-email').value.trim();

    const password = $('login-password').value;

    setBusy(true);

    showMessage(
        'login-message',
        'Iniciando sesión...'
    );

    try {

        await signInWithEmailAndPassword(
            auth,
            email,
            password
        );

        loginForm.reset();

        showMessage('login-message', '');

        navigateTo('inicio');

    } catch (error) {

        console.error('Error de inicio de sesión:', error.code);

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
// 08. CREAR CUENTA
// ==========================================

registerForm.addEventListener('submit', async event => {

    event.preventDefault();

    if (!authReady || busy) return;

    if (!checkConnection('register-message')) return;

    const name = $('register-name').value.trim();

    const email = $('register-email').value.trim();

    const password = $('register-password').value;

    const confirmPassword = $('register-confirm').value;


    // Validar nombre

    if (name.length < 2 || name.length > 40) {

        showMessage(
            'register-message',
            'Escribe un nombre de entre 2 y 40 caracteres.',
            'error'
        );

        return;

    }


    // Validar contraseña

    if (password.length < 6) {

        showMessage(
            'register-message',
            'La contraseña debe tener al menos 6 caracteres.',
            'error'
        );

        return;

    }


    // Confirmar contraseña

    if (password !== confirmPassword) {

        showMessage(
            'register-message',
            'Las contraseñas no coinciden.',
            'error'
        );

        return;

    }

    setBusy(true);

    showMessage(
        'register-message',
        'Creando tu cuenta...'
    );

    let accountCreated = false;

    try {

        let userCredential;


        // Si existe una sesión anónima,
        // convertirla en una cuenta registrada.

        if (auth.currentUser?.isAnonymous) {

            const credential =
                EmailAuthProvider.credential(
                    email,
                    password
                );

            userCredential = await linkWithCredential(
                auth.currentUser,
                credential
            );

        } else {

            // Crear una cuenta nueva.

            userCredential =
                await createUserWithEmailAndPassword(
                    auth,
                    email,
                    password
                );

        }

        accountCreated = true;


        // Guardar el nombre del jugador.

        await updateProfile(
            userCredential.user,
            {
                displayName: name
            }
        );


        // Actualizar información visual.

        updateUserInterface(userCredential.user);

        registerForm.reset();

        showMessage('register-message', '');

        showMessage(
            'profile-message',
            '¡Tu cuenta se creó correctamente!',
            'success'
        );

        navigateTo('perfil');

    } catch (error) {

        console.error('Error de registro:', error.code);

        if (accountCreated) {

            registerForm.reset();

            updateUserInterface(auth.currentUser);

            showMessage(
                'profile-message',
                'Tu cuenta fue creada, pero no se pudo guardar el nombre del jugador.',
                'warning'
            );

            navigateTo('perfil');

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
// 09. ENTRAR COMO INVITADO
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

        console.error('Error de invitado:', error.code);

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
// 10. RECUPERAR CONTRASEÑA
// ==========================================

resetForm.addEventListener('submit', async event => {

    event.preventDefault();

    if (!authReady || busy) return;

    if (!checkConnection('reset-message')) return;

    const email = $('reset-email').value.trim();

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

        if (error.code === 'auth/user-not-found') {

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
// 11. CERRAR SESIÓN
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
// 12. ACTUALIZAR INTERFAZ DEL USUARIO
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


    // Usuario invitado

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


    // Usuario registrado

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
// 13. PROTEGER LAS VISTAS DE AUTENTICACIÓN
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
// 14. DETECTAR CAMBIOS DE CONEXIÓN
// ==========================================

window.addEventListener('offline', () => {

    updateButtons();

});

window.addEventListener('online', () => {

    updateButtons();

});

window.addEventListener(
    'hashchange',
    checkCurrentView
);


// ==========================================
// 15. INICIALIZAR AUTENTICACIÓN
// ==========================================

async function initializeAuthentication() {

    try {

        // Mantener la sesión al cerrar
        // y volver a abrir la aplicación.

        await setPersistence(
            auth,
            browserLocalPersistence
        );

    } catch (error) {

        console.warn(
            'No se pudo configurar la persistencia:',
            error.code
        );

    }

    onAuthStateChanged(

        auth,

        user => {

            authReady = true;

            updateUserInterface(user);

            updateButtons();

            checkCurrentView();

        },

        error => {

            console.error(
                'Error de autenticación:',
                error.code
            );

            showMessage(
                'login-message',
                'No se pudo inicializar la autenticación.',
                'error'
            );

        }

    );

}

initializeAuthentication();
