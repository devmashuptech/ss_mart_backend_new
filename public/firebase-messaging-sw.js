// Firebase messaging service worker
// Auto-generated from admin configuration — do not edit manually.

importScripts('https://www.gstatic.com/firebasejs/10.7.1/firebase-app-compat.js');
importScripts('https://www.gstatic.com/firebasejs/10.7.1/firebase-messaging-compat.js');

const firebaseConfig = {
    apiKey: 'AIzaSyDwk5IFKqxPbHRB1aCkOrs2a29P8P8MV5M',
    authDomain: 'ecommercedaddy-83f2a.firebaseapp.com',
    projectId: 'ecommercedaddy-83f2a',
    storageBucket: 'ecommercedaddy-83f2a.firebasestorage.app',
    messagingSenderId: '308293585869',
    appId: '1:308293585869:web:d5e1bda1b0f95397759284',
    measurementId: 'G-YMTX09Q4KQ',
};

firebase.initializeApp(firebaseConfig);

const messaging = firebase.messaging();

messaging.onBackgroundMessage((payload) => {
    const notificationTitle = payload.notification?.title || 'New Notification';
    const notificationOptions = {
        body: payload.notification?.body || '',
        icon: '/logo.png',
        badge: '/logo.png',
        data: payload.data || {},
    };
    self.registration.showNotification(notificationTitle, notificationOptions);
});

self.addEventListener('notificationclick', (event) => {
    event.notification.close();
    const data = event.notification.data;
    let url = '/';
    if (data.type === 'order' && data.order_no) {
        url = '/order/confirmation/' + data.order_no;
    } else if (data.type === 'new_order' && data.order_no) {
        url = '/admin/orders/' + data.order_no;
    }
    event.waitUntil(clients.openWindow(url));
});