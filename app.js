const API_KEY = 'c197e85507a8584410af3c18496d387f'; 
const BASE_URL = 'https://api.openweathermap.org/data/2.5/';
const STORAGE_KEY = 'weatherFavorites';

let currentCity = 'Jakarta'; 
let isCelsius = true;
let updateInterval;
const UPDATE_INTERVAL_MS = 300000; 
let myChart = null; 
let favorites = [];

function loadFavorites() {
    const saved = localStorage.getItem(STORAGE_KEY);
    favorites = saved ? JSON.parse(saved) : ['Jakarta', 'London', 'Tokyo', 'Bali'];
    renderFavoriteTags();
}

function saveFavorite(city) {
    if (!favorites.includes(city)) {
        favorites.push(city);
        localStorage.setItem(STORAGE_KEY, JSON.stringify(favorites));
        renderFavoriteTags();
        setStatus(`${city} added to favorites!`, 'success');
    } else {
        setStatus(`${city} is already in favorites.`, 'error');
    }
}

function removeFavorite(city) {
    favorites = favorites.filter(fav => fav !== city);
    localStorage.setItem(STORAGE_KEY, JSON.stringify(favorites));
    renderFavoriteTags();
    setStatus(`${city} removed from favorites.`, 'error');
}

function renderFavoriteTags() {
    const container = document.getElementById('favoriteTags');
    let html = '';
    
    if (favorites.length === 0) {
        html = '<p style="color: #999;">No favorites saved yet.</p>';
    } else {
        favorites.forEach(city => {
            html += `
                <span class="city-tag" onclick="searchCity('${city}')">
                    ${city}
                </span>
            `;
        });
    }
    container.innerHTML = html;
}

function convertTemp(K, toCelsius) {
    if (toCelsius) {
        return Math.round(K - 273.15); 
    } else {
        return Math.round((K - 273.15) * 9/5 + 32); 
    }
}

function getWeatherIconUrl(iconCode) {
    return `https://openweathermap.org/img/wn/${iconCode}@2x.png`;
}

function setStatus(message, type = 'success') {
    const statusDiv = document.getElementById('statusMessage');
    statusDiv.textContent = message;
    statusDiv.className = type;
    statusDiv.style.display = 'block';
    
    setTimeout(() => {
        statusDiv.style.display = 'none';
    }, 5000);
}

function setLoading(isLoading) {
    document.getElementById('loadingIndicator').style.display = isLoading ? 'block' : 'none';
    document.getElementById('refreshButton').disabled = isLoading;
}

async function fetchCurrentWeather(city) {
    if (!API_KEY) {
        setStatus('⚠️ API Key OpenWeatherMap belum diatur!', 'error');
        return null;
    }

    const url = `${BASE_URL}weather?q=${city}&appid=${API_KEY}`;
    
    try {
        const response = await fetch(url);
        if (!response.ok) {
            if (response.status === 404) {
                throw new Error(`City not found: ${city}`);
            }
            throw new Error(`HTTP Error: ${response.status}`);
        }
        const data = await response.json();
        return data;
    } catch (error) {
        throw new Error('Failed to fetch current weather: ' + error.message);
    }
}

async function fetchForecast(city) {
    if (!API_KEY) return null;
    
    const url = `${BASE_URL}forecast?q=${city}&appid=${API_KEY}`;

    try {
        const response = await fetch(url);
        if (!response.ok) throw new Error(`HTTP Error: ${response.status}`);
        
        const data = await response.json();
        return data;
    } catch (error) {
        throw new Error('Failed to fetch forecast: ' + error.message);
    }
}

async function fetchAllWeather(city) {
    setLoading(true);
    displayCurrentWeather(null); 
    document.getElementById('forecastGrid').innerHTML = '<p style="text-align:center;">Loading...</p>';

    try {
        const [currentData, forecastData] = await Promise.all([
            fetchCurrentWeather(city),
            fetchForecast(city)
        ]);
        
        displayCurrentWeather(currentData);
        displayForecast(forecastData);
        
        currentCity = currentData.name; 
        setStatus(`✅ Weather data for ${currentCity} loaded successfully!`);
        startAutoUpdate(); 
        
        renderFavoriteTags();

    } catch (error) {
        console.error('Error fetching data:', error);
        setStatus('❌ ' + error.message, 'error');
        displayCurrentWeather(null);
        document.getElementById('forecastGrid').innerHTML = '<p style="text-align:center; color:red;">' + error.message + '</p>';
    }
    setLoading(false);
}

function displayCurrentWeather(data) {
    const displayDiv = document.getElementById('weatherDisplay');
    const unit = isCelsius ? '&deg;C' : '&deg;F';

    if (!data) {
        displayDiv.innerHTML = `<p style="text-align: center; color: #6c757d;">Enter a city to see the weather.</p>`;
        return;
    }
    
    const isSaved = favorites.includes(data.name);
    const favoriteBtn = isSaved ? 
        `<button class="remove-button" onclick="removeFavorite('${data.name}')"><i class="fas fa-trash"></i> Remove Favorite</button>` :
        `<button class="save-button" onclick="saveFavorite('${data.name}')"><i class="fas fa-heart"></i> Save City</button>`;

    const temp = convertTemp(data.main.temp, isCelsius);
    const feelsLike = convertTemp(data.main.feels_like, isCelsius);
    const windSpeed = data.wind.speed.toFixed(1); 
    const timestamp = new Date(data.dt * 1000).toLocaleString();
    
    displayDiv.innerHTML = `
        <div class="favorite-controls">
            ${favoriteBtn}
        </div>
        <div class="main-info">
            <div class="location-info">
                <h2>${data.name}, ${data.sys.country}</h2>
                <p>Last Update: ${timestamp}</p>
                <p style="font-style: italic;">${data.weather[0].description}</p>
            </div>
            <div class="temp-icon">
                <h2>${temp}${unit}</h2>
                <img src="${getWeatherIconUrl(data.weather[0].icon)}" alt="${data.weather[0].description}">
            </div>
        </div>
        <div class="details">
            <div class="detail-item">
                <i class="fas fa-temperature-half"></i> Feels Like
                <div class="value">${feelsLike}${unit}</div>
            </div>
            <div class="detail-item">
                <i class="fas fa-water"></i> Humidity
                <div class="value">${data.main.humidity}%</div>
            </div>
            <div class="detail-item">
                <i class="fas fa-wind"></i> Wind Speed
                <div class="value">${windSpeed} m/s</div>
            </div>
            <div class="detail-item">
                <i class="fas fa-tachometer-alt"></i> Pressure
                <div class="value">${data.main.pressure} hPa</div>
            </div>
        </div>
    `;
}

function updateTemperatureChart(forecastDays, unit) {
    const labels = forecastDays.map(day => new Date(day.date).toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' }));
    
    const maxData = forecastDays.map(day => convertTemp(day.temp_max, isCelsius));
    const minData = forecastDays.map(day => convertTemp(day.temp_min, isCelsius));
    
    const ctx = document.getElementById('tempChart').getContext('2d');

    if (myChart) {
        myChart.destroy();
    }

    myChart = new Chart(ctx, {
        type: 'line',
        data: {
            labels: labels,
            datasets: [
                {
                    label: `High Temp (°${unit})`,
                    data: maxData,
                    borderColor: '#dc3545', 
                    backgroundColor: 'rgba(220, 53, 69, 0.1)',
                    fill: false,
                    tension: 0.3
                },
                {
                    label: `Low Temp (°${unit})`,
                    data: minData,
                    borderColor: '#008cba', 
                    backgroundColor: 'rgba(0, 140, 186, 0.1)',
                    fill: false,
                    tension: 0.3
                }
            ]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            scales: {
                y: {
                    beginAtZero: false,
                    title: {
                        display: true,
                        text: `Temperature (°${unit})`
                    }
                }
            }
        }
    });
}

function displayForecast(data) {
    const gridDiv = document.getElementById('forecastGrid');
    const unit = isCelsius ? 'C' : 'F'; 
    const dailyData = {};

    data.list.forEach(item => {
        const date = new Date(item.dt * 1000).toDateString();
        
        if (!dailyData[date]) {
            dailyData[date] = {
                date: date,
                temp_min: item.main.temp_min,
                temp_max: item.main.temp_max,
                icon: item.weather[0].icon,
                description: item.weather[0].description,
            };
        } else {
            dailyData[date].temp_min = Math.min(dailyData[date].temp_min, item.main.temp_min);
            dailyData[date].temp_max = Math.max(dailyData[date].temp_max, item.main.temp_max);
        }
    });

    const forecastDays = Object.values(dailyData).slice(0, 5); 

    let html = '';
    forecastDays.forEach(day => {
        const dayName = new Date(day.date).toLocaleDateString('en-US', { weekday: 'short' });
        const minTemp = convertTemp(day.temp_min, isCelsius);
        const maxTemp = convertTemp(day.temp_max, isCelsius);

        html += `
            <div class="day-card">
                <h4>${dayName}</h4>
                <img src="${getWeatherIconUrl(day.icon)}" alt="${day.description}">
                <p>${day.description}</p>
                <p class="temp-range">
                    <span class="max-temp">${maxTemp}&deg;${unit}</span> / 
                    <span class="min-temp">${minTemp}&deg;${unit}</span>
                </p>
            </div>
        `;
    });

    gridDiv.innerHTML = html;
    
    updateTemperatureChart(forecastDays, unit);
}

function searchCity(city) {
    document.getElementById('citySearch').value = city;
    document.getElementById('suggestions').innerHTML = ''; 
    fetchAllWeather(city);
}

function refreshWeather() {
    if (currentCity) {
        fetchAllWeather(currentCity);
    } else {
        setStatus('Please enter a city first.', 'error');
    }
}

function toggleUnit() {
    isCelsius = !isCelsius;
    localStorage.setItem('isCelsius', isCelsius);
    if (currentCity) {
        fetchAllWeather(currentCity); 
    }
    setStatus(`Unit switched to ${isCelsius ? 'Celsius' : 'Fahrenheit'}`);
}

function toggleTheme() {
    document.body.classList.toggle('dark-theme');
    const isDark = document.body.classList.contains('dark-theme');
    localStorage.setItem('darkTheme', isDark);
    
    const themeToggle = document.getElementById('themeToggle');
    if (isDark) {
        themeToggle.innerHTML = '<i class="fas fa-sun"></i> Light Mode';
    } else {
        themeToggle.innerHTML = '<i class="fas fa-moon"></i> Dark Mode';
    }
}

function startAutoUpdate() {
    if (updateInterval) {
        clearInterval(updateInterval);
    }
    updateInterval = setInterval(() => {
        if (currentCity) {
            console.log('Auto-updating weather for ' + currentCity);
            fetchAllWeather(currentCity); 
        }
    }, UPDATE_INTERVAL_MS);
    console.log(`Auto-update started (every ${UPDATE_INTERVAL_MS / 1000 / 60} minutes)`);
}

document.getElementById('unitToggle').addEventListener('click', toggleUnit);
document.getElementById('themeToggle').addEventListener('click', toggleTheme);

document.getElementById('citySearch').addEventListener('keypress', function(e) {
    if (e.key === 'Enter') {
        const city = e.target.value.trim();
        if (city) {
            searchCity(city);
        }
    }
});

window.addEventListener('load', function() {
    loadFavorites(); 
    
    isCelsius = localStorage.getItem('isCelsius') === 'true';
    const darkTheme = localStorage.getItem('darkTheme') === 'true';
    if (darkTheme) {
        toggleTheme(); 
    }
    
    fetchAllWeather(currentCity);
});