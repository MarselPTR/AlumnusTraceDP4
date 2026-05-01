document.addEventListener('DOMContentLoaded', () => {
    const profileKey = 'selectedAlumniProfile';
    const loginFlag = sessionStorage.getItem('isLoggedIn');
    const rawProfile = window.name || sessionStorage.getItem(profileKey);

    if (loginFlag !== '1') {
        window.location.replace('index.html');
        return;
    }

    // Cursor FX — handled by js/cursor-fx.js

    const body = document.body;
    requestAnimationFrame(() => {
        body.classList.remove('page-transition-ready');
        body.classList.add('page-transition-in');
    });


    const profileData = (() => {
        try {
            return rawProfile ? JSON.parse(rawProfile) : null;
        } catch (error) {
            return null;
        }
    })();

    const safeText = (value) => {
        if (value === null || value === undefined) return 'Tidak ditampilkan';
        const text = String(value).trim();
        return text === '' || text === '-' ? 'Tidak ditampilkan' : text;
    };

    const setLink = (id, value) => {
        const el = document.getElementById(id);
        if (!el) return;
        const text = safeText(value);
        if (isValidLink(text)) {
            el.href = text;
            el.textContent = text;
        } else {
            el.removeAttribute('href');
            el.textContent = 'Tidak ditampilkan';
        }
    };

    const backToDashboard = () => {
        body.classList.add('page-transition-out');
        setTimeout(() => {
            window.location.href = 'index.html';
        }, 180);
    };

    const renderProfile = (data) => {
        if (!data) return;
        const name = safeGet(data, CONFIG.COLUMNS.NAME);
        const nim = safeGet(data, CONFIG.COLUMNS.NIM);
        const status = safeText(data._status);

        const setText = (id, value) => {
            const el = document.getElementById(id);
            if (el) el.textContent = safeText(value);
        };

        document.getElementById('modalNama').textContent = name;
        document.getElementById('modalNIM').textContent = 'NIM: ' + nim;
        document.getElementById('modalNamaMini').textContent = name;
        document.getElementById('modalNIMMini').textContent = nim;
        document.getElementById('profileStatusBadge').textContent = status;

        setText('m-tahun-masuk', safeGet(data, CONFIG.COLUMNS.ENTRY_YEAR));
        setText('m-tanggal-lulus', formatTanggalLulus(safeGet(data, CONFIG.COLUMNS.GRADUATION_DATE)));
        setText('m-fakultas', safeGet(data, CONFIG.COLUMNS.FACULTY));
        setText('m-prodi', safeGet(data, CONFIG.COLUMNS.PROGRAM));
        setText('m-tahun-masuk-copy', safeGet(data, CONFIG.COLUMNS.ENTRY_YEAR));
        setText('m-tanggal-lulus-copy', formatTanggalLulus(safeGet(data, CONFIG.COLUMNS.GRADUATION_DATE)));
        setText('m-fakultas-copy', safeGet(data, CONFIG.COLUMNS.FACULTY));
        setText('m-prodi-copy', safeGet(data, CONFIG.COLUMNS.PROGRAM));
        setText('m-prodi-mini', safeGet(data, CONFIG.COLUMNS.PROGRAM));
        setText('m-fakultas-mini', safeGet(data, CONFIG.COLUMNS.FACULTY));

        setText('m-hp', safeGet(data, CONFIG.COLUMNS.PHONE));
        setText('m-email', safeGet(data, CONFIG.COLUMNS.EMAIL));
        setText('m-alamat', safeGet(data, CONFIG.COLUMNS.WORK_ADDRESS));

        setText('m-tempat-present', safeGet(data, CONFIG.COLUMNS.CURRENT_WORKPLACE));
        setText('m-posisi-present', safeGet(data, CONFIG.COLUMNS.CURRENT_POSITION));
        setText('m-status-present', safeGet(data, CONFIG.COLUMNS.CURRENT_STATUS));
        setLink('m-sosmed-present', safeGet(data, CONFIG.COLUMNS.CURRENT_OFFICE_SOCIAL));

        setText('m-tempat-terakhir', safeGet(data, CONFIG.COLUMNS.LAST_WORKPLACE));
        setText('m-posisi-terakhir', safeGet(data, CONFIG.COLUMNS.LAST_POSITION));
        setText('m-status-terakhir', safeGet(data, CONFIG.COLUMNS.LAST_STATUS));
        setLink('m-sosmed-terakhir', safeGet(data, CONFIG.COLUMNS.LAST_OFFICE_SOCIAL));

        setLink('m-linkedin', safeGet(data, CONFIG.COLUMNS.LINKEDIN));
        setText('m-instagram', safeGet(data, CONFIG.COLUMNS.INSTAGRAM));
        setText('m-tiktok', safeGet(data, CONFIG.COLUMNS.TIKTOK));
        setText('m-facebook', safeGet(data, CONFIG.COLUMNS.FACEBOOK));
    };

    const currentData = profileData || null;
    window.name = '';
    if (!currentData) {
        document.getElementById('modalNama').textContent = 'Data profil tidak ditemukan';
        document.getElementById('modalNIM').textContent = 'Kembali ke dasbor untuk memilih alumni';
        document.getElementById('profileStatusBadge').textContent = 'Tidak tersedia';
    } else {
        renderProfile(currentData);
    }

    const openValidateModal = () => {
        const validateModal = document.getElementById('validateModal');
        const validateModalContent = document.getElementById('validateModalContent');
        const validatePasswordInput = document.getElementById('validatePasswordInput');
        const validateConfirmBtn = document.getElementById('validateConfirmBtn');
        const validateError = document.getElementById('validateError');
        if (!validateModal || !validateModalContent) return;
        validatePasswordInput.value = '';
        validateConfirmBtn.disabled = true;
        validateError?.classList.add('hidden');
        validateModal.classList.remove('hidden');
        void validateModalContent.offsetWidth;
        validateModalContent.classList.remove('scale-95', 'opacity-0');
        setTimeout(() => validatePasswordInput?.focus(), 80);
    };

    const closeValidateModal = () => {
        const validateModal = document.getElementById('validateModal');
        const validateModalContent = document.getElementById('validateModalContent');
        if (!validateModal || !validateModalContent) return;
        validateModalContent.classList.add('scale-95', 'opacity-0');
        setTimeout(() => validateModal.classList.add('hidden'), 180);
    };

    const validateBtn = document.getElementById('validateBtn');
    const validatePasswordInput = document.getElementById('validatePasswordInput');
    const validateConfirmBtn = document.getElementById('validateConfirmBtn');
    const validateCancelBtn = document.getElementById('validateCancelBtn');
    const validateError = document.getElementById('validateError');
    const validateModal = document.getElementById('validateModal');
    const validateModalContent = document.getElementById('validateModalContent');
    const closeModalBtnFooter = document.getElementById('closeModalBtnFooter');
    const backToDashboardBtn = document.getElementById('backToDashboardBtn');
    const logoutBtn = document.getElementById('logoutBtn');

    if (currentData) {
        const needsValidation = currentData._status === CONFIG.STATUS.NOT_VALIDATED || currentData._status === CONFIG.STATUS.PROCESSING;
        if (needsValidation) {
            validateBtn?.classList.remove('hidden');
        } else {
            validateBtn?.classList.add('hidden');
        }
    }

    validateBtn?.addEventListener('click', openValidateModal);
    validateCancelBtn?.addEventListener('click', closeValidateModal);
    closeModalBtnFooter?.addEventListener('click', backToDashboard);
    backToDashboardBtn?.addEventListener('click', backToDashboard);

    logoutBtn?.addEventListener('click', () => {
        sessionStorage.removeItem('isLoggedIn');
        sessionStorage.removeItem('shuffleSeed');
        sessionStorage.removeItem(profileKey);
        body.classList.add('page-transition-out');
        setTimeout(() => {
            window.location.href = 'index.html';
        }, 180);
    });

    validatePasswordInput?.addEventListener('input', () => {
        validateConfirmBtn.disabled = validatePasswordInput.value.trim() === '';
    });

    validatePasswordInput?.addEventListener('keydown', (event) => {
        if (event.key === 'Enter' && !validateConfirmBtn.disabled) {
            validateConfirmBtn.click();
        }
    });

    validateConfirmBtn?.addEventListener('click', async () => {
        const password = validatePasswordInput.value;
        const nim = String(currentData?.[CONFIG.COLUMNS.NIM] || '').trim();

        if (CONFIG.API.USE_BACKEND) {
            validateConfirmBtn.disabled = true;
            validateConfirmBtn.innerHTML = '<i class="fa-solid fa-circle-notch fa-spin mr-1"></i>Memproses validasi...';
            try {
                const res = await fetch(CONFIG.API.VALIDATE, {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ nim, password }),
                });
                const json = await res.json();

                if (!res.ok) {
                    validateError.textContent = json.error || 'Validasi tidak dapat dilakukan.';
                    validateError?.classList.remove('hidden');
                    validatePasswordInput.value = '';
                    validateConfirmBtn.disabled = false;
                    validateConfirmBtn.innerHTML = '<i class="fa-solid fa-check"></i>Setujui dan Validasi';
                    return;
                }

                if (currentData) {
                    currentData._status = CONFIG.STATUS.VALIDATED;
                }
                document.getElementById('profileStatusBadge').textContent = CONFIG.STATUS.VALIDATED;
                sessionStorage.setItem(profileKey, JSON.stringify(currentData));
            } catch (error) {
                validateError.textContent = 'Koneksi ke server gagal. Silakan coba kembali.';
                validateError?.classList.remove('hidden');
                validateConfirmBtn.disabled = false;
                validateConfirmBtn.innerHTML = '<i class="fa-solid fa-check"></i>Setujui dan Validasi';
                return;
            }

            validateConfirmBtn.innerHTML = '<i class="fa-solid fa-check"></i>Setujui dan Validasi';
            closeValidateModal();
            validateBtn?.classList.add('hidden');
            validateBtnPlaceholder?.classList.remove('hidden');
            return;
        }

        if (password !== 'password') {
            validateError?.classList.remove('hidden');
            validatePasswordInput.value = '';
            validatePasswordInput.focus();
            return;
        }

        if (currentData) {
            currentData._status = CONFIG.STATUS.VALIDATED;
            document.getElementById('profileStatusBadge').textContent = CONFIG.STATUS.VALIDATED;
            sessionStorage.setItem(profileKey, JSON.stringify(currentData));
        }
        closeValidateModal();
        validateBtn?.classList.add('hidden');
    });

    if (validateModal) {
        validateModal.addEventListener('click', (event) => {
            if (event.target === validateModal) closeValidateModal();
        });
    }

});

// BFCACHE FIX — Restore UI on browser back/forward
window.addEventListener('pageshow', (event) => {
    if (event.persisted) {
        const body = document.body;

        // Start hidden
        body.classList.remove('page-transition-in', 'page-transition-out');
        body.classList.add('page-transition-ready');
        void body.offsetWidth;

        // Animate in
        requestAnimationFrame(() => {
            body.classList.remove('page-transition-ready');
            body.classList.add('page-transition-in');
        });
    }
});