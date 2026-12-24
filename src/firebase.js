import { initializeApp } from "firebase/app";
import { getAuth } from "firebase/auth";
import { getFirestore } from "firebase/firestore";
import { getMessaging, getToken, isSupported, onMessage } from "firebase/messaging";

export async function listenForegroundMessages(callback) {
  const supported = await isSupported();
  if (!supported) return () => {};
  const messaging = getMessaging(app);
  return onMessage(messaging, callback);
}

const firebaseConfig = {
  apiKey: "AIzaSyACU5EOpmrelbqigXxUcaMgswqZrx3Acdo",
  authDomain: "volley-team-app-1f4ba.firebaseapp.com",
  projectId: "volley-team-app-1f4ba",
  storageBucket: "volley-team-app-1f4ba.firebasestorage.app",
  messagingSenderId: "697170615974",
  appId: "1:697170615974:web:62c1fb496a358f1cec9e67",
  measurementId: "G-CST0JGG1WK"
};

// Initialisation de Firebase
const app = initializeApp(firebaseConfig);

// On exporte l'authentification et la base de données pour les utiliser ailleurs
export const auth = getAuth(app);
export const db = getFirestore(app);

// Clé publique Web Push (VAPID) — Firebase > Paramètres du projet > Cloud Messaging > Certificats Push Web
const VAPID_KEY = "BDSrPo0OgW4eoHE_YvwFNC-4KW1YFTj2LUFu03U6vKUvUangia3IAK5LkQWKuFmIEzYrr9UjGzcfmXGitU4MHWk";

/**
 * Demande l'autorisation d'envoyer des notifications et retourne le token FCM de l'appareil.
 * Retourne { token } si réussi, ou { error } avec un message explicite pour l'utilisateur.
 */
export async function getNotificationToken() {
  if (!('Notification' in window) || !('serviceWorker' in navigator)) {
    return {
      error: "Sur iPhone/iPad, installe d'abord l'appli sur l'écran d'accueil (Partager → Sur l'écran d'accueil) pour activer les notifications."
    };
  }

  const supported = await isSupported();
  if (!supported) {
    return {
      error: "Ce navigateur ne prend pas en charge les notifications push."
    };
  }

  const permission = await Notification.requestPermission();
  if (permission !== 'granted') {
    return {
      error: "Les notifications ont été refusées. Tu peux les réactiver dans les réglages de ton navigateur ou téléphone."
    };
  }

  // On réutilise directement notre Service Worker /sw.js pour éviter d'en avoir deux concurrents
  const registration =
    (await navigator.serviceWorker.getRegistration('/sw.js')) ||
    (await navigator.serviceWorker.register('/sw.js'));
  await navigator.serviceWorker.ready;

  const messaging = getMessaging(app);
  const token = await getToken(messaging, {
    vapidKey: VAPID_KEY,
    serviceWorkerRegistration: registration
  });

  if (!token) {
    return { error: "Impossible de générer l'identifiant de notification sur cet appareil." };
  }

  return { token };
}