import { configureStore } from '@reduxjs/toolkit';
import authReducer, { logout, logoutUser, setAuthSession } from './authSlice.js';
import cartReducer, { resetCart, syncCartWithServer } from './cartSlice.js';
import productsReducer from './productsSlice.js';
import { configureApiAuth } from '../api/client.js';

const store = configureStore({
  reducer: {
    auth: authReducer,
    cart: cartReducer,
    products: productsReducer,
  },
});

configureApiAuth({
  onRefresh: (session) => {
    store.dispatch(setAuthSession(session));
  },
  onExpire: () => {
    store.dispatch(logout());
    store.dispatch(resetCart(null));
  },
});

let lastUserId = store.getState().auth.user?.id || null;

// Persist the auth session and load each account's cart from the server.
store.subscribe(() => {
  const { auth } = store.getState();
  const currentUserId = auth.user?.id || null;

  localStorage.setItem('auth', JSON.stringify({ user: auth.user, token: auth.token }));

  if (currentUserId !== lastUserId) {
    lastUserId = currentUserId;
    store.dispatch(resetCart(currentUserId));
    if (currentUserId) store.dispatch(syncCartWithServer());
  }
});

store.dispatch(resetCart(lastUserId));
if (lastUserId) store.dispatch(syncCartWithServer());

export { logoutUser };
export default store;
