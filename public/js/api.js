/**
 * Cliente Fetch API centralizado, manejo de CSRF, errores y utilidades SweetAlert2.
 */
(function (window) {
    'use strict';

    const getMeta = (name) => {
        const el = document.querySelector(`meta[name="${name}"]`);
        return el ? el.getAttribute('content') || '' : '';
    };

    const escapeHtml = (value) => {
        if (value === null || value === undefined) return '';
        return String(value)
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;')
            .replace(/'/g, '&#039;');
    };

    const Notify = {
        success(message, title = 'Operación exitosa') {
            return Swal.fire({
                icon: 'success',
                title,
                text: message,
                confirmButtonColor: '#1B396A',
                timer: 2600,
                timerProgressBar: true
            });
        },
        error(message, title = 'Error') {
            return Swal.fire({
                icon: 'error',
                title,
                text: message,
                confirmButtonColor: '#7A1C33'
            });
        },
        warning(message, title = 'Atención') {
            return Swal.fire({
                icon: 'warning',
                title,
                text: message,
                confirmButtonColor: '#1B396A'
            });
        },
        async confirm(message, title = '¿Confirmar acción?', confirmText = 'Sí, continuar') {
            const result = await Swal.fire({
                icon: 'question',
                title,
                text: message,
                showCancelButton: true,
                confirmButtonText: confirmText,
                cancelButtonText: 'Cancelar',
                confirmButtonColor: '#1B396A',
                cancelButtonColor: '#64748B',
                reverseButtons: true
            });
            return result.isConfirmed;
        }
    };

    const buildUrl = (route, params = null) => {
        const baseUrl = getMeta('base-url');
        const url = new URL(`${baseUrl}/index.php`, window.location.origin);
        url.searchParams.set('route', route);

        if (params && typeof params === 'object') {
            Object.entries(params).forEach(([key, val]) => {
                if (val !== null && val !== undefined && val !== '') {
                    url.searchParams.set(key, String(val));
                }
            });
        }
        return url.toString();
    };

    const Api = {
        async request(route, { method = 'GET', body = null, params = null, isFormData = false } = {}) {
            const csrfToken = getMeta('csrf-token');
            const headers = {
                'X-Requested-With': 'XMLHttpRequest',
                'Accept': 'application/json'
            };

            if (csrfToken) {
                headers['X-CSRF-TOKEN'] = csrfToken;
            }

            const fetchOptions = {
                method: method.toUpperCase(),
                headers,
                credentials: 'same-origin',
                cache: 'no-store'
            };

            if (body !== null && fetchOptions.method !== 'GET') {
                if (isFormData && body instanceof FormData) {
                    if (csrfToken && !body.has('csrf_token')) {
                        body.append('csrf_token', csrfToken);
                    }
                    fetchOptions.body = body;
                } else {
                    headers['Content-Type'] = 'application/json; charset=utf-8';
                    fetchOptions.body = JSON.stringify(body);
                }
            }

            let response;
            try {
                response = await fetch(buildUrl(route, params), fetchOptions);
            } catch (networkErr) {
                throw new Error('Error de red o servidor inaccesible. Verifica tu conexión.');
            }

            let payload;
            try {
                payload = await response.json();
            } catch (parseErr) {
                throw new Error(`Respuesta inválida del servidor (HTTP ${response.status}).`);
            }

            if (response.status === 401 && route !== 'api/auth/login') {
                const redirect = payload?.data?.redirect;
                await Notify.warning(payload?.message || 'Tu sesión ha expirado.', 'Sesión expirada');
                if (redirect) {
                    window.location.href = redirect;
                }
                throw new Error(payload?.message || 'No autenticado');
            }

            if (!response.ok || !payload?.success) {
                throw new Error(payload?.message || `Error en la solicitud (HTTP ${response.status}).`);
            }

            return payload;
        },

        get(route, params = null) {
            return this.request(route, { method: 'GET', params });
        },
        post(route, body = {}) {
            return this.request(route, { method: 'POST', body });
        },
        put(route, body = {}) {
            return this.request(route, { method: 'PUT', body });
        },
        delete(route, body = {}) {
            return this.request(route, { method: 'DELETE', body });
        },
        upload(route, formData) {
            return this.request(route, { method: 'POST', body: formData, isFormData: true });
        },
        async download(route, params = null, fallbackFilename = 'archivo') {
            const headers = {
                'X-Requested-With': 'XMLHttpRequest'
            };

            let response;
            try {
                response = await fetch(buildUrl(route, params), {
                    method: 'GET',
                    headers,
                    credentials: 'same-origin'
                });
            } catch (networkErr) {
                throw new Error('Error de red o servidor inaccesible. Verifica tu conexión.');
            }

            if (response.status === 401) {
                let redirect = null;
                let msg = 'Tu sesión ha expirado.';
                try {
                    const errJson = await response.json();
                    redirect = errJson?.data?.redirect;
                    msg = errJson?.message || msg;
                } catch (_) {
                    // Ignorar si no viene JSON
                }
                await Notify.warning(msg, 'Sesión expirada');
                if (redirect) {
                    window.location.href = redirect;
                }
                throw new Error(msg);
            }

            if (!response.ok) {
                let errMsg = `No se pudo descargar el archivo (HTTP ${response.status}).`;
                try {
                    const contentType = response.headers.get('Content-Type') || '';
                    if (contentType.includes('application/json')) {
                        const errJson = await response.json();
                        errMsg = errJson?.message || errMsg;
                    } else {
                        const text = await response.text();
                        if (text.trim()) errMsg = text.trim();
                    }
                } catch (_) {
                    // Usar mensaje por defecto
                }
                throw new Error(errMsg);
            }

            const disposition = response.headers.get('Content-Disposition') || '';
            const match = disposition.match(/filename="?([^";]+)"?/i);
            const filename = match && match[1] ? match[1] : fallbackFilename;

            const blob = await response.blob();
            const blobUrl = window.URL.createObjectURL(blob);
            const link = document.createElement('a');
            link.href = blobUrl;
            link.download = filename;
            document.body.appendChild(link);
            link.click();
            link.remove();
            setTimeout(() => window.URL.revokeObjectURL(blobUrl), 1000);

            return { filename };
        }
    };

    const onViewReady = (fn) => {
        if (typeof fn !== 'function') return;
        if (document.readyState === 'loading') {
            document.addEventListener('DOMContentLoaded', fn, { once: true });
        } else {
            fn();
        }
    };

    /**
     * Ciclo escolar activo: los formularios de captura no permiten elegir ciclos pasados.
     * El select queda fijo (deshabilitado) con el ciclo activo definido por la Dirección.
     */
    const CicloActivo = {
        find(ciclos) {
            return (ciclos || []).find((c) => Number(c.activo) === 1) || null;
        },

        setFixed(selectEl, idCiclo, nombre) {
            if (!selectEl) return;
            selectEl.innerHTML = '';
            const hasValue = idCiclo !== null && idCiclo !== undefined && idCiclo !== '';
            const label = hasValue ? String(nombre || '') : 'Sin ciclo escolar activo';
            selectEl.add(new Option(label, hasValue ? String(idCiclo) : '', true, true));
            selectEl.disabled = true;
            selectEl.classList.add('bg-light');
            selectEl.title = 'Definido automáticamente por el ciclo escolar activo';
        },

        lockSelect(selectEl, ciclos) {
            const activo = this.find(ciclos);
            if (activo) {
                this.setFixed(selectEl, activo.id_ciclo, `${activo.nombre} (Activo)`);
            } else {
                this.setFixed(selectEl, null, null);
            }
            return activo;
        }
    };

    const AppRouter = {
        mainContainer: null,
        abortController: null,
        navToken: 0,
        initialized: false,

        cleanupCurrentView() {
            document.querySelectorAll('.modal.show').forEach((modalEl) => {
                if (window.bootstrap && window.bootstrap.Modal) {
                    const instance = window.bootstrap.Modal.getInstance(modalEl);
                    if (instance) {
                        instance.hide();
                    }
                }
            });
            document.querySelectorAll('.modal-backdrop').forEach((el) => el.remove());
            document.body.classList.remove('modal-open');
            document.body.style.removeProperty('overflow');
            document.body.style.removeProperty('padding-right');

            if (this.mainContainer) {
                if (window.jQuery && window.jQuery.fn && window.jQuery.fn.DataTable) {
                    this.mainContainer.querySelectorAll('table').forEach((tbl) => {
                        if (window.jQuery.fn.DataTable.isDataTable(tbl)) {
                            window.jQuery(tbl).DataTable().destroy();
                        }
                    });
                }

                if (window.Chart && typeof window.Chart.getChart === 'function') {
                    this.mainContainer.querySelectorAll('canvas').forEach((canvas) => {
                        const chart = window.Chart.getChart(canvas);
                        if (chart) {
                            chart.destroy();
                        }
                    });
                }
            }
        },

        async loadModuleScripts(scripts) {
            document.querySelectorAll('script[data-module-script="1"]').forEach((s) => s.remove());
            if (!Array.isArray(scripts) || scripts.length === 0) return;

            const baseUrl = getMeta('base-url').replace(/\/$/, '');
            for (const scriptPath of scripts) {
                const cleanPath = String(scriptPath || '').replace(/^\/+/, '');
                if (!cleanPath) continue;

                await new Promise((resolve) => {
                    const script = document.createElement('script');
                    const sep = cleanPath.includes('?') ? '&' : '?';
                    script.src = `${baseUrl}/${cleanPath}${sep}_v=${Date.now()}`;
                    script.dataset.moduleScript = '1';
                    script.async = false;
                    script.onload = resolve;
                    script.onerror = resolve;
                    document.body.appendChild(script);
                });
            }
        },

        updateChrome({ pageTitle, activeRoute, cicloNombre }) {
            const titleEl = document.getElementById('navbarPageTitle');
            const cleanTitle = pageTitle || 'Panel Principal';
            if (titleEl) {
                titleEl.textContent = cleanTitle;
            }
            document.title = `${cleanTitle} | Control Escolar`;

            const cicloEl = document.getElementById('navbarCicloNombre');
            if (cicloEl) {
                cicloEl.textContent = `Ciclo: ${cicloNombre || 'Sin ciclo activo'}`;
            }

            document.querySelectorAll('#appSidebar .nav-link[data-route]').forEach((link) => {
                link.classList.toggle('active', link.getAttribute('data-route') === activeRoute);
            });
        },

        async navigate(targetUrl, pushState = true) {
            if (!this.mainContainer) {
                window.location.href = targetUrl;
                return;
            }

            const parsedUrl = new URL(targetUrl, window.location.origin);
            const route = parsedUrl.searchParams.get('route') || 'dashboard';

            if (this.abortController) {
                this.abortController.abort();
            }
            this.abortController = new AbortController();
            const token = ++this.navToken;

            this.mainContainer.style.transition = 'opacity 0.15s ease';
            this.mainContainer.style.opacity = '0.55';

            try {
                const response = await fetch(parsedUrl.toString(), {
                    method: 'GET',
                    credentials: 'same-origin',
                    cache: 'no-store',
                    signal: this.abortController.signal,
                    headers: {
                        'X-Requested-With': 'XMLHttpRequest',
                        'X-Partial-View': '1',
                        'Accept': 'application/json'
                    }
                });

                if (token !== this.navToken) return;

                if (response.status === 401) {
                    window.location.href = buildUrl('auth/login');
                    return;
                }

                const contentType = response.headers.get('content-type') || '';
                if (!contentType.includes('application/json')) {
                    window.location.href = parsedUrl.toString();
                    return;
                }

                const payload = await response.json();

                if (response.status === 403 || !payload.success || !payload.data || typeof payload.data.html !== 'string') {
                    await Notify.error(payload.message || 'No fue posible cargar el módulo.', 'Acceso restringido');
                    return;
                }

                this.cleanupCurrentView();
                this.mainContainer.innerHTML = payload.data.html;
                this.updateChrome({
                    pageTitle: payload.data.pageTitle,
                    activeRoute: payload.data.activeRoute || route,
                    cicloNombre: payload.data.cicloNombre
                });

                if (pushState) {
                    window.history.pushState({ route }, '', parsedUrl.toString());
                }

                window.scrollTo(0, 0);
                await this.loadModuleScripts(payload.data.scripts || []);
            } catch (err) {
                if (err && err.name === 'AbortError') return;
                window.location.href = parsedUrl.toString();
            } finally {
                if (token === this.navToken && this.mainContainer) {
                    this.mainContainer.style.opacity = '1';
                }
            }
        },

        init() {
            if (this.initialized) return;
            this.mainContainer = document.getElementById('appMainContent');
            if (!this.mainContainer) return;

            this.initialized = true;
            const initialUrl = new URL(window.location.href);
            const initialRoute = initialUrl.searchParams.get('route') || 'dashboard';
            window.history.replaceState({ route: initialRoute }, '', window.location.href);

            document.addEventListener('click', (e) => {
                if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) {
                    return;
                }

                const link = e.target.closest('a[href]');
                if (!link) return;
                if (link.hasAttribute('download')) return;

                const targetAttr = link.getAttribute('target');
                if (targetAttr && targetAttr !== '_self') return;

                if (!link.closest('#appSidebar') && !link.closest('#appMainContent')) {
                    return;
                }

                let url;
                try {
                    url = new URL(link.href, window.location.origin);
                } catch (_) {
                    return;
                }

                if (url.origin !== window.location.origin) return;

                const route = url.searchParams.get('route');
                if (!route || route === 'auth/login' || route === 'auth/logout' || route.startsWith('api/')) {
                    return;
                }

                e.preventDefault();
                this.navigate(url.toString(), true);
            });

            window.addEventListener('popstate', () => {
                this.navigate(window.location.href, false);
            });
        }
    };

    onViewReady(() => {
        AppRouter.init();

        const btnLogout = document.getElementById('btnLogout');
        if (btnLogout) {
            btnLogout.addEventListener('click', async () => {
                const confirmed = await Notify.confirm(
                    '¿Deseas cerrar tu sesión actual?',
                    'Cerrar sesión',
                    'Sí, salir'
                );
                if (!confirmed) return;

                try {
                    const res = await Api.post('api/auth/logout');
                    await Notify.success(res.message, 'Hasta pronto');
                    window.location.href = res.data.redirect;
                } catch (err) {
                    Notify.error(err.message);
                }
            });
        }
    });

    const DT_LANG_ES = {
        search: 'Buscar:',
        lengthMenu: 'Mostrar _MENU_ registros',
        info: 'Mostrando _START_ a _END_ de _TOTAL_ registros',
        infoEmpty: 'Mostrando 0 a 0 de 0 registros',
        infoFiltered: '(filtrado de _MAX_ registros totales)',
        zeroRecords: 'No se encontraron registros coincidentes',
        emptyTable: 'No hay datos disponibles en la tabla',
        paginate: {
            first: 'Primero',
            previous: 'Anterior',
            next: 'Siguiente',
            last: 'Último'
        }
    };

    const FormValidation = {
        PATTERNS: {
            letters: /^[A-Za-zÁÉÍÓÚÜÑáéíóúüñ]+(?:\s[A-Za-zÁÉÍÓÚÜÑáéíóúüñ]+)*$/,
            'letters-no-space': /^[A-Za-zÁÉÍÓÚÜÑáéíóúüñ]+$/,
            materia: /^[A-Za-zÁÉÍÓÚÜÑáéíóúüñ\s().-]+$/,
            int: /^\d+$/,
            decimal: /^\d+(?:\.\d{1,2})?$/,
            clave: /^[A-Z0-9-]{3,20}$/,
            curp: /^[A-Z][AEIOUX][A-Z]{2}\d{2}(0[1-9]|1[0-2])(0[1-9]|[12]\d|3[01])[HM](AS|BC|BS|CC|CL|CM|CS|CH|DF|DG|GT|GR|HG|JC|MC|MN|MS|NT|NL|OC|PL|QT|QR|SP|SL|SR|TC|TS|TL|VZ|YN|ZS|NE)[B-DF-HJ-NP-TV-Z]{3}[0-9A-Z]\d$/,
            ciclo: /^\d{4}-\d{4}$/,
            'text-letters': /[A-Za-zÁÉÍÓÚÜÑáéíóúüñ]{2,}/
        },

        sanitizeValue(type, raw) {
            let val = String(raw || '');
            switch (type) {
                case 'letters':
                    return val.replace(/[^A-Za-zÁÉÍÓÚÜÑáéíóúüñ\s]/g, '').replace(/\s{2,}/g, ' ');
                case 'letters-no-space':
                    return val.replace(/[^A-Za-zÁÉÍÓÚÜÑáéíóúüñ]/g, '').toUpperCase();
                case 'materia':
                    return val.replace(/[^A-Za-zÁÉÍÓÚÜÑáéíóúüñ\s().-]/g, '').replace(/\s{2,}/g, ' ');
                case 'int':
                    return val.replace(/\D/g, '');
                case 'decimal': {
                    let cleaned = val.replace(/[^0-9.]/g, '');
                    const parts = cleaned.split('.');
                    if (parts.length > 2) {
                        cleaned = `${parts[0]}.${parts.slice(1).join('')}`;
                    }
                    if (parts.length === 2 && parts[1].length > 2) {
                        cleaned = `${parts[0]}.${parts[1].slice(0, 2)}`;
                    }
                    return cleaned;
                }
                case 'clave':
                    return val.toUpperCase().replace(/[^A-Z0-9-]/g, '');
                case 'curp':
                    return val.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 18);
                case 'ciclo':
                    return val.replace(/[^0-9-]/g, '').slice(0, 9);
                default:
                    return val;
            }
        },

        getFieldLabel(el) {
            if (el.id) {
                const lbl = document.querySelector(`label[for="${el.id}"]`);
                if (lbl && lbl.textContent.trim()) {
                    return lbl.textContent.trim();
                }
            }
            return el.getAttribute('placeholder') || el.name || 'Este campo';
        },

        isVisible(el) {
            return !el.disabled && !el.closest('.d-none') && el.offsetParent !== null;
        },

        validateField(el) {
            if (!this.isVisible(el)) {
                el.classList.remove('is-invalid');
                return null;
            }

            const label = this.getFieldLabel(el);

            if (el.tagName === 'SELECT') {
                if (el.multiple) {
                    const minSel = Number(el.dataset.minSelect || (el.required ? 1 : 0));
                    if (el.selectedOptions.length < minSel) {
                        return `En "${label}" debes seleccionar al menos ${minSel} opción(es).`;
                    }
                } else if (el.required && !el.value) {
                    return `Debes seleccionar una opción en "${label}".`;
                }
                el.classList.remove('is-invalid');
                return null;
            }

            const raw = el.value.trim();
            if (el.required && raw === '') {
                return `El campo "${label}" es obligatorio.`;
            }
            if (raw === '') {
                el.classList.remove('is-invalid');
                return null;
            }

            const minLen = el.getAttribute('minlength');
            if (minLen && raw.length < Number(minLen)) {
                return `"${label}" debe tener al menos ${minLen} caracteres.`;
            }

            const vType = el.dataset.validate;
            if (vType === 'letters' && !this.PATTERNS.letters.test(raw)) {
                return `"${label}" debe contener únicamente letras.`;
            }
            if (vType === 'letters-no-space' && !this.PATTERNS['letters-no-space'].test(raw)) {
                return `"${label}" debe contener únicamente letras (sin números ni espacios).`;
            }
            if (vType === 'materia' && (!this.PATTERNS.materia.test(raw) || !this.PATTERNS['text-letters'].test(raw))) {
                return `"${label}" debe contener únicamente letras (sin números).`;
            }
            if (vType === 'text-letters' && !this.PATTERNS['text-letters'].test(raw)) {
                return `"${label}" debe incluir texto con letras válidas.`;
            }
            if (vType === 'clave' && !this.PATTERNS.clave.test(raw.toUpperCase())) {
                return `"${label}" debe tener de 3 a 20 caracteres alfanuméricos o guion.`;
            }
            if (vType === 'curp' && !this.PATTERNS.curp.test(raw.toUpperCase())) {
                return 'La CURP debe tener 18 caracteres y cumplir el formato oficial.';
            }
            if (vType === 'ciclo') {
                const m = raw.match(this.PATTERNS.ciclo);
                if (!m) {
                    return `"${label}" debe tener formato YYYY-YYYY (ej. 2026-2027).`;
                }
                const [y1, y2] = raw.split('-').map(Number);
                if (y2 <= y1) {
                    return `En "${label}", el año final debe ser mayor al año inicial.`;
                }
            }
            if (vType === 'int') {
                if (!this.PATTERNS.int.test(raw)) {
                    return `"${label}" debe contener únicamente números enteros.`;
                }
                const n = Number(raw);
                const min = el.getAttribute('min');
                const max = el.getAttribute('max');
                if (min !== null && n < Number(min)) return `"${label}" debe ser mayor o igual a ${min}.`;
                if (max !== null && n > Number(max)) return `"${label}" debe ser menor o igual a ${max}.`;
            }
            if (vType === 'decimal') {
                if (!this.PATTERNS.decimal.test(raw)) {
                    return `"${label}" debe ser un número válido (hasta 2 decimales).`;
                }
                const n = Number(raw);
                const min = el.getAttribute('min');
                const max = el.getAttribute('max');
                if (min !== null && n < Number(min)) return `"${label}" debe ser mayor o igual a ${min}.`;
                if (max !== null && n > Number(max)) return `"${label}" debe ser menor o igual a ${max}.`;
            }

            el.classList.remove('is-invalid');
            return null;
        },

        validateForm(form) {
            const fields = form.querySelectorAll('input, select, textarea');
            let firstInvalid = null;
            let firstMessage = null;

            fields.forEach((el) => {
                const err = this.validateField(el);
                if (err) {
                    el.classList.add('is-invalid');
                    if (!firstInvalid) {
                        firstInvalid = el;
                        firstMessage = err;
                    }
                }
            });

            if (firstInvalid) {
                firstInvalid.focus();
                Notify.warning(firstMessage, 'Validación de campos');
                return false;
            }
            return true;
        },

        init() {
            document.addEventListener('keydown', (e) => {
                const el = e.target;
                if (!el || !el.dataset || !el.dataset.validate) return;
                if (e.ctrlKey || e.metaKey || e.altKey) return;
                const allowedKeys = ['Backspace', 'Delete', 'Tab', 'Enter', 'ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Home', 'End'];
                if (allowedKeys.includes(e.key) || e.key.length !== 1) return;

                const type = el.dataset.validate;
                if (type === 'int' && !/^\d$/.test(e.key)) {
                    e.preventDefault();
                } else if (type === 'decimal' && !/^[\d.]$/.test(e.key)) {
                    e.preventDefault();
                } else if (type === 'letters' && !/^[A-Za-zÁÉÍÓÚÜÑáéíóúüñ\s]$/.test(e.key)) {
                    e.preventDefault();
                } else if (type === 'letters-no-space' && !/^[A-Za-zÁÉÍÓÚÜÑáéíóúüñ]$/.test(e.key)) {
                    e.preventDefault();
                } else if (type === 'materia' && !/^[A-Za-zÁÉÍÓÚÜÑáéíóúüñ\s().-]$/.test(e.key)) {
                    e.preventDefault();
                } else if (type === 'ciclo' && !/^[\d-]$/.test(e.key)) {
                    e.preventDefault();
                } else if (type === 'clave' && !/^[A-Za-z0-9-]$/.test(e.key)) {
                    e.preventDefault();
                }
            });

            document.addEventListener('input', (e) => {
                const el = e.target;
                if (!el) return;
                el.classList.remove('is-invalid');
                if (el.dataset && el.dataset.validate && el.dataset.validate !== 'text-letters') {
                    const sanitized = this.sanitizeValue(el.dataset.validate, el.value);
                    if (el.value !== sanitized) {
                        el.value = sanitized;
                    }
                }
            });

            document.addEventListener('change', (e) => {
                const el = e.target;
                if (el) el.classList.remove('is-invalid');
            });

            document.addEventListener('show.bs.modal', (e) => {
                const modalEl = e.target;
                if (!modalEl) return;
                modalEl.querySelectorAll('.is-invalid').forEach((el) => el.classList.remove('is-invalid'));
            });

            document.addEventListener('submit', (e) => {
                const form = e.target;
                if (!form || !form.hasAttribute('data-validate-form')) return;
                if (!this.validateForm(form)) {
                    e.preventDefault();
                    e.stopImmediatePropagation();
                }
            }, true);
        }
    };

    FormValidation.init();

    window.Api = Api;
    window.Notify = Notify;
    window.escapeHtml = escapeHtml;
    window.DT_LANG_ES = DT_LANG_ES;
    window.FormValidation = FormValidation;
    window.onViewReady = onViewReady;
    window.CicloActivo = CicloActivo;
    window.AppRouter = AppRouter;
})(window);
