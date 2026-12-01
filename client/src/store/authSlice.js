import { createSlice, createAsyncThunk } from '@reduxjs/toolkit';
import { api } from '../api/client.js';

const saved = JSON.parse(localStorage.getItem('auth') || 'null');

const makeAuthThunk = (name, url) =>
  createAsyncThunk(name, async (body, { rejectWithValue }) => {
    try {
      return await api(url, { method: 'POST', body });
    } catch (err) {
      return rejectWithValue(err.message);
    }
  });

export const verifyOtp = makeAuthThunk('auth/verifyOtp', '/auth/verify-otp');
export const verifyLoginOtp = makeAuthThunk('auth/verifyLoginOtp', '/auth/login/verify-otp');

export const logoutUser = createAsyncThunk('auth/logoutUser', async () => {
  try {
    await api('/auth/logout', { method: 'POST' });
  } catch {
    // Always clear client session even if server cookie already expired.
  }
});

const authSlice = createSlice({
  name: 'auth',
  initialState: { user: saved?.user || null, token: saved?.token || null },
  reducers: {
    setAuthSession(state, action) {
      state.user = action.payload.user;
      state.token = action.payload.token;
    },
    updateUser(state, action) {
      state.user = action.payload;
    },
    logout(state) {
      state.user = null;
      state.token = null;
    },
  },
  extraReducers: (builder) => {
    for (const thunk of [verifyOtp, verifyLoginOtp]) {
      builder.addCase(thunk.fulfilled, (state, action) => {
        state.user = action.payload.user;
        state.token = action.payload.token;
      });
    }
    builder.addCase(logoutUser.fulfilled, (state) => {
      state.user = null;
      state.token = null;
    });
  },
});

export const { setAuthSession, updateUser, logout } = authSlice.actions;
export default authSlice.reducer;
