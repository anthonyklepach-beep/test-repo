const API_BASE = 'https://api.open-meteo.com/v1';
const GEOCODING_API = 'https://geocoding-api.open-meteo.com/v1';

const elements = {
    cityInput: document.getElementById('cityInput'),
    searchBtn: document.getElementById('searchBtn'),
    locationBtn: document.getElementById('locationBtn'),
    loading: document.getElementById('loading'),
    error: document.getElementById('error'),
    weatherInfo: document.getElementById('weatherInfo'),
    cityName: document.getElementById('cityName'),
    temperature: document.getElementById('temperature'),
    weatherCondition: document.getElementById('weatherCondition'),
    feelsLike: document.getElementById('feelsLike'),
    humidity: document.getElementById('humidity'),
    windSpeed: document.getElementById('windSpeed'),
    pressure: document.getElementById('pressure'),
    forecastContainer: document.getElementById('forecastContainer'),
};

elements.searchBtn.addEventListener('click', () => {
    const city = elements.cityInput.value.trim();
    if (city) {
        searchWeather(city);
    }
});

elements.cityInput.addEventListener('keypress', (e) => {
    if (e.key === 'Enter') {
        const city = elements.cityInput.value.trim();
        if (city) {
            searchWeather(city);
        }
    }
});

elements.locationBtn.addEventListener('click', getLocationWeather);

function showLoading() {
    elements.loading.classList.remove('hidden');
    elements.error.classList.add('hidden');
    elements.weatherInfo.classList.add('hidden');
}

function showError(message) {
    elements.error.textContent = message;
    elements.error.classList.remove('hidden');
    elements.loading.classList.add('hidden');
    elements.weatherInfo.classList.add('hidden');
}

function showWeather(data) {
    elements.loading.classList.add('hidden');
    elements.error.classList.add('hidden');
    elements.weatherInfo.classList.remove('hidden');
}

async function searchWeather(city) {
    showLoading();

    try {
        const coordinates = await getCoordinates(city);
        if (!coordinates) {
            showError(`City "${city}" not found. Please try another search.`);
            return;
        }

        await fetchAndDisplayWeather(coordinates.lat, coordinates.lon, city);
    } catch (err) {
        showError('Failed to fetch weather data. Please try again.');
        console.error(err);
    }
}

async function getCoordinates(city) {
    const response = await fetch(
        `${GEOCODING_API}/search?name=${encodeURIComponent(city)}&count=1&language=en&format=json`
    );

    const data = await response.json();

    if (!data.results || data.results.length === 0) {
        return null;
    }

    const result = data.results[0];
    return {
        lat: result.latitude,
        lon: result.longitude,
        name: result.name,
        country: result.country,
    };
}

async function getLocationWeather() {
    showLoading();

    if (!navigator.geolocation) {
        showError('Geolocation is not supported by your browser.');
        return;
    }

    navigator.geolocation.getCurrentPosition(
        async (position) => {
            try {
                const { latitude, longitude } = position.coords;
                const city = await getLocationName(latitude, longitude);
                await fetchAndDisplayWeather(latitude, longitude, city);
            } catch (err) {
                showError('Failed to fetch weather data. Please try again.');
                console.error(err);
            }
        },
        () => {
            showError('Unable to access your location. Please enable location services.');
        }
    );
}

async function getLocationName(lat, lon) {
    try {
        const response = await fetch(
            `${GEOCODING_API}/reverse?latitude=${lat}&longitude=${lon}&language=en&format=json`
        );
        const data = await response.json();

        if (data.results && data.results.length > 0) {
            const result = data.results[0];
            return result.name || `${lat.toFixed(2)}, ${lon.toFixed(2)}`;
        }
    } catch (err) {
        console.error('Failed to get location name:', err);
    }

    return `${lat.toFixed(2)}, ${lon.toFixed(2)}`;
}

async function fetchAndDisplayWeather(lat, lon, cityName) {
    try {
        const response = await fetch(
            `${API_BASE}/forecast?latitude=${lat}&longitude=${lon}&current=temperature_2m,relative_humidity_2m,weather_code,wind_speed_10m,apparent_temperature,pressure_msl&daily=weather_code,temperature_2m_max,temperature_2m_min&temperature_unit=fahrenheit&wind_speed_unit=mph&forecast_days=6`
        );

        if (!response.ok) {
            throw new Error('Failed to fetch weather');
        }

        const data = await response.json();
        displayWeather(data, cityName);
        showWeather(data);
    } catch (err) {
        showError('Failed to fetch weather data. Please try again.');
        console.error(err);
    }
}

function displayWeather(data, cityName) {
    const current = data.current;

    elements.cityName.textContent = cityName;
    elements.temperature.textContent = `${Math.round(current.temperature_2m)}°F`;
    elements.weatherCondition.textContent = getWeatherDescription(current.weather_code);
    elements.feelsLike.textContent = `${Math.round(current.apparent_temperature)}°F`;
    elements.humidity.textContent = `${current.relative_humidity_2m}%`;
    elements.windSpeed.textContent = `${Math.round(current.wind_speed_10m)} mph`;
    elements.pressure.textContent = `${Math.round(current.pressure_msl)} mb`;

    displayForecast(data.daily);
}

function displayForecast(daily) {
    elements.forecastContainer.innerHTML = '';

    for (let i = 1; i < daily.time.length; i++) {
        const date = new Date(daily.time[i]);
        const dayName = date.toLocaleDateString('en-US', { weekday: 'short' });
        const maxTemp = Math.round(daily.temperature_2m_max[i]);
        const minTemp = Math.round(daily.temperature_2m_min[i]);
        const condition = getWeatherDescription(daily.weather_code[i]);

        const forecastDay = document.createElement('div');
        forecastDay.className = 'forecast-day';
        forecastDay.innerHTML = `
            <div class="forecast-day-name">${dayName}</div>
            <div class="forecast-temp">${maxTemp}°</div>
            <div style="font-size: 12px; color: #999;">${minTemp}°</div>
            <div class="forecast-condition">${condition}</div>
        `;

        elements.forecastContainer.appendChild(forecastDay);
    }
}

function getWeatherDescription(code) {
    const weatherCodes = {
        0: 'Clear Sky',
        1: 'Mainly Clear',
        2: 'Partly Cloudy',
        3: 'Overcast',
        45: 'Foggy',
        48: 'Foggy',
        51: 'Light Drizzle',
        53: 'Moderate Drizzle',
        55: 'Dense Drizzle',
        61: 'Slight Rain',
        63: 'Moderate Rain',
        65: 'Heavy Rain',
        71: 'Slight Snow',
        73: 'Moderate Snow',
        75: 'Heavy Snow',
        77: 'Snow Grains',
        80: 'Slight Rain Showers',
        81: 'Moderate Rain Showers',
        82: 'Violent Rain Showers',
        85: 'Slight Snow Showers',
        86: 'Heavy Snow Showers',
        95: 'Thunderstorm',
        96: 'Thunderstorm with Hail',
        99: 'Thunderstorm with Hail',
    };

    return weatherCodes[code] || 'Unknown';
}

window.addEventListener('load', () => {
    getLocationWeather();
});
