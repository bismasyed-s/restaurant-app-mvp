import { demoRequest } from './offlineDemo';

// The distributable Android demo uses local, on-device sample data.
// This avoids relying on a developer laptop or private MongoDB server.
// This build does not submit live orders or reservations.
export const BASE_URL = 'offline-demo';

export async function apiRequest(path, options = {}) {
  return demoRequest(path, options);
}
