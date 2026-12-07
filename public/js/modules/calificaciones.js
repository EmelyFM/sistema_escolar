(function () {
    'use strict';

    const cfgEl = document.getElementById('sabanaConfig');
    if (!cfgEl) return;

    const isAdmin = cfgEl.dataset.isAdmin === '1';
    const minGrade = Number(cfgEl.dataset.minGrade || 6.0);
    const docenteIdGrado = cfgEl.dataset.idGrado ? Number(cfgEl.dataset.idGrado) : null;

    const selCiclo = document.getElementById('sabCiclo');
    const selGrupo = document.getElementById('sabGrupo');
    const selMateria = document.getElementById('sabMateria');
    const selPeriodo = document.getElementById('sabPeriodo');

    const alertBox = document.getElementById('sabanaAlert');
    const cardTabla = document.getElementById('cardSabanaTabla');
    const thead = document.getElementById('theadSabana');
    const tbody = document.getElementById('tbodySabana');
    const btnGuardar = document.getElementById('btnGuardarSabana');

    let gruposCache = [];
    let materiasCache = [];
    let periodosCache = [];
    let currentState = { editable: false, actividades: [], alumnos: [] };

    const populateMateriasByGrado = (idGrado) => {
        selMateria.innerHTML = '<option value="">Selecciona materia...</option>';
        materiasCache
            .filter((m) => !idGrado || Number(m.id_grado) === Number(idGrado))
            .forEach((m) => {
                selMateria.add(new Option(`${m.clave} — ${m.nombre}`, m.id_materia));
            });
    };

    const populatePeriodosByCiclo = (idCiclo) => {
        selPeriodo.innerHTML = '<option value="">Selecciona período...</option>';
        periodosCache
            .filter((p) => !idCiclo || Number(p.id_ciclo) === Number(idCiclo))
            .forEach((p) => {
                const pendiente = Number(p.fechas_pendientes) === 1;
                const label = Number(p.vigente_hoy) === 1
                    ? `${p.nombre} (Vigente hoy)`
                    : (pendiente ? `${p.nombre} (Sin fechas definidas)` : `${p.nombre} (Cerrado)`);
                const opt = new Option(label, p.id_periodo);
                if (Number(p.vigente_hoy) === 1) opt.selected = true;
                selPeriodo.add(opt);
            });
    };

    const loadSelectors = async () => {
        const requests = [
            Api.get('api/materias/list', { activos: 1 }),
            Api.get('api/periodos/list')
        ];
        if (isAdmin) {
            requests.push(Api.get('api/ciclos/list'));
            requests.push(Api.get('api/grupos/list', { activos: 1 }));
        }

        const results = await Promise.all(requests);
        materiasCache = results[0].data.items || [];
        periodosCache = results[1].data.items || [];

        if (isAdmin) {
            const ciclos = results[2].data.items || [];
            gruposCache = results[3].data.items || [];

            selCiclo.innerHTML = '';
            ciclos.forEach((c) => {
                const opt = new Option(Number(c.activo) === 1 ? `${c.nombre} (Activo)` : c.nombre, c.id_ciclo);
                if (Number(c.activo) === 1) opt.selected = true;
                selCiclo.add(opt);
            });

            selGrupo.innerHTML = '<option value="">Selecciona grupo...</option>';
            gruposCache.forEach((g) => {
                selGrupo.add(new Option(`${g.grado_nombre} "${g.nombre}"`, g.id_grupo));
            });

            populatePeriodosByCiclo(selCiclo.value);
            populateMateriasByGrado(null);

            selCiclo.addEventListener('change', () => populatePeriodosByCiclo(selCiclo.value));
            selGrupo.addEventListener('change', () => {
                const g = gruposCache.find((x) => Number(x.id_grupo) === Number(selGrupo.value));
                populateMateriasByGrado(g ? g.id_grado : null);
            });
        } else {
            populateMateriasByGrado(docenteIdGrado);
            populatePeriodosByCiclo(null);
        }
    };

    const computeRowAverage = (tr) => {
        const inputs = tr.querySelectorAll('.input-calif');
        let sumW = 0;
        let sumP = 0;
        let sumS = 0;
        let count = 0;

        inputs.forEach((inp) => {
            const raw = inp.value.trim();
            if (raw === '') return;
            const val = Number(raw);
            if (Number.isNaN(val)) return;
            const pond = Number(inp.dataset.pond || 0);
            sumW += val * pond;
            sumP += pond;
            sumS += val;
            count++;
        });

        const promCell = tr.querySelector('.celda-promedio');
        const estCell = tr.querySelector('.celda-estado');

        if (count === 0) {
            promCell.textContent = '-';
            estCell.innerHTML = '<span class="badge bg-secondary">PENDIENTE</span>';
            return;
        }

        const prom = sumP > 0 ? (sumW / sumP) : (sumS / count);
        const rounded = prom.toFixed(2);
        promCell.textContent = rounded;
        estCell.innerHTML = prom >= minGrade
            ? '<span class="badge bg-success">APROBADO</span>'
            : '<span class="badge bg-danger">REPROBADO</span>';
    };

    const renderSabana = (payloadData) => {
        const { sabana, editable, motivo_bloqueo } = payloadData;
        const alumnos = sabana.alumnos || [];
        const actividades = sabana.actividades || [];
        const calMap = sabana.calificaciones || {};
        const promedios = sabana.promedios || {};

        currentState = { editable: Boolean(editable), actividades, alumnos };

        alertBox.classList.remove('d-none');
        if (editable) {
            alertBox.className = 'alert alert-success py-2 small mb-3';
            alertBox.innerHTML = '<i class="bi bi-unlock-fill me-1"></i> Período autorizado: captura las calificaciones (0.00 a 10.00) y haz clic en <strong>Guardar Calificaciones</strong>.';
        } else {
            alertBox.className = 'alert alert-warning py-2 small mb-3';
            alertBox.innerHTML = `<i class="bi bi-lock-fill me-1"></i> ${escapeHtml(motivo_bloqueo || 'Solo lectura')}`;
        }

        if (btnGuardar) {
            btnGuardar.classList.toggle('d-none', !editable || actividades.length === 0 || alumnos.length === 0);
        }

        if (alumnos.length === 0) {
            cardTabla.classList.add('d-none');
            alertBox.className = 'alert alert-warning py-2 small mb-3';
            alertBox.innerHTML = '<i class="bi bi-info-circle-fill me-1"></i> No hay alumnos inscritos activamente en el grupo seleccionado.';
            return;
        }

        if (actividades.length === 0) {
            cardTabla.classList.add('d-none');
            alertBox.className = 'alert alert-info py-2 small mb-3';
            alertBox.innerHTML = '<i class="bi bi-journal-x me-1"></i> No hay actividades registradas para esta materia y período.';
            return;
        }

        cardTabla.classList.remove('d-none');

        thead.innerHTML = `
            <tr>
                <th>#</th>
                <th>CURP</th>
                <th>Alumno</th>
                ${actividades.map((act) => `
                    <th class="text-center" style="min-width: 120px;">
                        <div class="small fw-bold">${escapeHtml(act.titulo)}</div>
                        <span class="badge bg-light text-dark border">${escapeHtml(act.tipo)} (${Number(act.ponderacion)}%)</span>
                    </th>
                `).join('')}
                <th class="text-center bg-light">Promedio</th>
                <th class="text-center bg-light">Resultado</th>
            </tr>`;

        tbody.innerHTML = alumnos.map((al, idx) => {
            const idInsc = Number(al.id_inscripcion);
            const promInfo = promedios[idInsc] || { promedio: null, estado: 'PENDIENTE' };
            const promTxt = promInfo.promedio !== null ? Number(promInfo.promedio).toFixed(2) : '-';
            const badgeEst = promInfo.estado === 'APROBADO'
                ? '<span class="badge bg-success">APROBADO</span>'
                : (promInfo.estado === 'REPROBADO' ? '<span class="badge bg-danger">REPROBADO</span>' : '<span class="badge bg-secondary">PENDIENTE</span>');

            const colsAct = actividades.map((act) => {
                const idAct = Number(act.id_actividad);
                const key = `${idInsc}_${idAct}`;
                const val = calMap[key] !== undefined ? Number(calMap[key]).toFixed(2) : '';
                return `
                    <td class="text-center">
                        <input
                            type="text"
                            inputmode="decimal"
                            min="0"
                            max="10"
                            class="form-control form-control-sm text-center input-calif"
                            data-validate="decimal"
                            data-insc="${idInsc}"
                            data-act="${idAct}"
                            data-pond="${Number(act.ponderacion)}"
                            value="${val}"
                            ${editable ? '' : 'disabled'}
                        >
                    </td>`;
            }).join('');

            return `
                <tr data-inscripcion="${idInsc}">
                    <td>${idx + 1}</td>
                    <td><code>${escapeHtml(al.curp)}</code></td>
                    <td class="fw-semibold">${escapeHtml(al.alumno_nombre)}</td>
                    ${colsAct}
                    <td class="text-center fw-bold bg-light celda-promedio">${promTxt}</td>
                    <td class="text-center bg-light celda-estado">${badgeEst}</td>
                </tr>`;
        }).join('');
    };

    const loadSabana = async () => {
        if (!selMateria.value || !selPeriodo.value) {
            Notify.warning('Selecciona materia y período.');
            return;
        }
        if (isAdmin && (!selCiclo.value || !selGrupo.value)) {
            Notify.warning('Selecciona ciclo y grupo.');
            return;
        }

        try {
            const params = {
                id_materia: selMateria.value,
                id_periodo: selPeriodo.value
            };
            if (isAdmin) {
                params.id_ciclo = selCiclo.value;
                params.id_grupo = selGrupo.value;
            }
            const res = await Api.get('api/calificaciones/sabana', params);
            renderSabana(res.data);
        } catch (err) {
            cardTabla.classList.add('d-none');
            Notify.error(err.message);
        }
    };

    tbody.addEventListener('input', (e) => {
        const inp = e.target.closest('.input-calif');
        if (!inp) return;
        computeRowAverage(inp.closest('tr'));
    });

    document.getElementById('formFiltroSabana').addEventListener('submit', (e) => {
        e.preventDefault();
        loadSabana();
    });

    if (btnGuardar) {
        btnGuardar.addEventListener('click', async () => {
            if (!currentState.editable) return;

            const calificaciones = [];
            let invalid = false;

            tbody.querySelectorAll('.input-calif').forEach((inp) => {
                const raw = inp.value.trim();
                if (raw === '') return;
                const val = Number(raw);
                if (Number.isNaN(val) || val < 0 || val > 10) {
                    inp.classList.add('is-invalid');
                    invalid = true;
                } else {
                    inp.classList.remove('is-invalid');
                    calificaciones.push({
                        id_inscripcion: Number(inp.dataset.insc),
                        id_actividad: Number(inp.dataset.act),
                        calificacion: val
                    });
                }
            });

            if (invalid) {
                Notify.warning('Verifica que todas las calificaciones estén entre 0 y 10.');
                return;
            }
            if (calificaciones.length === 0) {
                Notify.warning('Captura al menos una calificación antes de guardar.');
                return;
            }

            btnGuardar.disabled = true;
            try {
                const res = await Api.post('api/calificaciones/guardar-sabana', {
                    id_materia: Number(selMateria.value),
                    id_periodo: Number(selPeriodo.value),
                    calificaciones
                });
                Notify.success(res.message);
                renderSabana({
                    sabana: res.data.sabana,
                    editable: currentState.editable,
                    motivo_bloqueo: ''
                });
            } catch (err) {
                Notify.error(err.message);
            } finally {
                btnGuardar.disabled = false;
            }
        });
    }

    onViewReady(() => {
        loadSelectors().catch((err) => Notify.error(err.message));
    });
})();
