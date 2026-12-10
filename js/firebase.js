
// ==========================================
// 01. IMPORTACIONES DE FIREBASE
// ==========================================

import {
    initializeApp,
    getApps,
    getApp
} from "https://www.gstatic.com/firebasejs/10.8.0/firebase-app.js";

import {
    getFirestore
} from "https://www.gstatic.com/firebasejs/10.8.0/firebase-firestore.js";

import {
    getAuth
} from "https://www.gstatic.com/firebasejs/10.8.0/firebase-auth.js";


// ==========================================
// 02. CONFIGURACIÓN DEL PROYECTO
// ==========================================

const firebaseConfig = {
    apiKey: "AIzaSyD95dW4lWbQ2dT5Qr7Dl6CAYiOqRfRX0W0",
    authDomain: "desafio-cerropunhuato.firebaseapp.com",
    projectId: "desafio-cerropunhuato",
    storageBucket: "desafio-cerropunhuato.firebasestorage.app",
    messagingSenderId: "903816872842",
    appId: "1:903816872842:web:95d7c01251f890257fbe73"
};


// ==========================================
// 03. INICIALIZAR FIREBASE
// ==========================================

const app = getApps().length === 0
    ? initializeApp(firebaseConfig)
    : getApp();


// ==========================================
// 04. INICIALIZAR FIRESTORE
// ==========================================

const db = getFirestore(app);


// ==========================================
// 05. INICIALIZAR AUTHENTICATION
// ==========================================

const auth = getAuth(app);


// ==========================================
// 06. EXPORTAR SERVICIOS
// ==========================================

export { app, db, auth };

console.log("Firebase inicializado correctamente");
