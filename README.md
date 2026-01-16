# Application de Devis Transport d'Œuvres d'Art - Prototype

## 🚀 Prototype Fonctionnel

Ce prototype démontre les fonctionnalités clés de l'application de devis pour le transport d'œuvres d'art.

### ✨ Fonctionnalités Implémentées

#### 1. Dashboard
- **KPIs en temps réel** : Devis du mois, en attente, validés, CA YTD
- **Liste des devis récents** avec statuts visuels
- **Navigation intuitive** vers la création de nouveaux devis

#### 2. Création de Devis (Multi-étapes)
- **Étape 1 : Informations Projet**
  - Sélection musées prêteur/emprunteur
  - Type d'exposition
  - Dates clés avec validation automatique
  - Alerte si délai < 30 jours

- **Étape 2 : Catalogue Œuvres**
  - Ajout manuel d'œuvres
  - Caractéristiques complètes (dimensions, poids, valeur)
  - Détection automatique matières CITES
  - Gestion des œuvres fragiles

- **Étape 3 : Conditionnement** (À venir)
  - Recommandations automatiques de caisses
  - Calcul dimensions optimales
  - Estimation coûts

- **Étape 4 : Transport** (À venir)
  - Calcul itinéraire
  - Sélection véhicule automatique
  - Estimation ressources humaines

- **Étape 5 : Réglementation** (À venir)
  - Checklist documents par pays
  - Alertes CITES
  - Calcul frais douaniers

- **Étape 6 : Tarification** (À venir)
  - Calcul automatique complet
  - Ajustements manuels
  - Génération PDF

### 🎨 Design System

**Esthétique Premium :**
- Palette de couleurs moderne avec gradients
- Typographie Inter pour une lisibilité optimale
- Animations fluides et micro-interactions
- Design responsive (mobile-first)

**Composants :**
- Cards avec hover effects
- Boutons avec états visuels clairs
- Badges de statut colorés
- Formulaires avec validation en temps réel
- Indicateur de sauvegarde automatique

### 🧠 Algorithmes Métier

#### Calcul de Conditionnement
```javascript
// Recommandation automatique basée sur :
- Fragilité de l'œuvre
- Valeur assurée
- Dimensions
- Poids
→ Sélection type de caisse optimal
→ Calcul dimensions avec marges de sécurité
→ Estimation coût
```

#### Calcul de Transport
```javascript
// Optimisation basée sur :
- Distance (API cartographie)
- Volume total
- Poids total
- Valeur totale
→ Sélection véhicule adapté
→ Calcul personnel nécessaire
→ Estimation coût transport
```

#### Vérification Réglementaire
```javascript
// Checklist automatique :
- Documents nationaux/internationaux
- Détection besoins CITES
- Alertes délais critiques
- Calcul frais douaniers
```

### 📂 Structure des Fichiers

```
Grospiron - devis/
├── index.html          # Structure HTML principale
├── styles.css          # Design system complet
├── app.js              # Logique applicative
└── README.md           # Cette documentation
```

### 🚀 Lancement du Prototype

1. **Ouvrir le fichier** `index.html` dans un navigateur moderne
2. **Explorer le dashboard** avec les KPIs et devis récents
3. **Créer un nouveau devis** via le bouton "Nouveau devis"
4. **Naviguer entre les étapes** du workflow

### 🔄 Prochaines Étapes

**Court terme :**
- [ ] Implémenter les étapes 3-6 du workflow
- [ ] Ajouter le générateur PDF
- [ ] Intégrer l'API Google Maps
- [ ] Créer le système de modals pour édition détaillée

**Moyen terme :**
- [ ] Backend API (Node.js + PostgreSQL)
- [ ] Authentification utilisateurs
- [ ] Système de permissions
- [ ] Export Excel/PDF avancé

**Long terme :**
- [ ] Application mobile (React Native)
- [ ] Intelligence artificielle (recommandations ML)
- [ ] Intégration ERP
- [ ] Portail client

### 💡 Notes Techniques

**Technologies utilisées :**
- HTML5 sémantique
- CSS3 avec variables CSS (design tokens)
- JavaScript ES6+ (vanilla, pas de framework)
- Architecture modulaire et maintenable

**Compatibilité :**
- Chrome, Firefox, Safari, Edge (versions récentes)
- Responsive : Desktop, Tablet, Mobile

**Performance :**
- Chargement initial < 1s
- Animations 60fps
- Optimisé pour la production

---

**Version :** 1.0.0 (Prototype)  
**Date :** Janvier 2026  
**Auteur :** Digital Equity
