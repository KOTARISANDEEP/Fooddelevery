import { initializeApp } from 'firebase/app';
import { getAnalytics, isSupported } from 'firebase/analytics';
import { getAuth, GoogleAuthProvider } from 'firebase/auth';
import { getFirestore } from 'firebase/firestore';

const firebaseConfig = {
  apiKey: 'AIzaSyAIb8QUW8FDtdIZuM98u2SnOFvC-SLqj1U',
  authDomain: 'food-delevery-71af9.firebaseapp.com',
  projectId: 'food-delevery-71af9',
  storageBucket: 'food-delevery-71af9.firebasestorage.app',
  messagingSenderId: '935297751384',
  appId: '1:935297751384:web:58a2ebd9af089e283b6d2d',
  measurementId: 'G-42WKR54XNY',
};

const app = initializeApp(firebaseConfig);

const auth = getAuth(app);
const db = getFirestore(app);
const googleProvider = new GoogleAuthProvider();

let analytics: ReturnType<typeof getAnalytics> | undefined;

if (typeof window !== 'undefined') {
  isSupported()
    .then((supported) => {
      if (supported) {
        analytics = getAnalytics(app);
      }
    })
    .catch(() => {
      // ignore analytics init errors in non-browser environments
    });
}

export { app, auth, db, analytics, googleProvider };

