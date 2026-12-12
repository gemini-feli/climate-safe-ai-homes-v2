import { requestJson } from "./client";
import { API_ROUTES } from "./endpoints";

export async function registerFcmToken(userId, token) {
  const response = await fetch(API_ROUTES.ALERTS.REGISTER_TOKEN(userId, token), {
    method: "POST",
  });
  if (!response.ok) {
    throw new Error(`FCM token registration failed (${response.status})`);
  }
  return response.text();
}

export async function checkRagHealth() {
  return requestJson(API_ROUTES.RAG.HEALTH);
}
