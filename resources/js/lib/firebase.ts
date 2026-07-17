import { initializeApp } from 'firebase/app';
import { getMessaging, getToken, onMessage } from 'firebase/messaging';
import axios from 'axios';

const firebaseConfig = {
  apiKey: "AIzaSyDwk5IFKqxPbHRB1aCkOrs2a29P8P8MV5M",
  authDomain: "ecommercedaddy-83f2a.firebaseapp.com",
  projectId: "ecommercedaddy-83f2a",
  storageBucket: "ecommercedaddy-83f2a.firebasestorage.app",
  messagingSenderId: "308293585869",
  appId: "1:308293585869:web:d5e1bda1b0f95397759284",
  measurementId: "G-YMTX09Q4KQ"
};

const vapidKey: string = (window as any).Laravel?.settings?.firebase_vapid_key || '';

// Initialize Firebase
const app = initializeApp(firebaseConfig);
let messaging: any = null;

// Check if browser supports notifications
export const isNotificationSupported = () => {
  return 'Notification' in window && 'serviceWorker' in navigator;
};

// Initialize messaging
export const initializeMessaging = () => {
  if (isNotificationSupported()) {
    try {
      messaging = getMessaging(app);
      return messaging;
    } catch (error) {
      console.error('Error initializing Firebase messaging:', error);
      return null;
    }
  }
  return null;
};

// Request notification permission and get token
export const requestNotificationPermission = async (runtimeVapidKey?: string) => {
  const effectiveVapidKey = runtimeVapidKey || vapidKey;
  try {
    const permission = await Notification.requestPermission();
    
    if (permission === 'granted') {
      console.log('Notification permission granted.');
      
      // Register service worker
      const registration = await navigator.serviceWorker.register('/firebase-messaging-sw.js');
      
      if (!messaging) {
        initializeMessaging();
      }
      
      if (messaging) {
        if (!effectiveVapidKey) {
          console.warn('Firebase VAPID key is not configured. Token registration skipped.');
          return null;
        }

        const token = await getToken(messaging, {
          vapidKey: effectiveVapidKey,
          serviceWorkerRegistration: registration
        });
        
        if (token) {
          console.log('FCM Token:', token);
          
          // Send token to server
          await registerTokenOnServer(token);
          
          return token;
        } else {
          console.log('No registration token available.');
          return null;
        }
      }
    } else {
      console.log('Notification permission denied.');
      return null;
    }
  } catch (error) {
    console.error('Error requesting notification permission:', error);
    throw error;
  }
  return null;
};

// Register token on server
const registerTokenOnServer = async (token: string) => {
  try {
    const deviceInfo = {
      device_type: 'web',
      device_name: navigator.platform,
      browser: getBrowserName(),
    };
    
    await axios.post('/fcm/register-token', {
      token,
      ...deviceInfo
    });
    
    console.log('Token registered on server');
  } catch (error) {
    console.error('Error registering token on server:', error);
  }
};

// Get browser name
const getBrowserName = () => {
  const userAgent = navigator.userAgent;
  if (userAgent.indexOf('Chrome') > -1) return 'Chrome';
  if (userAgent.indexOf('Safari') > -1) return 'Safari';
  if (userAgent.indexOf('Firefox') > -1) return 'Firefox';
  if (userAgent.indexOf('Edge') > -1) return 'Edge';
  if (userAgent.indexOf('Opera') > -1) return 'Opera';
  return 'Unknown';
};

// Listen for foreground messages
export const onMessageListener = () => {
  return new Promise((resolve) => {
    if (!messaging) {
      initializeMessaging();
    }
    
    if (messaging) {
      onMessage(messaging, (payload) => {
        console.log('Message received in foreground:', payload);
        resolve(payload);
      });
    }
  });
};

// Get current FCM token if permission is already granted
export const getCurrentToken = async () => {
  try {
    if (!isNotificationSupported()) {
      console.log('Notifications not supported');
      return null;
    }

    if (Notification.permission !== 'granted') {
      console.log('Notification permission not granted. Current permission:', Notification.permission);
      return null;
    }

    // Check if service worker is registered
    const registrations = await navigator.serviceWorker.getRegistrations();
    let registration = registrations.find(reg => reg.active?.scriptURL.includes('firebase-messaging-sw'));
    
    if (!registration) {
      console.log('Registering service worker...');
      registration = await navigator.serviceWorker.register('/firebase-messaging-sw.js');
    }

    if (!messaging) {
      initializeMessaging();
    }

    if (messaging) {
      const token = await getToken(messaging, {
        vapidKey: vapidKey,
        serviceWorkerRegistration: registration
      });

      if (token) {
        console.log('✅ Current FCM Token:', token);
        console.log('Token length:', token.length);
        
        // Also register on server if not already
        await registerTokenOnServer(token);
        
        return token;
      } else {
        console.log('No FCM token available');
        return null;
      }
    }
    
    return null;
  } catch (error) {
    console.error('Error getting current token:', error);
    return null;
  }
};

// Show notification
export const showNotification = (title: string, body: string, icon?: string) => {
  if (isNotificationSupported() && Notification.permission === 'granted') {
    new Notification(title, {
      body,
      icon: icon || '/logo.png',
      badge: '/logo.png',
    });
  }
};

// Unregister token
export const unregisterToken = async (token: string) => {
  try {
    await axios.post('/api/fcm/unregister-token', { token });
    console.log('Token unregistered from server');
  } catch (error) {
    console.error('Error unregistering token:', error);
  }
};

export default app;
