import { initializeApp } from "firebase/app";
import { getAuth } from "firebase/auth";
import { getFirestore } from "firebase/firestore";

// Your web app's Firebase configuration
// PASTE YOUR KEYS FROM THE FIREBASE CONSOLE HERE
// For Firebase JS SDK v7.20.0 and later, measurementId is optional
const firebaseConfig = {
  apiKey: "AIzaSyCjRSY9DFYu5EbzxWBUyYaIjJuVibO5QDg",
  authDomain: "keralakonnect.firebaseapp.com",
  projectId: "keralakonnect",
  storageBucket: "keralakonnect.firebasestorage.app",
  messagingSenderId: "994296830410",
  appId: "1:994296830410:web:d5dae4afef02886e355733",
  measurementId: "G-95982ZDZJV"
};

// Initialize Firebase
const app = initializeApp(firebaseConfig);

// Export services for use throughout your app
export const auth = getAuth(app);
export const db = getFirestore(app);
