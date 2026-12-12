import { getMessaging, getToken, isSupported, onMessage } from "firebase/messaging";
import { registerFcmToken } from "../api/alertsApi";
import { app } from "./firebase";

const VAPID_KEY =
  "BLQd6bD5KPz-xo0c4IJN9K8lh7Ac89sTEyaw1ZPuSsCqkrWYqtDAcGESTgmnPByW0gKWqhF42XjBeFf0c5SC00o";

let listenerRegistered = false;

export async function initFCM(userId, onForegroundAlert) {
  try {
    const supported = await isSupported().catch(() => false);
    if (!supported || !("serviceWorker" in navigator)) {
      return;
    }

    const registration = await navigator.serviceWorker.register("/firebase-messaging-sw.js");
    const permission = await Notification.requestPermission();
    if (permission !== "granted") {
      return;
    }

    const messaging = getMessaging(app);
    const token = await getToken(messaging, {
      vapidKey: VAPID_KEY,
      serviceWorkerRegistration: registration,
    });

    if (token) {
      await registerFcmToken(userId, token);
    }

    if (!listenerRegistered) {
      listenerRegistered = true;
      onMessage(messaging, (payload) => {
        const { title, body } = payload.notification || {};
        if (!title) return;
        try {
          new Notification(title, { body });
        } catch {
          // Ignore notification constructor errors on restricted contexts
        }
        if (onForegroundAlert) {
          onForegroundAlert({ title, body: body || "", level: "info" });
        }
      });
    }
  } catch (err) {
    console.warn("FCM initialization skipped or failed:", err);
  }
}
