(function () {
    'use strict';

    let dt = null;
    let itemsCache = [];
    let ciclosCache = [];
    let gradosCache = [];
    let gruposCache = [];
    let alumnosPendientesCache = [];
    const selectedInscIds = new Set();

    const modal = new bootstrap.Modal(document.getElementById('modalInscripcion'));
    const form = document.getElementById('formInscripcion');

    const modalProm = new bootstrap.Modal(document.getElementById('modalPromocion'));
    const formProm = document.getElementById('formPromocion');

    const filtroCiclo = document.getElementById('filtroCicloInsc');
    const filtroGrado = document.getElementById('filtroGradoInsc');
    const filtroGrupo = document.getElementById('filtroGrupoInsc');

    const inscCiclo = document.getElementById('inscCiclo');
    const inscGrado = document.getElementById('inscGrado');
    const inscGrupo = document.getElementById('inscGrupo');
    const buscarAlumnoInsc = document.getElementById('buscarAlumnoInsc');
    const listaAlumnosDisponibles = document.getElementById('listaAlumnosDisponibles');
    const contadorSeleccionInsc = document.getElementById('contadorSeleccionInsc');
    const btnToggleTodosInsc = document.getElementById('btnToggleTodosInsc');

    const promCicloDestino = document.getElementById('promCicloDestino');
    const promCicloOrigen = document.getElementById('promCicloOrigen');
    const promGrupoOrigen = document.getElementById('promGrupoOrigen');
    const wrapDestinoPromocion = document.getElementById('wrapDestinoPromocion');
    const promAccion = document.getElementById('promAccion');
    const promGradoDestino = document.getElementById('promGradoDestino');
    const promGrupoDestino = document.getElementById('promGrupoDestino');
    const promFecha = document.getElementById('promFecha');
    const promOcultosAviso = document.getElementById('promOcultosAviso');
    const chkPromTodos = document.getElementById('chkPromTodos');
    const promResumenBadge = document.getElementById('promResumenBadge');
    const tbodyCandidatosProm = document.getElementById('tbodyCandidatosProm');
    const btnEjecutarPromocion = document.getElementById('btnEjecutarPromocion');

    const findCicloPrevioAlActivo = (ciclos) => {
        const activo = CicloActivo.find(ciclos);
        if (!activo) return null;
        const otros = (ciclos || []).filter((c) => Number(c.id_ciclo) !== Number(activo.id_ciclo));
        if (otros.length === 0) return null;

        const previosPorFecha = otros
            .filter((c) => String(c.fecha_inicio || '') < String(activo.fecha_inicio || ''))
            .sort((a, b) => String(b.fecha_inicio).localeCompare(String(a.fecha_inicio)) || (Number(b.id_ciclo) - Number(a.id_ciclo)));

        if (previosPorFecha.length > 0) {
            return previosPorFecha[0];
        }

        return otros.sort((a, b) => String(b.fecha_inicio).localeCompare(String(a.fecha_inicio)) || (Number(b.id_ciclo) - Number(a.id_ciclo)))[0];
    };

    const populateGrupoSelect = (targetEl, idGrado, emptyText = 'Selecciona grupo...') => {
        targetEl.innerHTML = `<option value="">${emptyText}</option>`;
        gruposCache
            .filter((g) => Number(g.activo) === 1 && (!idGrado || Number(g.id_grado) === Number(idGrado)))
            .forEach((g) => {
                const opt = document.createElement('option');
                opt.value = g.id_grupo;
                opt.textContent = idGrado ? g.nombre : `${g.grado_nombre} "${g.nombre}"`;
                targetEl.appendChild(opt);
            });
    };

    const updateInscCounter = () => {
        contadorSeleccionInsc.textContent = `${selectedInscIds.size} seleccionado(s)`;
    };

    const renderAlumnosDisponibles = () => {
        const term = buscarAlumnoInsc.value.trim().toLowerCase();
        const filtrados = alumnosPendientesCache.filter((a) => {
            if (!term) return true;
            const texto = `${a.apellido_paterno} ${a.apellido_materno} ${a.nombre} ${a.curp}`.toLowerCase();
            return texto.includes(term);
        });

        if (alumnosPendientesCache.length === 0) {
            listaAlumnosDisponibles.innerHTML = '<div class="text-muted small py-2 text-center"><i class="bi bi-check-circle text-success me-1"></i>Todos los alumnos activos ya cuentan con inscripción en el ciclo escolar activo.</div>';
            updateInscCounter();
            return;
        }

        if (filtrados.length === 0) {
            listaAlumnosDisponibles.innerHTML = '<div class="text-muted small py-2 text-center">No hay alumnos pendientes que coincidan con la búsqueda.</div>';
            updateInscCounter();
            return;
        }

        listaAlumnosDisponibles.innerHTML = filtrados.map((a) => {
            const id = Number(a.id_alumno);
            const checked = selectedInscIds.has(id) ? 'checked' : '';
            const fullName = escapeHtml(`${a.apellido_paterno} ${a.apellido_materno} ${a.nombre}`);
            return `
                <label class="d-flex align-items-center gap-2 py-1 px-2 rounded hover-bg-white border-bottom small mb-0" style="cursor:pointer;">
                    <input type="checkbox" class="form-check-input mt-0 chk-alumno-insc" value="${id}" ${checked}>
                    <code class="text-primary">${escapeHtml(a.curp)}</code>
                    <span class="fw-medium">${fullName}</span>
                </label>`;
        }).join('');

        updateInscCounter();
    };

    listaAlumnosDisponibles.addEventListener('change', (e) => {
        const chk = e.target.closest('.chk-alumno-insc');
        if (!chk) return;
        const id = Number(chk.value);
        if (chk.checked) {
            selectedInscIds.add(id);
        } else {
            selectedInscIds.delete(id);
        }
        updateInscCounter();
    });

    buscarAlumnoInsc.addEventListener('input', renderAlumnosDisponibles);

    btnToggleTodosInsc.addEventListener('click', () => {
        const visibleChecks = Array.from(listaAlumnosDisponibles.querySelectorAll('.chk-alumno-insc'));
        if (visibleChecks.length === 0) return;
        const allChecked = visibleChecks.every((c) => c.checked);
        visibleChecks.forEach((c) => {
            const id = Number(c.value);
            c.checked = !allChecked;
            if (!allChecked) {
                selectedInscIds.add(id);
            } else {
                selectedInscIds.delete(id);
            }
        });
        updateInscCounter();
    });

    const loadCatalogs = async () => {
        const [ciclosRes, gradosRes, gruposRes, alumnosRes] = await Promise.all([
            Api.get('api/ciclos/list'),
            Api.get('api/grados/list', { activos: 1 }),
            Api.get('api/grupos/list', { activos: 1 }),
            Api.get('api/alumnos/list', { activos: 1 })
        ]);

        ciclosCache = ciclosRes.data.items || [];
        gradosCache = gradosRes.data.items || [];
        gruposCache = gruposRes.data.items || [];
        const alumnosActivos = alumnosRes.data.items || [];

        // Solo alumnos activos que aún NO tienen inscripción en el ciclo activo
        alumnosPendientesCache = alumnosActivos.filter((a) => !a.id_inscripcion);

        const prevFiltroCiclo = filtroCiclo.value;
        filtroCiclo.innerHTML = '<option value="">Todos los ciclos</option>';
        ciclosCache.forEach((c) => {
            const label = Number(c.activo) === 1 ? `${c.nombre} (Activo)` : c.nombre;
            const optF = new Option(label, c.id_ciclo);
            if (!prevFiltroCiclo && Number(c.activo) === 1) {
                optF.selected = true;
            } else if (prevFiltroCiclo && Number(c.id_ciclo) === Number(prevFiltroCiclo)) {
                optF.selected = true;
            }
            filtroCiclo.add(optF);
        });

        // Captura: el ciclo destino (activo) y el ciclo previo (origen) quedan fijos
        CicloActivo.lockSelect(inscCiclo, ciclosCache);
        CicloActivo.lockSelect(promCicloDestino, ciclosCache);
        const cicloPrevio = findCicloPrevioAlActivo(ciclosCache);
        if (cicloPrevio) {
            CicloActivo.setFixed(promCicloOrigen, cicloPrevio.id_ciclo, `${cicloPrevio.nombre} (Ciclo previo)`);
        } else {
            CicloActivo.setFixed(promCicloOrigen, null, 'Sin ciclo previo registrado');
        }

        promGrupoOrigen.innerHTML = '<option value="">Selecciona grupo del ciclo previo...</option>';
        gruposCache.forEach((g) => {
            promGrupoOrigen.add(new Option(`${g.grado_nombre} "${g.nombre}"`, g.id_grupo));
        });

        filtroGrado.innerHTML = '<option value="">Todos los grados</option>';
        inscGrado.innerHTML = '<option value="">Selecciona grado...</option>';
        promGradoDestino.innerHTML = '<option value="">Selecciona grado...</option>';
        gradosCache.forEach((g) => {
            filtroGrado.add(new Option(g.nombre, g.id_grado));
            inscGrado.add(new Option(g.nombre, g.id_grado));
            promGradoDestino.add(new Option(g.nombre, g.id_grado));
        });

        populateGrupoSelect(filtroGrupo, filtroGrado.value, 'Todos los grupos');
        populateGrupoSelect(inscGrupo, inscGrado.value, 'Selecciona grupo...');
        populateGrupoSelect(promGrupoDestino, promGradoDestino.value, 'Selecciona grupo...');
        renderAlumnosDisponibles();
    };

    const renderTable = (items) => {
        itemsCache = items;
        const rows = items.map((i) => {
            const badgeClass = i.estado === 'ACTIVA' ? 'bg-success' : (i.estado === 'BAJA' ? 'bg-danger' : 'bg-warning text-dark');
            const actions = `
                <div class="btn-group btn-group-sm">
                    <button type="button" class="btn btn-outline-primary btn-edit" data-id="${Number(i.id_inscripcion)}" title="Editar">
                        <i class="bi bi-pencil-square"></i>
                    </button>
                    <button type="button" class="btn btn-outline-danger btn-delete" data-id="${Number(i.id_inscripcion)}" title="Eliminar">
                        <i class="bi bi-trash"></i>
                    </button>
                </div>`;
            return [
                escapeHtml(i.ciclo_nombre),
                `<code>${escapeHtml(i.curp)}</code>`,
                escapeHtml(i.alumno_nombre),
                `${escapeHtml(i.grado_nombre)} "${escapeHtml(i.grupo_nombre)}"`,
                escapeHtml(i.fecha_inscripcion),
                `<span class="badge ${badgeClass}">${escapeHtml(i.estado)}</span>`,
                actions
            ];
        });

        if (!dt) {
            dt = $('#tablaInscripciones').DataTable({
                data: rows,
                language: DT_LANG_ES,
                order: [[2, 'asc']],
                columnDefs: [{ targets: 6, orderable: false, className: 'text-end' }]
            });
        } else {
            dt.clear().rows.add(rows).draw();
        }
    };

    const loadInscripciones = async () => {
        try {
            const res = await Api.get('api/inscripciones/list', {
                id_ciclo: filtroCiclo.value,
                id_grado: filtroGrado.value,
                id_grupo: filtroGrupo.value
            });
            renderTable(res.data.items || []);
        } catch (err) {
            Notify.error(err.message);
        }
    };

    filtroGrado.addEventListener('change', () => {
        populateGrupoSelect(filtroGrupo, filtroGrado.value, 'Todos los grupos');
        loadInscripciones();
    });
    filtroCiclo.addEventListener('change', loadInscripciones);
    filtroGrupo.addEventListener('change', loadInscripciones);

    inscGrado.addEventListener('change', () => {
        populateGrupoSelect(inscGrupo, inscGrado.value, 'Selecciona grupo...');
    });

    document.getElementById('btnNuevaInscripcion').addEventListener('click', () => {
        form.reset();
        CicloActivo.lockSelect(inscCiclo, ciclosCache);
        selectedInscIds.clear();
        buscarAlumnoInsc.value = '';
        document.getElementById('inscripcionId').value = '';
        document.getElementById('wrapAlumnoCiclo').classList.remove('d-none');
        document.getElementById('wrapAlumnoReadonly').classList.add('d-none');
        document.getElementById('inscFecha').value = new Date().toISOString().slice(0, 10);
        document.getElementById('inscEstado').value = 'ACTIVA';
        populateGrupoSelect(inscGrupo, inscGrado.value, 'Selecciona grupo...');
        renderAlumnosDisponibles();
        document.getElementById('modalInscripcionTitle').textContent = 'Nueva Inscripción (Individual o por Lote)';
        modal.show();
    });

    document.querySelector('#tablaInscripciones tbody').addEventListener('click', async (e) => {
        const editBtn = e.target.closest('.btn-edit');
        if (editBtn) {
            const id = Number(editBtn.dataset.id);
            const item = itemsCache.find((x) => Number(x.id_inscripcion) === id);
            if (!item) return;

            document.getElementById('inscripcionId').value = item.id_inscripcion;
            document.getElementById('wrapAlumnoCiclo').classList.add('d-none');
            document.getElementById('wrapAlumnoReadonly').classList.remove('d-none');
            document.getElementById('inscAlumnoInfo').value = `${item.alumno_nombre} (${item.curp}) — ${item.ciclo_nombre}`;

            inscGrado.value = item.id_grado;
            populateGrupoSelect(inscGrupo, item.id_grado, 'Selecciona grupo...');
            inscGrupo.value = item.id_grupo;
            document.getElementById('inscFecha').value = item.fecha_inscripcion;
            document.getElementById('inscEstado').value = item.estado;
            document.getElementById('modalInscripcionTitle').textContent = 'Editar Inscripción';
            modal.show();
            return;
        }

        const delBtn = e.target.closest('.btn-delete');
        if (delBtn) {
            const id = Number(delBtn.dataset.id);
            const ok = await Notify.confirm('¿Deseas eliminar esta inscripción?', 'Eliminar inscripción', 'Sí, eliminar');
            if (!ok) return;

            try {
                const res = await Api.delete('api/inscripciones/delete', { id_inscripcion: id });
                Notify.success(res.message);
                await loadCatalogs();
                await loadInscripciones();
            } catch (err) {
                Notify.error(err.message);
            }
        }
    });

    form.addEventListener('submit', async (e) => {
        e.preventDefault();
        const id = document.getElementById('inscripcionId').value.trim();

        if (!id && selectedInscIds.size === 0) {
            Notify.warning('Selecciona al menos un alumno de la lista de pendientes.');
            return;
        }

        try {
            let res;
            if (id) {
                res = await Api.put('api/inscripciones/update', {
                    id_inscripcion: Number(id),
                    id_grupo: Number(inscGrupo.value),
                    fecha_inscripcion: document.getElementById('inscFecha').value,
                    estado: document.getElementById('inscEstado').value
                });
            } else {
                res = await Api.post('api/inscripciones/store', {
                    alumnos: Array.from(selectedInscIds),
                    id_grupo: Number(inscGrupo.value),
                    fecha_inscripcion: document.getElementById('inscFecha').value,
                    estado: document.getElementById('inscEstado').value
                });
            }
            modal.hide();
            Notify.success(res.message);
            await loadCatalogs();
            await loadInscripciones();
        } catch (err) {
            Notify.error(err.message);
        }
    });

    // ==================== PROMOCIÓN / REINSCRIPCIÓN MASIVA ====================
    const syncPromocionAccionUI = () => {
        const esEgreso = promAccion.value === 'EGRESAR';
        document.getElementById('wrapPromGradoDest').classList.toggle('d-none', esEgreso);
        document.getElementById('wrapPromGrupoDest').classList.toggle('d-none', esEgreso);
        document.getElementById('wrapPromFecha').classList.toggle('d-none', esEgreso);
    };

    const updatePromCounter = () => {
        const checks = Array.from(tbodyCandidatosProm.querySelectorAll('.chk-prom-alumno'));
        const marcados = checks.filter((c) => c.checked);
        promResumenBadge.textContent = `${marcados.length} de ${checks.length} pendiente(s) seleccionado(s)`;
        btnEjecutarPromocion.disabled = marcados.length === 0;
        chkPromTodos.disabled = checks.length === 0;
        chkPromTodos.checked = checks.length > 0 && marcados.length === checks.length;
    };

    const cargarCandidatosPromocion = async () => {
        const idGrupoOrigen = promGrupoOrigen.value;

        if (!idGrupoOrigen) {
            wrapDestinoPromocion.classList.add('d-none');
            btnEjecutarPromocion.disabled = true;
            return;
        }

        try {
            const res = await Api.get('api/inscripciones/candidatos-promocion', {
                id_grupo_origen: idGrupoOrigen
            });
            const data = res.data || {};
            const items = data.items || [];
            const ocultos = Number(data.ya_inscritos_ocultos || 0);

            if (data.ciclo_previo) {
                CicloActivo.setFixed(promCicloOrigen, data.ciclo_previo.id_ciclo, `${data.ciclo_previo.nombre} (Ciclo previo)`);
            }

            if (data.es_ultimo_grado) {
                promAccion.value = 'EGRESAR';
                promGradoDestino.value = '';
                populateGrupoSelect(promGrupoDestino, '', 'Selecciona grupo...');
            } else {
                promAccion.value = 'PROMOVER';
                promGradoDestino.value = data.id_grado_sugerido || '';
                populateGrupoSelect(promGrupoDestino, promGradoDestino.value, 'Selecciona grupo...');
                if (data.id_grupo_sugerido) {
                    promGrupoDestino.value = data.id_grupo_sugerido;
                }
            }
            syncPromocionAccionUI();

            if (promOcultosAviso) {
                if (ocultos > 0) {
                    promOcultosAviso.innerHTML = `<i class="bi bi-check2-all text-success me-1"></i>Se omitieron <strong>${ocultos}</strong> alumno(s) de este grupo porque ya están inscritos en el ciclo escolar activo.`;
                    promOcultosAviso.classList.remove('d-none');
                } else {
                    promOcultosAviso.classList.add('d-none');
                }
            }

            if (items.length === 0) {
                const emptyMsg = ocultos > 0
                    ? 'Todos los alumnos activos de este grupo del ciclo previo ya están inscritos en el ciclo escolar activo.'
                    : 'No hay alumnos pendientes de inscribir en este grupo del ciclo previo.';
                tbodyCandidatosProm.innerHTML = `<tr><td colspan="5" class="text-center text-muted py-3">${emptyMsg}</td></tr>`;
            } else {
                tbodyCandidatosProm.innerHTML = items.map((al) => {
                    const promTxt = al.promedio_referencia !== null && al.promedio_referencia !== undefined
                        ? `<span class="badge ${Number(al.promedio_referencia) >= 6 ? 'bg-light text-dark border' : 'bg-danger'}">${escapeHtml(al.promedio_referencia)}</span>`
                        : '<span class="text-muted small">—</span>';
                    const grupoPrevioTxt = `${escapeHtml(al.grado_origen)} "${escapeHtml(al.grupo_origen)}"`;

                    return `
                        <tr>
                            <td class="text-center">
                                <input type="checkbox" class="form-check-input chk-prom-alumno" value="${Number(al.id_alumno)}" checked>
                            </td>
                            <td><code>${escapeHtml(al.curp)}</code></td>
                            <td class="fw-medium">${escapeHtml(al.alumno_nombre)}</td>
                            <td><span class="badge bg-light text-dark border">${grupoPrevioTxt}</span></td>
                            <td class="text-center">${promTxt}</td>
                        </tr>`;
                }).join('');
            }

            wrapDestinoPromocion.classList.remove('d-none');
            updatePromCounter();
        } catch (err) {
            wrapDestinoPromocion.classList.add('d-none');
            btnEjecutarPromocion.disabled = true;
            Notify.error(err.message);
        }
    };

    document.getElementById('btnPromoverGrupo').addEventListener('click', () => {
        const cicloPrevio = findCicloPrevioAlActivo(ciclosCache);
        if (!cicloPrevio) {
            Notify.warning('Para promover alumnos debe existir un ciclo escolar previo al ciclo activo.');
            return;
        }
        formProm.reset();
        CicloActivo.lockSelect(promCicloDestino, ciclosCache);
        CicloActivo.setFixed(promCicloOrigen, cicloPrevio.id_ciclo, `${cicloPrevio.nombre} (Ciclo previo)`);
        promGrupoOrigen.value = '';
        promFecha.value = new Date().toISOString().slice(0, 10);
        if (promOcultosAviso) promOcultosAviso.classList.add('d-none');
        wrapDestinoPromocion.classList.add('d-none');
        btnEjecutarPromocion.disabled = true;
        modalProm.show();
    });

    promGrupoOrigen.addEventListener('change', cargarCandidatosPromocion);
    promAccion.addEventListener('change', syncPromocionAccionUI);
    promGradoDestino.addEventListener('change', () => {
        populateGrupoSelect(promGrupoDestino, promGradoDestino.value, 'Selecciona grupo...');
    });

    chkPromTodos.addEventListener('change', () => {
        tbodyCandidatosProm.querySelectorAll('.chk-prom-alumno:not(:disabled)').forEach((c) => {
            c.checked = chkPromTodos.checked;
        });
        updatePromCounter();
    });

    tbodyCandidatosProm.addEventListener('change', (e) => {
        if (e.target.classList.contains('chk-prom-alumno')) {
            updatePromCounter();
        }
    });

    formProm.addEventListener('submit', async (e) => {
        e.preventDefault();
        const seleccionados = Array.from(tbodyCandidatosProm.querySelectorAll('.chk-prom-alumno:checked:not(:disabled)'))
            .map((c) => Number(c.value));

        if (seleccionados.length === 0) {
            Notify.warning('Selecciona al menos un alumno disponible.');
            return;
        }

        const accion = promAccion.value;
        if (accion === 'PROMOVER' && !promGrupoDestino.value) {
            Notify.warning('Selecciona el grado y grupo destino para inscribir a los alumnos.');
            return;
        }

        const confirmMsg = accion === 'EGRESAR'
            ? `¿Confirmas marcar como egresados (baja por conclusión) a ${seleccionados.length} alumno(s)?`
            : `¿Confirmas inscribir a ${seleccionados.length} alumno(s) en el grupo destino del ciclo activo?`;

        const ok = await Notify.confirm(confirmMsg, 'Confirmar promoción masiva', 'Sí, aplicar');
        if (!ok) return;

        try {
            const res = await Api.post('api/inscripciones/promover', {
                accion,
                alumnos: seleccionados,
                id_grupo_destino: accion === 'PROMOVER' ? Number(promGrupoDestino.value) : 0,
                fecha_inscripcion: promFecha.value
            });
            modalProm.hide();
            Notify.success(res.message);
            await loadCatalogs();
            await loadInscripciones();
        } catch (err) {
            Notify.error(err.message);
        }
    });

    onViewReady(async () => {
        try {
            await loadCatalogs();
            await loadInscripciones();
        } catch (err) {
            Notify.error(err.message);
        }
    });
})();
