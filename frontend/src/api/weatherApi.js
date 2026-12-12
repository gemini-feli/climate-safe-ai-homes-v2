import { requestJson } from "./client";
import { API_ROUTES } from "./endpoints";

export async function testWeatherBackend() {
  return requestJson(API_ROUTES.WEATHER.TEST);
}

export async function fetchWeatherAndAlerts(lat, lon) {
  return requestJson(API_ROUTES.WEATHER.ALL_ALERTS(lat, lon));
}
