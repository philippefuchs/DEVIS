// ===========================
// PDF GENERATION MODULE (PROFESSIONAL)
// ===========================

const pdfGenerator = {
    // Generate and Download PDF
    async downloadPDF(quoteData) {
        // STRATEGY: A4 Wrapper Overlay
        // We create an overlay that is EXACTLY the width of A4 (210mm) 
        // and positioned at the far left. This forces html2canvas 
        // to see a viewport that matches the document width.

        // 1. Create Overlay (Constrained to A4)
        const overlay = document.createElement('div');
        overlay.id = 'pdf-generation-overlay';
        overlay.style.position = 'fixed';
        overlay.style.top = '0';
        overlay.style.left = '0';
        overlay.style.width = '210mm';
        overlay.style.height = '100vh';
        overlay.style.zIndex = '99999';
        overlay.style.backgroundColor = 'white';
        overlay.style.overflowY = 'auto'; // Allow internal scroll for long content
        overlay.style.boxShadow = '0 0 20px rgba(0,0,0,0.5)';

        // 2. Content Container
        const contentContainer = document.createElement('div');
        contentContainer.id = 'pdf-content-target';
        contentContainer.style.width = '100%'; // Fills the 210mm overlay
        contentContainer.style.backgroundColor = 'white';
        contentContainer.style.color = 'black';
        contentContainer.style.padding = '0';
        contentContainer.style.margin = '0';
        contentContainer.innerHTML = this.createPrintLayout(quoteData);
        overlay.appendChild(contentContainer);

        // 3. Simple Loader (Fixed on Body, not in overlay to avoid interference)
        const loader = document.createElement('div');
        loader.id = 'pdf-loader';
        loader.innerHTML = '⏳ Génération du PDF...';
        loader.style.position = 'fixed';
        loader.style.top = '20px';
        loader.style.right = '20px';
        loader.style.backgroundColor = '#2563eb';
        loader.style.color = 'white';
        loader.style.padding = '10px 20px';
        loader.style.borderRadius = '5px';
        loader.style.zIndex = '100000';

        document.body.appendChild(overlay);
        document.body.appendChild(loader);

        // 4. Options for html2pdf
        const opt = {
            margin: 0,
            filename: `Devis-${quoteData.quoteNumber}.pdf`,
            image: { type: 'jpeg', quality: 0.98 },
            html2canvas: {
                scale: 2,
                useCORS: true,
                logging: false,
                scrollY: 0,
                scrollX: 0
                // REMOVED: x, y, windowWidth (Let library detect A4 container)
            },
            jsPDF: { unit: 'mm', format: 'a4', orientation: 'portrait' }
        };

        // 5. Generate
        try {
            await new Promise(r => setTimeout(r, 1000));
            // Apply to contentContainer specifically
            await html2pdf().set(opt).from(contentContainer).save();
            console.log('PDF Generated Successfully');
        } catch (err) {
            console.error('PDF Generation Error:', err);
            alert('Erreur: ' + err.message);
        } finally {
            // 6. Cleanup
            if (document.body.contains(overlay)) document.body.removeChild(overlay);
            if (document.body.contains(loader)) document.body.removeChild(loader);
        }
    },


    // Legacy method for preview
    generateQuotePDF(quoteData) {
        return this.createPrintLayout(quoteData); // Return HTML for preview
    },

    createPrintLayout(data) {
        const content = this.createPDFContent(data);
        return `
            <div class="pdf-wrapper">
                <style>
                    /* PDF Specific Styles */
                    .pdf-wrapper {
                        font-family: 'Inter', Helvetica, Arial, sans-serif;
                        color: #1f2937;
                        line-height: 1.5;
                        font-size: 12px;
                        background: white;
                    }
                    
                    .page-break {
                        page-break-before: always;
                    }

                    .pdf-header {
                        display: flex;
                        justify-content: space-between;
                        padding-bottom: 20px;
                        border-bottom: 2px solid #2563eb;
                        margin-bottom: 30px;
                    }

                    .pdf-logo h1 {
                        color: #2563eb;
                        font-size: 24px;
                        margin: 0;
                        text-transform: uppercase;
                        letter-spacing: 1px;
                    }

                    .pdf-company-info {
                        font-size: 10px;
                        color: #6b7280;
                        margin-top: 5px;
                    }

                    .pdf-quote-meta {
                        text-align: right;
                    }

                    .pdf-quote-number {
                        font-size: 18px;
                        font-weight: 700;
                        color: #111827;
                    }

                    .pdf-section-title {
                        font-size: 14px;
                        font-weight: 700;
                        color: #2563eb;
                        text-transform: uppercase;
                        border-bottom: 1px solid #e5e7eb;
                        padding-bottom: 5px;
                        margin-bottom: 15px;
                        margin-top: 25px;
                    }

                    table { width: 100%; border-collapse: collapse; margin-bottom: 15px; }
                    th { background: #f3f4f6; color: #374151; font-weight: 600; padding: 8px; text-align: left; font-size: 10px; }
                    td { border-bottom: 1px solid #e5e7eb; padding: 8px; font-size: 10px; }
                    
                    .pricing-table th, .pricing-table td { text-align: right; }
                    .pricing-table th:first-child, .pricing-table td:first-child { text-align: left; }

                    .total-row td { font-weight: 700; font-size: 12px; background: #f9fafb; border-top: 2px solid #d1d5db; }
                    .grand-total td { background: #2563eb; color: white; font-size: 14px; }

                    .signature-box {
                        border: 1px solid #d1d5db;
                        background: #f9fafb;
                        height: 100px;
                        margin-top: 10px;
                        border-radius: 4px;
                    }

                    /* CGV Page */
                    .cgv-content { font-size: 8px; color: #6b7280; text-align: justify; columns: 2; gap: 20px; }
                    .cgv-content h4 { font-size: 10px; color: #111827; margin-top: 0; }
                </style>

                <!-- PAGE 1: DEVIS -->
                <div class="pdf-page">
                    <div class="pdf-header">
                        <div class="pdf-logo">
                            <h1>GROSPIRON</h1>
                            <div class="pdf-company-info">FINE ART TRANSPORT<br>123 Avenue de l'Art, Paris<br>Siret: 123 456 789 00012</div>
                        </div>
                        <div class="pdf-quote-meta">
                            <div class="pdf-quote-number">DEVIS ${data.quoteNumber}</div>
                            <div>Date: ${new Date(data.date).toLocaleDateString('fr-FR')}</div>
                            <div>Validité: 30 jours</div>
                        </div>
                    </div>

                    <div style="display: flex; gap: 20px; margin-bottom: 30px;">
                        <div style="flex: 1; background: #f9fafb; padding: 15px; border-radius: 4px;">
                            <div style="font-weight: 700; margin-bottom: 5px; color: #4b5563;">EXPÉDITEUR</div>
                            <div>${data.lenderMuseum}</div>
                            <div style="font-size: 10px; margin-top: 5px;">Départ: ${new Date(data.departureDate).toLocaleDateString('fr-FR')}</div>
                        </div>
                        <div style="flex: 1; background: #f9fafb; padding: 15px; border-radius: 4px;">
                            <div style="font-weight: 700; margin-bottom: 5px; color: #4b5563;">DESTINATAIRE</div>
                            <div>${data.borrowerMuseum}</div>
                            <div style="font-size: 10px; margin-top: 5px;">Retour: ${new Date(data.returnDate).toLocaleDateString('fr-FR')}</div>
                        </div>
                    </div>

                    <div class="pdf-section-title">ŒUVRES & EMBALLAGE</div>
                    ${content.artworksList}

                    <div class="pdf-section-title">DÉTAIL FINANCIER</div>
                    ${content.pricingBreakdown}

                    
                    <div style="margin-top: 40px; page-break-inside: avoid;">
                        <div class="pdf-section-title">VALIDATION</div>
                        <div style="display: flex; gap: 20px;">
                            <div style="flex: 1;">
                                <div style="margin-bottom: 5px; font-weight: 600;">Date & Signature Client:</div>
                                <div style="font-size: 9px; color: #6b7280; margin-bottom: 5px;">Précédé de la mention "Bon pour accord"</div>
                                <div class="signature-box"></div>
                            </div>
                            <div style="flex: 1;">
                                <div style="margin-bottom: 5px; font-weight: 600;">Pour Grospiron:</div>
                                <div class="signature-box" style="display: flex; align-items: center; justify-content: center; color: #9ca3af; font-style: italic;">
                                    Signé électroniquement
                                </div>
                            </div>
                        </div>
                    </div>
                </div>

                <!-- PAGE 2: CGV -->
                <div class="page-break"></div>
                <div class="pdf-page">
                    <div class="pdf-section-title" style="margin-top: 0;">CONDITIONS GÉNÉRALES DE VENTE</div>
                    <div class="cgv-content">
                        <h4>1. GÉNÉRALITÉS</h4>
                        <p>Les présentes conditions générales de vente (CGV) s'appliquent à toutes les prestations de transport, d'emballage et de stockage effectuées par la société GROSPIRON (ci-après "le Prestataire"). Toute acceptation de devis vaut acceptation sans réserve des présentes CGV.</p>
                        
                        <h4>2. PRIX ET VALIDITÉ</h4>
                        <p>Les prix indiqués sont hors taxes (HT). La TVA est appliquée au taux en vigueur. Les devis sont valables 30 jours. Au-delà, le Prestataire se réserve le droit de réviser ses tarifs.</p>

                        <h4>3. ASSURANCE</h4>
                        <p>Une assurance "ad valorem" (clou à clou) est incluse pour la valeur déclarée des œuvres. En cas de sinistre, la responsabilité du Prestataire est limitée aux termes du contrat d'assurance souscrit.</p>

                        <h4>4. OBLIGATIONS DU CLIENT</h4>
                        <p>Le Client doit fournir des informations exactes sur la nature, les dimensions et la valeur des œuvres. Il doit s'assurer que les lieux sont accessibles pour la manutention. Tout défaut d'information entraînant des surcoûts sera facturé.</p>
                        
                        <h4>5. ANNULATION</h4>
                        <p>Toute annulation intervenant moins de 72h avant le début de la prestation sera facturée à hauteur de 50% du montant du devis. Moins de 24h : 100%.</p>

                        <h4>6. JURIDICTION</h4>
                        <p>Tout litige relatif à l'interprétation ou l'exécution des présentes sera de la compétence exclusive du Tribunal de Commerce de Paris.</p>
                    </div>
                </div>
            </div>
        `;
    },

    createPDFContent(data) {
        return {
            artworksList: this.generateArtworksTable(data.artworks),
            pricingBreakdown: this.generatePricingTable(data.pricing)
        };
    },

    generateArtworksTable(artworks) {
        if (!artworks || artworks.length === 0) return '<p>Aucune œuvre spécifiée.</p>';
        const rows = artworks.map(a => `
            <tr>
                <td style="font-weight: 600;">${a.title}</td>
                <td>${a.artist}</td>
                <td>${a.dimensions.h}x${a.dimensions.w}x${a.dimensions.d}</td>
                <td>${a.weight}kg</td>
                <td>${this.formatCurrency(a.value)}</td>
            </tr>
        `).join('');
        return `
            <table>
                <thead>
                    <tr>
                        <th>Titre</th>
                        <th>Artiste</th>
                        <th>Dim. (cm)</th>
                        <th>Poids</th>
                        <th>Valeur</th>
                    </tr>
                </thead>
                <tbody>${rows}</tbody>
            </table>
        `;
    },

    generatePricingTable(pricing) {
        if (!pricing) return '';
        const rows = pricing.items.map(item => `
            <tr>
                <td style="text-align: left;">${item.description}</td>
                <td>${item.quantity} ${item.unit}</td>
                <td>${this.formatCurrency(item.unitPrice)}</td>
                <td>${this.formatCurrency(item.total)}</td>
            </tr>
        `).join('');

        return `
            <table class="pricing-table">
                <thead>
                    <tr>
                        <th>Description</th>
                        <th>Qté</th>
                        <th>P.U.</th>
                        <th>Total</th>
                    </tr>
                </thead>
                <tbody>
                    ${rows}
                    <tr class="total-row">
                        <td colspan="3">Sous-total HT</td>
                        <td>${this.formatCurrency(pricing.subtotal)}</td>
                    </tr>
                    <tr>
                        <td colspan="3">TVA (20%)</td>
                        <td>${this.formatCurrency(pricing.vat)}</td>
                    </tr>
                    <tr class="grand-total">
                        <td colspan="3">TOTAL TTC</td>
                        <td>${this.formatCurrency(pricing.totalTTC)}</td>
                    </tr>
                </tbody>
            </table>
        `;
    },

    formatCurrency(amount) {
        return new Intl.NumberFormat('fr-FR', { style: 'currency', currency: 'EUR', minimumFractionDigits: 0 }).format(amount);
    }
};

const demoDataGenerator = {
    generateSampleQuote() {
        return {
            quoteNumber: 'DEVIS-2026-0043',
            date: '2026-01-15',
            lenderMuseum: 'Musée du Louvre, Paris',
            borrowerMuseum: 'MoMA - Museum of Modern Art, New York',
            departureDate: '2026-03-15',
            returnDate: '2026-06-20',
            artworks: [
                { title: 'Les Tournesols', artist: 'Vincent van Gogh', dimensions: { h: 73, w: 58, d: 5 }, weight: 12, value: 850000 },
                { title: 'La Pensée', artist: 'Auguste Rodin', dimensions: { h: 185, w: 45, d: 45 }, weight: 320, value: 420000 },
                { title: 'Nature morte', artist: 'Paul Cézanne', dimensions: { h: 65, w: 81, d: 3 }, weight: 8, value: 720000 }
            ],
            pricing: {
                items: [
                    { description: 'Caisserie et Emballage', quantity: 1, unit: 'ens', unitPrice: 12500, total: 12500 },
                    { description: 'Transport Aérien Sécurisé', quantity: 1, unit: 'forfait', unitPrice: 32800, total: 32800 },
                    { description: 'Formalités Douanières', quantity: 1, unit: 'dossier', unitPrice: 1200, total: 1200 },
                    { description: 'Assurance Clou à Clou', quantity: 1, unit: 'ad val.', unitPrice: 4500, total: 4500 }
                ],
                subtotal: 51000, margin: 10000, marginPercent: 20, totalHT: 51000, vat: 10200, totalTTC: 61200
            }
        };
    }
};

window.pdfGenerator = pdfGenerator;
window.demoDataGenerator = demoDataGenerator;
window.generateDemoPDF = function () {
    // Now creates a download instead of open window
    const data = demoDataGenerator.generateSampleQuote();
    pdfGenerator.downloadPDF(data);
};
