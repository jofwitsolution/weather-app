const GEOCODING_URL = "https://geocoding-api.open-meteo.com/v1/search";
const FORECAST_URL = "https://api.open-meteo.com/v1/forecast";

const form = document.querySelector("#search-form");
const cityInput = document.querySelector("#city");
const submitButton = document.querySelector("#submit");
const statusEl = document.querySelector("#status");
const resultEl = document.querySelector("#result");
const emptyStateEl = document.querySelector("#empty-state");

const weatherDescriptions = {
  0: ["Clear sky", "☀️"],
  1: ["Mainly clear", "🌤️"],
  2: ["Partly cloudy", "⛅"],
  3: ["Overcast", "☁️"],
  45: ["Foggy", "🌫️"],
  48: ["Rime fog", "🌫️"],
  51: ["Light drizzle", "🌦️"],
  53: ["Drizzle", "🌦️"],
  55: ["Heavy drizzle", "🌧️"],
  56: ["Freezing drizzle", "🌧️"],
  57: ["Heavy freezing drizzle", "🌧️"],
  61: ["Light rain", "🌦️"],
  63: ["Rain", "🌧️"],
  65: ["Heavy rain", "🌧️"],
  66: ["Freezing rain", "🌧️"],
  67: ["Heavy freezing rain", "🌧️"],
  71: ["Light snow", "🌨️"],
  73: ["Snow", "🌨️"],
  75: ["Heavy snow", "❄️"],
  77: ["Snow grains", "🌨️"],
  80: ["Light showers", "🌦️"],
  81: ["Rain showers", "🌧️"],
  82: ["Heavy showers", "🌧️"],
  85: ["Snow showers", "🌨️"],
  86: ["Heavy snow showers", "❄️"],
  95: ["Thunderstorm", "⛈️"],
  96: ["Thunderstorm & hail", "⛈️"],
  99: ["Thunderstorm & hail", "⛈️"],
};

function getWeather(code, isDay = true) {
  if (code === 0 && !isDay) return ["Clear night", "🌙"];
  return weatherDescriptions[code] ?? ["Unsettled", "🌥️"];
}

function formatTemperature(value) {
  return `${Math.round(value)}°`;
}

function formatForecastDay(date, index) {
  if (index === 0) return "Today";
  return new Intl.DateTimeFormat(undefined, { weekday: "short" }).format(
    new Date(`${date}T12:00:00`)
  );
}

function formatLocationDateTime(dateTime, options) {
  const [date, time] = dateTime.split("T");
  const [year, month, day] = date.split("-").map(Number);
  const [hours, minutes] = time.split(":").map(Number);
  return new Intl.DateTimeFormat(undefined, options).format(
    new Date(year, month - 1, day, hours, minutes)
  );
}

async function fetchWeather(city) {
  const geocodingParams = new URLSearchParams({
    name: city,
    count: "1",
    language: "en",
    format: "json",
  });
  const geocodingResponse = await fetch(`${GEOCODING_URL}?${geocodingParams}`);
  if (!geocodingResponse.ok) {
    throw new Error("The weather service is unavailable. Try again shortly.");
  }

  const geocodingData = await geocodingResponse.json();
  const location = geocodingData.results?.[0];
  if (!location) {
    throw new Error("We could not find that city. Check the spelling.");
  }

  const forecastParams = new URLSearchParams({
    latitude: location.latitude,
    longitude: location.longitude,
    current:
      "temperature_2m,relative_humidity_2m,apparent_temperature,is_day,precipitation,weather_code,pressure_msl,wind_speed_10m",
    daily: "weather_code,temperature_2m_max,temperature_2m_min,sunrise,sunset",
    timezone: "auto",
    forecast_days: "5",
  });
  const forecastResponse = await fetch(`${FORECAST_URL}?${forecastParams}`);
  if (!forecastResponse.ok) {
    throw new Error("The weather service is unavailable. Try again shortly.");
  }

  return { location, forecast: await forecastResponse.json() };
}

function renderDetails(current) {
  const details = document.querySelector("#details");
  const rows = [
    ["💧", "Humidity", `${current.relative_humidity_2m}%`],
    ["↗", "Wind", `${Math.round(current.wind_speed_10m)} km/h`],
    ["◉", "Pressure", `${Math.round(current.pressure_msl)} hPa`],
  ];

  details.replaceChildren(
    ...rows.map(([icon, label, value]) => {
      const item = document.createElement("li");
      item.className = "details-row";

      const labelEl = document.createElement("span");
      labelEl.className = "detail-label";
      const iconEl = document.createElement("span");
      iconEl.className = "detail-icon";
      iconEl.setAttribute("aria-hidden", "true");
      iconEl.textContent = icon;
      labelEl.append(iconEl, document.createTextNode(label));

      const valueEl = document.createElement("span");
      valueEl.className = "detail-value";
      valueEl.textContent = value;
      item.append(labelEl, valueEl);
      return item;
    })
  );
}

function renderForecast(daily) {
  const forecast = document.querySelector("#forecast");
  const days = daily.time.map((date, index) => {
    const [description, icon] = getWeather(daily.weather_code[index]);
    const day = document.createElement("article");
    day.className = "forecast-day";
    day.setAttribute(
      "aria-label",
      `${formatForecastDay(date, index)}: ${description}, high ${formatTemperature(daily.temperature_2m_max[index])}, low ${formatTemperature(daily.temperature_2m_min[index])}`
    );

    const dayName = document.createElement("span");
    dayName.className = "forecast-day-name";
    dayName.textContent = formatForecastDay(date, index);
    const iconEl = document.createElement("span");
    iconEl.className = "forecast-icon";
    iconEl.setAttribute("aria-hidden", "true");
    iconEl.textContent = icon;
    const descriptionEl = document.createElement("span");
    descriptionEl.className = "forecast-description";
    descriptionEl.textContent = description;
    const temperatures = document.createElement("span");
    temperatures.className = "forecast-temps";
    const high = document.createElement("span");
    high.textContent = formatTemperature(daily.temperature_2m_max[index]);
    const low = document.createElement("span");
    low.className = "forecast-low";
    low.textContent = formatTemperature(daily.temperature_2m_min[index]);
    temperatures.append(high, low);
    day.append(dayName, iconEl, descriptionEl, temperatures);
    return day;
  });

  forecast.replaceChildren(...days);
}

function renderWeather({ location, forecast }) {
  const current = forecast.current;
  const daily = forecast.daily;
  const [description, icon] = getWeather(
    current.weather_code,
    current.is_day === 1
  );
  const placeParts = [location.name, location.admin1, location.country].filter(
    (part, index, parts) => part && parts.indexOf(part) === index
  );

  document.querySelector("#place").textContent = placeParts.join(", ");
  document.querySelector("#current-date").textContent = formatLocationDateTime(
    current.time,
    {
      weekday: "long",
      month: "long",
      day: "numeric",
    }
  );
  document.querySelector("#temp").textContent = formatTemperature(
    current.temperature_2m
  );
  document.querySelector("#feels-like").textContent =
    `Feels like ${formatTemperature(current.apparent_temperature)}`;
  document.querySelector("#description").textContent = description;
  document.querySelector("#weather-art").textContent = icon;
  document.querySelector("#today-high-low").textContent =
    `H: ${formatTemperature(daily.temperature_2m_max[0])}  ·  L: ${formatTemperature(daily.temperature_2m_min[0])}`;

  const timeOptions = {
    hour: "numeric",
    minute: "2-digit",
  };
  const sunrise = formatLocationDateTime(daily.sunrise[0], timeOptions);
  const sunset = formatLocationDateTime(daily.sunset[0], timeOptions);
  document.querySelector("#sun-times").textContent =
    `↑ ${sunrise}  ·  ↓ ${sunset}`;

  renderDetails(current);
  renderForecast(daily);
  resultEl.hidden = false;
  emptyStateEl.hidden = true;
}

function setLoading(isLoading) {
  submitButton.disabled = isLoading;
  submitButton.querySelector("span").textContent = isLoading
    ? "Checking..."
    : "Get weather";
  if (isLoading) {
    statusEl.textContent = "Looking up the forecast...";
  }
  statusEl.classList.toggle("is-loading", isLoading);
}

form.addEventListener("submit", async (event) => {
  event.preventDefault();
  const city = cityInput.value.trim();
  if (!city) return;

  setLoading(true);
  try {
    const data = await fetchWeather(city);
    renderWeather(data);
    statusEl.textContent = "";
    try {
      localStorage.setItem("lastCity", city);
    } catch (error) {
      console.warn("Could not save the last searched city.", error);
    }
  } catch (error) {
    statusEl.textContent =
      error instanceof Error
        ? error.message
        : "The weather service is unavailable. Try again shortly.";
  } finally {
    setLoading(false);
  }
});

try {
  const lastCity = localStorage.getItem("lastCity");
  if (lastCity) {
    cityInput.value = lastCity;
    form.requestSubmit();
  }
} catch (error) {
  console.warn("Could not restore the last searched city.", error);
}

// Service worker registration
