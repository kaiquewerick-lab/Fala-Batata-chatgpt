import { getApp, getApps, initializeApp, type FirebaseApp } from "firebase/app";
import { getAuth, type Auth } from "firebase/auth";
import { getFirestore, type Firestore } from "firebase/firestore";
import { getDatabase, type Database } from "firebase/database";
import { getStorage, type FirebaseStorage } from "firebase/storage";

// Configuração do projeto Firebase (pode ser sobrescrita por NEXT_PUBLIC_FIREBASE_*).
export const firebaseConfig = {
  apiKey: "AIzaSyCw26WpNuWNNrz708IPbFgP2OX0DUXLAuo",
  authDomain: process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN || "beatballofc.firebaseapp.com",
  projectId: process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID || "beatballofc",
  storageBucket: process.env.NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET || "beatballofc.firebasestorage.app",
  messagingSenderId: process.env.NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID || "874787705568",
  appId: "1:874787705568:web:9ace4f9b6acc2347887685",
  measurementId: process.env.NEXT_PUBLIC_FIREBASE_MEASUREMENT_ID || "G-4ZBN0ERRSK",
  // Não informado na configuração original: URL padrão do Realtime Database (região us-central1).
  databaseURL: process.env.NEXT_PUBLIC_FIREBASE_DATABASE_URL || "https://beatballofc-default-rtdb.firebaseio.com",
};

/** Avisos reais sobre a configuração — exibidos na tela de status online. Nada é simulado. */
export function configWarnings(): string[] {
  const w: string[] = [];
  if (!/^AIza[0-9A-Za-z_-]{35}$/.test(firebaseConfig.apiKey)) w.push(`A apiKey informada tem ${firebaseConfig.apiKey.length} caracteres (chaves Web do Firebase têm 39). Copie-a novamente do Console do Firebase.`);
  if (!/^1:\d+:web:[0-9a-f]+$/.test(firebaseConfig.appId)) w.push("O appId não segue o formato 1:<número>:web:<hash>. Copie o appId do app Web no Console do Firebase.");
  if (!process.env.NEXT_PUBLIC_FIREBASE_DATABASE_URL) w.push("databaseURL não foi informado: usando o endereço padrão do Realtime Database. Crie o banco no Console e, se a região não for us-central1, defina NEXT_PUBLIC_FIREBASE_DATABASE_URL.");
  return w;
}

let app: FirebaseApp | null = null;
let auth: Auth | null = null, firestore: Firestore | null = null, rtdb: Database | null = null, storage: FirebaseStorage | null = null;
export function fbApp() { if (!app) app = getApps().length ? getApp() : initializeApp(firebaseConfig); return app; }
export function fbAuth() { if (!auth) auth = getAuth(fbApp()); return auth; }
export function fbStore() { if (!firestore) firestore = getFirestore(fbApp()); return firestore; }
export function fbRtdb() { if (!rtdb) rtdb = getDatabase(fbApp(), firebaseConfig.databaseURL); return rtdb; }
export function fbStorage() { if (!storage) storage = getStorage(fbApp()); return storage; }
