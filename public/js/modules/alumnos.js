(function () {
    'use strict';

    const tablaAdminEl = document.getElementById('tablaAlumnos');
    const tablaDocenteEl = document.getElementById('tablaMiGrupo');

    if (tablaDocenteEl) {
        let dtDoc = null;
        const loadMiGrupo = async () => {
            try {
                const res = await Api.get('api/alumnos/list');
                const items = res.data.items || [];
                const rows = items.map((a, idx) => [
                    idx + 1,
                    `<code>${escapeHtml(a.curp)}</code>`,
                    escapeHtml(a.nombre_ordenado),
                    escapeHtml(a.fecha_inscripcion),
                    '<span class="badge bg-success">ACTIVA</span>'
                ]);
                dtDoc = $('#tablaMiGrupo').DataTable({
                    data: rows,
                    language: DT_LANG_ES
                });
            } catch (err) {
                Notify.error(err.message);
            }
        };
        onViewReady(() => {
            loadMiGrupo();

            const btnExcel = document.getElementById('btnExportarAlumnosExcel');
            const btnPdf = document.getElementById('btnExportarAlumnosPdf');

            const handleExport = async (btn, route, fallbackName) => {
                const original = btn.innerHTML;
                btn.disabled = true;
                btn.innerHTML = '<span class="spinner-border spinner-border-sm me-1"></span>Generando...';
                try {
                    await Api.download(route, null, fallbackName);
                    Notify.success('Archivo generado y descargado correctamente.');
                } catch (err) {
                    Notify.error(err.message);
                } finally {
                    btn.disabled = false;
                    btn.innerHTML = original;
                }
            };

            if (btnExcel) {
                btnExcel.addEventListener('click', () => handleExport(btnExcel, 'api/alumnos/exportar-excel', 'lista_alumnos.xlsx'));
            }
            if (btnPdf) {
                btnPdf.addEventListener('click', () => handleExport(btnPdf, 'api/alumnos/exportar-pdf', 'lista_alumnos.pdf'));
            }
        });
        return;
    }

    if (!tablaAdminEl) return;

    let dt = null;
    let itemsCache = [];
    const modal = new bootstrap.Modal(document.getElementById('modalAlumno'));
    const form = document.getElementById('formAlumno');
    const curpInput = document.getElementById('alumnoCurp');
    const curpCounter = document.getElementById('curpCounter');
    const activoWrap = document.getElementById('alumnoActivoWrap');
    const grupoDirectoWrap = document.getElementById('alumnoGrupoDirectoWrap');
    const grupoDirectoSelect = document.getElementById('alumnoGrupoDirecto');

    const modalImportEl = document.getElementById('modalImportarAlumnos');
    const modalImport = modalImportEl ? new bootstrap.Modal(modalImportEl) : null;
    const formImport = document.getElementById('formImportarAlumnos');
    const importCicloSelect = document.getElementById('importAlumnoCiclo');
    const importGrupoDefault = document.getElementById('importAlumnoGrupoDefault');

    const CURP_REGEX = /^[A-Z][AEIOUX][A-Z]{2}\d{2}(0[1-9]|1[0-2])(0[1-9]|[12]\d|3[01])[HM](AS|BC|BS|CC|CL|CM|CS|CH|DF|DG|GT|GR|HG|JC|MC|MN|MS|NT|NL|OC|PL|QT|QR|SP|SL|SR|TC|TS|TL|VZ|YN|ZS|NE)[B-DF-HJ-NP-TV-Z]{3}[0-9A-Z]\d$/;

    const updateCurpCounter = () => {
        const val = curpInput.value.toUpperCase().replace(/[^A-Z0-9]/g, '');
        curpInput.value = val;
        curpCounter.textContent = `${val.length} / 18`;
        curpCounter.className = val.length === 18 && CURP_REGEX.test(val) ? 'text-success fw-semibold' : 'text-muted';
    };

    curpInput.addEventListener('input', updateCurpCounter);

    const renderTable = (items) => {
        itemsCache = items;
        const rows = items.map((a) => {
            const grupoInfo = a.grado_nombre && a.grupo_nombre
                ? `${escapeHtml(a.grado_nombre)} "${escapeHtml(a.grupo_nombre)}" <span class="badge bg-light text-dark border ms-1">${escapeHtml(a.estado_inscripcion)}</span>`
                : '<span class="text-muted small">Sin inscripción activa</span>';
            const badge = Number(a.activo) === 1
                ? '<span class="badge bg-success">Activo</span>'
                : '<span class="badge bg-secondary">Inactivo</span>';
            const actions = `
                <div class="btn-group btn-group-sm">
                    <button type="button" class="btn btn-outline-primary btn-edit" data-id="${Number(a.id_alumno)}" title="Editar">
                        <i class="bi bi-pencil-square"></i>
                    </button>
                    <button type="button" class="btn btn-outline-danger btn-delete" data-id="${Number(a.id_alumno)}" title="Eliminar">
                        <i class="bi bi-trash"></i>
                    </button>
                </div>`;
            return [
                `<code class="fw-semibold">${escapeHtml(a.curp)}</code>`,
                escapeHtml(`${a.apellido_paterno} ${a.apellido_materno} ${a.nombre}`),
                grupoInfo,
                badge,
                actions
            ];
        });

        if (!dt) {
            dt = $('#tablaAlumnos').DataTable({
                data: rows,
                language: DT_LANG_ES,
                order: [[1, 'asc']],
                columnDefs: [{ targets: 4, orderable: false, className: 'text-end' }]
            });
        } else {
            dt.clear().rows.add(rows).draw();
        }
    };

    const loadAuxCatalogs = async () => {
        try {
            const [ciclosRes, gruposRes] = await Promise.all([
                Api.get('api/ciclos/list'),
                Api.get('api/grupos/list', { activos: 1 })
            ]);
            const ciclos = ciclosRes.data.items || [];
            const grupos = gruposRes.data.items || [];

            if (importCicloSelect) {
                CicloActivo.lockSelect(importCicloSelect, ciclos);
            }
            if (grupoDirectoSelect) {
                grupoDirectoSelect.innerHTML = '<option value="">Sin grupo por ahora (solo registrar en padrón)</option>';
                grupos.forEach((g) => {
                    grupoDirectoSelect.add(new Option(`${g.grado_nombre} "${g.nombre}"`, g.id_grupo));
                });
            }
            if (importGrupoDefault) {
                importGrupoDefault.innerHTML = '<option value="">Usar columnas GRADO y GRUPO del archivo Excel</option>';
                grupos.forEach((g) => {
                    importGrupoDefault.add(new Option(`${g.grado_nombre} "${g.nombre}"`, g.id_grupo));
                });
            }
        } catch (_) {
            // No bloquear tabla principal si falla catálogo auxiliar
        }
    };

    const loadAlumnos = async () => {
        try {
            const res = await Api.get('api/alumnos/list');
            renderTable(res.data.items || []);
        } catch (err) {
            Notify.error(err.message);
        }
    };

    document.getElementById('btnNuevoAlumno').addEventListener('click', () => {
        form.reset();
        document.getElementById('alumnoId').value = '';
        activoWrap.classList.add('d-none');
        if (grupoDirectoWrap) grupoDirectoWrap.classList.remove('d-none');
        document.getElementById('alumnoActivo').checked = true;
        document.getElementById('modalAlumnoTitle').textContent = 'Nuevo Alumno';
        updateCurpCounter();
        modal.show();
    });

    document.querySelector('#tablaAlumnos tbody').addEventListener('click', async (e) => {
        const editBtn = e.target.closest('.btn-edit');
        if (editBtn) {
            const id = Number(editBtn.dataset.id);
            const item = itemsCache.find((x) => Number(x.id_alumno) === id);
            if (!item) return;

            document.getElementById('alumnoId').value = item.id_alumno;
            curpInput.value = item.curp;
            document.getElementById('alumnoNombre').value = item.nombre;
            document.getElementById('alumnoPaterno').value = item.apellido_paterno;
            document.getElementById('alumnoMaterno').value = item.apellido_materno;
            document.getElementById('alumnoActivo').checked = Number(item.activo) === 1;
            activoWrap.classList.remove('d-none');
            if (grupoDirectoWrap) grupoDirectoWrap.classList.add('d-none');
            document.getElementById('modalAlumnoTitle').textContent = 'Editar Alumno';
            updateCurpCounter();
            modal.show();
            return;
        }

        const delBtn = e.target.closest('.btn-delete');
        if (delBtn) {
            const id = Number(delBtn.dataset.id);
            const ok = await Notify.confirm('¿Deseas eliminar este alumno?', 'Eliminar alumno', 'Sí, eliminar');
            if (!ok) return;

            try {
                const res = await Api.delete('api/alumnos/delete', { id_alumno: id });
                Notify.success(res.message);
                await loadAlumnos();
            } catch (err) {
                Notify.error(err.message);
            }
        }
    });

    form.addEventListener('submit', async (e) => {
        e.preventDefault();
        const curp = curpInput.value.trim().toUpperCase();
        if (!CURP_REGEX.test(curp)) {
            Notify.warning('Verifica el formato de la CURP (18 caracteres oficiales).');
            return;
        }

        const id = document.getElementById('alumnoId').value.trim();
        const payload = {
            curp,
            nombre: document.getElementById('alumnoNombre').value.trim(),
            apellido_paterno: document.getElementById('alumnoPaterno').value.trim(),
            apellido_materno: document.getElementById('alumnoMaterno').value.trim()
        };

        try {
            let res;
            if (id) {
                payload.id_alumno = Number(id);
                payload.activo = document.getElementById('alumnoActivo').checked ? 1 : 0;
                res = await Api.put('api/alumnos/update', payload);
            } else {
                if (grupoDirectoSelect && grupoDirectoSelect.value) {
                    payload.id_grupo = Number(grupoDirectoSelect.value);
                }
                res = await Api.post('api/alumnos/store', payload);
            }
            modal.hide();
            Notify.success(res.message);
            await loadAlumnos();
        } catch (err) {
            Notify.error(err.message);
        }
    });

    const btnOpenImport = document.getElementById('btnImportarAlumnosExcel');
    if (btnOpenImport && modalImport && formImport) {
        btnOpenImport.addEventListener('click', async () => {
            formImport.reset();
            await loadAuxCatalogs();
            modalImport.show();
        });

        const btnPlantilla = document.getElementById('btnPlantillaAlumnosExcel');
        if (btnPlantilla) {
            btnPlantilla.addEventListener('click', async () => {
                try {
                    await Api.download('api/alumnos/plantilla-excel', null, 'plantilla_alumnos_ingreso.xlsx');
                } catch (err) {
                    Notify.error(err.message);
                }
            });
        }

        formImport.addEventListener('submit', async (e) => {
            e.preventDefault();
            const fileInput = document.getElementById('importAlumnoArchivo');
            if (!fileInput.files || fileInput.files.length === 0) {
                Notify.warning('Selecciona un archivo Excel (.xlsx o .xls) para importar.');
                return;
            }

            const btnSubmit = document.getElementById('btnSubirAlumnosExcel');
            const originalHtml = btnSubmit.innerHTML;
            btnSubmit.disabled = true;
            btnSubmit.innerHTML = '<span class="spinner-border spinner-border-sm me-1"></span> Importando...';

            try {
                const fd = new FormData(formImport);
                const res = await Api.upload('api/alumnos/importar-excel', fd);
                modalImport.hide();

                const errs = res.data?.errores || [];
                if (errs.length > 0) {
                    const detalle = errs.slice(0, 6).join('\n') + (errs.length > 6 ? `\n...y ${errs.length - 6} más.` : '');
                    await Notify.warning(`${res.message}\n\n${detalle}`, 'Importación con observaciones');
                } else {
                    Notify.success(res.message);
                }
                await loadAlumnos();
            } catch (err) {
                Notify.error(err.message);
            } finally {
                btnSubmit.disabled = false;
                btnSubmit.innerHTML = originalHtml;
            }
        });
    }

    onViewReady(async () => {
        await Promise.all([loadAuxCatalogs(), loadAlumnos()]);
    });
})();
