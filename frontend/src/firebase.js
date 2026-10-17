import { initializeApp } from "firebase/app";
import { 
  getAuth, 
  GoogleAuthProvider, 
  signInWithPopup, 
  signInWithEmailAndPassword, 
  createUserWithEmailAndPassword, 
  signOut,
  onAuthStateChanged
} from "firebase/auth";

// Firebase configuration using environment variables with project fallbacks
const firebaseConfig = {
  apiKey: "AIzaSyDZtXgMCO0zRPscDKJg1F5gSQ0lt9xDu2s",
  authDomain: "studycompaniondb.firebaseapp.com",
  projectId: "studycompaniondb",
  storageBucket: "studycompaniondb.firebasestorage.app",
  messagingSenderId: "243579149936",
  appId: "1:243579149936:web:c452c1da8eed40b41bdeb5"
};

const app = initializeApp(firebaseConfig);
export const auth = getAuth(app);
export const googleProvider = new GoogleAuthProvider();

export {
  signInWithPopup,
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  signOut,
  onAuthStateChanged
};

export default app;
