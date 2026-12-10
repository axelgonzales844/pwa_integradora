
// ==========================================
// 01. IMPORTACIONES DE INDEXEDDB
// ==========================================

import {
    guardarRanking,
    obtenerRanking,
    guardarConfiguracion,
    obtenerConfiguracion
} from './db.js';


// ==========================================
// 02. VARIABLES GENERALES
// ==========================================

let allScores = [];
let currentPage = 1;
let dataLoaded = false;

const RANKING_CACHE = "punhuato-ranking-v1";

let savedAt = null;

const resultsPerPage = 10;

const $ = id => document.getElementById(id);


// ==========================================
// 03. ELEMENTOS DEL RANKING
// ==========================================

const rankingFilter = $('filter-ranking');
const levelFilter = $('filter-level');
const playerFilter = $('filter-player');
const periodFilter = $('filter-period');
const searchPlayer = $('search-player');

const resetButton = $('reset-filters');

const rankingBody = $('ranking-body');
const loadingScores = $('loading-scores');
const emptyScores = $('empty-scores');

const connectionStatus = $('connection-status');
const rankingDescription = $('ranking-description');

const resultsCount = $('results-count');
const pageInfo = $('page-info');

const prevPage = $('prev-page');
const nextPage = $('next-page');


// ==========================================
// 04. VALIDACIÓN DE DATOS
// ==========================================

function validNumber(value) {

    if (
        typeof value !== 'number' &&
        typeof value !== 'string'
    ) {
        return null;
    }

    if (
        typeof value === 'string' &&
        value.trim() === ''
    ) {
        return null;
    }

    const result = Number(value);

    return Number.isFinite(result)
        ? result
        : null;
}


// ==========================================
// 05. FORMATO DE TIEMPO
// ==========================================

function formatTime(time) {

    if (time === null || time <= 0) {
        return '—';
    }

    const totalSeconds = Math.floor(time);

    const minutes = Math.floor(totalSeconds / 60);

    const seconds = totalSeconds % 60;

    return `${minutes}:${String(seconds).padStart(2, '0')}`;
}


// ==========================================
// 06. FORMATO DE FECHA
// ==========================================

function getDate(value) {

    if (!value) {
        return null;
    }

    let date;

    if (typeof value.toDate === 'function') {

        date = value.toDate();

    } else if (typeof value === 'string') {

        date = new Date(value);

    } else {

        return null;

    }

    return Number.isFinite(date.getTime())
        ? date
        : null;
}


function formatDate(date) {

    if (!date) {
        return '—';
    }

    return date.toLocaleDateString('es-MX', {
        day: '2-digit',
        month: '2-digit',
        year: 'numeric'
    });
}


// ==========================================
// 07. NORMALIZAR NOMBRES PARA BÚSQUEDA
// ==========================================

function normalizeText(text) {

    return String(text ?? '')
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .toLowerCase()
        .trim();
}


// ==========================================
// 08. ESTADO DE CONEXIÓN
// ==========================================

function updateConnectionStatus(message, state = '') {

    connectionStatus.className =
        `connection-status ${state}`;

    connectionStatus.textContent = message;
}


// ==========================================
// 09. RECUPERAR RANKING LOCAL
// ==========================================

async function restoreRanking() {

    try {

        // Primero intentamos recuperar desde IndexedDB.
        let scores = await obtenerRanking();

        savedAt = await obtenerConfiguracion(
            'ranking-actualizado'
        );

        // Si todavía no hay datos, buscamos
        // la copia anterior de localStorage.
        if (!scores.length) {

            const saved = JSON.parse(
                localStorage.getItem(RANKING_CACHE)
            );

            if (saved && Array.isArray(saved.scores)) {

                scores = saved.scores;

                savedAt = saved.savedAt;

                // Migrar los datos anteriores a IndexedDB.
                await guardarRanking(scores);

                if (savedAt) {

                    await guardarConfiguracion(
                        'ranking-actualizado',
                        savedAt
                    );

                }

            }

        }

        if (!scores.length) {
            return false;
        }

        allScores = scores.map(item => ({
            ...item,

            createdAt: item.createdAt instanceof Date
                ? item.createdAt
                : getDate(item.createdAt)
        }));

        dataLoaded = true;

        loadingScores.hidden = true;

        showCachedStatus();

        renderRanking();

        return true;

    } catch (error) {

        console.warn(
            'No se pudo recuperar el ranking local:',
            error
        );

        return false;

    }

}


// ==========================================
// 10. MOSTRAR ESTADO DE DATOS GUARDADOS
// ==========================================

function showCachedStatus() {

    updateConnectionStatus(
        'Datos guardados' +
        (
            savedAt
                ? ' · ' + new Date(savedAt).toLocaleString('es-MX')
                : ''
        ),
        'offline'
    );

}


// ==========================================
// 11. CARGAR DATOS DESDE FIREBASE
// ==========================================

async function loadScores() {

    // Recuperar primero los datos locales.
    await restoreRanking();

    if (!dataLoaded) {
        updateConnectionStatus('Conectando...');
    }

    try {

        const [{ db }, { collection, onSnapshot }] =
            await Promise.all([
                import('./firebase.js'),
                import('https://www.gstatic.com/firebasejs/10.8.0/firebase-firestore.js')
            ]);

        onSnapshot(
            collection(db, 'score'),
            { includeMetadataChanges: true },

            async snapshot => {

                // Evitar sustituir los datos guardados
                // con una respuesta local de caché.
                if (
                    snapshot.metadata.fromCache ||
                    snapshot.metadata.hasPendingWrites
                ) {

                    if (dataLoaded) {

                        showCachedStatus();

                    } else if (!navigator.onLine) {

                        showUnavailable();

                    }

                    return;
                }

                // Recuperar los documentos de Firebase.
                allScores = snapshot.docs.map(document => {

                    const data = document.data();

                    return {
                        id: document.id,

                        player:
                            typeof data.player === 'string' &&
                            data.player.trim()
                                ? data.player.trim()
                                : 'Anónimo',

                        score: validNumber(data.score),

                        time: validNumber(data.time),

                        level: validNumber(data.level),

                        guest: data.guest,

                        completed: data.completed === true,

                        createdAt: getDate(data.createdAt)
                    };

                });

                savedAt = new Date().toISOString();

                // Guardar ranking actualizado en IndexedDB.
                try {

                    await guardarRanking(allScores);

                    await guardarConfiguracion(
                        'ranking-actualizado',
                        savedAt
                    );

                } catch (error) {

                    console.warn(
                        'No se pudo guardar el ranking en IndexedDB:',
                        error
                    );

                }

                // Mantener también la copia de localStorage.
                try {

                    localStorage.setItem(
                        RANKING_CACHE,
                        JSON.stringify({
                            savedAt,
                            scores: allScores
                        })
                    );

                    updateConnectionStatus(
                        'Actualizado en vivo',
                        'online'
                    );

                } catch (error) {

                    console.warn(
                        'No se pudo guardar el ranking:',
                        error
                    );

                    updateConnectionStatus(
                        'En vivo · no se pudo guardar copia local',
                        'online'
                    );

                }

                dataLoaded = true;

                loadingScores.hidden = true;

                renderRanking();

            },

            error => {

                console.error(
                    'Error al consultar Firebase:',
                    error
                );

                if (error.code === 'permission-denied') {

                    try {
                        localStorage.removeItem(RANKING_CACHE);
                    } catch (_) {}

                    allScores = [];

                    dataLoaded = true;

                    renderRanking();

                    loadingScores.hidden = false;

                    loadingScores.textContent =
                        'No tienes permiso para consultar el ranking.';

                    updateConnectionStatus(
                        'Acceso denegado',
                        'error'
                    );

                } else if (dataLoaded) {

                    showCachedStatus();

                } else {

                    showUnavailable();

                }

            }
        );

    } catch (error) {

        console.warn(
            'Firebase no disponible:',
            error
        );

        if (dataLoaded) {

            showCachedStatus();

        } else {

            showUnavailable();

        }

        // Reintentar cuando vuelva Internet.
        window.addEventListener(
            'online',
            () => location.reload(),
            { once: true }
        );

    }

}


// ==========================================
// 12. MOSTRAR CUANDO NO HAY DATOS
// ==========================================

function showUnavailable() {

    loadingScores.hidden = false;

    loadingScores.textContent =
        'No hay ranking guardado. Conéctate a internet para descargarlo.';

    updateConnectionStatus(
        'Sin datos guardados',
        'offline'
    );

}


window.addEventListener('offline', () => {

    if (dataLoaded) {

        showCachedStatus();

    } else {

        showUnavailable();

    }

});


// ==========================================
// 13. FILTRAR POR PERIODO
// ==========================================

function matchesPeriod(date, period) {

    if (period === 'all') {
        return true;
    }

    if (!date) {
        return false;
    }

    const now = new Date();

    const start = new Date();

    start.setHours(0, 0, 0, 0);

    switch (period) {

        case 'today':

            break;

        case 'week': {

            const day = start.getDay();

            const difference = (day + 6) % 7;

            start.setDate(
                start.getDate() - difference
            );

            break;
        }

        case 'month':

            start.setDate(1);

            break;

        default:

            return true;

    }

    return date >= start && date <= now;

}


// ==========================================
// 14. APLICAR FILTROS
// ==========================================

function getFilteredScores() {

    const rankingType = rankingFilter.value;

    const selectedLevel = levelFilter.value;

    const selectedPlayer = playerFilter.value;

    const selectedPeriod = periodFilter.value;

    const search = normalizeText(searchPlayer.value);


    let filteredScores = allScores.filter(item => {

        // Validar puntuación o tiempo.
        if (rankingType === 'score') {

            if (item.score === null || item.score < 0) {
                return false;
            }

        }

        if (rankingType === 'time') {

            if (
                item.completed !== true ||
                item.level !== 2 ||
                item.time === null ||
                item.time <= 0
            ) {
                return false;
            }

        }


        // Filtro por nivel.
        if (
            rankingType === 'score' &&
            selectedLevel !== 'all' &&
            String(item.level) !== selectedLevel
        ) {

            return false;

        }


        // Filtro por tipo de jugador.
        if (
            selectedPlayer === 'guest' &&
            item.guest !== true
        ) {

            return false;

        }

        if (
            selectedPlayer === 'registered' &&
            item.guest !== false
        ) {

            return false;

        }


        // Filtro por fecha.
        if (
            !matchesPeriod(
                item.createdAt,
                selectedPeriod
            )
        ) {

            return false;

        }


        // Buscar por nombre.
        if (
            search &&
            !normalizeText(item.player).includes(search)
        ) {

            return false;

        }

        return true;

    });


    // Ordenar resultados.
    filteredScores.sort((a, b) => {

        const timeA = a.time > 0
            ? a.time
            : Infinity;

        const timeB = b.time > 0
            ? b.time
            : Infinity;

        const scoreA = a.score ?? -Infinity;

        const scoreB = b.score ?? -Infinity;

        let difference;

        if (rankingType === 'time') {

            difference =
                timeA - timeB ||
                scoreB - scoreA;

        } else {

            difference =
                scoreB - scoreA ||
                timeA - timeB;

        }

        return difference ||
            String(a.id ?? '').localeCompare(String(b.id ?? ''));

    });

    return filteredScores;

}


// ==========================================
// 15. ACTUALIZAR EL PODIO
// ==========================================

function updatePodium(scores) {

    const positions = [
        'first',
        'second',
        'third'
    ];

    positions.forEach((position, index) => {

        const playerElement =
            $(`${position}-player`);

        const valueElement =
            $(`${position}-value`);

        const levelElement =
            $(`${position}-level`);

        const item = scores[index];

        if (!item) {

            playerElement.textContent = '---';

            valueElement.textContent = '---';

            levelElement.textContent =
                'Sin resultados';

            return;

        }

        playerElement.textContent = item.player;

        if (rankingFilter.value === 'time') {

            valueElement.textContent =
                formatTime(item.time);

        } else {

            valueElement.textContent =
                `${item.score} pts`;

        }

        levelElement.textContent =
            item.level === null
                ? 'Nivel desconocido'
                : `Nivel ${item.level}`;

    });

}


// ==========================================
// 16. CREAR CELDAS DE FORMA SEGURA
// ==========================================

function createCell(row, value, className = '') {

    const td = document.createElement('td');

    const span = document.createElement('span');

    span.className = className;

    span.textContent = String(value);

    td.appendChild(span);

    row.appendChild(td);

}


// ==========================================
// 17. MOSTRAR TABLA DEL RANKING
// ==========================================

function renderRanking() {

    if (!dataLoaded) {
        return;
    }

    const filteredScores = getFilteredScores();

    const rankingType = rankingFilter.value;

    const totalResults = filteredScores.length;

    const totalPages = Math.max(
        1,
        Math.ceil(totalResults / resultsPerPage)
    );

    currentPage = Math.max(
        1,
        Math.min(currentPage, totalPages)
    );


    // Descripción del ranking.
    rankingDescription.textContent =
        rankingType === 'time'
            ? 'Menor tiempo de partidas con el videojuego completado'
            : 'Clasificación por mejor puntuación';


    // Actualizar podio.
    updatePodium(filteredScores);


    // Limpiar resultados anteriores.
    rankingBody.replaceChildren();


    // Mostrar mensaje cuando no hay resultados.
    emptyScores.hidden = totalResults !== 0;


    // Calcular resultados de la página actual.
    const startIndex =
        (currentPage - 1) * resultsPerPage;

    const endIndex =
        startIndex + resultsPerPage;

    const pageScores = filteredScores.slice(
        startIndex,
        endIndex
    );


    // Crear filas.
    pageScores.forEach((item, index) => {

        const position = startIndex + index + 1;

        const row = document.createElement('tr');


        // Posición del jugador.
        let rankClass = 'rank-number';

        if (position === 1) {

            rankClass += ' rank-gold';

        } else if (position === 2) {

            rankClass += ' rank-silver';

        } else if (position === 3) {

            rankClass += ' rank-bronze';

        }

        createCell(
            row,
            position,
            rankClass
        );


        // Nombre del jugador.
        createCell(
            row,
            item.player,
            'player-name'
        );


        // Puntuación.
        createCell(
            row,
            item.score === null
                ? '—'
                : `${item.score} pts`,
            rankingType === 'score'
                ? 'score-value'
                : 'time-value'
        );


        // Tiempo.
        createCell(
            row,
            formatTime(item.time),
            rankingType === 'time'
                ? 'score-value'
                : 'time-value'
        );


        // Nivel.
        createCell(
            row,
            item.level === null
                ? '—'
                : `Nivel ${item.level}`,
            'level-badge'
        );


        // Tipo de jugador.
        let playerType = 'Desconocido';

        let playerClass = 'player-badge';

        if (item.guest === true) {

            playerType = 'Invitado';

            playerClass += ' guest';

        } else if (item.guest === false) {

            playerType = 'Registrado';

            playerClass += ' registered';

        }

        createCell(
            row,
            playerType,
            playerClass
        );


        // Fecha de la partida.
        createCell(
            row,
            formatDate(item.createdAt),
            'date-value'
        );


        rankingBody.appendChild(row);

    });


    // Actualizar cantidad de resultados.
    resultsCount.textContent =
        `${totalResults} ${
            totalResults === 1
                ? 'resultado'
                : 'resultados'
        }`;


    // Actualizar paginación.
    pageInfo.textContent =
        `Página ${currentPage} de ${totalPages}`;

    prevPage.disabled = currentPage <= 1;

    nextPage.disabled = currentPage >= totalPages;

}


// ==========================================
// 18. EVENTOS DE LOS FILTROS
// ==========================================

function syncRankingFilters() {

    const porTiempo = rankingFilter.value === 'time';

    const grupoNivel = $('ranking-level-group');

    const nota = $('ranking-filter-note');

    if (porTiempo) {
        levelFilter.value = 'all';
    }

    levelFilter.disabled = porTiempo;

    if (grupoNivel) {
        grupoNivel.hidden = porTiempo;
    }

    if (nota) {

        nota.textContent = porTiempo
            ? 'Solo se consideran partidas completadas del videojuego (Nivel 2), con tiempo mayor a cero.'
            : 'La puntuación incluye partidas ganadas y perdidas. Puedes filtrar por nivel.';

    }

}


function initializeFilters() {

    syncRankingFilters();

    const filters = [

        rankingFilter,

        levelFilter,

        playerFilter,

        periodFilter

    ];

    filters.forEach(filter => {

        filter.addEventListener('change', () => {

            syncRankingFilters();

            currentPage = 1;

            renderRanking();

        });

    });


    // Búsqueda mientras se escribe.
    searchPlayer.addEventListener('input', () => {

        currentPage = 1;

        renderRanking();

    });


    // Restablecer filtros.
    resetButton.addEventListener('click', () => {

        rankingFilter.value = 'score';

        levelFilter.value = 'all';

        playerFilter.value = 'all';

        periodFilter.value = 'all';

        searchPlayer.value = '';

        syncRankingFilters();

        currentPage = 1;

        renderRanking();

    });

}


// ==========================================
// 19. PAGINACIÓN
// ==========================================

function initializePagination() {

    prevPage.addEventListener('click', () => {

        if (currentPage > 1) {

            currentPage--;

            renderRanking();

        }

    });

    nextPage.addEventListener('click', () => {

        const totalPages = Math.ceil(
            getFilteredScores().length /
            resultsPerPage
        );

        if (currentPage < totalPages) {

            currentPage++;

            renderRanking();

        }

    });

}


// ==========================================
// 20. INSTALACIÓN DE LA PWA
// ==========================================

let deferredPrompt = null;

const installButton = $('btn-install');


window.addEventListener(
    'beforeinstallprompt',
    event => {

        event.preventDefault();

        deferredPrompt = event;

        if (installButton) {

            installButton.style.display =
                'inline-flex';

        }

    }
);


if (installButton) {

    installButton.addEventListener(
        'click',
        async () => {

            if (!deferredPrompt) {
                return;
            }

            const prompt = deferredPrompt;

            deferredPrompt = null;

            installButton.style.display = 'none';

            try {

                await prompt.prompt();

                const { outcome } =
                    await prompt.userChoice;

                if (outcome === 'accepted') {

                    console.log(
                        'El usuario aceptó instalar la PWA'
                    );

                } else {

                    console.log(
                        'El usuario canceló la instalación'
                    );

                }

            } catch (error) {

                console.error(
                    'Error de instalación:',
                    error
                );

            }

        }
    );

}


window.addEventListener('appinstalled', () => {

    console.log(
        '¡La PWA se instaló correctamente!'
    );

    deferredPrompt = null;

    if (installButton) {

        installButton.style.display = 'none';

    }

});


// ==========================================
// 21. INICIALIZAR LA APLICACIÓN
// ==========================================

function initializeAppContent() {

    initializeFilters();

    initializePagination();

    loadScores();

}


if (document.readyState === 'loading') {

    document.addEventListener(
        'DOMContentLoaded',
        initializeAppContent,
        { once: true }
    );

} else {

    initializeAppContent();

}
