import { useEffect, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { api } from '../api/client.js';
import { setAuthSession, updateUser } from '../store/authSlice.js';
import { formatDate } from '../utils/format.js';
import Message from '../components/Message.jsx';
import Modal from '../components/Modal.jsx';
import { Icon } from '../components/Icons.jsx';

const EMPTY_ADDR = { fullName: '', phone: '', street: '', city: '', state: '', postalCode: '' };

export default function Profile() {
  const dispatch = useDispatch();
  const user = useSelector((state) => state.auth.user);

  const [name, setName] = useState(user?.name || '');
  const [profileMsg, setProfileMsg] = useState({ type: 'success', text: '' });
  const [savingProfile, setSavingProfile] = useState(false);

  const [pwdForm, setPwdForm] = useState({ currentPassword: '', newPassword: '', confirmPassword: '' });
  const [pwdMsg, setPwdMsg] = useState({ type: 'success', text: '' });
  const [savingPwd, setSavingPwd] = useState(false);

  const [addresses, setAddresses] = useState([]);
  const [addressesLoading, setAddressesLoading] = useState(true);
  const [addressMsg, setAddressMsg] = useState({ type: 'success', text: '' });
  const [editingAddr, setEditingAddr] = useState(null); // null | { index?, ... }
  const [addrForm, setAddrForm] = useState(EMPTY_ADDR);

  useEffect(() => {
    api('/addresses')
      .then(setAddresses)
      .catch((err) => setAddressMsg({ type: 'error', text: err.message }))
      .finally(() => setAddressesLoading(false));
  }, []);

  async function handleSaveProfile(e) {
    e.preventDefault();
    setProfileMsg({ type: 'success', text: '' });
    setSavingProfile(true);
    try {
      const res = await api('/auth/profile', { method: 'PATCH', body: { name } });
      dispatch(updateUser(res.user));
      setProfileMsg({ type: 'success', text: res.message || 'Profile updated' });
    } catch (err) {
      setProfileMsg({ type: 'error', text: err.message });
    } finally {
      setSavingProfile(false);
    }
  }

  async function handleChangePassword(e) {
    e.preventDefault();
    if (pwdForm.newPassword !== pwdForm.confirmPassword) {
      setPwdMsg({ type: 'error', text: 'New passwords do not match' });
      return;
    }
    setPwdMsg({ type: 'success', text: '' });
    setSavingPwd(true);
    try {
      const res = await api('/auth/change-password', { method: 'POST', body: pwdForm });
      dispatch(setAuthSession({ user: res.user, token: res.token }));
      setPwdForm({ currentPassword: '', newPassword: '', confirmPassword: '' });
      setPwdMsg({ type: 'success', text: res.message || 'Password updated' });
    } catch (err) {
      setPwdMsg({ type: 'error', text: err.message });
    } finally {
      setSavingPwd(false);
    }
  }

  function openNewAddress() {
    setAddrForm({ ...EMPTY_ADDR, fullName: user?.name || '' });
    setEditingAddr({ isNew: true });
  }

  function openEditAddress(addr) {
    setAddrForm(addr);
    setEditingAddr(addr);
  }

  async function handleSaveAddress(e) {
    e.preventDefault();
    setAddressMsg({ type: 'success', text: '' });
    try {
      const saved = editingAddr?.isNew
        ? await api('/addresses', {
            method: 'POST',
            body: { ...addrForm, isDefault: addresses.length === 0 },
          })
        : await api(`/addresses/${editingAddr.id}`, { method: 'PUT', body: addrForm });
      setAddresses((current) =>
        editingAddr?.isNew
          ? [saved, ...current]
          : current.map((address) => (address.id === saved.id ? saved : address))
      );
      setEditingAddr(null);
    } catch (err) {
      setAddressMsg({ type: 'error', text: err.message });
    }
  }

  async function deleteAddress(id) {
    setAddressMsg({ type: 'success', text: '' });
    try {
      await api(`/addresses/${id}`, { method: 'DELETE' });
      setAddresses(await api('/addresses'));
    } catch (err) {
      setAddressMsg({ type: 'error', text: err.message });
    }
  }

  async function setDefaultAddress(id) {
    const address = addresses.find((entry) => entry.id === id);
    if (!address) return;
    setAddressMsg({ type: 'success', text: '' });
    try {
      await api(`/addresses/${id}`, { method: 'PUT', body: { ...address, isDefault: true } });
      setAddresses(await api('/addresses'));
    } catch (err) {
      setAddressMsg({ type: 'error', text: err.message });
    }
  }

  return (
    <main className="page max-w-5xl space-y-8">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight sm:text-3xl">Account & Profile</h1>
          <p className="text-sm text-muted">
            Signed in as {user?.email} · Member since {formatDate(user?.created_at)}
          </p>
        </div>
        <span className="badge border border-primary/30 bg-primary/15 px-3 py-1 capitalize text-primary-hover">
          {user?.role} account
        </span>
      </div>

      <div className="grid gap-6 md:grid-cols-2">
        {/* Personal Details */}
        <section className="card p-6">
          <h2 className="mb-4 text-lg font-bold">Personal Details</h2>
          <Message type={profileMsg.type}>{profileMsg.text}</Message>
          <form onSubmit={handleSaveProfile} className="space-y-4">
            <div>
              <label className="label" htmlFor="profile-name">
                Full name
              </label>
              <input
                id="profile-name"
                className="input"
                value={name}
                onChange={(e) => setName(e.target.value)}
                required
              />
            </div>
            <div>
              <label className="label" htmlFor="profile-email">
                Email address
              </label>
              <input
                id="profile-email"
                className="input cursor-not-allowed opacity-70"
                value={user?.email || ''}
                disabled
              />
            </div>
            <button className="btn" disabled={savingProfile}>
              {savingProfile ? 'Saving…' : 'Save changes'}
            </button>
          </form>
        </section>

        {/* Change Password */}
        <section className="card p-6">
          <h2 className="mb-1 text-lg font-bold">Change Password</h2>
          <p className="mb-4 text-xs text-muted">Updating your password signs out any other active devices.</p>
          <Message type={pwdMsg.type}>{pwdMsg.text}</Message>
          <form onSubmit={handleChangePassword} className="space-y-4">
            <div>
              <label className="label" htmlFor="cur-pwd">
                Current password
              </label>
              <input
                id="cur-pwd"
                type="password"
                className="input"
                value={pwdForm.currentPassword}
                onChange={(e) => setPwdForm({ ...pwdForm, currentPassword: e.target.value })}
                required
              />
            </div>
            <div>
              <label className="label" htmlFor="new-pwd">
                New password
              </label>
              <input
                id="new-pwd"
                type="password"
                minLength={6}
                className="input"
                value={pwdForm.newPassword}
                onChange={(e) => setPwdForm({ ...pwdForm, newPassword: e.target.value })}
                required
              />
            </div>
            <div>
              <label className="label" htmlFor="cnf-pwd">
                Confirm new password
              </label>
              <input
                id="cnf-pwd"
                type="password"
                minLength={6}
                className="input"
                value={pwdForm.confirmPassword}
                onChange={(e) => setPwdForm({ ...pwdForm, confirmPassword: e.target.value })}
                required
              />
            </div>
            <button className="btn" disabled={savingPwd}>
              {savingPwd ? 'Updating…' : 'Update password'}
            </button>
          </form>
        </section>
      </div>

      {/* Saved Delivery Addresses */}
      <section className="card p-6">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-lg font-bold">Delivery Addresses</h2>
            <p className="text-xs text-muted">Saved securely to your account for checkout on any device.</p>
          </div>
          <button type="button" onClick={openNewAddress} className="btn-secondary">
            <Icon.Plus className="h-4 w-4" /> Add address
          </button>
        </div>

        <Message type={addressMsg.type}>{addressMsg.text}</Message>

        {addressesLoading ? (
          <p className="py-8 text-center text-sm text-muted">Loading saved addresses…</p>
        ) : addresses.length === 0 ? (
          <p className="rounded-xl border border-dashed border-line py-8 text-center text-sm text-muted">
            No saved delivery addresses yet.
          </p>
        ) : (
          <div className="grid gap-4 sm:grid-cols-2">
            {addresses.map((addr) => (
              <div key={addr.id} className="rounded-xl border border-line bg-bg/60 p-4">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p className="font-bold">{addr.fullName}</p>
                    <p className="text-xs text-muted">{addr.phone}</p>
                  </div>
                  {addr.isDefault && <span className="badge bg-success/15 text-success">Default</span>}
                </div>
                <p className="mt-2 text-sm text-muted">
                  {addr.street}, {addr.city}, {addr.state} {addr.postalCode}
                </p>
                <div className="mt-3 flex flex-wrap gap-3 text-xs">
                  {!addr.isDefault && (
                    <button type="button" onClick={() => setDefaultAddress(addr.id)} className="btn-link text-xs">
                      Set default
                    </button>
                  )}
                  <button type="button" onClick={() => openEditAddress(addr)} className="btn-link text-xs">
                    Edit
                  </button>
                  <button type="button" onClick={() => deleteAddress(addr.id)} className="btn-danger-link text-xs">
                    Delete
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {editingAddr && (
        <Modal
          title={editingAddr.isNew ? 'Add Delivery Address' : 'Edit Delivery Address'}
          onClose={() => setEditingAddr(null)}
        >
          <form onSubmit={handleSaveAddress} className="space-y-3">
            <div>
              <label className="label" htmlFor="m-name">Recipient name</label>
              <input id="m-name" className="input" value={addrForm.fullName} onChange={(e) => setAddrForm({ ...addrForm, fullName: e.target.value })} required />
            </div>
            <div>
              <label className="label" htmlFor="m-phone">Phone number</label>
              <input id="m-phone" className="input" value={addrForm.phone} onChange={(e) => setAddrForm({ ...addrForm, phone: e.target.value })} required />
            </div>
            <div>
              <label className="label" htmlFor="m-street">Street address</label>
              <input id="m-street" className="input" value={addrForm.street} onChange={(e) => setAddrForm({ ...addrForm, street: e.target.value })} required />
            </div>
            <div className="grid grid-cols-3 gap-3">
              <div>
                <label className="label" htmlFor="m-city">City</label>
                <input id="m-city" className="input" value={addrForm.city} onChange={(e) => setAddrForm({ ...addrForm, city: e.target.value })} required />
              </div>
              <div>
                <label className="label" htmlFor="m-state">State</label>
                <input id="m-state" className="input" value={addrForm.state} onChange={(e) => setAddrForm({ ...addrForm, state: e.target.value })} />
              </div>
              <div>
                <label className="label" htmlFor="m-zip">PIN / Zip</label>
                <input id="m-zip" className="input" value={addrForm.postalCode} onChange={(e) => setAddrForm({ ...addrForm, postalCode: e.target.value })} required />
              </div>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" className="btn-secondary" onClick={() => setEditingAddr(null)}>
                Cancel
              </button>
              <button className="btn">Save address</button>
            </div>
          </form>
        </Modal>
      )}
    </main>
  );
}
