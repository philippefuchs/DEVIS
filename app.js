// ===========================
// APPLICATION STATE
// ===========================

const app = {
    currentView: 'dashboard',
    currentStep: 1,
    totalSteps: 6,

    // Sample data
    quotes: [],
    packagingSettings: [],
    transportSettings: [],
    personnelSettings: {},

    artworks: [],
    museums: [], // Store API data

    // Initialize application
    init() {
        this.loadQuotes();
        this.loadPackagingSettings();
        this.loadTransportSettings();
        this.loadMuseums(); // New API call
        this.renderQuotesList();
        this.setupEventListeners();
        this.setupAutosave();
        this.setupDateValidation();
        this.checkRFPImport();
    },

    // ===========================
    // EXTERNAL API INTEGRATION
    // ===========================

    async loadMuseums() {
        // Try to load from local storage first
        const cached = localStorage.getItem('grospiron_museums_cache');
        if (cached) {
            const cacheData = JSON.parse(cached);
            // Cache valid for 24h
            if (Date.now() - cacheData.timestamp < 24 * 60 * 60 * 1000) {
                this.museums = cacheData.data;
                this.populateMuseumSelects();
                return;
            }
        }

        try {
            // French Ministry of Culture API
            // Dataset: Museofile (liste des musées de France)
            // V2.1 API
            const response = await fetch('https://data.culture.gouv.fr/api/explore/v2.1/catalog/datasets/musees-de-france-base-museofile/records?limit=100&order_by=nom_officiel');

            if (!response.ok) throw new Error('API Error');

            const data = await response.json();

            if (data.results) {
                this.museums = data.results.map(record => ({
                    name: record.nom_officiel,
                    city: record.ville,
                    region: record.region
                })).sort((a, b) => (a.name || '').localeCompare(b.name || ''));

                // Save to cache
                localStorage.setItem('grospiron_museums_cache', JSON.stringify({
                    timestamp: Date.now(),
                    data: this.museums
                }));

                this.populateMuseumSelects();
            }
        } catch (error) {
            console.error('Failed to load museums:', error);
            // Fallback if API fails
            const select = document.getElementById('musee-preteur');
            if (select) {
                select.innerHTML = '<option value="">Erreur chargement (Saisie manuelle)</option>';
                select.add(new Option('➕ Autre (Saisie manuelle)', 'custom'));
            }
        }
    },

    async searchJoconde() {
        const query = document.getElementById('joconde-search').value;
        const resultsContainer = document.getElementById('joconde-results');
        if (!query || !resultsContainer) return;

        resultsContainer.style.display = 'block';
        resultsContainer.innerHTML = '<div style="padding: 0.5rem; color: var(--text-tertiary);">Recherche en cours...</div>';

        try {
            // Using Base Joconde Schema
            // search(titre, "query") OR search(auteur, "query")
            const url = `https://data.culture.gouv.fr/api/explore/v2.1/catalog/datasets/base-joconde-extrait/records?limit=10&where=search(titre, "${query}") or search(auteur, "${query}")`;

            const response = await fetch(url);
            const data = await response.json();

            if (data.results && data.results.length > 0) {
                resultsContainer.innerHTML = data.results.map((record, index) => {
                    const title = record.titre || 'Sans titre';
                    const artist = record.auteur || 'Inconnu';
                    const dims = record.dimensions || 'Dimensions inconnues';
                    // Store record in data attribute roughly or use index to retrieve from memory
                    return `
                        <div class="result-item" onclick="app.fillArtworkFromJoconde(${index})" 
                             style="padding: 0.5rem; border-bottom: 1px solid var(--border-color); cursor: pointer; transition: background 0.2s;">
                            <div style="font-weight: 500;">${title}</div>
                            <div style="font-size: 0.875rem; color: var(--text-secondary);">${artist}</div>
                            <div style="font-size: 0.75rem; color: var(--text-tertiary);">${dims}</div>
                        </div>
                    `;
                }).join('');

                // Add hover effect via style injection or inline
                // Store results temporarily
                this.currentJocondeResults = data.results;

            } else {
                resultsContainer.innerHTML = '<div style="padding: 0.5rem;">Aucun résultat trouvé.</div>';
            }
        } catch (error) {
            console.error('Joconde API Error:', error);
            resultsContainer.innerHTML = '<div style="padding: 0.5rem; color: var(--error-color);">Erreur de connexion à la base Joconde.</div>';
        }
    },

    fillArtworkFromJoconde(index) {
        if (!this.currentJocondeResults || !this.currentJocondeResults[index]) return;

        const record = this.currentJocondeResults[index];

        // Fill Text Fields
        document.getElementById('modal-artwork-title').value = record.titre || '';
        document.getElementById('modal-artwork-artist').value = record.auteur || '';

        // Parse Dimensions
        // Format often: "H. 10 ; L. 20 ; P. 5" or "10 x 20 x 5"
        if (record.dimensions) {
            const dims = record.dimensions.toLowerCase();

            // Try explicit H/L/P parsing
            const hMatch = dims.match(/h\.\s*([\d\.,]+)/);
            const lMatch = dims.match(/l\.\s*([\d\.,]+)/);
            const pMatch = dims.match(/p\.\s*([\d\.,]+)/); // Profondeur usually P. or Pr.

            if (hMatch) document.getElementById('modal-artwork-h').value = parseFloat(hMatch[1].replace(',', '.'));
            if (lMatch) document.getElementById('modal-artwork-w').value = parseFloat(lMatch[1].replace(',', '.')); // Width = Largeur
            if (pMatch) document.getElementById('modal-artwork-d').value = parseFloat(pMatch[1].replace(',', '.'));
        }

        // Hide results
        document.getElementById('joconde-results').style.display = 'none';
        this.showNotification('✅ Données importées depuis Joconde !', 'success');
    },

    populateMuseumSelects() {
        const selects = ['musee-preteur', 'musee-emprunteur'];

        selects.forEach(id => {
            const select = document.getElementById(id);
            if (!select) return;

            // Clear and add default
            select.innerHTML = '<option value="">Sélectionner un musée...</option>';
            select.add(new Option('➕ Autre (Saisie manuelle)', 'custom'));

            this.museums.forEach(m => {
                const option = new Option(`${m.name} (${m.city})`, m.name);
                select.add(option);
            });
        });
    },

    toggleCustomMuseum(type) {
        const select = document.getElementById(`musee-${type}`);
        const input = document.getElementById(`custom-musee-${type}`);

        if (select && input) {
            if (select.value === 'custom') {
                input.style.display = 'block';
                input.focus();
            } else {
                input.style.display = 'none';
                input.value = ''; // Clear if switching back
            }
        }
    },

    // Check for RFP import
    checkRFPImport() {
        const urlParams = new URLSearchParams(window.location.search);
        const fromRFP = urlParams.get('from') === 'rfp';
        const action = urlParams.get('action');

        if (fromRFP && action === 'create') {
            const rfpData = localStorage.getItem('rfp_quote_data');
            if (rfpData) {
                try {
                    const data = JSON.parse(rfpData);
                    this.importRFPData(data);
                    localStorage.removeItem('rfp_quote_data');
                } catch (error) {
                    console.error('Error importing RFP data:', error);
                }
            }
        }
    },

    // Import RFP data into quote form
    importRFPData(data) {
        this.showNotification('✅ Données de l\'appel d\'offres importées !', 'success');
        this.showView('create-project');

        setTimeout(() => {
            // 1. Smart Museum Matching & Origin/Destination
            if (data.origin) this.setMuseumField('preteur', data.origin);
            if (data.destination) this.setMuseumField('emprunteur', data.destination);

            // 2. Auto-fill Client (Default to Origin Museum Name if available)
            if (data.origin) {
                const clientInput = document.getElementById('client-name');
                if (clientInput) clientInput.value = data.origin;
            }

            // 3. Set Dates
            if (data.departureDate) {
                const dateInput = document.getElementById('date-depart');
                if (dateInput) dateInput.value = data.departureDate;
            }
            // Try to infer return date (e.g. +3 months) or installation date if available
            // For now, let's just leave others blank to avoid guessing wrong

            // 4. Import artworks
            if (data.artworks) {
                this.artworks = data.artworks;
                this.renderArtworksList();
                this.showNotification(`📦 ${data.artworks.length} œuvre(s) importée(s) depuis ${data.rfpId}`, 'info');
            }

            // 5. Trigger updates (Constraint pre-filling would go here if we had the logic mapped)
            // Ideally we would set app.rfpRequirements = data.requirements and use it in renderStep5

        }, 500);
    },

    setMuseumField(type, name) {
        const select = document.getElementById(`musee-${type}`);
        if (!select) return;

        // Try to find exact match in options
        let matchFound = false;
        for (let i = 0; i < select.options.length; i++) {
            if (select.options[i].text.toLowerCase().includes(name.toLowerCase())) {
                select.selectedIndex = i;
                matchFound = true;
                break;
            }
        }

        // If no match, use Custom Mode
        if (!matchFound) {
            select.value = 'custom';
            this.toggleCustomMuseum(type); // Show input
            const input = document.getElementById(`custom-musee-${type}`);
            if (input) input.value = name;
        }
    },

    createNewQuote() {
        // Reset State
        this.currentStep = 1;
        this.artworks = [];
        this.currentTransport = null;
        this.currentTransportOverrides = null;

        // generated ID
        const year = new Date().getFullYear();
        const id = Math.floor(Math.random() * 10000).toString().padStart(4, '0');

        // Reset Inputs
        const formInputs = document.querySelectorAll('#create-project-view input, #create-project-view select');
        formInputs.forEach(input => {
            if (input.type === 'radio' && input.checked) return; // Keep radio defaults
            if (input.readOnly) return; // Keep readonly
            input.value = '';
        });

        // Set New ID
        const idInput = document.querySelector('#create-project-view input[readonly]');
        if (idInput) idInput.value = `DEVIS-${year}-${id}`;

        this.updateSteps();
        this.renderArtworksList();
        this.showView('create-project');
    },

    // ===========================
    // VIEW MANAGEMENT
    // ===========================

    showView(viewName) {
        // Hide all views
        document.querySelectorAll('.view').forEach(view => {
            view.classList.remove('active');
        });

        // Show selected view
        const view = document.getElementById(`${viewName}-view`);
        if (view) {
            view.classList.add('active');
            this.currentView = viewName;
        }

        // Update nav links
        document.querySelectorAll('.nav-link').forEach(link => {
            link.classList.remove('active');
            if (link.id === `nav-${viewName}`) {
                link.classList.add('active');
            }
        });

        // Specific initialization
        if (viewName === 'settings') {
            this.renderSettings();
            this.renderVehicleSettings(); // New
            this.renderPersonnelSettings(); // New
        }
    },

    // ===========================
    // STEP NAVIGATION
    // ===========================

    nextStep() {
        if (this.validateCurrentStep()) {
            if (this.currentStep < this.totalSteps) {
                this.currentStep++;
                this.updateSteps();
            }
        }
    },

    prevStep() {
        if (this.currentStep > 1) {
            this.currentStep--;
            this.updateSteps();
        }
    },

    updateSteps() {
        // Update progress indicators
        document.querySelectorAll('.step').forEach((step, index) => {
            const stepNumber = index + 1;
            step.classList.remove('active', 'completed');

            if (stepNumber === this.currentStep) {
                step.classList.add('active');
            } else if (stepNumber < this.currentStep) {
                step.classList.add('completed');
            }
        });

        // Update form steps
        document.querySelectorAll('.form-step').forEach((step, index) => {
            step.classList.remove('active');
            if (index + 1 === this.currentStep) {
                step.classList.add('active');
                // Trigger dynamic rendering for specific steps
                if (this.currentStep === 3) this.renderStep3();
                if (this.currentStep === 4) this.renderStep4();
                if (this.currentStep === 5) this.renderStep5();
                if (this.currentStep === 6) this.renderStep6();
            }
        });
    },

    validateCurrentStep() {
        // Basic validation for current step
        const currentFormStep = document.querySelector(`.form-step[data-step="${this.currentStep}"]`);
        if (!currentFormStep) return true;

        const requiredInputs = currentFormStep.querySelectorAll('[required]');
        let isValid = true;

        requiredInputs.forEach(input => {
            if (!input.value) {
                input.style.borderColor = 'var(--error-color)';
                isValid = false;
            } else {
                input.style.borderColor = '';
            }
        });

        if (!isValid) {
            this.showNotification('Veuillez remplir tous les champs obligatoires', 'error');
        }

        return isValid;
    },

    // ===========================
    // QUOTES LIST
    // ===========================

    renderQuotesList() {
        const tbody = document.getElementById('quotes-list');
        if (!tbody) return;

        tbody.innerHTML = this.quotes.map(quote => `
            <tr>
                <td><strong>${quote.id}</strong></td>
                <td>${quote.client}</td>
                <td><strong>${this.formatCurrency(quote.amount)}</strong></td>
                <td>${this.getStatusBadge(quote.status)}</td>
                <td>${this.formatDate(quote.date)}</td>
                <td>
                    <div style="display: flex; gap: 0.5rem;">
                        <button class="btn btn-ghost" style="padding: 0.375rem 0.75rem;" onclick="app.viewQuote('${quote.id}')">
                            <svg width="16" height="16" viewBox="0 0 16 16" fill="none">
                                <path d="M1 8C1 8 3.5 3 8 3C12.5 3 15 8 15 8C15 8 12.5 13 8 13C3.5 13 1 8 1 8Z" stroke="currentColor" stroke-width="1.5"/>
                                <circle cx="8" cy="8" r="2" stroke="currentColor" stroke-width="1.5"/>
                            </svg>
                        </button>
                        <button class="btn btn-ghost" style="padding: 0.375rem 0.75rem;" onclick="app.editQuote('${quote.id}')">
                            <svg width="16" height="16" viewBox="0 0 16 16" fill="none">
                                <path d="M11.5 1.5L14.5 4.5L5 14H2V11L11.5 1.5Z" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/>
                            </svg>
                        </button>
                    </div>
                </td>
            </tr>
        `).join('');
    },

    getStatusBadge(status) {
        const badges = {
            pending: '<span class="status-badge pending">⏳ En attente</span>',
            validated: '<span class="status-badge validated">✅ Validé</span>',
            draft: '<span class="status-badge draft">✏️ Brouillon</span>'
        };
        return badges[status] || status;
    },

    // ===========================
    // ARTWORKS MANAGEMENT
    // ===========================

    addArtwork() {
        const artwork = {
            id: Date.now(),
            title: '',
            artist: '',
            dimensions: { h: 0, w: 0, d: 0 },
            weight: 0,
            value: 0,
            fragile: false,
            cites: false
        };

        this.artworks.push(artwork);
        this.renderArtworksList();
        this.showArtworkModal(artwork.id);
    },

    renderArtworksList() {
        const container = document.getElementById('artworks-list');
        if (!container) return;

        if (this.artworks.length === 0) {
            container.innerHTML = `
                <div style="text-align: center; padding: 3rem; color: var(--text-tertiary);">
                    <svg width="64" height="64" viewBox="0 0 64 64" fill="none" style="margin: 0 auto 1rem;">
                        <rect x="8" y="8" width="48" height="48" rx="4" stroke="currentColor" stroke-width="2"/>
                        <path d="M32 24V40M24 32H40" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>
                    </svg>
                    <p style="font-size: 1.125rem; margin-bottom: 0.5rem;">Aucune œuvre ajoutée</p>
                    <p style="font-size: 0.875rem;">Cliquez sur "Ajouter œuvre" pour commencer</p>
                </div>
            `;
            return;
        }

        container.innerHTML = this.artworks.map(artwork => `
            <div class="artwork-item">
                <div class="artwork-thumbnail">
                    <svg width="40" height="40" viewBox="0 0 40 40" fill="none">
                        <rect x="4" y="4" width="32" height="32" rx="2" stroke="currentColor" stroke-width="2"/>
                        <path d="M4 28L12 20L20 28L28 20L36 28" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>
                    </svg>
                </div>
                <div class="artwork-content">
                    <div class="artwork-title">${artwork.title || 'Sans titre'} - ${artwork.artist || 'Artiste inconnu'}</div>
                    <div class="artwork-details">
                        ${artwork.dimensions.h} × ${artwork.dimensions.w} × ${artwork.dimensions.d} cm | 
                        ${artwork.weight} kg | 
                        Valeur: ${this.formatCurrency(artwork.value)}
                    </div>
                    <div class="artwork-tags">
                        ${artwork.fragile ? '<span class="artwork-tag warning">⚠️ Fragile</span>' : ''}
                        ${artwork.cites ? '<span class="artwork-tag warning">🌍 CITES</span>' : ''}
                    </div>
                </div>
                <div class="artwork-actions">
                    <button class="btn btn-ghost" onclick="app.editArtwork(${artwork.id})">
                        <svg width="16" height="16" viewBox="0 0 16 16" fill="none">
                            <path d="M11.5 1.5L14.5 4.5L5 14H2V11L11.5 1.5Z" stroke="currentColor" stroke-width="1.5"/>
                        </svg>
                    </button>
                    <button class="btn btn-ghost" onclick="app.deleteArtwork(${artwork.id})">
                        <svg width="16" height="16" viewBox="0 0 16 16" fill="none">
                            <path d="M2 4H14M6 4V2H10V4M3 4V14H13V4" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/>
                        </svg>
                    </button>
                </div>
            </div>
        `).join('');
    },

    showArtworkModal(artworkId = null) {
        const modal = document.getElementById('artwork-modal');
        const form = document.getElementById('artwork-form');
        if (!modal || !form) return;

        // Reset form or fill with existing data
        if (artworkId) {
            const artwork = this.artworks.find(a => a.id === artworkId);
            if (artwork) {
                document.getElementById('modal-artwork-id').value = artwork.id;
                document.getElementById('modal-artwork-title').value = artwork.title || '';
                document.getElementById('modal-artwork-artist').value = artwork.artist || '';
                document.getElementById('modal-artwork-h').value = artwork.dimensions?.h || '';
                document.getElementById('modal-artwork-w').value = artwork.dimensions?.w || '';
                document.getElementById('modal-artwork-d').value = artwork.dimensions?.d || 0;
                document.getElementById('modal-artwork-weight').value = artwork.weight || 0;
                document.getElementById('modal-artwork-value').value = artwork.value || 0;
                document.getElementById('modal-artwork-fragile').checked = artwork.fragile || false;
                document.getElementById('modal-artwork-cites').checked = artwork.cites || false;
            }
        } else {
            form.reset();
            document.getElementById('modal-artwork-id').value = '';
        }

        modal.classList.add('active');
    },

    closeArtworkModal() {
        const modal = document.getElementById('artwork-modal');
        if (modal) modal.classList.remove('active');
    },

    saveArtwork() {
        const id = document.getElementById('modal-artwork-id').value;
        const title = document.getElementById('modal-artwork-title').value;
        const artist = document.getElementById('modal-artwork-artist').value;
        const h = parseFloat(document.getElementById('modal-artwork-h').value);
        const w = parseFloat(document.getElementById('modal-artwork-w').value);
        const d = parseFloat(document.getElementById('modal-artwork-d').value);
        const weight = parseFloat(document.getElementById('modal-artwork-weight').value);
        const value = parseFloat(document.getElementById('modal-artwork-value').value);
        const fragile = document.getElementById('modal-artwork-fragile').checked;
        const cites = document.getElementById('modal-artwork-cites').checked;

        if (!title || isNaN(h) || isNaN(w) || isNaN(value)) {
            this.showNotification('Veuillez remplir les champs obligatoires (Titre, Dimensions, Valeur)', 'error');
            return;
        }

        const artworkData = {
            id: id ? parseInt(id) : Date.now(),
            title,
            artist,
            dimensions: { h, w, d },
            weight,
            value,
            fragile,
            cites
        };

        if (id) {
            const index = this.artworks.findIndex(a => a.id === parseInt(id));
            if (index !== -1) this.artworks[index] = artworkData;
        } else {
            this.artworks.push(artworkData);
        }

        this.closeArtworkModal();
        this.renderArtworksList();
        this.triggerAutosave();
        this.showNotification('✅ Œuvre enregistrée', 'success');
    },

    editArtwork(artworkId) {
        this.showArtworkModal(artworkId);
    },

    deleteArtwork(artworkId) {
        if (confirm('Êtes-vous sûr de vouloir supprimer cette œuvre ?')) {
            this.artworks = this.artworks.filter(a => a.id !== artworkId);
            this.renderArtworksList();
            this.triggerAutosave();
        }
    },

    // ===========================
    // DATE VALIDATION
    // ===========================

    setupDateValidation() {
        const dateDepart = document.getElementById('date-depart');
        const dateRetour = document.getElementById('date-retour');
        const dateWarning = document.getElementById('date-warning');

        if (!dateDepart || !dateRetour) return;

        const validateDates = () => {
            const depart = new Date(dateDepart.value);
            const retour = new Date(dateRetour.value);
            const today = new Date();

            // Check if return date is after departure date
            if (dateRetour.value && dateDepart.value && retour <= depart) {
                dateRetour.style.borderColor = 'var(--error-color)';
                this.showNotification('La date de retour doit être après la date de départ', 'error');
                return false;
            } else {
                dateRetour.style.borderColor = '';
            }

            // Check if departure is less than 30 days away
            if (dateDepart.value) {
                const daysUntilDeparture = Math.ceil((depart - today) / (1000 * 60 * 60 * 24));
                if (daysUntilDeparture < 30 && dateWarning) {
                    dateWarning.style.display = 'flex';
                } else if (dateWarning) {
                    dateWarning.style.display = 'none';
                }
            }

            return true;
        };

        dateDepart.addEventListener('change', validateDates);
        dateRetour.addEventListener('change', validateDates);
    },

    // ===========================
    // AUTOSAVE
    // ===========================

    setupAutosave() {
        // Simulate autosave every 30 seconds
        setInterval(() => {
            this.triggerAutosave();
        }, 30000);
    },

    triggerAutosave() {
        const indicator = document.getElementById('autosave');
        if (!indicator) return;

        indicator.classList.add('show');

        // Simulate save
        setTimeout(() => {
            indicator.classList.remove('show');
        }, 2000);
    },

    // ===========================
    // EVENT LISTENERS
    // ===========================

    setupEventListeners() {
        // Add any global event listeners here
        document.addEventListener('keydown', (e) => {
            // Ctrl+S to save
            if (e.ctrlKey && e.key === 's') {
                e.preventDefault();
                this.triggerAutosave();
            }
        });
    },

    // ===========================
    // UTILITY FUNCTIONS
    // ===========================

    formatCurrency(amount) {
        return new Intl.NumberFormat('fr-FR', {
            style: 'currency',
            currency: 'EUR',
            minimumFractionDigits: 0,
            maximumFractionDigits: 0
        }).format(amount);
    },

    formatDate(dateString) {
        return new Intl.DateTimeFormat('fr-FR', {
            year: 'numeric',
            month: '2-digit',
            day: '2-digit'
        }).format(new Date(dateString));
    },

    showNotification(message, type = 'info') {
        // Simple notification system
        const notification = document.createElement('div');
        notification.className = `alert alert-${type}`;
        notification.style.position = 'fixed';
        notification.style.top = '100px';
        notification.style.right = '20px';
        notification.style.zIndex = '1000';
        notification.style.minWidth = '300px';
        notification.innerHTML = `
            <svg width="20" height="20" viewBox="0 0 20 20" fill="none">
                <path d="M10 6V10M10 14H10.01M19 10C19 14.9706 14.9706 19 10 19C5.02944 19 1 14.9706 1 10C1 5.02944 5.02944 1 10 1C14.9706 1 19 5.02944 19 10Z" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>
            </svg>
            <span>${message}</span>
        `;

        document.body.appendChild(notification);

        setTimeout(() => {
            notification.style.opacity = '0';
            setTimeout(() => notification.remove(), 300);
        }, 3000);
    },

    // ===========================
    // QUOTE ACTIONS
    // ===========================

    viewQuote(quoteId) {
        this.showNotification(`Affichage du devis ${quoteId}`, 'info');
    },

    editQuote(quoteId) {
        this.showNotification(`Édition du devis ${quoteId}`, 'info');
        this.showView('create-project');
    },

    // ===========================
    // DYNAMIC RENDERING FOR STEPS
    // ===========================

    renderStep3() {
        const container = document.getElementById('packaging-recommendations');
        if (!container) return;

        container.innerHTML = this.artworks.map(artwork => {
            // Use stored packaging or calculate recommendation
            const recommendation = artwork.selectedPackagingType
                ? packagingCalculator.calculatePackaging(artwork, artwork.selectedPackagingType)
                : packagingCalculator.calculatePackaging(artwork);

            artwork.packaging = recommendation;

            return `
                <div class="artwork-item" style="align-items: flex-start;">
                    <div class="artwork-thumbnail">
                        <svg width="40" height="40" viewBox="0 0 40 40" fill="none">
                            <rect x="4" y="4" width="32" height="32" rx="2" stroke="currentColor" stroke-width="1.5"/>
                            <path d="M10 10L30 30M30 10L10 30" stroke="var(--border-color)" stroke-width="1"/>
                        </svg>
                    </div>
                    <div class="artwork-content">
                        <div class="artwork-title">${artwork.title || 'Sans titre'}</div>
                        <div class="artwork-details">
                            <div style="margin-bottom: 0.5rem;">
                                <label class="form-label" style="font-size: 0.8rem;">Type de conditionnement :</label>
                                <select class="form-select" style="width: 100%; padding: 0.4rem;" onchange="app.updatePackaging(${artwork.id}, this.value)">
                                    ${packagingCalculator.getAvailableTypes().map(type => `
                                        <option value="${type.id}" ${recommendation.crateType === type.id ? 'selected' : ''}>
                                            ${type.label} (${type.baseCost}€ base)
                                        </option>
                                    `).join('')}
                                </select>
                            </div>
                            <div style="font-size: 0.875rem;">
                                <strong>Dimensions ext. :</strong> ${Math.round(recommendation.crateDimensions.height)} x ${Math.round(recommendation.crateDimensions.width)} x ${Math.round(recommendation.crateDimensions.depth)} cm<br>
                                <strong>Matériaux :</strong> ${recommendation.materials.map(m => m.name).join(', ')}
                            </div>
                        </div>
                    </div>
                    <div style="text-align: right; min-width: 100px;">
                        <div style="font-weight: 700; color: var(--primary-color); font-size: 1.1rem;">${this.formatCurrency(recommendation.cost)}</div>
                        <div style="font-size: 0.75rem; color: var(--text-tertiary); margin-top: 0.25rem;">Protection ${recommendation.protectionThickness}mm</div>
                    </div>
                </div>
            `;
        }).join('');
    },

    updatePackaging(artworkId, newType) {
        const artwork = this.artworks.find(a => a.id === artworkId);
        if (artwork) {
            artwork.selectedPackagingType = newType;
            this.renderStep3();
            this.triggerAutosave();
        }
    },

    renderStep4() {
        const container = document.getElementById('transport-details');
        if (!container) return;

        // Get Origin
        const originSelect = document.getElementById('musee-preteur');
        let origin = originSelect.selectedOptions[0]?.text || 'Origine';
        if (originSelect.value === 'custom') {
            origin = document.getElementById('custom-musee-preteur').value || 'Origine Inconnue';
        }

        // Get Destination
        const destSelect = document.getElementById('musee-emprunteur');
        let destination = destSelect.selectedOptions[0]?.text || 'Destination';
        if (destSelect.value === 'custom') {
            destination = document.getElementById('custom-musee-emprunteur').value || 'Destination Inconnue';
        }

        // Calculate totals
        const totalVolume = this.artworks.reduce((sum, a) => {
            const dim = a.packaging?.crateDimensions || a.dimensions;
            return sum + (dim.h * dim.w * dim.d) / 1000000;
        }, 0);
        const totalWeight = this.artworks.reduce((sum, a) => sum + (a.weight || 0), 0);
        const totalValue = this.artworks.reduce((sum, a) => sum + (a.value || 0), 0);

        // Get Overrides
        const overrides = this.currentTransportOverrides || {};

        const transport = transportCalculator.calculateTransport(
            origin,
            destination,
            totalVolume,
            totalWeight,
            totalValue,
            overrides // Pass overrides
        );
        this.currentTransport = transport;

        const vehicles = this.transportSettings || transportCalculator.defaultVehicles(); // Fallback if settings missing

        container.innerHTML = `
            <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 2rem;">
                <div>
                    <h4 style="margin-bottom: 1rem;">Itinéraire</h4>
                    <div style="display: flex; flex-direction: column; gap: 1rem;">
                        <div style="display: flex; gap: 1rem; align-items: flex-start;">
                            <div style="width: 12px; height: 12px; border-radius: 50%; background: var(--success-color); margin-top: 5px;"></div>
                            <div>
                                <div style="font-size: 0.75rem; color: var(--text-tertiary);">Départ</div>
                                <div style="font-weight: 500;">${origin}</div>
                            </div>
                        </div>
                        <div style="width: 2px; height: 30px; background: var(--border-color); margin-left: 5px;"></div>
                        <div style="display: flex; gap: 1rem; align-items: flex-start;">
                            <div style="width: 12px; height: 12px; border-radius: 50%; background: var(--error-color); margin-top: 5px;"></div>
                            <div>
                                <div style="font-size: 0.75rem; color: var(--text-tertiary);">Arrivée</div>
                                <div style="font-weight: 500;">${destination}</div>
                            </div>
                        </div>
                    </div>
                    <div style="margin-top: 2rem; padding: 1rem; background: var(--bg-tertiary); border-radius: var(--radius-md);">
                        <div style="font-size: 0.875rem;">Distance estimée : <strong>${transport.distance} km</strong></div>
                        <div style="font-size: 0.875rem;">Durée du trajet : <strong>${transport.duration} jours</strong></div>
                    </div>
                </div>
                <div>
                    <h4 style="margin-bottom: 1rem;">Véhicule et Personnel</h4>
                    
                    <!-- Vehicle Selection -->
                    <div class="card" style="margin-bottom: 1rem; background: var(--bg-secondary);">
                        <div style="margin-bottom: 0.5rem;">
                            <label class="form-label">Type de Véhicule</label>
                            <select class="form-select" onchange="app.updateTransportVehicle(this.value)">
                                ${vehicles.map(v => `
                                    <option value="${v.id}" ${transport.vehicleType.id === v.id ? 'selected' : ''}>
                                        ${v.type} (${v.capacity}m³ - ${v.rate}€/km)
                                    </option>
                                `).join('')}
                            </select>
                        </div>
                        <div style="display: flex; justify-content: flex-end;">
                            <div style="font-weight: 700; color: var(--primary-color); font-size: 1.1rem;">
                                ${this.formatCurrency(transport.cost.transport)}
                            </div>
                        </div>
                    </div>

                    <!-- Personnel Selection -->
                    <div class="card" style="background: var(--bg-secondary);">
                        <div class="card-header" style="margin-bottom: 0.5rem; border-bottom: none; padding-bottom: 0;">
                            <label class="form-label" style="margin-bottom: 0;">Main d'œuvre</label>
                            <button class="btn btn-ghost btn-sm" onclick="app.addPersonnelOverride()">+ Ajouter</button>
                        </div>
                        
                        <div id="quote-personnel-list" style="display: flex; flex-direction: column; gap: 0.5rem; margin-bottom: 0.5rem;">
                            ${transport.personnel.list.map((p, index) => `
                                <div style="display: grid; grid-template-columns: 2fr 1fr auto; gap: 0.5rem; align-items: center;">
                                    <select class="form-select" onchange="app.updatePersonnelOverride(${index}, 'typeId', this.value)">
                                        ${(app.personnelSettings || []).map(type => `
                                            <option value="${type.id}" ${p.typeId === type.id ? 'selected' : ''}>
                                                ${type.type} (${type.rate}€/j)
                                            </option>
                                        `).join('')}
                                    </select>
                                    <input type="number" class="form-input" min="1" value="${p.count}" 
                                        onchange="app.updatePersonnelOverride(${index}, 'count', this.value)">
                                    <button class="btn btn-ghost" onclick="app.removePersonnelOverride(${index})" style="padding: 0.25rem;">
                                        <svg width="16" height="16" viewBox="0 0 20 20" fill="none">
                                            <path d="M6 6L14 14M6 14L14 6" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>
                                        </svg>
                                    </button>
                                </div>
                            `).join('')}
                        </div>

                        <div style="display: flex; justify-content: space-between; align-items: center; border-top: 1px solid var(--border-color); padding-top: 0.5rem; margin-top: 0.5rem;">
                            <div style="font-size: 0.875rem; color: var(--text-secondary);">
                                Coût Main d'œuvre / jour
                            </div>
                            <div style="font-weight: 700; color: var(--primary-color); font-size: 1.1rem;">
                                ${this.formatCurrency(transport.cost.personnel)}
                            </div>
                        </div>
                    </div>
                </div>
            </div>
        `;
    },

    updateTransportVehicle(vehicleId) {
        if (!this.currentTransportOverrides) this.currentTransportOverrides = {};
        this.currentTransportOverrides.vehicleId = vehicleId;
        this.renderStep4();
    },

    // Dynamic Personnel Overrides
    getPersonnelOverrides() {
        if (this.currentTransportOverrides && this.currentTransportOverrides.personnelList) {
            return this.currentTransportOverrides.personnelList;
        }
        // If no overrides yet, start with current calculation result
        if (this.currentTransport && this.currentTransport.personnel.list) {
            // Clone to avoid reference issues
            return this.currentTransport.personnel.list.map(p => ({ ...p }));
        }
        return [];
    },

    updatePersonnelOverride(index, field, value) {
        if (!this.currentTransportOverrides) this.currentTransportOverrides = {};

        // Ensure we have the list initialized
        if (!this.currentTransportOverrides.personnelList) {
            this.currentTransportOverrides.personnelList = this.getPersonnelOverrides();
        }

        const list = this.currentTransportOverrides.personnelList;
        if (list[index]) {
            if (field === 'count') list[index].count = parseInt(value);
            if (field === 'typeId') list[index].typeId = value;
        }

        this.renderStep4();
    },

    addPersonnelOverride() {
        if (!this.currentTransportOverrides) this.currentTransportOverrides = {};
        if (!this.currentTransportOverrides.personnelList) {
            this.currentTransportOverrides.personnelList = this.getPersonnelOverrides();
        }

        // Add default (first available type or handler)
        const types = this.personnelSettings || [];
        const defaultType = types.length > 0 ? types[0].id : 'handler';

        this.currentTransportOverrides.personnelList.push({
            typeId: defaultType,
            count: 1
        });

        this.renderStep4();
    },

    removePersonnelOverride(index) {
        if (!this.currentTransportOverrides) this.currentTransportOverrides = {};
        if (!this.currentTransportOverrides.personnelList) {
            this.currentTransportOverrides.personnelList = this.getPersonnelOverrides();
        }

        this.currentTransportOverrides.personnelList.splice(index, 1);
        this.renderStep4();
    },

    updatePersonnel(type, value) {
        // Deprecated by new dynamic system, keeping empty to prevent errors if called
    },

    renderStep5() {
        const container = document.getElementById('regulatory-results');
        if (!container) return;

        const origin = document.getElementById('musee-preteur').selectedOptions[0]?.text || 'Origine';
        const destination = document.getElementById('musee-emprunteur').selectedOptions[0]?.text || 'Destination';

        const compliance = regulatoryChecker.checkCompliance(origin, destination, this.artworks);
        this.currentCompliance = compliance;

        container.innerHTML = `
            <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 2rem;">
                <div>
                    <h4 style="margin-bottom: 1rem;">Documents requis</h4>
                    <ul style="list-style: none; display: flex; flex-direction: column; gap: 0.5rem;">
                        ${compliance.documents.map(doc => `
                            <li style="display: flex; gap: 0.5rem; align-items: center; font-size: 0.9375rem;">
                                <svg width="20" height="20" viewBox="0 0 20 20" fill="none">
                                    <path d="M16 4H4C2.89543 4 2 4.89543 2 6V16C2 17.1046 2.89543 18 4 18H16C17.1046 18 18 17.1046 18 16V6C18 4.89543 17.1046 4 16 4Z" stroke="var(--success-color)" stroke-width="2"/>
                                    <path d="M6 10H14" stroke="var(--success-color)" stroke-width="2" stroke-linecap="round"/>
                                </svg>
                                ${doc}
                            </li>
                        `).join('')}
                    </ul>
                </div>
                <div>
                    <h4 style="margin-bottom: 1rem;">Alertes et Délais</h4>
                    ${compliance.warnings.map(warning => `
                        <div class="alert alert-warning" style="margin-bottom: 1rem; margin-top: 0;">
                            <span>${warning}</span>
                        </div>
                    `).join('')}
                    <div style="margin-top: 1rem; padding: 1rem; background: rgba(59, 130, 246, 0.1); border-radius: var(--radius-md); border: 1px solid rgba(59, 130, 246, 0.2);">
                        <div style="font-weight: 600; color: #2563eb;">Délai administratif estimé</div>
                        <div style="font-size: 1.25rem; font-weight: 700; color: #1e40af;">${compliance.estimatedDelay} jours</div>
                    </div>
                </div>
            </div>
        `;
    },

    renderStep6() {
        const container = document.getElementById('pricing-summary');
        if (!container) return;

        const totals = this.calculateGrandTotal();

        container.innerHTML = `
            <div style="max-width: 600px; margin: 0 auto;">
                <div style="display: flex; flex-direction: column; gap: 1rem;">
                    <div style="display: flex; justify-content: space-between; padding-bottom: 0.5rem; border-bottom: 1px solid var(--border-light);">
                        <span style="color: var(--text-secondary);">Conditionnement cumulé</span>
                        <span style="font-weight: 600;">${this.formatCurrency(totals.packaging)}</span>
                    </div>
                    <div style="display: flex; justify-content: space-between; padding-bottom: 0.5rem; border-bottom: 1px solid var(--border-light);">
                        <span style="color: var(--text-secondary);">Logistique & Transport</span>
                        <span style="font-weight: 600;">${this.formatCurrency(totals.transport)}</span>
                    </div>
                    <div style="display: flex; justify-content: space-between; padding-bottom: 0.5rem; border-bottom: 1px solid var(--border-light);">
                        <span style="color: var(--text-secondary);">Assurance tous risques (0.5%)</span>
                        <span style="font-weight: 600;">${this.formatCurrency(totals.insurance)}</span>
                    </div>
                    <div style="display: flex; justify-content: space-between; padding-bottom: 0.5rem; border-bottom: 1px solid var(--border-light);">
                        <span style="color: var(--text-secondary);">Frais de gestion (15%)</span>
                        <span style="font-weight: 600;">${this.formatCurrency(totals.management)}</span>
                    </div>
                    <div style="display: flex; justify-content: space-between; margin-top: 1rem; padding: 1rem; background: var(--bg-tertiary); border-radius: var(--radius-md);">
                        <span style="font-weight: 700; font-size: 1.25rem;">TOTAL HT</span>
                        <span style="font-weight: 700; font-size: 1.25rem; color: var(--primary-color);">${this.formatCurrency(totals.grandTotal)}</span>
                    </div>
                </div>
            </div>
        `;
    },

    calculateGrandTotal() {
        const packaging = this.artworks.reduce((sum, a) => sum + (a.packaging?.cost || 0), 0);
        const transport = this.currentTransport?.cost.total || 0;
        const management = (packaging + transport) * 0.15;
        const insurance = this.artworks.reduce((sum, a) => sum + (a.value || 0), 0) * 0.005;

        const grandTotal = packaging + transport + management + insurance;

        return { packaging, transport, management, insurance, grandTotal };
    },

    async finishQuote() {
        // 1. Gather Data & Validate
        const originSelect = document.getElementById('musee-preteur');
        const destSelect = document.getElementById('musee-emprunteur');

        let origin = originSelect.selectedOptions[0]?.text;
        let destination = destSelect.selectedOptions[0]?.text;

        // Check if using custom input
        if (originSelect.value === 'custom') origin = document.getElementById('custom-musee-preteur').value;
        if (destSelect.value === 'custom') destination = document.getElementById('custom-musee-emprunteur').value;

        // Validation: Check validity of selections
        if (!origin || origin.includes('Sélectionner') || !destination || destination.includes('Sélectionner')) {
            this.showNotification('⚠️ Veuillez sélectionner ou saisir les musées de départ et d\'arrivée.', 'error');
            return;
        }

        const dateDepart = document.getElementById('date-depart').value;
        const dateRetour = document.getElementById('date-retour').value;

        if (!dateDepart) {
            this.showNotification('⚠️ Veuillez sélectionner une date de départ.', 'error');
            return;
        }

        // 2. Build Pricing Items
        const pricingItems = [];

        // Packaging
        this.artworks.forEach(a => {
            if (a.packaging) {
                pricingItems.push({
                    description: `Conditionnement - ${a.title} (${a.packaging.crateType})`,
                    quantity: 1,
                    unit: 'caisse',
                    unitPrice: a.packaging.cost,
                    total: a.packaging.cost
                });
            }
        });

        // Transport
        if (this.currentTransport) {
            pricingItems.push({
                description: `Transport - ${this.currentTransport.vehicleType.type}`,
                quantity: this.currentTransport.distance,
                unit: 'km',
                unitPrice: this.currentTransport.vehicleType.rate,
                total: this.currentTransport.cost.transport
            });

            pricingItems.push({
                description: `Main d'œuvre et Manutention (${this.currentTransport.duration} jours)`,
                quantity: 1,
                unit: 'forfait',
                unitPrice: this.currentTransport.cost.personnel,
                total: this.currentTransport.cost.personnel
            });
        }

        const totals = this.calculateGrandTotal();

        // Insurance & Fees
        pricingItems.push({
            description: 'Assurance Clou à Clou (0.5% ad valorem)',
            quantity: 1,
            unit: 'prime',
            unitPrice: totals.insurance,
            total: totals.insurance
        });

        pricingItems.push({
            description: 'Frais de gestion et coordination',
            quantity: 1,
            unit: 'forfait',
            unitPrice: totals.management,
            total: totals.management
        });

        const quoteData = {
            quoteNumber: `DEVIS-${new Date().getFullYear()}-${Math.floor(1000 + Math.random() * 9000)}`,
            date: new Date().toISOString(),
            lenderMuseum: origin,
            borrowerMuseum: destination,
            departureDate: dateDepart || new Date().toISOString(),
            returnDate: dateRetour,
            artworks: this.artworks,
            pricing: {
                items: pricingItems,
                subtotal: totals.grandTotal * 0.8, // Approximation if we work backwards or use totals properties
                // Actually let's use the calc matches
                // subtotal is sum of items
                subtotal: totals.grandTotal / 1.2, // Assuming grandTotal is TTC? No, code says HT previously? 
                // Wait, renderStep6 says TOTAL HT is grandTotal.
                // So subtotal = sum of items.
                marginPercent: 0,
                margin: 0,
                vat: totals.grandTotal * 0.2,
                totalTTC: totals.grandTotal * 1.2
            }
        };

        // Fix Subtotal
        quoteData.pricing.subtotal = pricingItems.reduce((acc, item) => acc + item.total, 0);
        quoteData.pricing.totalHT = quoteData.pricing.subtotal; // If margin included in items or separate? 
        // Let's keep it simple: items sum to HT.

        this.showNotification('⏳ Génération du PDF en cours...', 'info');

        try {
            await pdfGenerator.downloadPDF(quoteData);
            this.showNotification('🎉 Devis téléchargé avec succès !', 'success');

            // Save to list (legacy logic)
            const newQuote = {
                id: quoteData.quoteNumber,
                client: `${origin} → ${destination}`,
                amount: quoteData.pricing.totalHT,
                status: 'validated',
                date: new Date().toISOString()
            };
            this.quotes.unshift(newQuote);
            this.saveQuotes();
            this.renderQuotesList();

            // Reset and Redirect
            setTimeout(() => {
                this.showView('dashboard');
                this.currentStep = 1;
                this.updateSteps();
            }, 2000); // Small delay to let user see success message

        } catch (e) {
            console.error(e);
            this.showNotification('Erreur lors de la génération PDF', 'error');
        }
    },

    saveQuotes() {
        localStorage.setItem('grospiron_quotes', JSON.stringify(this.quotes));
    },

    // ===========================
    // SETTINGS MANAGEMENT
    // ===========================

    loadPackagingSettings() {
        const saved = localStorage.getItem('grospiron_packaging_settings');
        if (saved) {
            try {
                this.packagingSettings = JSON.parse(saved);
            } catch (e) {
                console.error('Error loading settings:', e);
            }
        }

        // Default settings if empty
        if (!this.packagingSettings || this.packagingSettings.length === 0) {
            this.packagingSettings = [
                {
                    id: 'standard',
                    label: 'Caisse standard',
                    baseCost: 80,
                    multiplier: 200,
                    description: 'Pour œuvres standards',
                    materials: 'Bois contreplaqué, Mousse PE, Papier de soie'
                },
                {
                    id: 'custom_wood',
                    label: 'Caisse bois sur mesure',
                    baseCost: 150,
                    multiplier: 200,
                    description: 'Mousse haute densité',
                    materials: 'Bois renforcé, Mousse HD 50mm, Papier de soie'
                },
                {
                    id: 'climate_controlled',
                    label: 'Caisse isotherme',
                    baseCost: 300,
                    multiplier: 250,
                    isIsothermal: true,
                    description: 'Contrôle température/humidité',
                    materials: 'Panneaux isothermes, Mousse, Silica Gel'
                },
                {
                    id: 'soft_packing',
                    label: 'Tamponnage (Soft-packing)',
                    baseCost: 40,
                    multiplier: 50,
                    isSoft: true,
                    description: 'Protection légère',
                    materials: 'Papier de soie, Bullpack / Mousse PE, Coins carton, Adhésif sans trace'
                }
            ];
            this.savePackagingSettings();
        }
    },

    savePackagingSettings() {
        localStorage.setItem('grospiron_packaging_settings', JSON.stringify(this.packagingSettings));
    },

    renderSettings() {
        const tableBody = document.getElementById('packaging-settings-table');
        if (!tableBody) return;

        tableBody.innerHTML = this.packagingSettings.map(item => `
            <tr>
                <td style="font-weight: 600;">${item.label}</td>
                <td style="font-size: 0.9rem; color: var(--text-secondary);">${item.description || '-'}</td>
                <td>
                    <div style="display: flex; gap: 0.5rem; flex-wrap: wrap;">
                        ${item.isIsothermal ? '<span class="status-badge" style="background: #e0f2fe; color: #0369a1;">Isotherme</span>' : ''}
                        ${item.isSoft ? '<span class="status-badge draft">Soft</span>' : ''}
                        ${item.defaultPadding ? `<span class="status-badge" style="background: #f3f4f6; color: #374151;">${item.defaultPadding}mm</span>` : ''}
                    </div>
                </td>
                <td>${item.baseCost} €</td>
                <td>${item.multiplier} €/m³</td>
                <td class="artwork-actions">
                    <button class="btn btn-ghost" onclick="app.showPackagingTypeModal('${item.id}')" title="Modifier">
                        <svg width="16" height="16" viewBox="0 0 20 20" fill="none">
                            <path d="M13.5 3.5L16.5 6.5M15 2L18 5L7 16H4V13L15 2Z" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
                        </svg>
                    </button>
                    <button class="btn btn-ghost" onclick="app.deletePackagingType('${item.id}')" title="Supprimer">
                        <svg width="16" height="16" viewBox="0 0 20 20" fill="none">
                            <path d="M3 6H17M8 6V4C8 3.44772 8.44772 3 9 3H11C11.5523 3 12 3.44772 12 4V6M15 6V16C15 16.5523 14.5523 17 14 17H6C5.44772 17 5 16.5523 5 16V6H15Z" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>
                        </svg>
                    </button>
                </td>
            </tr>
        `).join('');
    },

    showPackagingTypeModal(id = null) {
        const modal = document.getElementById('packaging-type-modal');
        const form = document.getElementById('packaging-type-form');
        if (!modal || !form) return;

        if (id) {
            const item = this.packagingSettings.find(p => p.id === id);
            if (item) {
                document.getElementById('modal-pt-id').value = item.id;
                document.getElementById('modal-pt-label').value = item.label;
                document.getElementById('modal-pt-base').value = item.baseCost;
                document.getElementById('modal-pt-multiplier').value = item.multiplier;
                document.getElementById('modal-pt-description').value = item.description || '';
                document.getElementById('modal-pt-isothermal').checked = item.isIsothermal || false;
                document.getElementById('modal-pt-soft').checked = item.isSoft || false;
                document.getElementById('modal-pt-padding').value = item.defaultPadding || '';
                document.getElementById('modal-pt-materials').value = item.materials || '';
            }
        } else {
            form.reset();
            document.getElementById('modal-pt-id').value = '';
        }

        modal.classList.add('active');
    },

    closePackagingTypeModal() {
        const modal = document.getElementById('packaging-type-modal');
        if (modal) modal.classList.remove('active');
    },

    savePackagingType() {
        const id = document.getElementById('modal-pt-id').value;
        const label = document.getElementById('modal-pt-label').value;
        const baseCost = parseFloat(document.getElementById('modal-pt-base').value);
        const multiplier = parseFloat(document.getElementById('modal-pt-multiplier').value);
        const description = document.getElementById('modal-pt-description').value;
        const isIsothermal = document.getElementById('modal-pt-isothermal').checked;
        const isSoft = document.getElementById('modal-pt-soft').checked;
        const defaultPadding = document.getElementById('modal-pt-padding').value ? parseFloat(document.getElementById('modal-pt-padding').value) : null;
        const materials = document.getElementById('modal-pt-materials').value;

        if (!label || isNaN(baseCost) || isNaN(multiplier)) {
            this.showNotification('Veuillez remplir tous les champs obligatoires', 'error');
            return;
        }

        const newId = id || label.toLowerCase().replace(/\s+/g, '_');
        const newItem = {
            id: newId,
            label,
            baseCost,
            multiplier,
            description,
            isIsothermal,
            isSoft,
            defaultPadding,
            materials
        };

        if (id) {
            const index = this.packagingSettings.findIndex(p => p.id === id);
            if (index !== -1) this.packagingSettings[index] = newItem;
        } else {
            this.packagingSettings.push(newItem);
        }

        this.savePackagingSettings();
        this.renderSettings();
        this.closePackagingTypeModal();
        this.showNotification('✅ Paramètres enregistrés', 'success');
    },

    deletePackagingType(id) {
        if (confirm('Supprimer ce type de conditionnement ?')) {
            this.packagingSettings = this.packagingSettings.filter(p => p.id !== id);
            this.savePackagingSettings();
            this.renderSettings();
            this.showNotification('🗑️ Type supprimé', 'info');
        }
    },

    // ===========================
    // TRANSPORT & PERSONNEL SETTINGS
    // ===========================

    loadTransportSettings() {
        // Load Vehicles
        const savedVehicles = localStorage.getItem('grospiron_transport_settings');
        if (savedVehicles) {
            this.transportSettings = JSON.parse(savedVehicles);
        } else {
            this.transportSettings = [
                { id: 'van_20m3', type: 'Camion 20m³', capacity: 20, rate: 1.5 },
                { id: 'truck_40m3', type: 'Camion 40m³', capacity: 40, rate: 2.0 },
                { id: 'semi_trailer', type: 'Semi-remorque', capacity: 80, rate: 2.5 }
            ];
            this.saveTransportSettings();
        }

        // Load Personnel
        const savedPersonnel = localStorage.getItem('grospiron_personnel_settings');
        if (savedPersonnel) {
            this.personnelSettings = JSON.parse(savedPersonnel);
            // Migration check: if old format (object), convert to array
            if (!Array.isArray(this.personnelSettings)) {
                this.personnelSettings = [
                    { id: 'handler', type: 'Manutentionnaire', rate: this.personnelSettings.handler || 250 },
                    { id: 'courier', type: 'Convoyeur', rate: this.personnelSettings.courier || 350 }
                ];
                this.savePersonnelSettings();
            }
        } else {
            this.personnelSettings = [
                { id: 'handler', type: 'Manutentionnaire', rate: 250 },
                { id: 'courier', type: 'Convoyeur', rate: 350 }
            ];
            this.savePersonnelSettings();
        }
    },

    saveTransportSettings() {
        localStorage.setItem('grospiron_transport_settings', JSON.stringify(this.transportSettings));
    },

    savePersonnelSettings() {
        localStorage.setItem('grospiron_personnel_settings', JSON.stringify(this.personnelSettings));
    },

    switchSettingsTab(tabName) {
        // Update Buttons
        document.querySelectorAll('.tab-btn').forEach(btn => btn.classList.remove('active'));
        const activeBtn = Array.from(document.querySelectorAll('.tab-btn')).find(btn => btn.getAttribute('onclick').includes(tabName));
        if (activeBtn) activeBtn.classList.add('active');

        // Update Content
        document.querySelectorAll('.settings-tab-content').forEach(content => content.classList.remove('active'));
        const activeContent = document.getElementById(`settings-tab-${tabName}`);
        if (activeContent) activeContent.classList.add('active');
    },

    renderVehicleSettings() {
        const tbody = document.getElementById('vehicle-settings-table');
        if (!tbody) return;

        tbody.innerHTML = this.transportSettings.map(vehicle => `
            <tr>
                <td style="font-weight: 500;">${vehicle.type}</td>
                <td>${vehicle.capacity} m³</td>
                <td>${vehicle.rate} €/km</td>
                <td>
                    <button class="btn btn-ghost" onclick="app.showVehicleModal('${vehicle.id}')">
                        <svg width="16" height="16" viewBox="0 0 20 20" fill="none">
                            <path d="M13.5 3.5L16.5 6.5M15 2L18 5L7 16H4V13L15 2Z" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
                        </svg>
                    </button>
                    <button class="btn btn-ghost" onclick="app.deleteVehicle('${vehicle.id}')">
                        <svg width="16" height="16" viewBox="0 0 20 20" fill="none">
                            <path d="M3 6H17M8 6V4C8 3.44772 8.44772 3 9 3H11C11.5523 3 12 3.44772 12 4V6M15 6V16C15 16.5523 14.5523 17 14 17H6C5.44772 17 5 16.5523 5 16V6H15Z" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>
                        </svg>
                    </button>
                </td>
            </tr>
        `).join('');
    },

    renderPersonnelSettings() {
        const tbody = document.getElementById('personnel-settings-table');
        if (!tbody) return;

        tbody.innerHTML = this.personnelSettings.map(p => `
            <tr>
                <td style="font-weight: 500;">${p.type}</td>
                <td>${p.rate} €/j</td>
                <td>
                     <button class="btn btn-ghost" onclick="app.showPersonnelModal('${p.id}')">
                        <svg width="16" height="16" viewBox="0 0 20 20" fill="none">
                            <path d="M13.5 3.5L16.5 6.5M15 2L18 5L7 16H4V13L15 2Z" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
                        </svg>
                    </button>
                    <button class="btn btn-ghost" onclick="app.deletePersonnelType('${p.id}')">
                        <svg width="16" height="16" viewBox="0 0 20 20" fill="none">
                            <path d="M3 6H17M8 6V4C8 3.44772 8.44772 3 9 3H11C11.5523 3 12 3.44772 12 4V6M15 6V16C15 16.5523 14.5523 17 14 17H6C5.44772 17 5 16.5523 5 16V6H15Z" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>
                        </svg>
                    </button>
                </td>
            </tr>
        `).join('');
    },

    showVehicleModal(id = null) {
        const modal = document.getElementById('vehicle-modal');
        const form = document.getElementById('vehicle-form');
        if (!modal || !form) return;

        if (id) {
            const v = this.transportSettings.find(v => v.id === id);
            if (v) {
                document.getElementById('modal-vehicle-id').value = v.id;
                document.getElementById('modal-vehicle-type').value = v.type;
                document.getElementById('modal-vehicle-capacity').value = v.capacity;
                document.getElementById('modal-vehicle-rate').value = v.rate;
            }
        } else {
            form.reset();
            document.getElementById('modal-vehicle-id').value = '';
        }

        modal.classList.add('active');
    },

    closeVehicleModal() {
        const modal = document.getElementById('vehicle-modal');
        if (modal) modal.classList.remove('active');
    },

    saveVehicle() {
        const id = document.getElementById('modal-vehicle-id').value;
        const type = document.getElementById('modal-vehicle-type').value;
        const capacity = parseFloat(document.getElementById('modal-vehicle-capacity').value);
        const rate = parseFloat(document.getElementById('modal-vehicle-rate').value);

        if (!type || isNaN(capacity) || isNaN(rate)) {
            this.showNotification('Veuillez remplir tous les champs', 'error');
            return;
        }

        const vehicleData = {
            id: id || `vehicle_${Date.now()}`,
            type,
            capacity,
            rate
        };

        if (id) {
            const index = this.transportSettings.findIndex(v => v.id === id);
            if (index !== -1) this.transportSettings[index] = vehicleData;
        } else {
            this.transportSettings.push(vehicleData);
        }

        this.saveTransportSettings();
        this.renderVehicleSettings();
        this.closeVehicleModal();
        this.showNotification('✅ Véhicule enregistré', 'success');
    },

    deleteVehicle(id) {
        if (confirm('Supprimer ce véhicule ?')) {
            this.transportSettings = this.transportSettings.filter(v => v.id !== id);
            this.saveTransportSettings();
            this.renderVehicleSettings();
            this.showNotification('🗑️ Véhicule supprimé', 'info');
        }
    },

    // PERSONNEL MODAL MANAGEMENT
    showPersonnelModal(id = null) {
        const modal = document.getElementById('personnel-modal');
        const form = document.getElementById('personnel-form');
        if (!modal || !form) return;

        if (id) {
            const p = this.personnelSettings.find(p => p.id === id);
            if (p) {
                document.getElementById('modal-personnel-id').value = p.id;
                document.getElementById('modal-personnel-type').value = p.type;
                document.getElementById('modal-personnel-rate').value = p.rate;
            }
        } else {
            form.reset();
            document.getElementById('modal-personnel-id').value = '';
        }
        modal.classList.add('active');
    },

    closePersonnelModal() {
        const modal = document.getElementById('personnel-modal');
        if (modal) modal.classList.remove('active');
    },

    savePersonnelType() {
        const id = document.getElementById('modal-personnel-id').value;
        const type = document.getElementById('modal-personnel-type').value;
        const rate = parseFloat(document.getElementById('modal-personnel-rate').value);

        if (!type || isNaN(rate)) {
            this.showNotification('Veuillez remplir tous les champs', 'error');
            return;
        }

        const newItem = {
            id: id || `pers_${Date.now()}`,
            type,
            rate
        };

        if (id) {
            const index = this.personnelSettings.findIndex(p => p.id === id);
            if (index !== -1) this.personnelSettings[index] = newItem;
        } else {
            this.personnelSettings.push(newItem);
        }

        this.savePersonnelSettings();
        this.renderPersonnelSettings();
        this.closePersonnelModal();
        this.showNotification('✅ Type de personnel enregistré', 'success');
    },

    deletePersonnelType(id) {
        if (confirm('Supprimer ce type de personnel ?')) {
            this.personnelSettings = this.personnelSettings.filter(p => p.id !== id);
            this.savePersonnelSettings();
            this.renderPersonnelSettings();
            this.showNotification('🗑️ Type supprimé', 'info');
        }
    },

    loadQuotes() {
        const saved = localStorage.getItem('grospiron_quotes');
        if (saved) {
            try {
                this.quotes = JSON.parse(saved);
            } catch (e) {
                console.error('Error loading quotes:', e);
            }
        } else {
            // Initial sample data if empty
            this.quotes = [
                {
                    id: 'DEVIS-2026-0042',
                    client: 'Louvre → MoMA',
                    amount: 85000,
                    status: 'pending',
                    date: '2026-01-10'
                }
            ];
        }
    },
};

// ===========================
// INITIALIZE ON LOAD
// ===========================

document.addEventListener('DOMContentLoaded', () => {
    app.init();
});

// ===========================
// BUSINESS LOGIC MODULES
// ===========================

// Module: Packaging Recommendation Algorithm
const packagingCalculator = {
    getAvailableTypes() {
        return app.packagingSettings && app.packagingSettings.length > 0
            ? app.packagingSettings
            : [
                { id: 'standard', label: 'Caisse standard', baseCost: 80, multiplier: 200, materials: 'Bois, Mousse std' },
                { id: 'custom_wood', label: 'Caisse bois sur mesure', baseCost: 150, multiplier: 200, materials: 'Bois renforcé, Mousse HD' }
            ];
    },

    // Calculate recommended packaging based on artwork characteristics
    calculatePackaging(artwork, selectedType = null) {
        const { dimensions, weight, value, fragile, cites } = artwork;

        // Determine fragility level
        const fragilityLevel = this.getFragilityLevel(fragile, value);

        // Get type info if selected or determined
        let typeId = selectedType;
        if (!typeId) {
            typeId = this.determineCrateType(artwork, fragilityLevel);
        }

        const types = this.getAvailableTypes();
        const typeInfo = types.find(t => t.id === typeId) || types[0];
        const crateType = typeInfo.id;

        // Calculate protection thickness
        // Use default from type if available, otherwise calculate based on fragility
        let thickness = typeInfo.defaultPadding;
        if (thickness === null || thickness === undefined || thickness === '') {
            thickness = {
                'fragile': 15,
                'medium': 10,
                'good': 8
            }[fragilityLevel];
        } else {
            thickness = parseFloat(thickness);
        }

        const protectionThickness = thickness;

        const isSoft = typeInfo.isSoft;

        // Calculate crate dimensions
        const crateDimensions = {
            height: dimensions.h + (2 * (isSoft ? 5 : protectionThickness)) + 2,
            width: dimensions.w + (2 * (isSoft ? 5 : protectionThickness)) + 2,
            depth: dimensions.d + (2 * (isSoft ? 5 : protectionThickness)) + 2
        };

        // Calculate cost
        const cost = this.calculateCrateCost(crateDimensions, crateType, weight);

        return {
            crateDimensions,
            crateType,
            protectionThickness: isSoft ? 10 : protectionThickness,
            cost,
            materials: this.getRequiredMaterials(crateDimensions, typeInfo, fragilityLevel)
        };
    },

    getFragilityLevel(fragile, value) {
        if (fragile || value > 100000) return 'fragile';
        if (value > 50000) return 'medium';
        return 'good';
    },

    determineCrateType(artwork, fragilityLevel) {
        // Priority to isothermal if CITES or very high value
        if (artwork.cites || artwork.value > 200000) {
            const isothermal = this.getAvailableTypes().find(t => t.isIsothermal);
            if (isothermal) return isothermal.id;
        }

        if (fragilityLevel === 'fragile' || artwork.value > 100000) {
            // Find a custom/robust type?
            // For now fallback to checking id 'custom_wood' or similar, OR pick the most expensive non-isothermal?
            // Let's stick to standard logic but try to find 'custom_wood' if it exists
            return 'custom_wood';
        }
        return 'standard';
    },

    calculateCrateCost(dimensions, type, weight) {
        const volume = (dimensions.height * dimensions.width * dimensions.depth) / 1000000; // m³

        const types = this.getAvailableTypes();
        const typeInfo = types.find(t => t.id === type) || types[0];

        const multiplier = typeInfo.multiplier;
        const baseCost = typeInfo.baseCost;

        const volumeCost = volume * multiplier;

        return Math.round(baseCost + volumeCost);
    },

    getRequiredMaterials(dimensions, typeInfo, fragilityLevel) {
        if (typeInfo.materials) {
            // Parse string "Mat1, Mat2" into objects
            return typeInfo.materials.split(',').map(m => ({ name: m.trim(), quantity: 1 }));
        }

        // Fallback legacy logic if no materials string
        if (typeInfo.isSoft || typeInfo.id === 'soft_packing') {
            return [
                { name: 'Papier de soie', quantity: 1 },
                { name: 'Bullpack / Mousse PE', quantity: 2 },
                { name: 'Coins carton', quantity: 4 },
                { name: 'Adhésif sans trace', quantity: 1 }
            ];
        }

        return [
            { name: typeInfo.id === 'climate_controlled' ? 'Caisse Isotherme' : (typeInfo.label || 'Caisse bois'), quantity: 1 },
            { name: 'Calage mousse', quantity: fragilityLevel === 'fragile' ? 2 : 1 },
            { name: 'Papier de soie', quantity: 1 },
            { name: 'Ruban adhésif', quantity: 1 }
        ];
    }
};

// Module: Transport Calculator
const transportCalculator = {
    defaultVehicles() {
        return [
            { id: 'van_20m3', type: 'Camion 20m³', capacity: 20, rate: 1.5 },
            { id: 'truck_40m3', type: 'Camion 40m³', capacity: 40, rate: 2.0 },
            { id: 'semi_trailer', type: 'Semi-remorque', capacity: 80, rate: 2.5 }
        ];
    },

    calculateTransport(origin, destination, totalVolume, totalWeight, totalValue, overrides = {}) {
        // This would integrate with Google Maps API in production
        const distance = this.estimateDistance(origin, destination);

        let vehicleType = this.selectVehicle(totalVolume, totalWeight, totalValue);
        // Override Vehicle?
        if (overrides.vehicleId) {
            const settings = app.transportSettings || this.defaultVehicles();
            const forced = settings.find(v => v.id === overrides.vehicleId);
            if (forced) vehicleType = forced;
        }

        let personnel = this.calculatePersonnel(totalWeight, totalValue);
        // Override Personnel?
        if (overrides.personnelList) {
            personnel = {
                list: overrides.personnelList,
                total: overrides.personnelList.reduce((sum, p) => sum + p.count, 0)
            };
        }

        const cost = this.calculateCost(distance, vehicleType, personnel);

        return {
            distance,
            vehicleType,
            personnel,
            cost,
            duration: Math.ceil(distance / 500) // Rough estimate: 500km per day
        };
    },

    estimateDistance(origin, destination) {
        // Simplified distance estimation
        // In production, use Google Maps Distance Matrix API
        const distances = {
            'louvre-moma': 5837,
            'orsay-prado': 1053,
            'picasso-british': 344
        };

        const key = `${origin}-${destination}`.toLowerCase();
        return distances[key] || 1000;
    },

    selectVehicle(volume, weight, value) {
        // Use configured vehicles
        const vehicles = app.transportSettings || [
            { id: 'van_20m3', type: 'Camion 20m³', capacity: 20, rate: 1.5 },
            { id: 'truck_40m3', type: 'Camion 40m³', capacity: 40, rate: 2.0 },
            { id: 'semi_trailer', type: 'Semi-remorque', capacity: 80, rate: 2.5 }
        ];

        // Sort by capacity ascending
        const availableVehicles = [...vehicles].sort((a, b) => a.capacity - b.capacity);

        // Find smallest vehicle that fits volume
        // Simple logic: if volume fits, take it. If volume > max capacity, take max.
        // In reality we might need multiple trucks, but let's stick to simple "biggest truck needed" logic for now.

        let selected = availableVehicles.find(v => v.capacity >= volume);
        if (!selected) selected = availableVehicles[availableVehicles.length - 1];

        // Heavy weight override? (e.g. > 8000kg needs heavy truck)
        if (weight > 8000 && selected.capacity < 40) {
            // Upgrade to at least mid-size if heavy
            selected = availableVehicles.find(v => v.capacity >= 40) || selected;
        }

        return selected;
    },

    calculatePersonnel(weight, value) {
        let handlersCount = Math.ceil(weight / 500) + 1;

        const settings = app.personnelSettings || [];
        const personnelList = [];

        // Find Handler Type
        const h = settings.find(p => p.id === 'handler' || p.type.toLowerCase().includes('manutention')) ||
            (settings.length > 0 ? settings[0] : { id: 'handler', rate: 250 });

        personnelList.push({
            typeId: h.id,
            count: handlersCount
        });

        // Add Courier if value high
        if (value > 500000) {
            const c = settings.find(p => p.id === 'courier' || p.type.toLowerCase().includes('convoyeur'));
            if (c) {
                personnelList.push({
                    typeId: c.id,
                    count: 1
                });
            }
        }

        return {
            list: personnelList,
            total: personnelList.reduce((sum, p) => sum + p.count, 0)
        };
    },

    calculateCost(distance, vehicleType, personnel) {
        // Transport
        const transportCost = distance * vehicleType.rate;

        // Personnel
        const duration = Math.ceil(distance / 500); // Days
        const settings = app.personnelSettings || [];

        let personnelDailyCost = 0;

        if (personnel.list) {
            personnel.list.forEach(item => {
                const type = settings.find(p => p.id === item.typeId);
                const rate = type ? type.rate : 0;
                personnelDailyCost += (rate * item.count);
            });
        }

        const personnelCost = personnelDailyCost * duration;

        return {
            transport: transportCost,
            personnel: personnelCost,
            total: transportCost + personnelCost
        };
    }
};

// Module: Regulatory Compliance
const regulatoryChecker = {
    checkCompliance(origin, destination, artworks) {
        const documents = [];
        const warnings = [];

        // Basic documents
        documents.push('Facture pro forma', 'Liste de colisage', 'Bon de transport', 'Assurance tous risques');

        // Check if international
        if (this.isInternational(origin, destination)) {
            documents.push('Carnet ATA', 'Déclaration export temporaire');

            if (!this.isEU(destination)) {
                documents.push('Certificat d\'origine');
                warnings.push('Transport hors UE : prévoir licence d\'exportation si valeur > 150k€');
            }
        }

        // Check for CITES materials
        const hasCITES = artworks.some(a => a.cites);
        if (hasCITES) {
            documents.push('Certificat CITES export', 'Certificat CITES import');
            warnings.push('⚠️ Matières CITES détectées : délai minimum 90 jours pour certificats');
        }

        return {
            documents,
            warnings,
            estimatedDelay: hasCITES ? 90 : 30
        };
    },

    isInternational(origin, destination) {
        return origin !== destination;
    },

    isEU(country) {
        const euCountries = ['france', 'spain', 'germany', 'italy', 'belgium'];
        return euCountries.includes(country.toLowerCase());
    }
};

// Export for use in other modules
if (typeof module !== 'undefined' && module.exports) {
    module.exports = { app, packagingCalculator, transportCalculator, regulatoryChecker };
}
