import { Platform } from 'react-native';
import { getToken, clearToken } from './tokenStorage';

// Web uses localhost; native devices use the laptop's LAN IP.
export const BASE_URL = process.env.EXPO_PUBLIC_API_URL || (Platform.OS === 'web'
  ? 'http://localhost:5000'
  : 'http://192.168.1.3:5000');

let onSessionExpired = null;
export function setSessionExpiredHandler(handler) {
  onSessionExpired = handler;
}

export async function apiRequest(path, options = {}) {
  const token = options.token || await getToken();
  const headers = { 'Content-Type': 'application/json', ...(options.headers || {}) };
  if (token) headers.Authorization = `Bearer ${token}`;

  const response = await fetch(`${BASE_URL}${path}`, {
    ...options,
    headers,
    body: options.body && typeof options.body !== 'string' ? JSON.stringify(options.body) : options.body,
  });
  const responseData = await response.json().catch(() => ({}));
  if (response.status === 401 && token) {
    await clearToken();
    if (onSessionExpired) onSessionExpired();
    throw new Error('SESSION_EXPIRED');
  }
  if (!response.ok) {
    throw new Error(responseData.message || `Request failed with status ${response.status}`);
  }
  return responseData;
}

// CS375: authenticated API calls always attach the token.
export const authFetch = apiRequest;
