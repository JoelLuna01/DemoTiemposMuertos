// Datos del Árbol de Pérdidas (Dinámico)
const lossTreeData = [
    {
        name: "Nivel 1 - Ineficiencia",
        children: [
            {
                name: "Nivel 2 - Ajustes",
                children: [
                    {
                        name: "Nivel 3 - Periféricos",
                        children: [
                            {
                                name: "Nivel 4 - Cisternas",
                                children: [
                                    { name: "Nivel 5 - General" },
                                    { name: "Nivel 5 - Tratamiento" }
                                ]
                            },
                            { name: "Nivel 4 - Bombas" },
                            { name: "Nivel 4 - Chillers" },
                            { name: "Nivel 4 - Torres de enfriamiento" },
                            {
                                name: "Nivel 4 - Compresores",
                                children: [
                                    { name: "Nivel 5 - Alta" },
                                    { name: "Nivel 5 - Baja" }
                                ]
                            }
                        ]
                    },
                    {
                        name: "Nivel 3 - Mixer / Carbocooler",
                        children: [
                            { name: "Nivel 4 - Brix" }
                        ]
                    }
                ]
            },
            { name: "Nivel 2 - Avería" },
            { name: "Nivel 2 - Falta de materiales" },
            { name: "Nivel 2 - Calidad de materiales" },
            { name: "Nivel 2 - Falta de personal" },
            { name: "Nivel 2 - Falla de operación" }
        ]
    },
    { name: "Nivel 1 - Cambios y Limpieza" },
    { name: "Nivel 1 - Sin plan de producción" },
    { name: "Nivel 1 - Servicios" },
    { name: "Nivel 1 - Planeados" }
];

// Variables globales para la simulación
let currentRemainingSeconds = 0;
let currentTotalMissingSeconds = 0;
let currentSelectedRoute = "";
let currentJustifyHour = "";
let tempRecords = [];

// Datos por defecto (si no hay nada en LocalStorage)
const defaultGlobalRecords = {
    '22:00 a 23:00': [],
    '23:00 a 00:00': [],
    '00:00 a 01:00': [],
    '01:00 a 02:00': [],
    '02:00 a 03:00': [],
    '03:00 a 04:00': [],
    '04:00 a 05:00': [],
    '05:00 a 06:00': [],
    '06:00 a 06:30': []
};

// Cargar registros desde LocalStorage o usar por defecto
let globalRecords = JSON.parse(localStorage.getItem('dashboardRecords')) || defaultGlobalRecords;

const baseEfficiencies = {
    '22:00 a 23:00': { baseEff: 20.68, totalMissingSecs: (47 * 60) + 23, id: 'acum-22' },
    '23:00 a 00:00': { baseEff: 94.90, totalMissingSecs: (3 * 60) + 4, id: 'acum-23' },
    '00:00 a 01:00': { baseEff: 0, totalMissingSecs: (60 * 60) + 0, id: 'acum-00' },
    '01:00 a 02:00': { baseEff: 64.66, totalMissingSecs: (21 * 60) + 12, id: 'acum-01' },
    '02:00 a 03:00': { baseEff: 78.67, totalMissingSecs: (12 * 60) + 48, id: 'acum-02' },
    '03:00 a 04:00': { baseEff: 74.33, totalMissingSecs: (15 * 60) + 24, id: 'acum-03' },
    '04:00 a 05:00': { baseEff: 81.35, totalMissingSecs: (11 * 60) + 11, id: 'acum-04' },
    '05:00 a 06:00': { baseEff: 82.69, totalMissingSecs: (10 * 60) + 23, id: 'acum-05' },
    '06:00 a 06:30': { baseEff: 0, totalMissingSecs: (30 * 60) + 0, id: 'acum-06' }
};

// Guardar registros en LocalStorage
function saveRecordsToStorage() {
    localStorage.setItem('dashboardRecords', JSON.stringify(globalRecords));
}

// Inicializar y renderizar el árbol dinámico
function renderTree(nodes) {
    let html = '';
    nodes.forEach(node => {
        if (node.children && node.children.length > 0) {
            html += `<details>`;
            html += `<summary><i class="ph ph-caret-right" style="margin-right: 8px; transition: transform 0.2s;"></i> ${node.name}</summary>`;
            html += `<div class="tree-content">`;
            html += renderTree(node.children);
            html += `</div>`;
            html += `</details>`;
        } else {
            html += `<div class="tree-item" onclick="selectTreeItem(this, event)">`;
            html += `<span>${node.name}</span>`;
            html += `</div>`;
        }
    });
    return html;
}

// Configurar rotación de iconos en el árbol
function setupTreeInteractions() {
    document.querySelectorAll('.tree-view details').forEach(details => {
        details.addEventListener('toggle', (e) => {
            const icon = details.querySelector(':scope > summary > i');
            if (icon) {
                if (details.open) {
                    icon.style.transform = 'rotate(90deg)';
                } else {
                    icon.style.transform = 'rotate(0deg)';
                }
            }
        });
    });


}


function updateAccumulatedEfficiency(hourStr) {
    let data = baseEfficiencies[hourStr];
    if (!data) return;
    let savedSecs = (globalRecords[hourStr] || []).reduce((acc, curr) => acc + curr.secs, 0);
    let ratio = data.totalMissingSecs > 0 ? (savedSecs / data.totalMissingSecs) : 0;
    if (ratio > 1) ratio = 1;

    let newEff = data.baseEff + (ratio * (100 - data.baseEff));

    let badge = document.getElementById(data.id);
    if (badge) {
        badge.innerText = newEff.toFixed(2) + '%';
        badge.className = 'badge';
        if (newEff >= 100) badge.classList.add('success');
        else if (newEff >= 60) badge.classList.add('warning');
        else badge.classList.add('danger');
    }
}

// Inicializar eficiencias al cargar
function initializeEfficiencies() {
    Object.keys(baseEfficiencies).forEach(hourStr => {
        updateAccumulatedEfficiency(hourStr);
    });
}

function updateTimeLabel() {
    if (currentRemainingSeconds <= 0) {
        document.getElementById('modal-time-label').innerText = "0m 0s (Completado)";
        document.getElementById('modal-time-label').style.color = "var(--success)";
    } else {
        let m = Math.floor(currentRemainingSeconds / 60);
        let s = currentRemainingSeconds % 60;
        document.getElementById('modal-time-label').innerText = m + "m " + s + "s";
        document.getElementById('modal-time-label').style.color = "var(--danger)";
    }
    updateInputsState();
}

function updateInputsState() {
    let hInput = document.getElementById('input-h');
    let mInput = document.getElementById('input-m');
    let sInput = document.getElementById('input-s');

    if (!hInput || !mInput || !sInput) return;

    hInput.disabled = false;
    mInput.disabled = false;
    sInput.disabled = false;

    if (currentRemainingSeconds < 3600) {
        hInput.value = "";
        hInput.disabled = true;
    }
    if (currentRemainingSeconds < 60) {
        mInput.value = "";
        mInput.disabled = true;
    }
    if (currentRemainingSeconds <= 0) {
        sInput.value = "";
        sInput.disabled = true;
    }
}

function openHistoryModal(hourStr) {
    document.getElementById('history-modal-title').innerText = `Historial de Tiempos Registrados (${hourStr})`;
    let tbody = document.getElementById('history-records-body');
    let theadTr = document.querySelector('#modal-history thead tr');
    tbody.innerHTML = "";
    let records = globalRecords[hourStr] || [];
    let data = baseEfficiencies[hourStr];
    let currentRemaining = data ? data.totalMissingSecs : 0;

    let maxLevels = 1;
    if (records.length > 0) {
        records.forEach(r => {
            let numLevels = r.route.split(' > ').length;
            if (numLevels > maxLevels) maxLevels = numLevels;
        });
    }

    let headHTML = '';
    for (let i = 1; i <= maxLevels; i++) {
        headHTML += `<th>Nivel ${i}</th>`;
    }
    headHTML += `<th>Duración</th><th>T. Restante</th>`;
    theadTr.innerHTML = headHTML;

    if (records.length === 0) {
        tbody.innerHTML = `<tr><td colspan="${maxLevels + 2}" style="text-align: center; color: var(--text-muted);">No hay justificaciones guardadas para esta hora</td></tr>`;
    } else {
        records.forEach(r => {
            currentRemaining -= r.secs;
            if (currentRemaining < 0) currentRemaining = 0;

            let remH = Math.floor(currentRemaining / 3600);
            let remM = Math.floor((currentRemaining % 3600) / 60);
            let remS = currentRemaining % 60;
            let remStrFull = `${remH.toString().padStart(2, '0')}:${remM.toString().padStart(2, '0')}:${remS.toString().padStart(2, '0')}`;

            let parts = r.route.split(' > ');
            let rowHTML = '';
            for (let i = 0; i < maxLevels; i++) {
                let text = parts[i] || '-';
                rowHTML += `<td style="font-size: 13px;">${text}</td>`;
            }
            rowHTML += `<td><strong>${r.durationStr}</strong></td><td style="color: var(--danger); font-weight: 500;">${remStrFull}</td>`;
            tbody.innerHTML += `<tr>${rowHTML}</tr>`;
        });
    }
    openModal('modal-history');
}

function resetTreeState() {
    currentSelectedRoute = "";
    document.querySelectorAll('.tree-item, .tree-view summary').forEach(el => {
        el.classList.remove('selected');
        let icon = el.querySelector('.tree-check');
        if (icon) icon.remove();
    });

    document.querySelectorAll('.tree-view details').forEach(el => {
        el.removeAttribute('open');
        const icon = el.querySelector(':scope > summary > i');
        if (icon) icon.style.transform = 'rotate(0deg)';
    });
}

function openJustifyModal(hourStr, missingMinutes, missingSeconds) {
    currentJustifyHour = hourStr;
    document.getElementById('modal-hour-label').innerText = hourStr;

    tempRecords = JSON.parse(JSON.stringify(globalRecords[hourStr] || []));
    currentTotalMissingSeconds = (missingMinutes * 60) + missingSeconds;

    let savedSecs = tempRecords.reduce((acc, curr) => acc + curr.secs, 0);
    currentRemainingSeconds = currentTotalMissingSeconds - savedSecs;

    updateTimeLabel();
    renderJustifyTable();

    document.getElementById('input-h').value = "";
    document.getElementById('input-m').value = "";
    document.getElementById('input-s').value = "";
    resetTreeState();

    openModal('modal-justify');
}

function renderJustifyTable() {
    let tbody = document.getElementById('justify-records-body');
    tbody.innerHTML = "";
    let remaining = currentTotalMissingSeconds;

    tempRecords.forEach((r, idx) => {
        remaining -= r.secs;
        if (remaining < 0) remaining = 0;

        let remH = Math.floor(remaining / 3600);
        let remM = Math.floor((remaining % 3600) / 60);
        let remS = remaining % 60;
        let remStrFull = `${remH.toString().padStart(2, '0')}:${remM.toString().padStart(2, '0')}:${remS.toString().padStart(2, '0')}`;

        let tr = document.createElement('tr');
        tr.innerHTML = `
            <td style="font-size: 12px;">${r.route}</td>
            <td>${r.durationStr}</td>
            <td style="color: var(--danger); font-weight: 500;">${remStrFull}</td>
            <td><button class="close-btn" style="font-size: 16px;" onclick="deleteRecord(${idx})"><i class="ph ph-trash"></i></button></td>
        `;
        tbody.appendChild(tr);
    });
}

function addRecord() {
    if (!currentSelectedRoute) {
        alert("Por favor selecciona un motivo en el árbol de pérdidas.");
        return;
    }

    let h = parseInt(document.getElementById('input-h').value) || 0;
    let m = parseInt(document.getElementById('input-m').value) || 0;
    let s = parseInt(document.getElementById('input-s').value) || 0;
    let totalSecs = (h * 3600) + (m * 60) + s;

    if (totalSecs <= 0) {
        alert("El tiempo de duración debe ser mayor a cero.");
        return;
    }

    if (totalSecs > currentRemainingSeconds) {
        alert("El tiempo ingresado supera el tiempo restante por justificar.");
        return;
    }

    currentRemainingSeconds -= totalSecs;
    updateTimeLabel();

    let strH = h.toString().padStart(2, '0');
    let strM = m.toString().padStart(2, '0');
    let strS = s.toString().padStart(2, '0');
    let durStr = `${strH}:${strM}:${strS}`;

    tempRecords.push({
        route: currentSelectedRoute,
        durationStr: durStr,
        secs: totalSecs
    });

    renderJustifyTable();

    document.getElementById('input-h').value = "";
    document.getElementById('input-m').value = "";
    document.getElementById('input-s').value = "";
    resetTreeState();
}

function deleteRecord(idx) {
    let removed = tempRecords.splice(idx, 1)[0];
    currentRemainingSeconds += removed.secs;
    updateTimeLabel();
    renderJustifyTable();
}

function saveJustifyChanges() {
    globalRecords[currentJustifyHour] = tempRecords;
    saveRecordsToStorage();
    updateAccumulatedEfficiency(currentJustifyHour);
    closeModal('modal-justify');
}

function openModal(id) {
    document.getElementById(id).classList.add('active');
}

function closeModal(id) {
    document.getElementById(id).classList.remove('active');
}

function selectTreeItem(element, event) {
    if (event) event.stopPropagation();

    document.querySelectorAll('.tree-item, .tree-view summary').forEach(el => {
        el.classList.remove('selected');
        let icon = el.querySelector('.tree-check');
        if (icon) icon.remove();
    });

    element.classList.add('selected');
    element.insertAdjacentHTML('beforeend', '<i class="ph ph-check-circle tree-check" style="color: var(--primary-blue); margin-left: auto;"></i>');

    let route = [];
    let clone = element.cloneNode(true);
    clone.querySelectorAll('i').forEach(i => i.remove());
    route.push(clone.textContent.trim().replace(/Nivel \d+ - /g, ''));

    let parentDetails = element.closest('details');
    if (element.tagName.toLowerCase() === 'summary' && parentDetails) {
        parentDetails = parentDetails.parentElement.closest('details');
    }

    while (parentDetails && parentDetails.closest('.tree-view')) {
        let pSummary = parentDetails.querySelector('summary');
        let pClone = pSummary.cloneNode(true);
        pClone.querySelectorAll('i').forEach(i => i.remove());
        route.unshift(pClone.textContent.trim().replace(/Nivel \d+ - /g, ''));
        parentDetails = parentDetails.parentElement.closest('details');
    }
    currentSelectedRoute = route.map(item => item.trim()).join(' > ');
}

function verifyCompletion() {
    let allComplete = true;
    Object.keys(baseEfficiencies).forEach(hourStr => {
        let data = baseEfficiencies[hourStr];
        let savedSecs = (globalRecords[hourStr] || []).reduce((acc, curr) => acc + curr.secs, 0);
        if (savedSecs < data.totalMissingSecs) {
            allComplete = false;
        }
    });

    if (allComplete) {
        alert("Ya puedes proceder a cerrar la Orden de producción");
    } else {
        alert("Aún tienes tiempos muertos por justificar. Por favor completa los registros en todas las horas.");
    }
}

// Inicialización de la aplicación
document.addEventListener('DOMContentLoaded', function () {

    // 1. Renderizar el árbol de pérdidas dinámicamente
    const treeContainer = document.getElementById('dynamic-tree-container');
    if (treeContainer) {
        treeContainer.innerHTML = renderTree(lossTreeData);
        setupTreeInteractions();
    }

    // 2. Inicializar eficiencias (por si hay datos cacheados en localStorage)
    initializeEfficiencies();

    // 3. Gráfica Principal (Líneas y Barras) - VALORES FIJOS
    const mainChartCanvas = document.getElementById('mainChart');
    if (mainChartCanvas) {
        const ctxMain = mainChartCanvas.getContext('2d');
        new Chart(ctxMain, {
            type: 'bar',
            data: {
                labels: ['22:00', '23:00', '00:00', '01:00', '02:00', '03:00', '04:00', '05:00', '06:00'],
                datasets: [
                    {
                        type: 'line',
                        label: 'Meta',
                        data: [1866, 1866, 1866, 1866, 1866, 1866, 1866, 1866, 933],
                        borderColor: '#94A3B8',
                        borderWidth: 2,
                        borderDash: [5, 5],
                        fill: false,
                        pointRadius: 0
                    },
                    {
                        type: 'bar',
                        label: 'Producción',
                        data: [386, 1771, 0, 1206, 1468, 1387, 1518, 1543, 0],
                        backgroundColor: '#2563EB',
                        borderRadius: 6
                    }
                ]
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                interaction: {
                    mode: 'index',
                    intersect: false
                },
                plugins: {
                    legend: { position: 'top', labels: { usePointStyle: true, boxWidth: 8 } },
                    tooltip: {
                        callbacks: {
                            label: function (context) {
                                let label = context.dataset.label || '';
                                if (label) {
                                    label += ': ';
                                }
                                if (context.parsed.y !== null) {
                                    label += context.parsed.y;
                                }
                                return label;
                            },
                            afterBody: function (context) {
                                const index = context[0].dataIndex;
                                const meta = context[0].chart.data.datasets[0].data[index];
                                const prod = context[0].chart.data.datasets[1].data[index];
                                const eff = meta > 0 ? ((prod / meta) * 100).toFixed(2) : 0;
                                return `Eficiencia: ${eff}%`;
                            }
                        }
                    }
                },
                scales: {
                    y: { beginAtZero: true, grid: { color: '#F1F5F9' }, border: { display: false } },
                    x: { grid: { display: false }, border: { display: false } }
                }
            }
        });
    }

    // Plugin para texto central en la dona
    const centerTextPlugin = {
        id: 'centerText',
        afterDraw: (chart) => {
            if (chart.config.type === 'doughnut') {
                const { ctx, chartArea: { top, bottom, left, right, width, height } } = chart;
                ctx.save();

                const dataset = chart.data.datasets[0];
                const total = dataset.data.reduce((a, b) => a + b, 0);
                const value = dataset.data[0];
                const percentage = ((value / total) * 100).toFixed(2) + '%';
                const unitsText = "15,861 / 9,279 Unidades";

                const centerX = left + width / 2;
                const centerY = top + height / 2;

                // Dibujar Porcentaje
                ctx.font = 'bold 26px Inter';
                ctx.fillStyle = '#1E293B';
                ctx.textAlign = 'center';
                ctx.textBaseline = 'middle';
                ctx.fillText(percentage, centerX, centerY - 10);

                // Dibujar Unidades
                ctx.font = '500 13px Inter';
                ctx.fillStyle = '#64748B';
                ctx.fillText(unitsText, centerX, centerY + 18);

                ctx.restore();
            }
        }
    };
    Chart.register(centerTextPlugin);

    // 4. Gráfica de Dona (Cumplimiento) - VALORES FIJOS
    const donutChartCanvas = document.getElementById('donutChart');
    if (donutChartCanvas) {
        const ctxDonut = donutChartCanvas.getContext('2d');
        new Chart(ctxDonut, {
            type: 'doughnut',
            data: {
                labels: ['Logrado', 'Faltante'],
                datasets: [{
                    data: [58.50, 41.50],
                    backgroundColor: ['#DC2626', '#F1F5F9'],
                    borderWidth: 0,
                    cutout: '80%'
                }]
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                plugins: {
                    legend: { display: false },
                    tooltip: { enabled: true }
                }
            }
        });
    }
});
