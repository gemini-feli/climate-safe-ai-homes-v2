/**
 * Centralized backend service URLs and route paths for easy debugging.
 * All backend ports match run_project.bat:
 * - Spring Boot API: 8080
 * - Flask AI API:    5000
 * - ClimaNest RAG:   8000
 */
export const API_BASES = {
  SPRING_BOOT: import.meta.env.VITE_SPRING_API_BASE || "http://localhost:8080",
  FLASK_AI: import.meta.env.VITE_FLASK_API_BASE || "http://127.0.0.1:5000",
  RAG_CHAT: import.meta.env.VITE_RAG_API_BASE || "http://127.0.0.1:8000",
};

export const API_ROUTES = {
  AUTH: {
    SIGNUP: `${API_BASES.SPRING_BOOT}/api/auth/signup`,
    PROFILE: `${API_BASES.SPRING_BOOT}/api/auth/profile`,
  },
  WEATHER: {
    TEST: `${API_BASES.SPRING_BOOT}/api/weather/test`,
    ALL_ALERTS: (lat, lon) =>
      `${API_BASES.SPRING_BOOT}/api/weather/all-alerts?lat=${encodeURIComponent(lat)}&lon=${encodeURIComponent(lon)}`,
  },
  ALERTS: {
    REGISTER_TOKEN: (userId, token) =>
      `${API_BASES.SPRING_BOOT}/api/alerts/registerToken?userId=${encodeURIComponent(userId)}&token=${encodeURIComponent(token)}`,
  },
  RAG: {
    HEALTH: `${API_BASES.RAG_CHAT}/api/health`,
    CHAT: `${API_BASES.RAG_CHAT}/api/chat`,
    CLEAR: `${API_BASES.RAG_CHAT}/api/clear`,
    ANALYZE_IMAGE: `${API_BASES.RAG_CHAT}/api/analyze-image`,
  },
  FLASK_AI: {
    HEALTH: `${API_BASES.FLASK_AI}/health`,
    CHAT: `${API_BASES.FLASK_AI}/chat`,
  },
};
