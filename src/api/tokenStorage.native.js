import * as SecureStore from 'expo-secure-store';

// OWASP M1: keep the JWT in the operating system's protected key store.
export const getToken = () => SecureStore.getItemAsync('restaurant-app-token');
export const setToken = (token) => SecureStore.setItemAsync('restaurant-app-token', token);
export const clearToken = () => SecureStore.deleteItemAsync('restaurant-app-token');
