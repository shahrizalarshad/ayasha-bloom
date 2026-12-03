import { describe, expect, it } from "vitest";
import { mapWmoWeather, weatherIconFor } from "./weather";

describe("Bangi live weather WMO mapper", () => {
  it("maps clear and cloudy WMO codes to dry states", () => {
    expect(mapWmoWeather(0, 0)).toEqual({
      category: "clear",
      isRaining: false,
      isThunder: false,
      rainIntensity: 0,
    });
    expect(mapWmoWeather(2, 0)).toEqual({
      category: "partly_cloudy",
      isRaining: false,
      isThunder: false,
      rainIntensity: 0,
    });
    expect(mapWmoWeather(3, 0)).toEqual({
      category: "cloudy",
      isRaining: false,
      isThunder: false,
      rainIntensity: 0,
    });
  });

  it("maps drizzle, rain, heavy showers, and thunderstorms with scaled intensity", () => {
    const drizzle = mapWmoWeather(53, 0.3);
    expect(drizzle.category).toBe("drizzle");
    expect(drizzle.isRaining).toBe(true);
    expect(drizzle.isThunder).toBe(false);
    expect(drizzle.rainIntensity).toBeGreaterThan(0.4);
    expect(drizzle.rainIntensity).toBeLessThan(0.7);

    const rain = mapWmoWeather(61, 1.5);
    expect(rain.category).toBe("rain");
    expect(rain.isRaining).toBe(true);
    expect(rain.rainIntensity).toBeGreaterThan(0.7);

    const storm = mapWmoWeather(95, 8.2);
    expect(storm).toEqual({
      category: "thunderstorm",
      isRaining: true,
      isThunder: true,
      rainIntensity: 1.0,
    });
  });

  it("activates rain when measurable precipitation is reported even with cloudy WMO code", () => {
    const shower = mapWmoWeather(3, 0.8);
    expect(shower.isRaining).toBe(true);
    expect(shower.category).toBe("drizzle");

    const heavy = mapWmoWeather(3, 3.2);
    expect(heavy.isRaining).toBe(true);
    expect(heavy.category).toBe("rain");
  });

  it("picks appropriate day/night icons", () => {
    expect(weatherIconFor("clear", false)).toBe("☀");
    expect(weatherIconFor("clear", true)).toBe("🌙");
    expect(weatherIconFor("thunderstorm", false)).toBe("⛈");
  });
});
