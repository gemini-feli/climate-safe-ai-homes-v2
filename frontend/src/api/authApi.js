import { requestJson } from "./client";
import { API_ROUTES } from "./endpoints";

export async function fetchUserProfile(idToken) {
  return requestJson(API_ROUTES.AUTH.PROFILE, {
    method: "GET",
    headers: { Authorization: `Bearer ${idToken}` },
    credentials: "include",
  });
}

export async function signupUser({ email, password, name }) {
  return requestJson(API_ROUTES.AUTH.SIGNUP, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email, password, name }),
  });
}
