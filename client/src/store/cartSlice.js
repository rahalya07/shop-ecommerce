import { createSlice, createAsyncThunk } from '@reduxjs/toolkit';
import { api } from '../api/client.js';

function requireUser(getState, rejectWithValue) {
  if (!getState().auth.user) {
    return rejectWithValue('Sign in to manage your cart.');
  }
  return null;
}

export const syncCartWithServer = createAsyncThunk(
  'cart/sync',
  async (_, { getState, rejectWithValue }) => {
    const unauthenticated = requireUser(getState, rejectWithValue);
    if (unauthenticated) return unauthenticated;
    const userId = getState().auth.user.id;
    const requestVersion = getState().cart.version;
    try {
      return {
        cart: await api('/cart'),
        userId,
        requestVersion,
      };
    } catch (err) {
      return rejectWithValue(err.message);
    }
  }
);

export const addToCart = createAsyncThunk(
  'cart/add',
  async ({ product, quantity = 1 }, { getState, rejectWithValue }) => {
    const unauthenticated = requireUser(getState, rejectWithValue);
    if (unauthenticated) return unauthenticated;
    try {
      const cart = await api('/cart/items', {
        method: 'POST',
        body: { productId: product.id, quantity },
      });
      return { cart, userId: getState().auth.user.id };
    } catch (err) {
      return rejectWithValue(err.message);
    }
  }
);

export const setQuantity = createAsyncThunk(
  'cart/setQuantity',
  async ({ productId, quantity }, { getState, rejectWithValue }) => {
    const unauthenticated = requireUser(getState, rejectWithValue);
    if (unauthenticated) return unauthenticated;
    try {
      const cart = await api(`/cart/items/${productId}`, { method: 'PUT', body: { quantity } });
      return { cart, userId: getState().auth.user.id };
    } catch (err) {
      return rejectWithValue(err.message);
    }
  }
);

export const removeFromCart = createAsyncThunk(
  'cart/remove',
  async (productId, { getState, rejectWithValue }) => {
    const unauthenticated = requireUser(getState, rejectWithValue);
    if (unauthenticated) return unauthenticated;
    try {
      const cart = await api(`/cart/items/${productId}`, { method: 'DELETE' });
      return { cart, userId: getState().auth.user.id };
    } catch (err) {
      return rejectWithValue(err.message);
    }
  }
);

export const clearCart = createAsyncThunk('cart/clear', async (_, { getState, rejectWithValue }) => {
  const unauthenticated = requireUser(getState, rejectWithValue);
  if (unauthenticated) return unauthenticated;
  try {
    const cart = await api('/cart', { method: 'DELETE' });
    return { cart, userId: getState().auth.user.id };
  } catch (err) {
    return rejectWithValue(err.message);
  }
});

function applyCartResponse(state, payload) {
  state.items = payload.items || [];
  state.issues = payload.issues || [];
  state.syncing = false;
}

const cartSlice = createSlice({
  name: 'cart',
  initialState: {
    items: [],
    drawerOpen: false,
    syncing: false,
    issues: [],
    userId: null,
    version: 0,
  },
  reducers: {
    setDrawerOpen(state, action) {
      state.drawerOpen = Boolean(action.payload);
    },
    clearCartIssues(state) {
      state.issues = [];
    },
    resetCart(state, action) {
      state.items = [];
      state.issues = [];
      state.syncing = false;
      state.drawerOpen = false;
      state.userId = action.payload || null;
      state.version += 1;
    },
  },
  extraReducers: (builder) => {
    for (const thunk of [syncCartWithServer, addToCart, setQuantity, removeFromCart, clearCart]) {
      builder
        .addCase(thunk.pending, (state) => {
          state.syncing = true;
          state.issues = [];
        })
        .addCase(thunk.fulfilled, (state, action) => {
          if (action.payload.userId !== state.userId) return;
          if (thunk === syncCartWithServer && action.payload.requestVersion !== state.version) return;
          applyCartResponse(state, action.payload.cart);
          if (thunk !== syncCartWithServer) state.version += 1;
        })
        .addCase(thunk.rejected, (state, action) => {
          state.syncing = false;
          state.issues = [action.payload || action.error.message || 'Cart update failed'];
        });
    }
  },
});

export const selectCartTotal = (state) =>
  state.cart.items.reduce(
    (sum, { product, quantity }) => sum + Math.round(Number(product.price) * 100) * quantity,
    0
  ) / 100;

export const selectCartCount = (state) =>
  state.cart.items.reduce((sum, { quantity }) => sum + quantity, 0);

export const { setDrawerOpen, clearCartIssues, resetCart } = cartSlice.actions;
export default cartSlice.reducer;
