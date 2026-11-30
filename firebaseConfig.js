// Import the functions you need from the SDKs you need
import AsyncStorage from '@react-native-async-storage/async-storage';
import { initializeApp } from 'firebase/app';
import { getAuth, getReactNativePersistence, initializeAuth } from 'firebase/auth';
import { getFirestore } from 'firebase/firestore';
import { Platform } from 'react-native';

// Your web app's Firebase configuration
const firebaseConfig = {
  apiKey: "AIzaSyC25jBvJVdyPTx7BiAIU5ije7P3Dp4XipY",
  authDomain: "sos-patas-55795.firebaseapp.com",
  projectId: "sos-patas-55795",
  storageBucket: "sos-patas-55795.firebasestorage.app",
  messagingSenderId: "1012297838445",
  appId: "1:1012297838445:web:8bfb4c944693dd75e17464"
};

// Initialize Firebase
const app = initializeApp(firebaseConfig);
export const db = getFirestore(app);

// Tratativa segura para web vs mobile (React Native)
export const auth = Platform.OS === 'web' 
  ? getAuth(app) 
  : initializeAuth(app, {
      persistence: getReactNativePersistence(AsyncStorage),
    });