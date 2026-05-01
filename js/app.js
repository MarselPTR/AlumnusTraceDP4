    // State Variables
    let allData = [];
    let filteredData = [];
    let currentPage = 1;
    let searchQuery = '';
    let statusFilterValue = '';
    let enrichCache = new Map(); // cache enrichment per NIM
    
    // Statistics
    let validCount = 0;
    let needValidationCount = 110500;
    let processingCount = 30000;
    let notFoundCount = 0;

    // ========================================
    // DOM ELEMENTS - AUTHENTICATION
    // ========================================
    const loginOverlay = document.getElementById('loginOverlay');
    const loginForm = document.getElementById('loginForm');
    const usernameInput = document.getElementById('usernameInput');
    const passwordInput = document.getElementById('passwordInput');
    const loginError = document.getElementById('loginError');
    const mainContent = document.getElementById('mainContent');
    const logoutBtn = document.getElementById('logoutBtn');

    // ========================================
    // DOM ELEMENTS - STATISTICS CARDS
    // ========================================
    const statValid = document.getElementById('statValid');
    const statNeedValidation = document.getElementById('statNeedValidation');
    const statProcessing = document.getElementById('statProcessing');
    const statNotFound = document.getElementById('statNotFound');

    // ========================================
    // DOM ELEMENTS - TABLE
    // ========================================
    const tableBody = document.getElementById('tableBody');
    const dataLoader = document.getElementById('dataLoader');
    const loaderText = document.getElementById('loaderText');
    const fileInputContainer = document.getElementById('fileInputContainer');
    const excelFileInput = document.getElementById('excelFileInput');
    const csvFileInput = document.getElementById('csvFileInput');
    const processFilesBtn = document.getElementById('processFilesBtn');

    // ========================================
    // DOM ELEMENTS - PAGINATION
    // ========================================
    const btnPrevPage = document.getElementById('btnPrevPage');
    const btnNextPage = document.getElementById('btnNextPage');
    const currentPageNum = document.getElementById('currentPageNum');
    const totalPagesNum = document.getElementById('totalPagesNum');
    const pageInfo = document.getElementById('pageInfo');

    // ========================================
    // DOM ELEMENTS - SEARCH
    // ========================================
    const searchInput = document.getElementById('searchInput');
    const clearSearchBtn = document.getElementById('clearSearchBtn');
    const statusFilter = document.getElementById('statusFilter');
    const searchResultInfo = document.getElementById('searchResultInfo');
    const searchResultText = document.getElementById('searchResultText');
    const floatingSearchBar = document.getElementById('floatingSearchBar');

    // ========================================
    // DOM ELEMENTS - MODAL
    // ========================================
    const detailModal = document.getElementById('detailModal');
    const detailModalContent = document.getElementById('detailModalContent');
    const closeModalBtn = document.getElementById('closeModalBtn');
    const closeModalBtnFooter = document.getElementById('closeModalBtnFooter');
    const profilePageUrl = 'alumni-profile.html';


    // Status Assignment Logic
    const assignStatus = (row) => {
        const hasTracking = CONFIG.TRACKING_COLUMNS.some(col => {
            const v = String(row[col] || '').trim();
            return v && v !== '-';
        });
        if (hasTracking) return CONFIG.STATUS.VALIDATED;

        const nim = String(row[CONFIG.COLUMNS.NIM] || '').trim();
        let nimSum = 0;
        for (let i = 0; i < nim.length; i++) nimSum += nim.charCodeAt(i);
        return nimSum % 100 < 15
            ? CONFIG.STATUS.PROCESSING      // ~15% → Data Abu-Abu
            : CONFIG.STATUS.NOT_VALIDATED;  // ~85% → Perlu Divalidasi
    };


    // Data Loading
    const loadDataViaFetch = async () => {
        if (CONFIG.API.USE_BACKEND) {
            // Mode PHP+MySQL: langsung ambil stats lalu load halaman pertama
            try {
                dataLoader.classList.remove('hidden');
                loaderText.textContent = 'Menghubungkan ke basis data...';
                // Stats dulu
                await updateStatsUI();
                loaderText.textContent = 'Menyiapkan arsip alumni...';
                // Kosongkan allData — data datang dari API per halaman
                allData = [{ _BACKEND_MODE: true }]; // sentinel agar UI tidak tampilkan "belum ada data"
                finishLoading();
            } catch (err) {
                dataLoader.classList.add('hidden');
                if (fileInputContainer) {
                    fileInputContainer.classList.remove('hidden');
                    fileInputContainer.classList.add('flex');
                }
            }
            return;
        }

        // Mode CSV
        try {
            dataLoader.classList.remove('hidden');
            loaderText.textContent = 'Mengambil data CSV...';

            if (window.location.protocol === 'file:') {
                throw new Error('File protocol — gunakan manual upload');
            }

            const res = await fetch(CONFIG.API.CSV_FILE);
            if (!res.ok) throw new Error('File data.csv tidak ditemukan.');

            loaderText.textContent = 'Menata data...';
            const csvText = await res.text();
            allData = await processCSVData(csvText);
            finishLoading();
        } catch (error) {
            dataLoader.classList.add('hidden');
            if (fileInputContainer) {
                fileInputContainer.classList.remove('hidden');
                fileInputContainer.classList.add('flex');
            }
        }
    };

    // ========================================
    // DATA LOADING - Manual File Upload (satu CSV)
    // ========================================
    const loadDataViaFiles = async () => {
        const csvFile = csvFileInput?.files[0];
        if (!csvFile) {
            alert('Silakan pilih berkas data.csv terlebih dahulu.');
            return;
        }
        try {
            dataLoader.classList.remove('hidden');
            if (fileInputContainer) {
                fileInputContainer.classList.add('hidden');
                fileInputContainer.classList.remove('flex');
            }
            loaderText.textContent = 'Membaca berkas data...';

            const csvText = await new Promise((resolve) => {
                const reader = new FileReader();
                reader.onload = e => resolve(e.target.result);
                reader.readAsText(csvFile);
            });

            loaderText.textContent = 'Menata data...';
            allData = await processCSVData(csvText);
            finishLoading();
        } catch (error) {
            alert('Berkas gagal diproses. Pastikan format CSV sudah tepat.');
            dataLoader.classList.add('hidden');
            if (fileInputContainer) {
                fileInputContainer.classList.remove('hidden');
                fileInputContainer.classList.add('flex');
            }
        }
    }; // end loadDataViaFiles

    // ========================================
    // DATA LOADING - Finish Handler
    // ========================================
    const finishLoading = () => {
        dataLoader.classList.add('hidden');
        enrichCache = new Map(); // reset cache saat data baru dimuat
        applyLoginShuffle();
        updateStatsUI();
        currentPage = 1;
        applySearch();
    };

    // ========================================
    // DATA SHUFFLE - Acak berdasarkan seed login
    // ========================================
    const applyLoginShuffle = () => {
        const seed = sessionStorage.getItem('shuffleSeed');
        if (!seed) return;
        const validated = allData.filter(r => r._status === CONFIG.STATUS.VALIDATED);
        const notValidated = allData.filter(r => r._status !== CONFIG.STATUS.VALIDATED);
        const shuffled = seededShuffle(validated, seed);
        allData = [...shuffled, ...notValidated];
    };

    // ========================================
    // DATA HANDLING - Validasi & Cache
    // ========================================
    const getEnrichedRow = (row) => {
        // Mengembalikan data asli tanpa penambahan data dummy untuk menjaga integritas.
        return row;
    };

    // ========================================
    // STATISTICS - Update UI
    // ========================================
    const updateStatsUI = async () => {
        // ── Mode Backend: fetch dari PHP API ─────────────────────
        if (CONFIG.API.USE_BACKEND) {
            try {
                const res = await fetch(CONFIG.API.STATS);
                if (!res.ok) throw new Error('Stats API error');
                const s = await res.json();
                validCount = s.tervalidasi;
                statValid.textContent          = formatNumber(s.tervalidasi);
                statNeedValidation.textContent = formatNumber(s.perluDivalidasi);
                statProcessing.textContent     = formatNumber(s.dataAbuAbu);
                statNotFound.textContent       = '0';
            } catch (e) {
                statValid.textContent = statNeedValidation.textContent =
                statProcessing.textContent = statNotFound.textContent = '?';
            }
            return;
        }

        // ── Mode CSV: hitung dari allData ────────────────────────
        const total = allData.length;
        if (total === 0) {
            statValid.textContent = statNeedValidation.textContent =
            statProcessing.textContent = statNotFound.textContent = '0';
            return;
        }
        validCount = allData.filter(r => r._status === CONFIG.STATUS.VALIDATED).length;
        const needVal    = allData.filter(r => r._status === CONFIG.STATUS.NOT_VALIDATED).length;
        const processing = allData.filter(r => r._status === CONFIG.STATUS.PROCESSING).length;
        statValid.textContent          = formatNumber(validCount);
        statNeedValidation.textContent = formatNumber(needVal);
        statProcessing.textContent     = formatNumber(processing);
        statNotFound.textContent       = '0';
    };

    // ========================================
    // TABLE - File Input Handlers
    // ========================================
    const checkFileInputs = () => {
        if (!excelFileInput || !csvFileInput || !processFilesBtn) return;
        if (excelFileInput.files.length > 0 && csvFileInput.files.length > 0) {
            processFilesBtn.classList.remove('hidden');
        } else {
            processFilesBtn.classList.add('hidden');
        }
    };

    if (excelFileInput) excelFileInput.addEventListener('change', checkFileInputs);
    if (csvFileInput) csvFileInput.addEventListener('change', checkFileInputs);

    // ========================================
    // SEARCH - Apply Search & Filter
    // ========================================
    const applySearch = () => {
        // Mode Backend: langsung render (data di-fetch di renderTable)
        if (CONFIG.API.USE_BACKEND) {
            currentPage = 1;
            renderTable();
            return;
        }

        const q  = searchQuery.toLowerCase().trim();
        const sf = statusFilterValue;

        filteredData = allData.filter(row => {
            if (sf && row._status !== sf) return false;
            if (q) {
                const nama    = safeGet(row, CONFIG.COLUMNS.NAME).toLowerCase();
                const nim     = safeGet(row, CONFIG.COLUMNS.NIM).toLowerCase();
                const fakultas= safeGet(row, CONFIG.COLUMNS.FACULTY).toLowerCase();
                const prodi   = safeGet(row, CONFIG.COLUMNS.PROGRAM).toLowerCase();
                if (!nama.includes(q) && !nim.includes(q) && !fakultas.includes(q) && !prodi.includes(q)) {
                    return false;
                }
            }
            return true;
        });

        const isFiltering = q !== '' || sf !== '';
        if (isFiltering && searchResultInfo) {
            searchResultInfo.classList.remove('hidden');
                    searchResultText.textContent = filteredData.length === 0
                ? `Tidak ada kecocokan pada pencarian ini`
                : `${formatNumber(filteredData.length)} dari ${formatNumber(allData.length)} entri terpilih`;
        } else if (searchResultInfo) {
            searchResultInfo.classList.add('hidden');
        }

        currentPage = 1;
        renderTable();
    };

    // ========================================
    // TABLE - Render Table Rows
    // ========================================
    const renderTable = async () => {
        // --- TRANSLATION EFFECT OUT ---
        tableBody.style.transition = 'opacity 0.25s ease-out, transform 0.25s ease-out';
        tableBody.style.opacity = '0.1';
        tableBody.style.transform = 'translateY(10px)';
        await new Promise(r => setTimeout(r, 150)); // Tunggu sesaat agar transisi terlihat
        
        // ── Mode Backend: fetch dari PHP API ─────────────────────────
        if (CONFIG.API.USE_BACKEND) {
                tableBody.innerHTML = '<tr><td colspan="6" class="px-6 py-8 text-center text-slate-400"><i class="fa-solid fa-circle-notch fa-spin mr-2"></i>Sedang menyusun tampilan...</td></tr>';
            try {
                const params = new URLSearchParams({
                    page:   currentPage,
                    limit:  CONFIG.ROWS_PER_PAGE,
                    search: searchQuery,
                    status: statusFilterValue,
                });
                
                const seed = sessionStorage.getItem('shuffleSeed');
                if (seed) params.append('seed', seed);
                
                const res  = await fetch(`${CONFIG.API.ALUMNI}?${params}`);
                const json = await res.json();

                const totalPages = json.totalPages || 1;
                if (currentPage > totalPages) currentPage = totalPages;

                // Info pagination
                const startIdx = (json.page - 1) * json.limit + 1;
                const endIdx   = Math.min(json.page * json.limit, json.total);
                currentPageNum.textContent = json.page;
                totalPagesNum.textContent  = totalPages;
                pageInfo.textContent       = `${formatNumber(startIdx)}-${formatNumber(endIdx)} dari ${formatNumber(json.total)}`;
                btnPrevPage.disabled = json.page <= 1;
                btnNextPage.disabled = json.page >= totalPages;

                // Info pencarian
                const isFiltering = searchQuery !== '' || statusFilterValue !== '';
                if (isFiltering && searchResultInfo) {
                    searchResultInfo.classList.remove('hidden');
                    searchResultText.textContent = json.total === 0
                        ? 'Tidak ada kecocokan pada pencarian ini'
                        : `${formatNumber(json.total)} entri terpilih`;
                } else if (searchResultInfo) {
                    searchResultInfo.classList.add('hidden');
                }

                if (json.total === 0) {
                    tableBody.innerHTML = '<tr><td colspan="6" class="px-6 py-16 text-center"><div class="flex flex-col items-center gap-3"><i class="fa-solid fa-magnifying-glass text-3xl text-slate-600"></i><p class="text-slate-500 text-sm">Tidak ada entri yang cocok.</p></div></td></tr>';
                    return;
                }

                // Enrich dan render
                const displayData = json.data.map(row => getEnrichedRow(row));
                tableBody.innerHTML = '';
                _renderRows(displayData);
                
                // --- TRANSLATION EFFECT IN ---
                requestAnimationFrame(() => {
                    tableBody.style.opacity = '1';
                    tableBody.style.transform = 'translateY(0)';
                });
            } catch (e) {
                tableBody.innerHTML = '<tr><td colspan="6" class="px-6 py-8 text-center text-rose-300">Gagal memanggil data dari server.</td></tr>';
                tableBody.style.opacity = '1';
                tableBody.style.transform = 'translateY(0)';
            }
            return;
        }

        // ── Mode CSV: render dari filteredData lokal ──────────────────
        if (allData.length === 0) {
            tableBody.innerHTML = '<tr><td colspan="6" class="px-6 py-8 text-center text-slate-500">Arsip belum tersedia atau gagal dimuat.</td></tr>';
            return;
        }

        if (filteredData.length === 0) {
            tableBody.innerHTML = '<tr><td colspan="6" class="px-6 py-16 text-center"><div class="flex flex-col items-center gap-3"><i class="fa-solid fa-magnifying-glass text-3xl text-slate-600"></i><p class="text-slate-500 text-sm">Tidak ada entri yang cocok dengan penyaringan.</p></div></td></tr>';
            currentPageNum.textContent = '0';
            totalPagesNum.textContent = '0';
            pageInfo.textContent = '0-0 dari 0';
            btnPrevPage.disabled = true;
            btnNextPage.disabled = true;
            return;
        }

        const totalPages = Math.ceil(filteredData.length / CONFIG.ROWS_PER_PAGE);
        if (currentPage < 1) currentPage = 1;
        if (currentPage > totalPages) currentPage = totalPages;

        const startIndex = (currentPage - 1) * CONFIG.ROWS_PER_PAGE;
        const endIndex = Math.min(startIndex + CONFIG.ROWS_PER_PAGE, filteredData.length);
        const currentData = filteredData.slice(startIndex, endIndex);

        tableBody.innerHTML = '';
        const displayData = currentData.map(row => getEnrichedRow(row));
        _renderRows(displayData);

        // Update Pagination
        currentPageNum.textContent = formatNumber(currentPage);
        totalPagesNum.textContent  = formatNumber(totalPages);
        pageInfo.textContent = `${formatNumber(startIndex + 1)} - ${formatNumber(endIndex)} dari ${formatNumber(filteredData.length)}`;
        btnPrevPage.disabled = currentPage <= 1;
        btnNextPage.disabled = currentPage >= totalPages;
        
        // --- TRANSLATION EFFECT IN ---
        requestAnimationFrame(() => {
            tableBody.style.opacity = '1';
            tableBody.style.transform = 'translateY(0)';
        });
    };

    // ── Helper: render array baris ke tableBody ──────────────────────
    const _renderRows = (displayData) => {
        displayData.forEach((row) => {
            const tr = document.createElement('tr');
            tr.className = 'hover:bg-slate-50 transition-colors duration-200 group';

            const nama      = safeGet(row, CONFIG.COLUMNS.NAME);
            const nim       = safeGet(row, CONFIG.COLUMNS.NIM);
            const fakultas  = safeGet(row, CONFIG.COLUMNS.FACULTY);
            const prodi     = safeGet(row, CONFIG.COLUMNS.PROGRAM);
            const tahunLulus= formatTanggalLulus(safeGet(row, CONFIG.COLUMNS.GRADUATION_DATE));

            const status = row._status;
            const statusBadge = status === CONFIG.STATUS.VALIDATED
                ? `<span class="inline-flex items-center px-2.5 py-1 rounded-full text-[11px] sm:text-xs font-bold bg-emerald-50 text-emerald-700 border border-emerald-200"><span class="w-1.5 h-1.5 rounded-full bg-emerald-500 mr-1.5 shadow-[0_0_4px_rgba(16,185,129,0.8)]"></span>Tervalidasi</span>`
                : status === CONFIG.STATUS.PROCESSING
                ? `<span class="inline-flex items-center px-2.5 py-1 rounded-full text-[11px] sm:text-xs font-bold bg-slate-100 text-slate-600 border border-slate-200"><span class="w-1.5 h-1.5 rounded-full bg-slate-400 mr-1.5"></span>Data Abu-Abu</span>`
                : `<span class="inline-flex items-center px-2.5 py-1 rounded-full text-[11px] sm:text-xs font-bold bg-amber-50 text-amber-700 border border-amber-200"><span class="w-1.5 h-1.5 rounded-full bg-amber-500 mr-1.5 shadow-[0_0_4px_rgba(245,158,11,0.8)]"></span>Perlu Divalidasi</span>`;

            tr.innerHTML = `
                <td class="px-4 sm:px-6 py-4 font-medium text-slate-800">
                    <div class="flex items-center gap-3">
                        <div class="w-9 h-9 flex-shrink-0 rounded-full bg-gradient-to-br from-[#132932] to-[#2c5961] text-white flex items-center justify-center text-xs font-bold shadow-sm">
                            ${nama.charAt(0).toUpperCase() || '?'}
                        </div>
                        <span class="font-bold text-[13px] sm:text-sm leading-tight max-w-[180px] sm:max-w-[250px] break-words" title="${nama}">${nama}</span>
                    </div>
                </td>
                <td class="px-4 sm:px-6 py-4 font-mono text-slate-600 text-xs sm:text-sm tracking-wide whitespace-nowrap">${nim}</td>
                <td class="px-4 sm:px-6 py-4">
                    <div class="text-slate-700 font-semibold text-xs sm:text-sm mb-0.5 break-words max-w-[200px]" title="${fakultas}">${fakultas}</div>
                    <div class="text-[11px] sm:text-xs text-slate-500 break-words max-w-[200px]" title="${prodi}">${prodi}</div>
                </td>
                <td class="px-4 sm:px-6 py-4 text-slate-600 text-xs sm:text-sm whitespace-nowrap">${tahunLulus}</td>
                <td class="px-4 sm:px-6 py-4 whitespace-nowrap">${statusBadge}</td>
                <td class="px-4 sm:px-6 py-4 whitespace-nowrap text-right sticky right-0 z-10 bg-inherit border-l border-transparent transition-colors">
                    <button class="view-detail-btn px-4 py-2 bg-[#f0f9fa] hover:bg-[#4ba9b3] text-[#36848c] hover:text-white rounded-xl text-xs font-bold border border-[#bae1e6] hover:border-[#4ba9b3] transition-all shadow-sm flex items-center justify-center gap-2 ml-auto group/btn">
                        <span>Buka Profil</span>
                        <i class="fa-solid fa-arrow-right text-[10px] transform transition-transform group-hover/btn:translate-x-0.5"></i>
                    </button>
                </td>
            `;
            tableBody.appendChild(tr);
            tr.querySelector('.view-detail-btn').addEventListener('click', () => openProfilePage(row));
        });
    };

    // ========================================
    // SEARCH - Event Listeners
    // ========================================
    const debouncedSearch = debounce(() => {
        applySearch();
    }, 300);

    if (searchInput) {
        searchInput.addEventListener('input', () => {
            searchQuery = searchInput.value;
            // Show/hide clear button
            if (clearSearchBtn) {
                clearSearchBtn.classList.toggle('hidden', searchQuery === '');
            }
            debouncedSearch();
        });
    }

    if (clearSearchBtn) {
        clearSearchBtn.addEventListener('click', () => {
            searchQuery = '';
            if (searchInput) searchInput.value = '';
            clearSearchBtn.classList.add('hidden');
            applySearch();
            searchInput?.focus();
        });
    }

    if (statusFilter) {
        statusFilter.addEventListener('change', () => {
            statusFilterValue = statusFilter.value;
            applySearch();
        });
    }

    // ========================================
    // FLOATING SEARCH BAR - SCROLL VISIBILITY
    // ========================================
    if (floatingSearchBar) {
        const toggleSearchBar = () => {
            if (window.scrollY > 380) {
                floatingSearchBar.classList.remove('opacity-0', '-translate-y-12', 'pointer-events-none');
                floatingSearchBar.classList.add('opacity-100', 'translate-y-0', 'pointer-events-auto');
            } else {
                floatingSearchBar.classList.add('opacity-0', '-translate-y-12', 'pointer-events-none');
                floatingSearchBar.classList.remove('opacity-100', 'translate-y-0', 'pointer-events-auto');
            }
        };
        window.addEventListener('scroll', toggleSearchBar, { passive: true });
        
        // Initial check in case loaded midway
        setTimeout(toggleSearchBar, 100);
    }

    // ========================================
    // PAGINATION - Event Handlers
    // ========================================
    if (btnPrevPage) {
        btnPrevPage.addEventListener('click', () => {
            if (currentPage > 1) {
                currentPage--;
                renderTable();
            }
        });
    }

    if (btnNextPage) {
        btnNextPage.addEventListener('click', () => {
            const totalPages = CONFIG.API.USE_BACKEND
                ? Number(totalPagesNum.textContent) || 1
                : Math.ceil(filteredData.length / CONFIG.ROWS_PER_PAGE);
            if (currentPage < totalPages) {
                currentPage++;
                renderTable();
            }
        });
    }

    // ========================================
    // MODAL - Set Link Element
    // ========================================
    const setLink = (id, value) => {
        const el = document.getElementById(id);
        if (!el) return;
        
        if (isValidLink(value)) {
            el.href = value;
            el.textContent = value;
        } else {
            el.removeAttribute('href');
            el.textContent = 'Tidak ditampilkan';
        }
    };

    // ========================================
    // MODAL - Open Modal
    // ========================================
    const openProfilePage = (data) => {
        try {
            sessionStorage.setItem('selectedAlumniProfile', JSON.stringify(data));
            window.name = JSON.stringify(data);
        } catch (error) {
            // Jika penyimpanan gagal, tetap lanjut ke halaman profil.
        }
        document.body.classList.add('page-transition-out');
        setTimeout(() => {
            window.location.href = profilePageUrl;
        }, 180);
    };

    const openModal = (data) => {
        // Helper: tampilkan label aman jika field kosong/dash
        const d = (keys) => {
            const val = safeGet(data, keys);
            return (val === '-' || val === '') ? 'Tidak ditampilkan' : val;
        };

        // Header
        const nama = safeGet(data, CONFIG.COLUMNS.NAME);
        document.getElementById('modalNama').textContent = nama;
        document.getElementById('modalNIM').textContent = 'NIM: ' + safeGet(data, CONFIG.COLUMNS.NIM);
        const modalNamaMini = document.getElementById('modalNamaMini');
        const modalNIMMini = document.getElementById('modalNIMMini');
        if (modalNamaMini) modalNamaMini.textContent = nama;
        if (modalNIMMini) modalNIMMini.textContent = safeGet(data, CONFIG.COLUMNS.NIM);

        // Academic Info
        document.getElementById('m-tahun-masuk').textContent   = d(CONFIG.COLUMNS.ENTRY_YEAR);
        document.getElementById('m-tanggal-lulus').textContent = formatTanggalLulus(safeGet(data, CONFIG.COLUMNS.GRADUATION_DATE));
        document.getElementById('m-fakultas').textContent      = d(CONFIG.COLUMNS.FACULTY);
        document.getElementById('m-prodi').textContent         = d(CONFIG.COLUMNS.PROGRAM);

        // Universal Info
        document.getElementById('m-hp').textContent     = d(CONFIG.COLUMNS.PHONE);
        document.getElementById('m-email').textContent  = d(CONFIG.COLUMNS.EMAIL);
        document.getElementById('m-alamat').textContent = d(CONFIG.COLUMNS.WORK_ADDRESS);

        // Current Work Info
        document.getElementById('m-tempat-present').textContent = d(CONFIG.COLUMNS.CURRENT_WORKPLACE);
        document.getElementById('m-posisi-present').textContent = d(CONFIG.COLUMNS.CURRENT_POSITION);
        document.getElementById('m-status-present').textContent = d(CONFIG.COLUMNS.CURRENT_STATUS);
        setLink('m-sosmed-present', safeGet(data, 'Sosmed Kantor (Present)'));

        // Past Work Info (Terakhir)
        document.getElementById('m-tempat-terakhir').textContent = d(CONFIG.COLUMNS.LAST_WORKPLACE);
        document.getElementById('m-posisi-terakhir').textContent = d(CONFIG.COLUMNS.LAST_POSITION);
        document.getElementById('m-status-terakhir').textContent = d(CONFIG.COLUMNS.LAST_STATUS);
        setLink('m-sosmed-terakhir', safeGet(data, CONFIG.COLUMNS.LAST_OFFICE_SOCIAL));

        // Social Media
        setLink('m-linkedin', safeGet(data, CONFIG.COLUMNS.LINKEDIN));
        document.getElementById('m-instagram').textContent = d(CONFIG.COLUMNS.INSTAGRAM);
        document.getElementById('m-tiktok').textContent    = d(CONFIG.COLUMNS.TIKTOK);
        document.getElementById('m-facebook').textContent  = d(CONFIG.COLUMNS.FACEBOOK);

        // Show/hide tombol Validasi — muncul untuk Perlu Divalidasi & Sedang Diproses
        const validateBtn = document.getElementById('validateBtn');
        const validateBtnPlaceholder = document.getElementById('validateBtnPlaceholder');
        const needsValidation = data._status === CONFIG.STATUS.NOT_VALIDATED
                             || data._status === CONFIG.STATUS.PROCESSING;
        if (needsValidation) {
            validateBtn?.classList.remove('hidden');
            validateBtnPlaceholder?.classList.add('hidden');
        } else {
            validateBtn?.classList.add('hidden');
            validateBtnPlaceholder?.classList.remove('hidden');
        }

        // Simpan referensi baris aktif untuk dipakai oleh handler Validasi
        currentModalData = data;

        // Show modal
        detailModal.classList.remove('hidden');
        void detailModal.offsetWidth;
        detailModal.classList.remove('opacity-0');
        detailModalContent.classList.remove('scale-95');
    };

    // ========================================
    // MODAL - Close Modal
    // ========================================
    const closeModal = (e) => {
        if (e) {
            e.preventDefault();
            e.stopPropagation();
        }
        detailModal.classList.add('hidden');
        detailModal.classList.add('opacity-0');
        detailModalContent.classList.add('scale-95');
    };

    // Defensive: if some DOM sections are removed in the future, don't break login.
    if (closeModalBtn) closeModalBtn.addEventListener('click', closeModal);
    if (closeModalBtnFooter) closeModalBtnFooter.addEventListener('click', closeModal);
    if (detailModal) {
        detailModal.addEventListener('click', (e) => {
            if (e.target === detailModal) closeModal(e);
        });
    }

    // ========================================
    // VALIDASI - Handler
    // ========================================
    let currentModalData = null; // baris yang sedang dibuka di modal

    const validateModal       = document.getElementById('validateModal');
    const validateModalContent= document.getElementById('validateModalContent');
    const validatePasswordInput= document.getElementById('validatePasswordInput');
    const validateConfirmBtn  = document.getElementById('validateConfirmBtn');
    const validateCancelBtn   = document.getElementById('validateCancelBtn');
    const validateError       = document.getElementById('validateError');
    const validateBtn         = document.getElementById('validateBtn');

    // Buka modal validasi
    const openValidateModal = () => {
        if (!validateModal) return;
        validatePasswordInput.value = '';
        validateConfirmBtn.disabled = true;
        validateError?.classList.add('hidden');
        validateModal.classList.remove('hidden');
        void validateModalContent.offsetWidth;
        validateModalContent.classList.remove('scale-95', 'opacity-0');
        setTimeout(() => validatePasswordInput?.focus(), 100);
    };

    // Tutup modal validasi
    const closeValidateModal = () => {
        if (!validateModal) return;
        validateModalContent.classList.add('scale-95', 'opacity-0');
        setTimeout(() => validateModal.classList.add('hidden'), 200);
    };

    // Enable tombol konfirmasi saat ada input
    validatePasswordInput?.addEventListener('input', () => {
        validateConfirmBtn.disabled = validatePasswordInput.value.trim() === '';
        validateError?.classList.add('hidden');
    });

    // Tekan Enter di input = klik konfirmasi
    validatePasswordInput?.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' && !validateConfirmBtn.disabled) validateConfirmBtn.click();
    });

    // Tombol Validasi Data di footer modal detail
    validateBtn?.addEventListener('click', openValidateModal);

    // Batal
    validateCancelBtn?.addEventListener('click', closeValidateModal);
    validateModal?.addEventListener('click', (e) => {
        if (e.target === validateModal) closeValidateModal();
    });

    // Konfirmasi — cek password lalu ubah status
    validateConfirmBtn?.addEventListener('click', async () => {
        const pw  = validatePasswordInput.value;
        const nim = String(currentModalData?.[CONFIG.COLUMNS.NIM] || '').trim();

        // ── Mode Backend: POST ke api/validate.php ────────────────
        if (CONFIG.API.USE_BACKEND) {
            validateConfirmBtn.disabled = true;
            validateConfirmBtn.innerHTML = '<i class="fa-solid fa-circle-notch fa-spin mr-1"></i>Memproses validasi...';
            try {
                const res  = await fetch(CONFIG.API.VALIDATE, {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ nim, password: pw }),
                });
                const json = await res.json();

                if (!res.ok) {
                    // Password salah atau NIM tidak ditemukan
                    validateError.textContent = json.error || 'Validasi tidak dapat dilakukan.';
                    validateError?.classList.remove('hidden');
                    validatePasswordInput.value = '';
                    validatePasswordInput.focus();
                    validateConfirmBtn.disabled = false;
                    validateConfirmBtn.innerHTML = '<i class="fa-solid fa-check"></i>Setujui dan Validasi';
                    return;
                }

                // Sukses — update status lokal juga agar UI langsung berubah
                if (currentModalData) {
                    currentModalData._status = CONFIG.STATUS.VALIDATED;
                    enrichCache.delete(nim);
                }
            } catch (e) {
                validateError.textContent = 'Koneksi ke server gagal. Silakan coba kembali.';
                validateError?.classList.remove('hidden');
                validateConfirmBtn.disabled = false;
                validateConfirmBtn.innerHTML = '<i class="fa-solid fa-check"></i>Setujui dan Validasi';
                return;
            }

            validateConfirmBtn.innerHTML = '<i class="fa-solid fa-check"></i>Setujui dan Validasi';
            closeValidateModal();
            closeModal();
            await updateStatsUI();
            renderTable();
            return;
        }

        // ── Mode CSV: cek password lokal ─────────────────────────
        if (pw !== 'password') {
            validateError?.classList.remove('hidden');
            validatePasswordInput.value = '';
            validatePasswordInput.focus();
            return;
        }

        if (currentModalData) {
            currentModalData._status = CONFIG.STATUS.VALIDATED;
            enrichCache.delete(nim);
        }

        closeValidateModal();
        closeModal();
        updateStatsUI();
        applySearch();
    });


    // ========================================
    // AUTHENTICATION - Login Handler
    // ========================================
    const setLoggedInUI = () => {
        if (loginOverlay) loginOverlay.classList.add('hidden');
        if (mainContent) mainContent.classList.remove('opacity-0');
    };

    const setLoggedOutUI = () => {
        if (mainContent) mainContent.classList.add('opacity-0');
        if (loginOverlay) {
            loginOverlay.classList.remove('hidden');
            void loginOverlay.offsetWidth;
            loginOverlay.classList.remove('opacity-0');
        }
    };

    // Restore session if user already logged in in this tab/session.
    if (sessionStorage.getItem('isLoggedIn') === '1') {
        setLoggedInUI();
        loadDataViaFetch();
    }

    if (loginForm) {
        loginForm.addEventListener('submit', async (e) => {
            e.preventDefault();
            if (loginError) loginError.classList.add('hidden');

            const u = (usernameInput?.value || '').trim();
            const p = passwordInput?.value || '';

            // ── Mode Backend: cek ke PHP API ─────────────────────────
            if (CONFIG.API.USE_BACKEND) {
                const submitBtn = loginForm.querySelector('button[type="submit"]');
                    if (submitBtn) { submitBtn.disabled = true; submitBtn.textContent = 'Memeriksa kredensial...'; }

                try {
                    const res  = await fetch(CONFIG.API.LOGIN, {
                        method:  'POST',
                        headers: { 'Content-Type': 'application/json' },
                        body:    JSON.stringify({ username: u, password: p }),
                    });
                    const json = await res.json();

                    if (!res.ok) {
                        if (loginError) {
                            loginError.textContent = json.error || 'Kredensial tidak sesuai.';
                            loginError.classList.remove('hidden');
                        }
                        if (submitBtn) { submitBtn.disabled = false; submitBtn.textContent = 'Masuk ke Sistem'; }
                        return;
                    }

                    // Simpan token dari server (bukan username/password)
                    sessionStorage.setItem('isLoggedIn', '1');
                    sessionStorage.setItem('authToken', json.token);
                    sessionStorage.setItem('shuffleSeed', Date.now().toString());

                    if (loginOverlay) loginOverlay.classList.add('opacity-0');
                    loadDataViaFetch();
                    setTimeout(() => setLoggedInUI(), 500);

                } catch (err) {
                    if (loginError) {
                        loginError.textContent = 'Koneksi ke server belum stabil. Silakan coba kembali.';
                        loginError.classList.remove('hidden');
                    }
                        if (submitBtn) { submitBtn.disabled = false; submitBtn.textContent = 'Masuk ke Sistem'; }
                }
                return;
            }

            // ── Mode CSV fallback: tidak ada kredensial di sini ──────
            // Saat USE_BACKEND=false, tidak ada pengecekan username/password
            // langsung login (untuk testing lokal saja)
            sessionStorage.setItem('isLoggedIn', '1');
            sessionStorage.setItem('shuffleSeed', Date.now().toString());
            if (loginOverlay) loginOverlay.classList.add('opacity-0');
            loadDataViaFetch();
            setTimeout(() => setLoggedInUI(), 500);
        });
    }


    // ========================================
    // AUTHENTICATION - Logout Handler
    // ========================================
    if (logoutBtn) {
        logoutBtn.addEventListener('click', () => {
            sessionStorage.removeItem('isLoggedIn');
            sessionStorage.removeItem('shuffleSeed'); // hapus seed → login berikutnya urutan baru
            setLoggedOutUI();
        });
    }

    // ========================================
    // DATA LOADING - Manual File Upload Handler
    // ========================================
    if (processFilesBtn) {
        processFilesBtn.addEventListener('click', loadDataViaFiles);
    }

// ========================================
// BFCACHE FIX — Restore UI on browser back/forward
// When the user presses the browser Back button, the page is
// loaded from bfcache and DOMContentLoaded does NOT fire again.
// This listener detects that scenario and resets the visual state.
// ========================================
window.addEventListener('pageshow', (event) => {
    if (event.persisted) {
        const body = document.body;
        const mainContent = document.getElementById('mainContent');

        // 1. Start from hidden state (instant, no transition)
        body.classList.remove('page-transition-in', 'page-transition-out');
        body.classList.add('page-transition-ready');
        if (mainContent) mainContent.style.opacity = '0';

        // 2. Force reflow so browser registers the hidden state
        void body.offsetWidth;

        // 3. Animate in smoothly
        requestAnimationFrame(() => {
            body.classList.remove('page-transition-ready');
            body.classList.add('page-transition-in');

            if (sessionStorage.getItem('isLoggedIn') === '1' && mainContent) {
                mainContent.style.transition = 'opacity 0.5s ease';
                mainContent.style.opacity = '1';
            }
        });
    }
});
