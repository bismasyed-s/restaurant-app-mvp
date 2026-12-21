// SecureStore is unavailable on the web. Keep the browser demo token in memory,
// not localStorage/AsyncStorage, so a page refresh ends the browser session.
let token = null;
export const getToken = async () => token;
export const setToken = async (value) => { token = value; };
export const clearToken = async () => { token = null; };
