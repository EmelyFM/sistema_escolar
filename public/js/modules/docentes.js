(function () {
    'use strict';

    let dtDocentes = null;
    let dtAsignaciones = null;
    let docentesCache = [];

    const modalDocente = new bootstrap.Modal(document.getElementById('modalDocente'));
    const modalCuenta = new bootstrap.Modal(document.getElementById('modalCuentaDocente'));
    const modalAsignacion = new bootstrap.Modal(document.getElementById('modalAsignacion'));

    const formDocente = document.getElementById('formDocente');
    const formCuenta = document.getElementById('formCuentaDocente');
    const formAsignacion = document.getElementById('formAsignacion');
    const filtroCiclo = document.getElementById('filtroCicloAsignacion');

    const renderDocentes = (items) => {
        docentesCache = items;
        const rows = items.map((d) => {
            const usuarioHtml = d.username
                ? `<code>${escapeHtml(d.username)}</code>`
                : `<button type="button" class="btn btn-outline-secondary btn-sm btn-crear-cuenta" data-id="${Number(d.id_docente)}"><i class="bi bi-key me-1"></i>Crear acceso</button>`;
            const grupoHtml = d.grado_actual && d.grupo_actual
                ? `<span class="badge bg-primary">${escapeHtml(d.grado_actual)} "${escapeHtml(d.grupo_actual)}"</span>`
                : '<span class="text-muted small">Sin grupo titular</span>';
            const badge = Number(d.activo) === 1
                ? '<span class="badge bg-success">Activo</span>'
                : '<span class="badge bg-secondary">Inactivo</span>';
            const actions = `
                <div class="btn-group btn-group-sm">
                    <button type="button" class="btn btn-outline-primary btn-edit-doc" data-id="${Number(d.id_docente)}" title="Editar">
                        <i class="bi bi-pencil-square"></i>
                    </button>
                    <button type="button" class="btn btn-outline-danger btn-del-doc" data-id="${Number(d.id_docente)}" title="Eliminar">
                        <i class="bi bi-trash"></i>
                    </button>
                </div>`;
            return [
                escapeHtml(`${d.apellido_paterno} ${d.apellido_materno} ${d.nombre}`),
                usuarioHtml,
                grupoHtml,
                badge,
                actions
            ];
        });

        if (!dtDocentes) {
            dtDocentes = $('#tablaDocentes').DataTable({
                data: rows,
                language: DT_LANG_ES,
                columnDefs: [{ targets: 4, orderable: false, className: 'text-end' }]
            });
        } else {
            dtDocentes.clear().rows.add(rows).draw();
        }
    };

    const renderAsignaciones = (items) => {
        const rows = items.map((a) => {
            const isActivo = Number(a.activo) === 1;
            const badge = isActivo
                ? '<span class="badge bg-success">Activa</span>'
                : '<span class="badge bg-secondary">Histórica / Inactiva</span>';
            const desactivarBtn = isActivo
                ? `<button type="button" class="btn btn-outline-warning btn-desactivar-asig" data-id="${Number(a.id_asignacion)}" title="Finalizar / Desactivar"><i class="bi bi-slash-circle"></i></button>`
                : '';
            const actions = `
                <div class="btn-group btn-group-sm">
                    ${desactivarBtn}
                    <button type="button" class="btn btn-outline-danger btn-del-asig" data-id="${Number(a.id_asignacion)}" title="Eliminar">
                        <i class="bi bi-trash"></i>
                    </button>
                </div>`;
            return [
                escapeHtml(a.ciclo_nombre),
                escapeHtml(a.docente_nombre),
                `${escapeHtml(a.grado_nombre)} "${escapeHtml(a.grupo_nombre)}"`,
                badge,
                actions
            ];
        });

        if (!dtAsignaciones) {
            dtAsignaciones = $('#tablaAsignaciones').DataTable({
                data: rows,
                language: DT_LANG_ES,
                columnDefs: [{ targets: 4, orderable: false, className: 'text-end' }]
            });
        } else {
            dtAsignaciones.clear().rows.add(rows).draw();
        }
    };

    const loadCatalogs = async () => {
        const [ciclosRes, gruposRes, docentesRes] = await Promise.all([
            Api.get('api/ciclos/list'),
            Api.get('api/grupos/list', { activos: 1 }),
            Api.get('api/docentes/list', { activos: 1 })
        ]);

        const ciclos = ciclosRes.data.items || [];
        const grupos = gruposRes.data.items || [];
        const docentes = docentesRes.data.items || [];

        const currentFilter = filtroCiclo.value;
        filtroCiclo.innerHTML = '<option value="">Todos los ciclos</option>';
        const selectCiclo = document.getElementById('asignacionCiclo');

        ciclos.forEach((c) => {
            const opt1 = document.createElement('option');
            opt1.value = c.id_ciclo;
            opt1.textContent = Number(c.activo) === 1 ? `${c.nombre} (Activo)` : c.nombre;
            filtroCiclo.appendChild(opt1);
        });
        if (currentFilter) filtroCiclo.value = currentFilter;
        // Asignación: el ciclo queda fijo en el ciclo escolar activo (no editable)
        CicloActivo.lockSelect(selectCiclo, ciclos);

        const selectDoc = document.getElementById('asignacionDocente');
        selectDoc.innerHTML = '<option value="">Selecciona docente...</option>';
        docentes.forEach((d) => {
            const opt = document.createElement('option');
            opt.value = d.id_docente;
            opt.textContent = `${d.apellido_paterno} ${d.apellido_materno} ${d.nombre}`;
            selectDoc.appendChild(opt);
        });

        const selectGrupo = document.getElementById('asignacionGrupo');
        selectGrupo.innerHTML = '<option value="">Selecciona grupo...</option>';
        grupos.forEach((g) => {
            const opt = document.createElement('option');
            opt.value = g.id_grupo;
            opt.textContent = `${g.grado_nombre} "${g.nombre}"`;
            selectGrupo.appendChild(opt);
        });
    };

    const loadDocentes = async () => {
        const res = await Api.get('api/docentes/list');
        renderDocentes(res.data.items || []);
    };

    const loadAsignaciones = async () => {
        const params = filtroCiclo.value ? { id_ciclo: filtroCiclo.value } : null;
        const res = await Api.get('api/asignaciones/list', params);
        renderAsignaciones(res.data.items || []);
    };

    const refreshAll = async () => {
        try {
            await Promise.all([loadDocentes(), loadAsignaciones(), loadCatalogs()]);
        } catch (err) {
            Notify.error(err.message);
        }
    };

    filtroCiclo.addEventListener('change', () => {
        loadAsignaciones().catch((err) => Notify.error(err.message));
    });

    document.getElementById('btnNuevoDocente').addEventListener('click', () => {
        formDocente.reset();
        document.getElementById('docenteId').value = '';
        document.getElementById('docenteActivoWrap').classList.add('d-none');
        document.getElementById('docenteActivo').checked = true;
        document.getElementById('modalDocenteTitle').textContent = 'Nuevo Docente';
        modalDocente.show();
    });

    document.getElementById('btnNuevaAsignacion').addEventListener('click', async () => {
        formAsignacion.reset();
        try {
            await loadCatalogs();
            modalAsignacion.show();
        } catch (err) {
            Notify.error(err.message);
        }
    });

    document.querySelector('#tablaDocentes tbody').addEventListener('click', async (e) => {
        const cuentaBtn = e.target.closest('.btn-crear-cuenta');
        if (cuentaBtn) {
            const id = Number(cuentaBtn.dataset.id);
            const item = docentesCache.find((x) => Number(x.id_docente) === id);
            if (!item) return;

            formCuenta.reset();
            document.getElementById('cuentaDocenteId').value = id;
            document.getElementById('cuentaDocenteNombre').textContent = `${item.nombre} ${item.apellido_paterno} ${item.apellido_materno}`;
            modalCuenta.show();
            return;
        }

        const editBtn = e.target.closest('.btn-edit-doc');
        if (editBtn) {
            const id = Number(editBtn.dataset.id);
            const item = docentesCache.find((x) => Number(x.id_docente) === id);
            if (!item) return;

            document.getElementById('docenteId').value = item.id_docente;
            document.getElementById('docenteNombre').value = item.nombre;
            document.getElementById('docentePaterno').value = item.apellido_paterno;
            document.getElementById('docenteMaterno').value = item.apellido_materno;
            document.getElementById('docenteActivo').checked = Number(item.activo) === 1;
            document.getElementById('docenteActivoWrap').classList.remove('d-none');
            document.getElementById('modalDocenteTitle').textContent = 'Editar Docente';
            modalDocente.show();
            return;
        }

        const delBtn = e.target.closest('.btn-del-doc');
        if (delBtn) {
            const id = Number(delBtn.dataset.id);
            const ok = await Notify.confirm('¿Deseas eliminar este docente?', 'Eliminar docente', 'Sí, eliminar');
            if (!ok) return;

            try {
                const res = await Api.delete('api/docentes/delete', { id_docente: id });
                Notify.success(res.message);
                await refreshAll();
            } catch (err) {
                Notify.error(err.message);
            }
        }
    });

    document.querySelector('#tablaAsignaciones tbody').addEventListener('click', async (e) => {
        const desBtn = e.target.closest('.btn-desactivar-asig');
        if (desBtn) {
            const id = Number(desBtn.dataset.id);
            const ok = await Notify.confirm('¿Deseas finalizar esta asignación titular?', 'Desactivar asignación', 'Sí, finalizar');
            if (!ok) return;

            try {
                const res = await Api.post('api/asignaciones/desactivar', { id_asignacion: id });
                Notify.success(res.message);
                await refreshAll();
            } catch (err) {
                Notify.error(err.message);
            }
            return;
        }

        const delBtn = e.target.closest('.btn-del-asig');
        if (delBtn) {
            const id = Number(delBtn.dataset.id);
            const ok = await Notify.confirm('¿Deseas eliminar este registro de asignación?', 'Eliminar asignación', 'Sí, eliminar');
            if (!ok) return;

            try {
                const res = await Api.delete('api/asignaciones/delete', { id_asignacion: id });
                Notify.success(res.message);
                await refreshAll();
            } catch (err) {
                Notify.error(err.message);
            }
        }
    });

    formDocente.addEventListener('submit', async (e) => {
        e.preventDefault();
        const id = document.getElementById('docenteId').value.trim();
        const payload = {
            nombre: document.getElementById('docenteNombre').value.trim(),
            apellido_paterno: document.getElementById('docentePaterno').value.trim(),
            apellido_materno: document.getElementById('docenteMaterno').value.trim()
        };

        try {
            let res;
            if (id) {
                payload.id_docente = Number(id);
                payload.activo = document.getElementById('docenteActivo').checked ? 1 : 0;
                res = await Api.put('api/docentes/update', payload);
            } else {
                res = await Api.post('api/docentes/store', payload);
            }
            modalDocente.hide();
            Notify.success(res.message);
            await refreshAll();
        } catch (err) {
            Notify.error(err.message);
        }
    });

    formCuenta.addEventListener('submit', async (e) => {
        e.preventDefault();
        try {
            const res = await Api.post('api/docentes/crear-cuenta', {
                id_docente: Number(document.getElementById('cuentaDocenteId').value),
                username: document.getElementById('cuentaUsername').value.trim().toLowerCase(),
                password: document.getElementById('cuentaPassword').value
            });
            modalCuenta.hide();
            Notify.success(res.message);
            await loadDocentes();
        } catch (err) {
            Notify.error(err.message);
        }
    });

    formAsignacion.addEventListener('submit', async (e) => {
        e.preventDefault();
        try {
            const res = await Api.post('api/asignaciones/store', {
                id_docente: Number(document.getElementById('asignacionDocente').value),
                id_grupo: Number(document.getElementById('asignacionGrupo').value)
            });
            modalAsignacion.hide();
            Notify.success(res.message);
            await refreshAll();
        } catch (err) {
            Notify.error(err.message);
        }
    });

    onViewReady(refreshAll);
})();
