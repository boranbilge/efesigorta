"use client";

import { app, isConfigured } from "@/lib/firebase/config";
import { BRAND } from "@/config/brand";

const PUSH_TOKEN_KEY = `${BRAND.slug}_push_token_v1`;
const PUSH_ENABLED_KEY = `${BRAND.slug}_push_enabled_v1`;

export type PushRegistrationResult = {
  token: string | null;
  remote: boolean;
};

export function pushEnvironmentSupported() {
  return typeof window !== "undefined" && "Notification" in window && "serviceWorker" in navigator;
}

export function storedPushEnabled() {
  return pushEnvironmentSupported() && window.localStorage.getItem(PUSH_ENABLED_KEY) === "1";
}

async function serviceWorkerRegistration() {
  const existing = await navigator.serviceWorker.getRegistration("/");
  return existing || navigator.serviceWorker.register("/sw.js", { scope: "/" });
}

async function firebaseMessaging() {
  const vapidKey = process.env.NEXT_PUBLIC_FIREBASE_VAPID_KEY;
  if (!isConfigured || !vapidKey) return null;

  const messagingModule = await import("firebase/messaging");
  if (!(await messagingModule.isSupported())) return null;
  return {
    messaging: messagingModule.getMessaging(app),
    vapidKey,
    getToken: messagingModule.getToken,
    deleteToken: messagingModule.deleteToken,
    onMessage: messagingModule.onMessage,
  };
}

export async function enablePushNotifications(): Promise<PushRegistrationResult> {
  if (!pushEnvironmentSupported()) throw new Error("Bu tarayıcı push bildirimlerini desteklemiyor.");

  const permission = await Notification.requestPermission();
  if (permission !== "granted") throw new Error("Bildirim izni verilmedi.");

  const registration = await serviceWorkerRegistration();
  const firebase = await firebaseMessaging();
  let token: string | null = null;

  if (firebase) {
    token = await firebase.getToken(firebase.messaging, {
      vapidKey: firebase.vapidKey,
      serviceWorkerRegistration: registration,
    });
  }

  window.localStorage.setItem(PUSH_ENABLED_KEY, "1");
  if (token) window.localStorage.setItem(PUSH_TOKEN_KEY, token);

  return { token, remote: Boolean(token) };
}

export async function disablePushNotifications() {
  const token = window.localStorage.getItem(PUSH_TOKEN_KEY);
  const firebase = await firebaseMessaging();
  if (firebase) await firebase.deleteToken(firebase.messaging).catch(() => false);
  window.localStorage.removeItem(PUSH_TOKEN_KEY);
  window.localStorage.removeItem(PUSH_ENABLED_KEY);
  return token;
}

export function currentPushToken() {
  if (typeof window === "undefined") return null;
  return window.localStorage.getItem(PUSH_TOKEN_KEY);
}

export async function showLocalPushTest() {
  if (!pushEnvironmentSupported() || Notification.permission !== "granted") {
    throw new Error("Bildirim izni aktif değil.");
  }
  const registration = await serviceWorkerRegistration();
  await registration.showNotification(BRAND.name, {
    body: "Push bildirimleri bu cihazda aktif.",
    icon: "/icons/icon-192.png",
    badge: "/icons/icon-192.png",
    tag: `${BRAND.slug}-local-test`,
    data: { url: "/panel/notifications" },
  });
}

export async function listenForForegroundPush(
  onPayload: (payload: { title?: string; body?: string }) => void,
) {
  const firebase = await firebaseMessaging();
  if (!firebase) return () => {};
  return firebase.onMessage(firebase.messaging, (payload) => {
    onPayload({
      title: payload.notification?.title || payload.data?.title,
      body: payload.notification?.body || payload.data?.body,
    });
  });
}
