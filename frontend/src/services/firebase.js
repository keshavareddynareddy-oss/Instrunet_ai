import { initializeApp } from "firebase/app";
import { getAnalytics } from "firebase/analytics";
import { getAuth, GoogleAuthProvider, signInWithPopup } from "firebase/auth";

// TODO: Add SDKs for Firebase products that you want to use
// https://firebase.google.com/docs/web/setup#available-libraries

// Your web app's Firebase configuration
// For Firebase JS SDK v7.20.0 and later, measurementId is optional
const firebaseConfig = {
  apiKey: "AIzaSyB688hXCndtw5FZvUPDohsJOOuquvvwGAw",
  authDomain: "instrunet-ai.firebaseapp.com",
  projectId: "instrunet-ai",
  storageBucket: "instrunet-ai.firebasestorage.app",
  messagingSenderId: "355636982280",
  appId: "1:355636982280:web:e65088414952473ac857bd",
  measurementId: "G-RMHFZJ75PQ",
};

// Initialize Firebase
export const app = initializeApp(firebaseConfig);
export const analytics = getAnalytics(app);
export const auth = getAuth(app);

const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({ prompt: "select_account" });

export async function signInWithGooglePopup() {
  const result = await signInWithPopup(auth, googleProvider);
  const credential = GoogleAuthProvider.credentialFromResult(result);
  const idToken = credential?.idToken || "";

  if (!idToken) {
    throw new Error("Google sign-in did not return an ID token.");
  }

  return idToken;
}