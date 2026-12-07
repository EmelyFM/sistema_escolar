(function () {
    'use strict';

    let dt = null;
    let itemsCache = [];

    const modal = new bootstrap.Modal(document.getElementById('modalIncidencia'));
    const modalDetalle = new bootstrap.Modal(document.getElementById('modalDetalleInc'));
    const form = document.getElementById('formIncidencia');

    const filtroCiclo = document.getElementById('filtroCicloInc');
    const filtroModalidad = document.getElementById('filtroModalidadInc');
    const filtroEstado = document.getElementById('filtroEstadoInc');

    const incCiclo = document.getElementById('incCiclo');
    const incModalidad = document.getElementById('incModalidad');
    const incAlumnos = document.getElementById('incAlumnos');
    const incDocentes = document.getElementById('incDocentes');
    const wrapDocentes = document.getElementById('wrapIncDocentes');
    const wrapAlumnos = document.getElementById('wrapIncAlumnos');
    const lblAlumnos = document.getElementById('lblIncAlumnos');

    const syncModalidadUI = () => {
        const isDoc = incModalidad.value === 'ALUMNO_DOCENTE';
        wrapDocentes.classList.toggle('d-none', !isDoc);
        incDocentes.required = isDoc;
        if (isDoc) {
            wrapAlumnos.className = 'col-md-6';
            incAlumnos.dataset.minSelect = '1';
            lblAlumnos.textContent = 'Alumno(s) Participante(s) (mínimo 1)';
        } else {
            wrapAlumnos.className = 'col-12';
            incAlumnos.dataset.minSelect = '2';
            lblAlumnos.textContent = 'Alumnos Participantes (mínimo 2)';
            Array.from(incDocentes.options).forEach((o) => { o.selected = false; });
        }
    };

    incModalidad.addEventListener('change', syncModalidadUI);

    let ciclosCache = [];

    const loadCatalogs = async () => {
        const [ciclosRes, alumnosRes, docentesRes] = await Promise.all([
            Api.get('api/ciclos/list'),
            Api.get('api/alumnos/list', { activos: 1 }),
            Api.get('api/docentes/list', { activos: 1 })
        ]);

        ciclosCache = ciclosRes.data.items || [];
        filtroCiclo.innerHTML = '<option value="">Todos los ciclos</option>';
        ciclosCache.forEach((c) => {
            const label = Number(c.activo) === 1 ? `${c.nombre} (Activo)` : c.nombre;
            const optF = new Option(label, c.id_ciclo);
            if (Number(c.activo) === 1) {
                optF.selected = true;
            }
            filtroCiclo.add(optF);
        });
        // Captura: el ciclo queda fijo en el ciclo escolar activo (no editable)
        CicloActivo.lockSelect(incCiclo, ciclosCache);

        incAlumnos.innerHTML = '';
        (alumnosRes.data.items || []).forEach((a) => {
            incAlumnos.add(new Option(`${a.apellido_paterno} ${a.apellido_materno} ${a.nombre} (${a.curp})`, a.id_alumno));
        });

        incDocentes.innerHTML = '';
        (docentesRes.data.items || []).forEach((d) => {
            incDocentes.add(new Option(`${d.apellido_paterno} ${d.apellido_materno} ${d.nombre}`, d.id_docente));
        });
    };

    const estadoBadge = (estado) => {
        const map = {
            ABIERTA: 'bg-danger',
            EN_SEGUIMIENTO: 'bg-warning text-dark',
            CERRADA: 'bg-success'
        };
        return `<span class="badge ${map[estado] || 'bg-secondary'}">${escapeHtml(estado)}</span>`;
    };

    const renderTable = (items) => {
        itemsCache = items;
        const rows = items.map((inc) => {
            const parts = (inc.participantes || []).map((p) => {
                const icon = p.tipo_participante === 'ALUMNO' ? 'bi-person' : 'bi-person-badge';
                return `<span class="badge bg-light text-dark border me-1 mb-1"><i class="bi ${icon} me-1"></i>${escapeHtml(p.nombre)}</span>`;
            }).join('');

            const modBadge = inc.modalidad === 'ALUMNO_DOCENTE'
                ? '<span class="badge bg-primary">Alumno - Docente</span>'
                : '<span class="badge bg-info text-dark">Alumno - Alumno</span>';

            const descShort = inc.descripcion.length > 85 ? `${inc.descripcion.slice(0, 85)}...` : inc.descripcion;

            const actions = `
                <div class="btn-group btn-group-sm">
                    <button type="button" class="btn btn-outline-secondary btn-view" data-id="${Number(inc.id_incidencia)}" title="Ver detalle"><i class="bi bi-eye"></i></button>
                    <button type="button" class="btn btn-outline-primary btn-edit" data-id="${Number(inc.id_incidencia)}" title="Editar"><i class="bi bi-pencil-square"></i></button>
                    <button type="button" class="btn btn-outline-danger btn-delete" data-id="${Number(inc.id_incidencia)}" title="Eliminar"><i class="bi bi-trash"></i></button>
                </div>`;

            return [
                escapeHtml(inc.fecha),
                modBadge,
                parts || '<span class="text-muted">Sin participantes</span>',
                escapeHtml(descShort),
                estadoBadge(inc.estado),
                actions
            ];
        });

        if (!dt) {
            dt = $('#tablaIncidencias').DataTable({
                data: rows,
                language: DT_LANG_ES,
                order: [[0, 'desc']],
                columnDefs: [{ targets: 5, orderable: false, className: 'text-end' }]
            });
        } else {
            dt.clear().rows.add(rows).draw();
        }
    };

    const loadIncidencias = async () => {
        try {
            const res = await Api.get('api/incidencias/list', {
                id_ciclo: filtroCiclo.value,
                modalidad: filtroModalidad.value,
                estado: filtroEstado.value
            });
            renderTable(res.data.items || []);
        } catch (err) {
            Notify.error(err.message);
        }
    };

    filtroCiclo.addEventListener('change', loadIncidencias);
    filtroModalidad.addEventListener('change', loadIncidencias);
    filtroEstado.addEventListener('change', loadIncidencias);

    document.getElementById('btnNuevaIncidencia').addEventListener('click', () => {
        form.reset();
        CicloActivo.lockSelect(incCiclo, ciclosCache);
        document.getElementById('incId').value = '';
        document.getElementById('incFecha').value = new Date().toISOString().slice(0, 10);
        incModalidad.value = 'ALUMNO_ALUMNO';
        document.getElementById('incEstado').value = 'ABIERTA';
        syncModalidadUI();
        document.getElementById('modalIncidenciaTitle').textContent = 'Registrar Incidencia Escolar';
        modal.show();
    });

    document.querySelector('#tablaIncidencias tbody').addEventListener('click', async (e) => {
        const viewBtn = e.target.closest('.btn-view');
        if (viewBtn) {
            const id = Number(viewBtn.dataset.id);
            const item = itemsCache.find((x) => Number(x.id_incidencia) === id);
            if (!item) return;

            const partsHtml = (item.participantes || []).map((p) =>
                `<li><strong>${escapeHtml(p.tipo_participante)}:</strong> ${escapeHtml(p.nombre)}${p.curp ? ` (<code>${escapeHtml(p.curp)}</code>)` : ''}</li>`
            ).join('');

            document.getElementById('bodyDetalleInc').innerHTML = `
                <div class="row g-2 mb-3">
                    <div class="col-md-4"><strong>Fecha:</strong> ${escapeHtml(item.fecha)}</div>
                    <div class="col-md-4"><strong>Ciclo:</strong> ${escapeHtml(item.ciclo_nombre)}</div>
                    <div class="col-md-4"><strong>Estado:</strong> ${estadoBadge(item.estado)}</div>
                </div>
                <div class="mb-3"><strong>Modalidad:</strong> ${escapeHtml(item.modalidad)}</div>
                <div class="mb-3"><strong>Participantes:</strong><ul class="mb-0 mt-1">${partsHtml}</ul></div>
                <div class="mb-3"><strong>Descripción:</strong><p class="mb-0">${escapeHtml(item.descripcion)}</p></div>
                <div class="mb-3"><strong>Acuerdos:</strong><p class="mb-0">${escapeHtml(item.acuerdos)}</p></div>
                <div class="mb-3"><strong>Compromisos:</strong><p class="mb-0">${escapeHtml(item.compromisos)}</p></div>
                <div><strong>Seguimiento:</strong><p class="mb-0 text-muted">${escapeHtml(item.seguimiento || 'Sin notas de seguimiento')}</p></div>
            `;
            modalDetalle.show();
            return;
        }

        const editBtn = e.target.closest('.btn-edit');
        if (editBtn) {
            const id = Number(editBtn.dataset.id);
            const item = itemsCache.find((x) => Number(x.id_incidencia) === id);
            if (!item) return;

            document.getElementById('incId').value = item.id_incidencia;
            // Al editar se muestra el ciclo original de la incidencia, sin poder cambiarlo
            CicloActivo.setFixed(incCiclo, item.id_ciclo, item.ciclo_nombre);
            incModalidad.value = item.modalidad;
            document.getElementById('incFecha').value = item.fecha;
            document.getElementById('incDescripcion').value = item.descripcion;
            document.getElementById('incAcuerdos').value = item.acuerdos;
            document.getElementById('incCompromisos').value = item.compromisos;
            document.getElementById('incSeguimiento').value = item.seguimiento || '';
            document.getElementById('incEstado').value = item.estado;

            const selAlumnos = new Set((item.participantes || []).filter((p) => p.id_alumno).map((p) => Number(p.id_alumno)));
            const selDocentes = new Set((item.participantes || []).filter((p) => p.id_docente).map((p) => Number(p.id_docente)));

            Array.from(incAlumnos.options).forEach((o) => { o.selected = selAlumnos.has(Number(o.value)); });
            Array.from(incDocentes.options).forEach((o) => { o.selected = selDocentes.has(Number(o.value)); });

            syncModalidadUI();
            document.getElementById('modalIncidenciaTitle').textContent = 'Editar / Dar Seguimiento a Incidencia';
            modal.show();
            return;
        }

        const delBtn = e.target.closest('.btn-delete');
        if (delBtn) {
            const id = Number(delBtn.dataset.id);
            const ok = await Notify.confirm('¿Deseas eliminar esta incidencia?', 'Eliminar incidencia', 'Sí, eliminar');
            if (!ok) return;

            try {
                const res = await Api.delete('api/incidencias/delete', { id_incidencia: id });
                Notify.success(res.message);
                await loadIncidencias();
            } catch (err) {
                Notify.error(err.message);
            }
        }
    });

    form.addEventListener('submit', async (e) => {
        e.preventDefault();
        const id = document.getElementById('incId').value.trim();
        const alumnos = Array.from(incAlumnos.selectedOptions).map((o) => Number(o.value));
        const docentes = Array.from(incDocentes.selectedOptions).map((o) => Number(o.value));

        const payload = {
            modalidad: incModalidad.value,
            fecha: document.getElementById('incFecha').value,
            descripcion: document.getElementById('incDescripcion').value.trim(),
            acuerdos: document.getElementById('incAcuerdos').value.trim(),
            compromisos: document.getElementById('incCompromisos').value.trim(),
            seguimiento: document.getElementById('incSeguimiento').value.trim(),
            estado: document.getElementById('incEstado').value,
            alumnos,
            docentes
        };

        try {
            let res;
            if (id) {
                payload.id_incidencia = Number(id);
                res = await Api.put('api/incidencias/update', payload);
            } else {
                res = await Api.post('api/incidencias/store', payload);
            }
            modal.hide();
            Notify.success(res.message);
            await loadIncidencias();
        } catch (err) {
            Notify.error(err.message);
        }
    });

    onViewReady(async () => {
        try {
            await loadCatalogs();
            await loadIncidencias();
        } catch (err) {
            Notify.error(err.message);
        }
    });
})();
