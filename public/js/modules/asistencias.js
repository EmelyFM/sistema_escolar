(function () {
    'use strict';

    const tbodyPase = document.getElementById('tbodyPaseLista');
    if (tbodyPase) {
        const alerta = document.getElementById('alertaEstadoPase');
        const btnTodos = document.getElementById('btnTodosAsistencia');
        const btnGuardar = document.getElementById('btnGuardarPaseLista');

        let bloqueadaGlobal = true;

        const estadoBadge = (estado) => {
            const map = {
                ASISTENCIA: 'bg-success',
                FALTA: 'bg-danger',
                RETARDO: 'bg-warning text-dark',
                JUSTIFICADA: 'bg-info text-dark'
            };
            return `<span class="badge ${map[estado] || 'bg-secondary'}">${escapeHtml(estado || 'PENDIENTE')}</span>`;
        };

        const renderPaseLista = (data) => {
            const alumnos = data.alumnos || [];
            bloqueadaGlobal = Boolean(data.bloqueada);

            if (!data.asignacion) return;

            if (alumnos.length === 0) {
                alerta.className = 'alert alert-warning d-flex align-items-center gap-2 mb-3';
                alerta.innerHTML = '<i class="bi bi-info-circle-fill fs-5"></i><span>No hay alumnos inscritos activamente en tu grupo para el ciclo escolar actual.</span>';
                tbodyPase.innerHTML = '';
                btnTodos.disabled = true;
                btnGuardar.disabled = true;
                return;
            }

            if (bloqueadaGlobal) {
                alerta.className = 'alert alert-secondary d-flex align-items-center gap-2 mb-3';
                alerta.innerHTML = `<i class="bi bi-lock-fill fs-5"></i><span><strong>Lista cerrada y bloqueada:</strong> el pase de lista del día ${escapeHtml(data.fecha_servidor)} ya fue registrado y no permite modificaciones (RN-07).</span>`;
                btnTodos.disabled = true;
                btnGuardar.disabled = true;
            } else {
                alerta.className = 'alert alert-success d-flex align-items-center gap-2 mb-3';
                alerta.innerHTML = `<i class="bi bi-check-circle-fill fs-5"></i><span><strong>Pase de lista abierto:</strong> registra la asistencia de hoy (${escapeHtml(data.fecha_servidor)}). Al guardar quedará bloqueada.</span>`;
                btnTodos.disabled = false;
                btnGuardar.disabled = false;
            }

            tbodyPase.innerHTML = alumnos.map((al, idx) => {
                const idInsc = Number(al.id_inscripcion);
                const est = al.estado || 'ASISTENCIA';
                const disabledAttr = bloqueadaGlobal ? 'disabled' : '';
                return `
                    <tr data-inscripcion="${idInsc}">
                        <td>${idx + 1}</td>
                        <td><code>${escapeHtml(al.curp)}</code></td>
                        <td class="fw-semibold">${escapeHtml(al.alumno_nombre)}</td>
                        <td class="text-center">
                            <input class="form-check-input radio-asist" type="radio" name="estado_${idInsc}" value="ASISTENCIA" ${est === 'ASISTENCIA' ? 'checked' : ''} ${disabledAttr}>
                        </td>
                        <td class="text-center">
                            <input class="form-check-input radio-asist" type="radio" name="estado_${idInsc}" value="FALTA" ${est === 'FALTA' ? 'checked' : ''} ${disabledAttr}>
                        </td>
                        <td class="text-center">
                            <input class="form-check-input radio-asist" type="radio" name="estado_${idInsc}" value="RETARDO" ${est === 'RETARDO' ? 'checked' : ''} ${disabledAttr}>
                        </td>
                        <td>${al.estado ? estadoBadge(al.estado) : '<span class="badge bg-light text-dark border">Sin guardar</span>'}</td>
                    </tr>`;
            }).join('');
        };

        const loadPaseHoy = async () => {
            try {
                const res = await Api.get('api/asistencias/hoy');
                renderPaseLista(res.data);
            } catch (err) {
                alerta.className = 'alert alert-danger d-flex align-items-center gap-2 mb-3';
                alerta.innerHTML = `<i class="bi bi-exclamation-octagon-fill fs-5"></i><span>${escapeHtml(err.message)}</span>`;
            }
        };

        btnTodos.addEventListener('click', () => {
            if (bloqueadaGlobal) return;
            tbodyPase.querySelectorAll('input[type="radio"][value="ASISTENCIA"]').forEach((r) => {
                r.checked = true;
            });
        });

        btnGuardar.addEventListener('click', async () => {
            if (bloqueadaGlobal) return;

            const confirmed = await Notify.confirm(
                'Una vez guardado el pase de lista de hoy no podrás modificarlo. ¿Deseas continuar?',
                'Guardar pase de lista',
                'Sí, guardar y bloquear'
            );
            if (!confirmed) return;

            const registros = [];
            tbodyPase.querySelectorAll('tr[data-inscripcion]').forEach((tr) => {
                const idInsc = Number(tr.dataset.inscripcion);
                const checked = tr.querySelector(`input[name="estado_${idInsc}"]:checked`);
                if (checked) {
                    registros.push({ id_inscripcion: idInsc, estado: checked.value });
                }
            });

            btnGuardar.disabled = true;
            try {
                const res = await Api.post('api/asistencias/pase-lista', { registros });
                Notify.success(res.message);
                await loadPaseHoy();
            } catch (err) {
                btnGuardar.disabled = false;
                Notify.error(err.message);
            }
        });

        onViewReady(loadPaseHoy);
        return;
    }

    // Vista de consulta de asistencias (Admin / Docente)
    const cardTabla = document.getElementById('cardTablaAsistencias');
    if (!cardTabla) return;

    const isAdmin = cardTabla.dataset.isAdmin === '1';
    let dt = null;
    let itemsCache = [];

    const filtroCiclo = document.getElementById('filtroCicloAsist');
    const filtroGrupo = document.getElementById('filtroGrupoAsist');
    const filtroAlumno = document.getElementById('filtroAlumnoAsist');
    const filtroFecha = document.getElementById('filtroFechaAsist');
    const filtroMes = document.getElementById('filtroMesAsist');
    const filtroEstado = document.getElementById('filtroEstadoAsist');

    const modalJustificarEl = document.getElementById('modalJustificar');
    const modalJustificar = modalJustificarEl ? new bootstrap.Modal(modalJustificarEl) : null;
    const modalImportarEl = document.getElementById('modalImportarExcel');
    const modalImportar = modalImportarEl ? new bootstrap.Modal(modalImportarEl) : null;

    const getFilterParams = () => ({
        id_ciclo: filtroCiclo ? filtroCiclo.value : '',
        id_grupo: filtroGrupo ? filtroGrupo.value : '',
        id_alumno: filtroAlumno ? filtroAlumno.value : '',
        fecha: filtroFecha.value,
        mes: filtroMes.value,
        estado: filtroEstado.value
    });

    const badgeEstado = (estado) => {
        const classes = {
            ASISTENCIA: 'bg-success',
            FALTA: 'bg-danger',
            RETARDO: 'bg-warning text-dark',
            JUSTIFICADA: 'bg-info text-dark'
        };
        return `<span class="badge ${classes[estado] || 'bg-secondary'}">${escapeHtml(estado)}</span>`;
    };

    const updateKpis = (resumen) => {
        document.getElementById('kpiTotal').textContent = resumen.total || 0;
        document.getElementById('kpiAsistencias').textContent = resumen.asistencias || 0;
        document.getElementById('kpiFaltas').textContent = resumen.faltas || 0;
        document.getElementById('kpiRetardos').textContent = resumen.retardos || 0;
        document.getElementById('kpiJustificadas').textContent = resumen.justificadas || 0;
    };

    const renderTable = (items) => {
        itemsCache = items;
        const rows = items.map((a) => {
            let detalle = `<small class="text-muted">Reg: ${escapeHtml(a.docente_nombre)}</small>`;
            if (a.estado === 'JUSTIFICADA' && a.motivo_justificacion) {
                detalle = `<div class="small"><strong>Motivo:</strong> ${escapeHtml(a.motivo_justificacion)}</div><div class="small text-muted">Por: ${escapeHtml(a.justificada_por_nombre || 'Admin')}</div>`;
            }

            const baseCols = [
                escapeHtml(a.fecha),
                `<code>${escapeHtml(a.curp)}</code>`,
                escapeHtml(a.alumno_nombre),
                `${escapeHtml(a.grado_nombre)} "${escapeHtml(a.grupo_nombre)}"`,
                badgeEstado(a.estado),
                detalle
            ];

            if (isAdmin) {
                const accion = a.estado === 'FALTA'
                    ? `<button type="button" class="btn btn-outline-info btn-sm btn-justificar" data-id="${Number(a.id_asistencia)}"><i class="bi bi-check2-circle me-1"></i>Justificar</button>`
                    : '<span class="text-muted small">—</span>';
                baseCols.push(accion);
            }
            return baseCols;
        });

        const colDefs = isAdmin ? [{ targets: 6, orderable: false, className: 'text-end' }] : [];

        if (!dt) {
            dt = $('#tablaAsistencias').DataTable({
                data: rows,
                language: DT_LANG_ES,
                order: [[0, 'desc']],
                columnDefs: colDefs
            });
        } else {
            dt.clear().rows.add(rows).draw();
        }
    };

    const loadAsistencias = async () => {
        try {
            const res = await Api.get('api/asistencias/list', getFilterParams());
            renderTable(res.data.items || []);
            updateKpis(res.data.resumen || {});
        } catch (err) {
            Notify.error(err.message);
        }
    };

    const loadSelects = async () => {
        const requests = [Api.get('api/alumnos/list')];
        if (isAdmin) {
            requests.push(Api.get('api/ciclos/list'));
            requests.push(Api.get('api/grupos/list'));
        }

        const results = await Promise.all(requests);
        const alumnos = results[0].data.items || [];

        filtroAlumno.innerHTML = '<option value="">Todos los alumnos</option>';
        alumnos.forEach((a) => {
            const label = `${a.apellido_paterno} ${a.apellido_materno} ${a.nombre} (${a.curp})`;
            filtroAlumno.add(new Option(label, a.id_alumno));
        });

        if (isAdmin) {
            const ciclos = results[1].data.items || [];
            const grupos = results[2].data.items || [];

            filtroCiclo.innerHTML = '<option value="">Todos los ciclos</option>';
            const importCiclo = document.getElementById('importCiclo');

            ciclos.forEach((c) => {
                const label = Number(c.activo) === 1 ? `${c.nombre} (Activo)` : c.nombre;
                const opt = new Option(label, c.id_ciclo);
                if (Number(c.activo) === 1) opt.selected = true;
                filtroCiclo.add(opt);
            });
            // Importación: el ciclo queda fijo en el ciclo escolar activo (no editable)
            CicloActivo.lockSelect(importCiclo, ciclos);

            filtroGrupo.innerHTML = '<option value="">Todos los grupos</option>';
            grupos.forEach((g) => {
                filtroGrupo.add(new Option(`${g.grado_nombre} "${g.nombre}"`, g.id_grupo));
            });
        }
    };

    document.getElementById('formFiltrosAsistencia').addEventListener('submit', (e) => {
        e.preventDefault();
        loadAsistencias();
    });

    document.getElementById('btnLimpiarFiltrosAsist').addEventListener('click', () => {
        document.getElementById('formFiltrosAsistencia').reset();
        loadAsistencias();
    });

    const btnExportarExcel = document.getElementById('btnExportarExcel');
    btnExportarExcel.addEventListener('click', async () => {
        const original = btnExportarExcel.innerHTML;
        btnExportarExcel.disabled = true;
        btnExportarExcel.innerHTML = '<span class="spinner-border spinner-border-sm me-1"></span>Exportando...';
        try {
            await Api.download('api/asistencias/exportar-excel', getFilterParams(), 'asistencias.xlsx');
            Notify.success('Archivo Excel descargado correctamente.');
        } catch (err) {
            Notify.error(err.message);
        } finally {
            btnExportarExcel.disabled = false;
            btnExportarExcel.innerHTML = original;
        }
    });

    if (isAdmin) {
        const btnPlantilla = document.getElementById('btnPlantillaExcel');
        if (btnPlantilla) {
            btnPlantilla.addEventListener('click', async () => {
                btnPlantilla.disabled = true;
                try {
                    await Api.download('api/asistencias/plantilla-excel', null, 'plantilla_asistencias.xlsx');
                } catch (err) {
                    Notify.error(err.message);
                } finally {
                    btnPlantilla.disabled = false;
                }
            });
        }
        document.querySelector('#tablaAsistencias tbody').addEventListener('click', (e) => {
            const btn = e.target.closest('.btn-justificar');
            if (!btn) return;
            const id = Number(btn.dataset.id);
            const item = itemsCache.find((x) => Number(x.id_asistencia) === id);
            if (!item) return;

            document.getElementById('justificarId').value = id;
            document.getElementById('justificarInfo').value = `${item.alumno_nombre} — ${item.fecha}`;
            document.getElementById('justificarMotivo').value = '';
            modalJustificar.show();
        });

        document.getElementById('formJustificar').addEventListener('submit', async (e) => {
            e.preventDefault();
            try {
                const res = await Api.post('api/asistencias/justificar', {
                    id_asistencia: Number(document.getElementById('justificarId').value),
                    motivo_justificacion: document.getElementById('justificarMotivo').value.trim()
                });
                modalJustificar.hide();
                Notify.success(res.message);
                await loadAsistencias();
            } catch (err) {
                Notify.error(err.message);
            }
        });

        document.getElementById('btnAbrirImportarExcel').addEventListener('click', () => {
            document.getElementById('importArchivo').value = '';
            const resBox = document.getElementById('resultadoImportacion');
            resBox.classList.add('d-none');
            resBox.innerHTML = '';
            modalImportar.show();
        });

        document.getElementById('formImportarExcel').addEventListener('submit', async (e) => {
            e.preventDefault();
            const formData = new FormData(e.target);
            const btn = document.getElementById('btnSubirExcel');
            const resBox = document.getElementById('resultadoImportacion');
            btn.disabled = true;

            try {
                const res = await Api.upload('api/asistencias/importar-excel', formData);
                const d = res.data || {};
                const errs = Array.isArray(d.errores) && d.errores.length > 0
                    ? `<ul class="mb-0 mt-2 small text-danger">${d.errores.map((er) => `<li>${escapeHtml(er)}</li>`).join('')}</ul>`
                    : '';
                resBox.className = 'alert alert-info mb-0';
                resBox.innerHTML = `<div><strong>Insertados:</strong> ${Number(d.insertados || 0)} &middot; <strong>Omitidos (duplicados):</strong> ${Number(d.omitidos || 0)}</div>${errs}`;
                resBox.classList.remove('d-none');
                Notify.success(res.message);
                await loadAsistencias();
            } catch (err) {
                Notify.error(err.message);
            } finally {
                btn.disabled = false;
            }
        });
    }

    onViewReady(async () => {
        try {
            await loadSelects();
            await loadAsistencias();
        } catch (err) {
            Notify.error(err.message);
        }
    });
})();
