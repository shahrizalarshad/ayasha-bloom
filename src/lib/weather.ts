export type WeatherCategory =
  | "clear"
  | "partly_cloudy"
  | "cloudy"
  | "drizzle"
  | "rain"
  | "thunderstorm";

export type WeatherMode = "live" | "clear" | "rain";

export type BangiWeather = {
  location: "Bangi";
  tempC: number;
  humidity: number;
  weatherCode: number;
  category: WeatherCategory;
  isRaining: boolean;
  isThunder: boolean;
  /** 0 = dry, 0.55 = light drizzle, 0.82 = rain, 1.0 = heavy tropical storm */
  rainIntensity: number;
  fetchedAt: string;
  source: "open-meteo";
};

// Bandar Baru Bangi, Selangor, Malaysia
export const BANGI_COORDS = {
  latitude: 2.96,
  longitude: 101.77,
} as const;

export type MappedWmoWeather = {
  category: WeatherCategory;
  isRaining: boolean;
  isThunder: boolean;
  rainIntensity: number;
};

/**
 * Maps Open-Meteo WMO weather interpretation codes (+ live rain/showers mm)
 * to Ayasha Blooms 3D boutique weather categories & rainfall intensity.
 */
export function mapWmoWeather(weatherCode: number, precipMm = 0): MappedWmoWeather {
  const code = Math.round(Number.isFinite(weatherCode) ? weatherCode : 0);
  const precip = Number.isFinite(precipMm) ? Math.max(0, precipMm) : 0;

  // Thunderstorm (95, 96, 99)
  if (code >= 95) {
    return {
      category: "thunderstorm",
      isRaining: true,
      isThunder: true,
      rainIntensity: 1.0,
    };
  }

  // Moderate / heavy rain or showers (61-67, 80-82)
  if ((code >= 61 && code <= 67) || (code >= 80 && code <= 82)) {
    const heavy = code === 65 || code === 67 || code === 82 || precip >= 4;
    return {
      category: "rain",
      isRaining: true,
      isThunder: false,
      rainIntensity: heavy ? 0.95 : 0.78,
    };
  }

  // Light drizzle (51-57)
  if (code >= 51 && code <= 57) {
    return {
      category: "drizzle",
      isRaining: true,
      isThunder: false,
      rainIntensity: 0.52,
    };
  }

  // Precipitation fallback when WMO code lags behind sudden tropical showers
  if (precip >= 0.4) {
    return {
      category: precip >= 2.0 ? "rain" : "drizzle",
      isRaining: true,
      isThunder: false,
      rainIntensity: precip >= 2.0 ? 0.8 : 0.55,
    };
  }

  // Overcast / fog (3, 45, 48)
  if (code === 3 || code === 45 || code === 48) {
    return {
      category: "cloudy",
      isRaining: false,
      isThunder: false,
      rainIntensity: 0,
    };
  }

  // Partly cloudy (1, 2)
  if (code === 1 || code === 2) {
    return {
      category: "partly_cloudy",
      isRaining: false,
      isThunder: false,
      rainIntensity: 0,
    };
  }

  return {
    category: "clear",
    isRaining: false,
    isThunder: false,
    rainIntensity: 0,
  };
}

export function weatherIconFor(category: WeatherCategory, isNight = false): string {
  switch (category) {
    case "clear":
      return isNight ? "🌙" : "☀";
    case "partly_cloudy":
      return isNight ? "☁" : "⛅";
    case "cloudy":
      return "☁";
    case "drizzle":
      return "🌦";
    case "rain":
      return "🌧";
    case "thunderstorm":
      return "⛈";
  }
}
