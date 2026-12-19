import { initializeApp } from "firebase/app";
import { getFirestore, initializeFirestore, connectFirestoreEmulator } from "firebase/firestore";
import { getAuth, connectAuthEmulator } from "firebase/auth";
import { getStorage, connectStorageEmulator } from "firebase/storage";
import { getAnalytics } from "firebase/analytics";

const firebaseConfig = {
    apiKey: "AIzaSyBPolCTkoINfyK2c8pdNDZ1OxP99gnz5Q0",
    authDomain: "assessment-platform-2bfc2.firebaseapp.com",
    projectId: "assessment-platform-2bfc2",
    storageBucket: "assessment-platform-2bfc2.appspot.com",
    messagingSenderId: "788157660468",
    appId: "1:788157660468:web:30a76a3b2e5ea88fa67961",
    measurementId: "G-XZEWK28CLK"
};

const app = initializeApp(firebaseConfig);
const useEmulator = (import.meta as any).env?.VITE_USE_FIREBASE_EMULATOR === 'true';

export const db = useEmulator
    ? initializeFirestore(app, { experimentalForceLongPolling: true })
    : getFirestore(app);
export const auth = getAuth(app);
export const storage = getStorage(app);

if (useEmulator) {
    connectAuthEmulator(auth, 'http://127.0.0.1:9099', { disableWarnings: true });
    connectFirestoreEmulator(db, '127.0.0.1', 8088);
    connectStorageEmulator(storage, '127.0.0.1', 9199);
}

// Analytics is optional for the core functionality and disabled in emulator mode
export const analytics = (typeof window !== 'undefined' && !useEmulator)
    ? getAnalytics(app)
    : null;
