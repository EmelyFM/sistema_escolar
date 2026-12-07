(function () {
    'use strict';

    // ==================== 1. VISTA ADMIN: PERÍODOS ====================
    const tablaPeriodosEl = document.getElementById('tablaPeriodos');
    if (tablaPeriodosEl) {
        let dt = null;
        let itemsCache = [];
        const modal = new bootstrap.Modal(document.getElementById('modalPeriodo'));
        const form = document.getElementById('formPeriodo');
        const filtroCiclo = document.getElementById('filtroCicloPeriodo');
        const selectCiclo = document.getElementById('periodoCiclo');

        const renderTable = (items) => {
            itemsCache = items;
            const rows = items.map((p) => {
                const pendiente = Number(p.fechas_pendientes) === 1;
                let estadoHtml = '<span class="badge bg-secondary">Cerrado</span>';
                if (pendiente) {
                    estadoHtml = '<span class="badge bg-info text-dark"><i class="bi bi-calendar-plus me-1"></i>Pendiente de fechas</span>';
                } else if (Number(p.vigente_hoy) === 1) {
                    estadoHtml = '<span class="badge bg-success">Abierto y vigente hoy</span>';
                } else if (Number(p.activo) === 1) {
                    estadoHtml = '<span class="badge bg-warning text-dark">Autorizado (fuera de fecha hoy)</span>';
                }

                const fechaInicioHtml = pendiente
                    ? '<span class="text-muted fst-italic small">Sin definir</span>'
                    : escapeHtml(p.fecha_inicio);
                const fechaFinHtml = pendiente
                    ? '<span class="text-muted fst-italic small">Sin definir</span>'
                    : escapeHtml(p.fecha_fin);

                const btnLabel = pendiente ? 'Definir fechas' : 'Fechas / Estado';
                const btnClass = pendiente ? 'btn-inst' : 'btn-outline-primary';
                const actions = `
                    <button type="button" class="btn ${btnClass} btn-sm btn-edit" data-id="${Number(p.id_periodo)}">
                        <i class="bi bi-calendar2-range me-1"></i>${btnLabel}
                    </button>`;

                return [
                    escapeHtml(p.ciclo_nombre),
                    Number(p.numero_periodo),
                    `<span class="fw-semibold">${escapeHtml(p.nombre)}</span>`,
                    fechaInicioHtml,
                    fechaFinHtml,
                    `<span class="badge bg-light text-dark border">${Number(p.total_actividades || 0)}</span>`,
                    estadoHtml,
                    actions
                ];
            });

            if (!dt) {
                dt = $('#tablaPeriodos').DataTable({
                    data: rows,
                    language: DT_LANG_ES,
                    paging: false,
                    searching: false,
                    info: false,
                    order: [[1, 'asc']],
                    columnDefs: [{ targets: 7, orderable: false, className: 'text-end' }]
                });
            } else {
                dt.clear().rows.add(rows).draw();
            }
        };

        const loadPeriodos = async () => {
            try {
                const res = await Api.get('api/periodos/list', { solo_ciclo_activo: 1 });
                const cicloActivo = res.data?.ciclo_activo || null;
                if (cicloActivo) {
                    CicloActivo.setFixed(filtroCiclo, cicloActivo.id_ciclo, `${cicloActivo.nombre} (Activo)`);
                    CicloActivo.setFixed(selectCiclo, cicloActivo.id_ciclo, `${cicloActivo.nombre} (Activo)`);
                } else {
                    CicloActivo.setFixed(filtroCiclo, null, null);
                    CicloActivo.setFixed(selectCiclo, null, null);
                }
                renderTable(res.data?.items || []);
            } catch (err) {
                Notify.error(err.message);
            }
        };

        document.querySelector('#tablaPeriodos tbody').addEventListener('click', (e) => {
            const editBtn = e.target.closest('.btn-edit');
            if (!editBtn) return;

            const id = Number(editBtn.dataset.id);
            const item = itemsCache.find((x) => Number(x.id_periodo) === id);
            if (!item) return;

            const pendiente = Number(item.fechas_pendientes) === 1;
            document.getElementById('periodoId').value = item.id_periodo;
            document.getElementById('periodoNumero').value = item.numero_periodo;
            document.getElementById('periodoNombre').value = item.nombre;
            document.getElementById('periodoInicio').value = pendiente ? '' : item.fecha_inicio;
            document.getElementById('periodoFin').value = pendiente ? '' : item.fecha_fin;
            document.getElementById('periodoActivo').checked = pendiente ? true : Number(item.activo) === 1;
            document.getElementById('modalPeriodoTitle').textContent = pendiente
                ? `Definir Fechas — ${item.nombre}`
                : `Configurar Fechas y Vigencia — ${item.nombre}`;
            modal.show();
        });

        form.addEventListener('submit', async (e) => {
            e.preventDefault();
            const id = Number(document.getElementById('periodoId').value);
            const fechaInicio = document.getElementById('periodoInicio').value;
            const fechaFin = document.getElementById('periodoFin').value;

            if (fechaInicio && fechaFin && fechaFin < fechaInicio) {
                Notify.warning('La fecha de fin no puede ser anterior a la fecha de inicio.');
                return;
            }

            const payload = {
                id_periodo: id,
                fecha_inicio: fechaInicio,
                fecha_fin: fechaFin,
                activo: document.getElementById('periodoActivo').checked ? 1 : 0
            };

            try {
                const res = await Api.put('api/periodos/update', payload);
                modal.hide();
                Notify.success(res.message);
                await loadPeriodos();
            } catch (err) {
                Notify.error(err.message);
            }
        });

        onViewReady(loadPeriodos);
        return;
    }

    // ==================== 2. VISTA DOCENTE: ACTIVIDADES ====================
    const tablaActEl = document.getElementById('tablaActividades');
    if (!tablaActEl) return;

    const cardFiltros = document.getElementById('cardFiltrosAct');
    const idGradoDocente = Number(cardFiltros.dataset.idGrado);
    const filtroMateria = document.getElementById('filtroMateriaAct');
    const filtroPeriodo = document.getElementById('filtroPeriodoAct');
    const boxEstado = document.getElementById('boxEstadoPeriodoAct');

    const modalAct = new bootstrap.Modal(document.getElementById('modalActividad'));
    const formAct = document.getElementById('formActividad');
    const actPeriodo = document.getElementById('actPeriodo');
    const actMateria = document.getElementById('actMateria');

    let dtAct = null;
    let actividadesCache = [];

    const loadCatalogsDocente = async () => {
        const [matRes, perRes] = await Promise.all([
            Api.get('api/materias/list', { id_grado: idGradoDocente, activos: 1 }),
            Api.get('api/periodos/list')
        ]);

        const materias = matRes.data.items || [];
        const periodos = perRes.data.items || [];

        filtroMateria.innerHTML = '<option value="">Todas las materias de mi grado</option>';
        actMateria.innerHTML = '<option value="">Selecciona materia...</option>';
        materias.forEach((m) => {
            filtroMateria.add(new Option(`${m.clave} — ${m.nombre}`, m.id_materia));
            actMateria.add(new Option(`${m.clave} — ${m.nombre}`, m.id_materia));
        });

        filtroPeriodo.innerHTML = '<option value="">Todos los períodos</option>';
        actPeriodo.innerHTML = '';

        let hayVigente = false;
        periodos.forEach((p) => {
            const vigente = Number(p.vigente_hoy) === 1;
            const pendiente = Number(p.fechas_pendientes) === 1;
            const suffix = vigente ? ' (Abierto hoy)' : (pendiente ? ' (Sin fechas definidas)' : ' (Cerrado)');
            const optF = new Option(`${p.nombre}${suffix}`, p.id_periodo);
            if (vigente) optF.selected = true;
            filtroPeriodo.add(optF);

            const optM = new Option(`${p.nombre}${suffix}`, p.id_periodo);
            if (vigente) {
                optM.selected = true;
                hayVigente = true;
            }
            actPeriodo.add(optM);
        });

        boxEstado.classList.remove('d-none');
        if (hayVigente) {
            boxEstado.className = 'alert alert-success py-2 small mb-3';
            boxEstado.innerHTML = '<i class="bi bi-unlock-fill me-1"></i> Existe un período de evaluación abierto y vigente para registrar o editar actividades.';
        } else {
            boxEstado.className = 'alert alert-warning py-2 small mb-3';
            boxEstado.innerHTML = '<i class="bi bi-lock-fill me-1"></i> No hay un período de evaluación abierto hoy. La creación y edición está bloqueada por RN-09.';
        }
    };

    const renderActividades = (items) => {
        actividadesCache = items;
        const rows = items.map((a) => {
            const tipoBadge = a.tipo === 'EXAMEN' ? 'bg-danger' : (a.tipo === 'TAREA' ? 'bg-info text-dark' : 'bg-primary');
            const editable = Number(a.periodo_vigente) === 1;
            const actions = editable
                ? `<div class="btn-group btn-group-sm">
                        <button type="button" class="btn btn-outline-primary btn-edit-act" data-id="${Number(a.id_actividad)}" title="Editar"><i class="bi bi-pencil-square"></i></button>
                        <button type="button" class="btn btn-outline-danger btn-del-act" data-id="${Number(a.id_actividad)}" title="Eliminar"><i class="bi bi-trash"></i></button>
                   </div>`
                : '<span class="badge bg-secondary"><i class="bi bi-lock-fill me-1"></i>Cerrado</span>';

            return [
                escapeHtml(a.periodo_nombre),
                `${escapeHtml(a.materia_nombre)}`,
                `<span class="badge ${tipoBadge}">${escapeHtml(a.tipo)}</span>`,
                `<div class="fw-semibold">${escapeHtml(a.titulo)}</div>`,
                `${Number(a.ponderacion).toFixed(2)}%`,
                escapeHtml(a.fecha_entrega),
                `<span class="badge bg-light text-dark border">${Number(a.total_calificaciones || 0)}</span>`,
                actions
            ];
        });

        if (!dtAct) {
            dtAct = $('#tablaActividades').DataTable({
                data: rows,
                language: DT_LANG_ES,
                columnDefs: [{ targets: 7, orderable: false, className: 'text-end' }]
            });
        } else {
            dtAct.clear().rows.add(rows).draw();
        }
    };

    const loadActividades = async () => {
        try {
            const res = await Api.get('api/actividades/list', {
                id_materia: filtroMateria.value,
                id_periodo: filtroPeriodo.value
            });
            renderActividades(res.data.items || []);
        } catch (err) {
            Notify.error(err.message);
        }
    };

    filtroMateria.addEventListener('change', loadActividades);
    filtroPeriodo.addEventListener('change', loadActividades);

    document.getElementById('btnNuevaActividad').addEventListener('click', () => {
        formAct.reset();
        document.getElementById('actividadId').value = '';
        document.getElementById('actFecha').value = new Date().toISOString().slice(0, 10);
        document.getElementById('modalActividadTitle').textContent = 'Nueva Actividad Académica';
        modalAct.show();
    });

    document.querySelector('#tablaActividades tbody').addEventListener('click', async (e) => {
        const editBtn = e.target.closest('.btn-edit-act');
        if (editBtn) {
            const id = Number(editBtn.dataset.id);
            const item = actividadesCache.find((x) => Number(x.id_actividad) === id);
            if (!item) return;

            document.getElementById('actividadId').value = item.id_actividad;
            actPeriodo.value = item.id_periodo;
            actMateria.value = item.id_materia;
            document.getElementById('actTipo').value = item.tipo;
            document.getElementById('actPonderacion').value = item.ponderacion;
            document.getElementById('actFecha').value = item.fecha_entrega;
            document.getElementById('actTitulo').value = item.titulo;
            document.getElementById('actDescripcion').value = item.descripcion || '';
            document.getElementById('modalActividadTitle').textContent = 'Editar Actividad Académica';
            modalAct.show();
            return;
        }

        const delBtn = e.target.closest('.btn-del-act');
        if (delBtn) {
            const id = Number(delBtn.dataset.id);
            const ok = await Notify.confirm('¿Deseas eliminar esta actividad académica?', 'Eliminar actividad', 'Sí, eliminar');
            if (!ok) return;

            try {
                const res = await Api.delete('api/actividades/delete', { id_actividad: id });
                Notify.success(res.message);
                await loadActividades();
            } catch (err) {
                Notify.error(err.message);
            }
        }
    });

    formAct.addEventListener('submit', async (e) => {
        e.preventDefault();
        const id = document.getElementById('actividadId').value.trim();
        const payload = {
            id_periodo: Number(actPeriodo.value),
            id_materia: Number(actMateria.value),
            tipo: document.getElementById('actTipo').value,
            ponderacion: Number(document.getElementById('actPonderacion').value),
            fecha_entrega: document.getElementById('actFecha').value,
            titulo: document.getElementById('actTitulo').value.trim(),
            descripcion: document.getElementById('actDescripcion').value.trim()
        };

        try {
            let res;
            if (id) {
                payload.id_actividad = Number(id);
                res = await Api.put('api/actividades/update', payload);
            } else {
                res = await Api.post('api/actividades/store', payload);
            }
            modalAct.hide();
            Notify.success(res.message);
            await loadActividades();
        } catch (err) {
            Notify.error(err.message);
        }
    });

    onViewReady(async () => {
        try {
            await loadCatalogsDocente();
            await loadActividades();
        } catch (err) {
            Notify.error(err.message);
        }
    });
})();
