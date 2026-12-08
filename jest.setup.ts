import { jest } from '@jest/globals';

// Mock do Expo Router
export const mockPush = jest.fn(); 
export const mockReplace = jest.fn();
export const mockBack = jest.fn();
export const mockCanGoBack = jest.fn(() => true);

jest.mock('expo-router', () => ({
  useRouter: jest.fn(() => ({
    push: mockPush,
    replace: mockReplace,
    back: mockBack,
    canGoBack: mockCanGoBack,
  })),
  useLocalSearchParams: jest.fn(() => ({})),
  useSegments: jest.fn(() => []),
}));

// Mock dos ícones do Expo
jest.mock('@expo/vector-icons', () => {
  const React = require('react');
  const { Text } = require('react-native');
  return {
    Ionicons: (props: any) => React.createElement(Text, props, props.name || 'icon'),
    MaterialCommunityIcons: (props: any) =>
      React.createElement(Text, props, props.name || 'icon'),
  };
});

jest.mock('@expo/vector-icons/MaterialCommunityIcons', () => {
  const React = require('react');
  const { Text } = require('react-native');
  return (props: any) => React.createElement(Text, props, props.name || 'icon');
});

// Mock do Firebase Auth
jest.mock('firebase/auth', () => ({
  signInWithEmailAndPassword: jest.fn(),
  createUserWithEmailAndPassword: jest.fn(),
  updateProfile: jest.fn(),
  signOut: jest.fn(),
  onAuthStateChanged: jest.fn((_auth: any, callback: (user: any) => void) => {
    callback(null);
    return jest.fn();
  }),
}));

// Mock do Firebase Firestore
jest.mock('firebase/firestore', () => ({
  collection: jest.fn((_db: any, name: string) => ({ __collection: name })),
  doc: jest.fn((_db: any, col: string, id: string) => ({ __doc: `${col}/${id}` })),
  getDoc: jest.fn(),
  getDocs: jest.fn(),
  setDoc: jest.fn(),
  addDoc: jest.fn(),
  updateDoc: jest.fn(),
  onSnapshot: jest.fn(() => jest.fn()),
  query: jest.fn(),
  where: jest.fn(),
  limit: jest.fn(),
  arrayUnion: jest.fn((val: any) => val),
  Timestamp: {
    now: jest.fn(() => ({
      toDate: () => new Date('2026-12-08T12:00:00Z'),
      seconds: 1796731200,
    })),
    fromDate: jest.fn((date: Date) => ({
      toDate: () => date,
      seconds: Math.floor(date.getTime() / 1000),
    })),
  },
}));

// Mock da configuração local do Firebase
jest.mock('./firebaseConfig', () => ({
  auth: { currentUser: null },
  db: {},
}));

// Mock dos ícones do Expo (@expo/vector-icons)
jest.mock('@expo/vector-icons', () => {
  const React = require('react');
  const { Text } = require('react-native');
  return {
    AntDesign: (props: any) => React.createElement(Text, props, props.name || 'icon'),
    Ionicons: (props: any) => React.createElement(Text, props, props.name || 'icon'),
    MaterialIcons: (props: any) => React.createElement(Text, props, props.name || 'icon'),
    FontAwesome: (props: any) => React.createElement(Text, props, props.name || 'icon'),
  };
});

// Mock da tela de carregamento (./app/components/Loading)
jest.mock('./app/components/Loading', () => {
  const React = require('react');
  const { Text } = require('react-native');
  return function MockLoadingScreen() {
    return React.createElement(Text, null, 'Carregando...');
  };
});

jest.mock('expo-router', () => ({
  useRouter: jest.fn(() => ({
    push: mockPush,
    replace: mockReplace,
    back: mockBack,
    canGoBack: mockCanGoBack,
  })),
  useLocalSearchParams: jest.fn(() => ({})),
  useSegments: jest.fn(() => []),
  usePathname: jest.fn(() => '/'),
}));
