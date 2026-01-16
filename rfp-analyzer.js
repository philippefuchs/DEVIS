// ===========================
// RFP (REQUEST FOR PROPOSAL) ANALYSIS MODULE
// ===========================

const rfpAnalyzer = {
    // Keywords for automatic detection
    keywords: {
        artworks: ['œuvre', 'tableau', 'sculpture', 'peinture', 'objet d\'art', 'collection'],
        museums: ['musée', 'museum', 'galerie', 'exposition', 'collection'],
        dates: ['date', 'départ', 'retour', 'installation', 'vernissage', 'exposition'],
        locations: ['paris', 'new york', 'madrid', 'londres', 'berlin', 'rome'],
        transport: ['transport', 'acheminement', 'livraison', 'convoyage'],
        packaging: ['emballage', 'conditionnement', 'caisse', 'protection'],
        insurance: ['assurance', 'valeur', 'garantie', 'couverture'],
        customs: ['douane', 'export', 'import', 'carnet ata', 'cites']
    },

    // Analyze RFP document
    analyzeRFP(text) {
        const analysis = {
            detectedElements: {},
            confidence: {},
            missingInfo: [],
            questions: [],
            estimatedComplexity: 'medium'
        };

        // Detect artworks information
        analysis.detectedElements.artworks = this.detectArtworks(text);
        analysis.confidence.artworks = analysis.detectedElements.artworks.count > 0 ? 'high' : 'low';

        // Detect museums/locations
        analysis.detectedElements.locations = this.detectLocations(text);
        analysis.confidence.locations = analysis.detectedElements.locations.origin && analysis.detectedElements.locations.destination ? 'high' : 'low';

        // Detect dates
        analysis.detectedElements.dates = this.detectDates(text);
        analysis.confidence.dates = analysis.detectedElements.dates.length > 0 ? 'medium' : 'low';

        // Detect special requirements
        analysis.detectedElements.requirements = this.detectRequirements(text);

        // Identify missing information
        analysis.missingInfo = this.identifyMissingInfo(analysis.detectedElements);

        // Generate intelligent questions
        analysis.questions = this.generateQuestions(analysis.detectedElements, analysis.missingInfo);

        // Estimate complexity
        analysis.estimatedComplexity = this.estimateComplexity(analysis.detectedElements);

        return analysis;
    },

    // Detect artworks in text
    detectArtworks(text) {
        const artworks = {
            count: 0,
            mentions: [],
            hasDetails: false
        };

        // Look for numbers indicating quantity
        const quantityPatterns = [
            /(\d+)\s*(œuvres?|tableaux?|sculptures?|peintures?)/gi,
            /collection\s+de\s+(\d+)/gi
        ];

        quantityPatterns.forEach(pattern => {
            const matches = text.matchAll(pattern);
            for (const match of matches) {
                const count = parseInt(match[1]);
                if (count > artworks.count) {
                    artworks.count = count;
                }
                artworks.mentions.push(match[0]);
            }
        });

        // Check for detailed descriptions
        const detailPatterns = [
            /dimensions?\s*:?\s*\d+/i,
            /poids\s*:?\s*\d+/i,
            /valeur\s*:?\s*\d+/i,
            /artiste\s*:?\s*[A-Z]/i
        ];

        artworks.hasDetails = detailPatterns.some(pattern => pattern.test(text));

        return artworks;
    },

    // Detect locations
    detectLocations(text) {
        const locations = {
            origin: null,
            destination: null,
            mentions: []
        };

        // Common museum patterns
        const museumPatterns = [
            /musée\s+([A-Z][a-zé\s]+)/gi,
            /museum\s+of\s+([A-Z][a-z\s]+)/gi,
            /(louvre|orsay|pompidou|moma|prado|british\s+museum)/gi
        ];

        museumPatterns.forEach(pattern => {
            const matches = text.matchAll(pattern);
            for (const match of matches) {
                locations.mentions.push(match[0]);
            }
        });

        // Try to identify origin and destination - improved regex to be less greedy
        // Stops after 10 words or at a punctuation mark
        const fromPattern = /(?:de|depuis|from)\s+(?:le\s+)?((?:[A-Z][a-zéÀ-ÿ\s\-]+(?:\s+museum|\s+musée)?){1,10})/i;
        const toPattern = /(?:vers|à|pour|to)\s+(?:le\s+)?((?:[A-Z][a-zéÀ-ÿ\s\-]+(?:\s+museum|\s+musée)?){1,10})/i;

        const fromMatch = text.match(fromPattern);
        const toMatch = text.match(toPattern);

        if (fromMatch) locations.origin = fromMatch[1].trim();
        if (toMatch) locations.destination = toMatch[1].trim();

        return locations;
    },

    // Detect dates
    detectDates(text) {
        const dates = [];

        // French date patterns
        const datePatterns = [
            /(\d{1,2})[\/\-](\d{1,2})[\/\-](\d{4})/g,
            /(\d{1,2})\s+(janvier|février|mars|avril|mai|juin|juillet|août|septembre|octobre|novembre|décembre)\s+(\d{4})/gi
        ];

        datePatterns.forEach(pattern => {
            const matches = text.matchAll(pattern);
            for (const match of matches) {
                dates.push(match[0]);
            }
        });

        return dates;
    },

    // Detect special requirements
    detectRequirements(text) {
        const requirements = {
            climate: /climat|température|humidité/i.test(text),
            security: /sécurité|surveillance|convoyeur/i.test(text),
            insurance: /assurance|garantie/i.test(text),
            customs: /douane|export|import|carnet\s+ata/i.test(text),
            cites: /cites|ivoire|écaille|espèces\s+protégées/i.test(text),
            fragile: /fragile|précieux|délicat/i.test(text),
            installation: /installation|accrochage|montage/i.test(text)
        };

        return requirements;
    },

    // Identify missing information
    identifyMissingInfo(elements) {
        const missing = [];

        if (!elements.artworks || elements.artworks.count === 0) {
            missing.push({
                category: 'artworks',
                severity: 'critical',
                message: 'Nombre d\'œuvres non spécifié'
            });
        }

        if (!elements.artworks?.hasDetails) {
            missing.push({
                category: 'artworks',
                severity: 'high',
                message: 'Détails des œuvres manquants (dimensions, poids, valeur)'
            });
        }

        if (!elements.locations?.origin) {
            missing.push({
                category: 'locations',
                severity: 'critical',
                message: 'Lieu de départ non identifié'
            });
        }

        if (!elements.locations?.destination) {
            missing.push({
                category: 'locations',
                severity: 'critical',
                message: 'Lieu de destination non identifié'
            });
        }

        if (elements.dates.length === 0) {
            missing.push({
                category: 'dates',
                severity: 'high',
                message: 'Aucune date mentionnée'
            });
        }

        return missing;
    },

    // Generate intelligent questions
    generateQuestions(elements, missingInfo) {
        const questions = [];

        // Critical missing information
        missingInfo.forEach(item => {
            if (item.severity === 'critical') {
                questions.push({
                    category: item.category,
                    priority: 'high',
                    question: this.getQuestionForMissing(item),
                    type: 'required'
                });
            }
        });

        // Artwork details
        if (!elements.artworks?.hasDetails) {
            questions.push({
                category: 'artworks',
                priority: 'high',
                question: 'Pouvez-vous fournir pour chaque œuvre : dimensions (H×L×P), poids, valeur d\'assurance, et état de conservation ?',
                type: 'required'
            });
        }

        // Packaging preferences
        if (elements.artworks?.count > 0) {
            questions.push({
                category: 'packaging',
                priority: 'medium',
                question: 'Avez-vous des caisses existantes réutilisables ou souhaitez-vous des caisses sur mesure ?',
                type: 'optional'
            });
        }

        // Access constraints
        questions.push({
            category: 'logistics',
            priority: 'medium',
            question: 'Y a-t-il des contraintes d\'accès particulières (étages, largeur de porte, horaires) sur les sites de départ et d\'arrivée ?',
            type: 'optional'
        });

        // Special requirements
        if (elements.requirements.cites) {
            questions.push({
                category: 'regulatory',
                priority: 'high',
                question: 'Disposez-vous déjà des certificats CITES ou devons-nous les obtenir ? (Délai : 90 jours minimum)',
                type: 'required'
            });
        }

        if (elements.requirements.climate) {
            questions.push({
                category: 'technical',
                priority: 'medium',
                question: 'Quelles sont les conditions climatiques requises (température, humidité) ?',
                type: 'required'
            });
        }

        // Budget and timeline
        questions.push({
            category: 'commercial',
            priority: 'medium',
            question: 'Avez-vous un budget indicatif et une date limite de réponse pour ce devis ?',
            type: 'optional'
        });

        return questions;
    },

    getQuestionForMissing(item) {
        const questionMap = {
            'artworks': 'Combien d\'œuvres doivent être transportées ?',
            'locations': item.message.includes('départ') ?
                'Quel est le lieu de départ exact (musée, adresse complète) ?' :
                'Quel est le lieu de destination exact (musée, adresse complète) ?',
            'dates': 'Quelles sont les dates souhaitées pour le transport (départ, installation, retour) ?'
        };

        return questionMap[item.category] || item.message;
    },

    // Estimate project complexity
    estimateComplexity(elements) {
        let score = 0;

        // Number of artworks
        if (elements.artworks?.count > 20) score += 3;
        else if (elements.artworks?.count > 10) score += 2;
        else if (elements.artworks?.count > 0) score += 1;

        // International transport
        const isInternational = elements.locations?.mentions.some(loc =>
            /new york|london|madrid|berlin|rome/i.test(loc)
        );
        if (isInternational) score += 2;

        // Special requirements
        const reqCount = Object.values(elements.requirements || {}).filter(Boolean).length;
        score += Math.min(reqCount, 3);

        if (score >= 6) return 'high';
        if (score >= 3) return 'medium';
        return 'low';
    }
};

// ===========================
// RFP RESPONSE GENERATOR
// ===========================

const rfpResponseGenerator = {
    // Generate complete response from analysis
    generateResponse(analysis, userAnswers = {}) {
        const response = {
            summary: this.generateSummary(analysis),
            scope: this.generateScope(analysis, userAnswers),
            methodology: this.generateMethodology(analysis),
            timeline: this.generateTimeline(analysis, userAnswers),
            pricing: this.generatePricingStructure(analysis),
            nextSteps: this.generateNextSteps(analysis)
        };

        return response;
    },

    generateSummary(analysis) {
        const complexity = analysis.estimatedComplexity;
        const artworkCount = analysis.detectedElements.artworks?.count || 0;

        return {
            title: 'Réponse à votre appel d\'offres - Transport d\'œuvres d\'art',
            intro: `Nous avons analysé votre demande concernant le transport de ${artworkCount > 0 ? artworkCount + ' œuvres' : 'votre collection'}.`,
            complexity: `Complexité estimée : ${complexity === 'high' ? 'Élevée' : complexity === 'medium' ? 'Moyenne' : 'Standard'}`,
            confidence: this.calculateOverallConfidence(analysis)
        };
    },

    generateScope(analysis, userAnswers) {
        return {
            artworks: analysis.detectedElements.artworks,
            route: {
                origin: analysis.detectedElements.locations?.origin || userAnswers.origin,
                destination: analysis.detectedElements.locations?.destination || userAnswers.destination
            },
            services: this.determineServices(analysis)
        };
    },

    generateMethodology(analysis) {
        const steps = [
            {
                phase: 'Préparation',
                tasks: [
                    'Visite technique des sites',
                    'Constat d\'état des œuvres',
                    'Fabrication des caisses sur mesure'
                ]
            },
            {
                phase: 'Emballage',
                tasks: [
                    'Décrochage des œuvres',
                    'Protection et calage',
                    'Mise en caisse sécurisée'
                ]
            },
            {
                phase: 'Transport',
                tasks: [
                    'Chargement avec manutention spécialisée',
                    'Transport climatisé et sécurisé',
                    'Convoyage si requis'
                ]
            },
            {
                phase: 'Installation',
                tasks: [
                    'Déchargement et déballage',
                    'Installation sur site',
                    'Constat d\'état final'
                ]
            }
        ];

        if (analysis.detectedElements.requirements?.customs) {
            steps.splice(2, 0, {
                phase: 'Formalités douanières',
                tasks: [
                    'Préparation documents export/import',
                    'Obtention certificats nécessaires',
                    'Coordination avec transitaires'
                ]
            });
        }

        return steps;
    },

    generateTimeline(analysis, userAnswers) {
        const baseTimeline = {
            preparation: 15, // days
            packaging: 5,
            transport: 3,
            installation: 2
        };

        // Adjust based on complexity
        if (analysis.estimatedComplexity === 'high') {
            baseTimeline.preparation += 10;
            baseTimeline.packaging += 3;
        }

        // Add customs time if needed
        if (analysis.detectedElements.requirements?.customs) {
            baseTimeline.customs = 30;
        }

        if (analysis.detectedElements.requirements?.cites) {
            baseTimeline.cites = 90;
        }

        return baseTimeline;
    },

    generatePricingStructure(analysis) {
        return {
            categories: [
                'Conditionnement (caisses, matériaux, emballage)',
                'Transport (véhicule, carburant, péages)',
                'Manutention (personnel spécialisé)',
                'Assurance tous risques',
                'Formalités administratives',
                'Prestations annexes'
            ],
            note: 'Le devis détaillé sera fourni après réception des informations complémentaires.'
        };
    },

    generateNextSteps(analysis) {
        const steps = [
            {
                step: 1,
                action: 'Répondre aux questions complémentaires',
                deadline: '3 jours ouvrés'
            },
            {
                step: 2,
                action: 'Visite technique des sites (si nécessaire)',
                deadline: '1 semaine'
            },
            {
                step: 3,
                action: 'Réception du devis détaillé',
                deadline: '5 jours après réception des informations'
            }
        ];

        return steps;
    },

    determineServices(analysis) {
        const services = ['Transport', 'Emballage', 'Assurance'];

        if (analysis.detectedElements.requirements?.installation) {
            services.push('Installation');
        }

        if (analysis.detectedElements.requirements?.customs) {
            services.push('Formalités douanières');
        }

        if (analysis.detectedElements.requirements?.security) {
            services.push('Convoyage sécurisé');
        }

        return services;
    },

    calculateOverallConfidence(analysis) {
        const confidences = Object.values(analysis.confidence);
        const highCount = confidences.filter(c => c === 'high').length;
        const total = confidences.length;

        const percentage = (highCount / total) * 100;

        if (percentage >= 75) return { level: 'high', percentage: Math.round(percentage) };
        if (percentage >= 50) return { level: 'medium', percentage: Math.round(percentage) };
        return { level: 'low', percentage: Math.round(percentage) };
    }
};

// Make available globally
if (typeof window !== 'undefined') {
    window.rfpAnalyzer = rfpAnalyzer;
    window.rfpResponseGenerator = rfpResponseGenerator;
}
