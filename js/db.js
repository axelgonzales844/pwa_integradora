
// ==========================================
// 01. CONFIGURACIÓN DE INDEXEDDB
// ==========================================

import { openDB } from 'https://cdn.jsdelivr.net/npm/idb@8/+esm';

const DB_NAME = 'punhuato-pwa-db';
const DB_VERSION = 1;

const STORE_RANKING = 'ranking';
const STORE_PERFIL = 'perfil';
const STORE_CONFIG = 'configuracion';


// ==========================================
// 02. CREAR Y ABRIR BASE DE DATOS
// ==========================================

const dbPromise = openDB(DB_NAME, DB_VERSION, {

    upgrade(db) {

        if (!db.objectStoreNames.contains(STORE_RANKING)) {
            db.createObjectStore(STORE_RANKING, {
                keyPath: 'id'
            });
        }

        if (!db.objectStoreNames.contains(STORE_PERFIL)) {
            db.createObjectStore(STORE_PERFIL, {
                keyPath: 'uid'
            });
        }

        if (!db.objectStoreNames.contains(STORE_CONFIG)) {
            db.createObjectStore(STORE_CONFIG, {
                keyPath: 'clave'
            });
        }

    }

});


// ==========================================
// 03. GUARDAR RANKING
// ==========================================

async function guardarRanking(puntajes) {

    const db = await dbPromise;

    const tx = db.transaction(STORE_RANKING, 'readwrite');

    await tx.store.clear();

    for (const puntaje of puntajes) {
        await tx.store.put(puntaje);
    }

    await tx.done;

}


// ==========================================
// 04. RECUPERAR RANKING
// ==========================================

async function obtenerRanking() {

    const db = await dbPromise;

    return await db.getAll(STORE_RANKING);

}


// ==========================================
// 05. GUARDAR PERFIL
// ==========================================

async function guardarPerfil(perfil) {

    if (!perfil?.uid) {
        throw new Error('El perfil necesita un UID.');
    }

    const db = await dbPromise;

    await db.put(STORE_PERFIL, perfil);

}


// ==========================================
// 06. RECUPERAR PERFIL
// ==========================================

async function obtenerPerfil(uid) {

    const db = await dbPromise;

    return await db.get(STORE_PERFIL, uid);

}


// ==========================================
// 07. GUARDAR CONFIGURACIÓN
// ==========================================

async function guardarConfiguracion(clave, valor) {

    const db = await dbPromise;

    await db.put(STORE_CONFIG, {
        clave,
        valor
    });

}


// ==========================================
// 08. RECUPERAR CONFIGURACIÓN
// ==========================================

async function obtenerConfiguracion(clave) {

    const db = await dbPromise;

    const registro = await db.get(STORE_CONFIG, clave);

    return registro ? registro.valor : null;

}


// ==========================================
// 09. EXPORTAR FUNCIONES
// ==========================================

export {
    dbPromise,
    guardarRanking,
    obtenerRanking,
    guardarPerfil,
    obtenerPerfil,
    guardarConfiguracion,
    obtenerConfiguracion
};
