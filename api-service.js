// ===========================
// API INTEGRATION MODULE
// ===========================

const apiService = {
    // Base URLs for free APIs
    apis: {
        nominatim: 'https://nominatim.openstreetmap.org',
        openMeteo: 'https://api.open-meteo.com/v1',
        exchangeRate: 'https://api.exchangerate-api.com/v4/latest',
        openRouteService: 'https://api.openrouteservice.org/v2'
    },

    // Cache for API responses
    cache: new Map(),

    // ===========================
    // GEOCODING (OpenStreetMap Nominatim)
    // ===========================

    async geocodeAddress(address) {
        const cacheKey = `geocode_${address}`;

        // Check cache first
        if (this.cache.has(cacheKey)) {
            return this.cache.get(cacheKey);
        }

        try {
            const url = `${this.apis.nominatim}/search?` + new URLSearchParams({
                q: address,
                format: 'json',
                limit: 1,
                addressdetails: 1
            });

            const response = await fetch(url, {
                headers: {
                    'User-Agent': 'Grospiron-Devis-App/1.0'
                }
            });

            if (!response.ok) {
                throw new Error(`Geocoding failed: ${response.status}`);
            }

            const data = await response.json();

            if (data.length === 0) {
                throw new Error('Address not found');
            }

            const result = {
                lat: parseFloat(data[0].lat),
                lon: parseFloat(data[0].lon),
                displayName: data[0].display_name,
                address: data[0].address
            };

            // Cache the result
            this.cache.set(cacheKey, result);

            return result;
        } catch (error) {
            console.error('Geocoding error:', error);
            throw error;
        }
    },

    // ===========================
    // ROUTE CALCULATION
    // ===========================

    async calculateRoute(origin, destination) {
        try {
            // Geocode both addresses
            const [originCoords, destCoords] = await Promise.all([
                this.geocodeAddress(origin),
                this.geocodeAddress(destination)
            ]);

            // Calculate distance using Haversine formula
            const distance = this.calculateDistance(
                originCoords.lat, originCoords.lon,
                destCoords.lat, destCoords.lon
            );

            // Estimate duration (assuming 80 km/h average)
            const durationHours = distance / 80;

            return {
                origin: originCoords,
                destination: destCoords,
                distance: Math.round(distance),
                duration: Math.round(durationHours * 60), // minutes
                estimatedDays: Math.ceil(distance / 500) // 500km per day
            };
        } catch (error) {
            console.error('Route calculation error:', error);
            throw error;
        }
    },

    // Haversine formula for distance calculation
    calculateDistance(lat1, lon1, lat2, lon2) {
        const R = 6371; // Earth's radius in km
        const dLat = this.toRad(lat2 - lat1);
        const dLon = this.toRad(lon2 - lon1);

        const a = Math.sin(dLat / 2) * Math.sin(dLat / 2) +
            Math.cos(this.toRad(lat1)) * Math.cos(this.toRad(lat2)) *
            Math.sin(dLon / 2) * Math.sin(dLon / 2);

        const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
        const distance = R * c;

        return distance;
    },

    toRad(degrees) {
        return degrees * (Math.PI / 180);
    },

    // ===========================
    // WEATHER FORECAST (Open-Meteo)
    // ===========================

    async getWeatherForecast(lat, lon, startDate, endDate) {
        try {
            const url = `${this.apis.openMeteo}/forecast?` + new URLSearchParams({
                latitude: lat,
                longitude: lon,
                daily: 'temperature_2m_max,temperature_2m_min,precipitation_sum,windspeed_10m_max',
                timezone: 'auto',
                start_date: startDate,
                end_date: endDate
            });

            const response = await fetch(url);

            if (!response.ok) {
                throw new Error(`Weather API failed: ${response.status}`);
            }

            const data = await response.json();

            return {
                location: { lat, lon },
                timezone: data.timezone,
                forecast: data.daily.time.map((date, i) => ({
                    date,
                    tempMax: data.daily.temperature_2m_max[i],
                    tempMin: data.daily.temperature_2m_min[i],
                    precipitation: data.daily.precipitation_sum[i],
                    windSpeed: data.daily.windspeed_10m_max[i]
                }))
            };
        } catch (error) {
            console.error('Weather forecast error:', error);
            throw error;
        }
    },

    // Get weather along route
    async getRouteWeather(route, departureDate) {
        try {
            const start = new Date(departureDate);
            const end = new Date(start);
            end.setDate(end.getDate() + route.estimatedDays);

            const startDateStr = start.toISOString().split('T')[0];
            const endDateStr = end.toISOString().split('T')[0];

            // Get weather for origin and destination
            const [originWeather, destWeather] = await Promise.all([
                this.getWeatherForecast(
                    route.origin.lat,
                    route.origin.lon,
                    startDateStr,
                    endDateStr
                ),
                this.getWeatherForecast(
                    route.destination.lat,
                    route.destination.lon,
                    startDateStr,
                    endDateStr
                )
            ]);

            // Analyze weather conditions
            const warnings = this.analyzeWeatherWarnings(originWeather, destWeather);

            return {
                origin: originWeather,
                destination: destWeather,
                warnings
            };
        } catch (error) {
            console.error('Route weather error:', error);
            return null; // Non-blocking error
        }
    },

    analyzeWeatherWarnings(originWeather, destWeather) {
        const warnings = [];

        // Check for extreme temperatures
        const allTemps = [
            ...originWeather.forecast.map(f => f.tempMax),
            ...destWeather.forecast.map(f => f.tempMax)
        ];

        const maxTemp = Math.max(...allTemps);
        const minTemp = Math.min(...allTemps.map((_, i) =>
            Math.min(originWeather.forecast[i]?.tempMin || 0, destWeather.forecast[i]?.tempMin || 0)
        ));

        if (maxTemp > 30) {
            warnings.push({
                type: 'temperature',
                severity: 'warning',
                message: `Températures élevées prévues (${Math.round(maxTemp)}°C). Prévoir climatisation.`
            });
        }

        if (minTemp < 0) {
            warnings.push({
                type: 'temperature',
                severity: 'warning',
                message: `Températures négatives prévues (${Math.round(minTemp)}°C). Risque de gel.`
            });
        }

        // Check for heavy precipitation
        const totalPrecip = originWeather.forecast.reduce((sum, f) => sum + f.precipitation, 0);
        if (totalPrecip > 50) {
            warnings.push({
                type: 'precipitation',
                severity: 'caution',
                message: `Fortes précipitations prévues (${Math.round(totalPrecip)}mm). Protection supplémentaire recommandée.`
            });
        }

        // Check for strong winds
        const maxWind = Math.max(
            ...originWeather.forecast.map(f => f.windSpeed),
            ...destWeather.forecast.map(f => f.windSpeed)
        );

        if (maxWind > 60) {
            warnings.push({
                type: 'wind',
                severity: 'warning',
                message: `Vents forts prévus (${Math.round(maxWind)} km/h). Sécuriser le chargement.`
            });
        }

        return warnings;
    },

    // ===========================
    // CURRENCY CONVERSION
    // ===========================

    async getExchangeRates(baseCurrency = 'EUR') {
        const cacheKey = `exchange_${baseCurrency}_${new Date().toDateString()}`;

        // Check cache (daily cache)
        if (this.cache.has(cacheKey)) {
            return this.cache.get(cacheKey);
        }

        try {
            const url = `${this.apis.exchangeRate}/${baseCurrency}`;
            const response = await fetch(url);

            if (!response.ok) {
                throw new Error(`Exchange rate API failed: ${response.status}`);
            }

            const data = await response.json();

            const result = {
                base: data.base,
                date: data.date,
                rates: data.rates
            };

            // Cache for the day
            this.cache.set(cacheKey, result);

            return result;
        } catch (error) {
            console.error('Exchange rate error:', error);
            // Return fallback rates
            return {
                base: 'EUR',
                date: new Date().toISOString().split('T')[0],
                rates: {
                    USD: 1.08,
                    GBP: 0.86,
                    CHF: 0.93,
                    JPY: 156.5
                }
            };
        }
    },

    async convertCurrency(amount, from, to) {
        try {
            const rates = await this.getExchangeRates(from);
            const rate = rates.rates[to];

            if (!rate) {
                throw new Error(`Currency ${to} not found`);
            }

            return {
                amount,
                from,
                to,
                rate,
                converted: amount * rate,
                date: rates.date
            };
        } catch (error) {
            console.error('Currency conversion error:', error);
            throw error;
        }
    },

    // ===========================
    // UTILITY FUNCTIONS
    // ===========================

    clearCache() {
        this.cache.clear();
    },

    getCacheSize() {
        return this.cache.size;
    }
};

// ===========================
// ENHANCED TRANSPORT CALCULATOR WITH API
// ===========================

const enhancedTransportCalculator = {
    async calculateTransportWithAPI(originAddress, destinationAddress, departureDate, artworks) {
        try {
            // Calculate route using real geocoding
            const route = await apiService.calculateRoute(originAddress, destinationAddress);

            // Get weather forecast
            const weather = await apiService.getRouteWeather(route, departureDate);

            // Calculate totals
            const totalVolume = artworks.reduce((sum, a) => {
                const vol = (a.dimensions.h * a.dimensions.w * a.dimensions.d) / 1000000;
                return sum + vol;
            }, 0);

            const totalWeight = artworks.reduce((sum, a) => sum + a.weight, 0);
            const totalValue = artworks.reduce((sum, a) => sum + a.value, 0);

            // Select vehicle
            const vehicle = this.selectVehicle(totalVolume, totalWeight, totalValue);

            // Calculate personnel
            const personnel = this.calculatePersonnel(totalWeight, totalValue);

            // Calculate costs
            const cost = this.calculateCost(route.distance, vehicle, personnel);

            return {
                route: {
                    origin: route.origin.displayName,
                    destination: route.destination.displayName,
                    distance: route.distance,
                    duration: route.duration,
                    estimatedDays: route.estimatedDays
                },
                weather,
                vehicle,
                personnel,
                cost,
                totals: {
                    volume: totalVolume,
                    weight: totalWeight,
                    value: totalValue
                }
            };
        } catch (error) {
            console.error('Enhanced transport calculation error:', error);
            throw error;
        }
    },

    selectVehicle(volume, weight, value) {
        if (volume < 20 && weight < 3000) {
            return {
                type: 'Fourgon climatisé 20m³',
                capacity: 20,
                ratePerKm: 1.5,
                features: ['GPS', 'Climatisation']
            };
        } else if (volume < 40 && weight < 8000) {
            return {
                type: 'Camion porteur 40m³',
                capacity: 40,
                ratePerKm: 2.0,
                features: ['GPS', 'Climatisation', 'Suspension pneumatique']
            };
        } else {
            return {
                type: 'Semi-remorque',
                capacity: 80,
                ratePerKm: 2.5,
                features: ['GPS', 'Climatisation', 'Suspension pneumatique', 'Hayon élévateur']
            };
        }
    },

    calculatePersonnel(weight, value) {
        let handlers = Math.ceil(weight / 500) + 1;
        const needsCourier = value > 500000;

        return {
            handlers,
            courier: needsCourier,
            total: handlers + (needsCourier ? 1 : 0),
            breakdown: [
                { role: 'Chauffeur', count: 1 },
                { role: 'Manutentionnaire', count: handlers - 1 },
                ...(needsCourier ? [{ role: 'Convoyeur agréé', count: 1 }] : [])
            ]
        };
    },

    calculateCost(distance, vehicle, personnel) {
        const transportCost = distance * vehicle.ratePerKm;
        const days = Math.ceil(distance / 500);
        const personnelCost = personnel.total * 250 * days;

        return {
            transport: Math.round(transportCost),
            personnel: Math.round(personnelCost),
            total: Math.round(transportCost + personnelCost),
            breakdown: {
                vehicleRate: `${vehicle.ratePerKm}€/km`,
                distance: `${distance} km`,
                days,
                personnelRate: '250€/jour/personne'
            }
        };
    }
};

// Make available globally
if (typeof window !== 'undefined') {
    window.apiService = apiService;
    window.enhancedTransportCalculator = enhancedTransportCalculator;
}
