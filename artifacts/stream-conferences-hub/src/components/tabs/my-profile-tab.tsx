import { FormEvent, ReactNode, useEffect, useState } from 'react';
import { Eye, EyeOff, Mail, Pencil, Phone, ShieldAlert, User as UserIcon } from 'lucide-react';
import { API_BASE } from '@/lib/constants';
import { useAppStore } from '@/store/app-store';

interface MyProfile {
  email: string;
  name: string;
  phone: string;
}

const inputClass =
  'w-full px-4 py-3 bg-muted/20 border border-foreground/10 rounded-lg text-sm focus:outline-none focus:border-secondary transition';
const labelClass = 'block text-xs font-bold uppercase tracking-wider text-muted-foreground mb-2';

function InfoRow({ icon, label, value }: { icon: ReactNode; label: string; value: string }) {
  return (
    <div className="flex items-start gap-3">
      <div className="mt-0.5 text-muted-foreground">{icon}</div>
      <div className="min-w-0">
        <dt className="text-xs font-bold uppercase tracking-wider text-muted-foreground">{label}</dt>
        <dd className={`text-sm break-words ${value ? 'text-foreground' : 'text-muted-foreground italic'}`}>
          {value || 'Not set'}
        </dd>
      </div>
    </div>
  );
}

function PasswordField({
  label,
  value,
  onChange,
  autoComplete,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  autoComplete: string;
}) {
  const [show, setShow] = useState(false);
  return (
    <label className="block">
      <span className={labelClass}>{label}</span>
      <div className="relative">
        <input
          type={show ? 'text' : 'password'}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          autoComplete={autoComplete}
          placeholder="••••••••"
          className={`${inputClass} pr-11`}
        />
        <button
          type="button"
          onClick={() => setShow((s) => !s)}
          className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground transition p-1 cursor-pointer"
          aria-label={show ? 'Hide password' : 'Show password'}
        >
          {show ? <EyeOff size={16} /> : <Eye size={16} />}
        </button>
      </div>
    </label>
  );
}

export function MyProfileTab() {
  const { user, changePassword } = useAppStore();

  const [profile, setProfile] = useState<MyProfile | null>(null);
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [editing, setEditing] = useState(false);
  const [editName, setEditName] = useState('');
  const [editPhone, setEditPhone] = useState('');
  const [saving, setSaving] = useState(false);
  const [profileError, setProfileError] = useState('');
  const [profileSaved, setProfileSaved] = useState(false);

  const username = user?.username;
  const role = user?.role;

  useEffect(() => {
    if (!username || !role) return;
    let cancelled = false;
    (async () => {
      try {
        const res = await fetch(`${API_BASE}/auth/me`, {
          headers: { 'x-user-role': role, 'x-user-name': username },
        });
        if (!res.ok) return;
        const data: MyProfile = await res.json();
        if (!cancelled) setProfile(data);
      } catch {
        // Falls back to the details already known from the login session.
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [username, role]);

  if (!user) return null;

  const name = profile?.name || user.username;
  const email = profile?.email || user.email || '';
  const phone = profile?.phone || '';

  const startEdit = () => {
    setEditName(name);
    setEditPhone(phone);
    setProfileError('');
    setProfileSaved(false);
    setEditing(true);
  };

  const handleSaveProfile = async (e: FormEvent) => {
    e.preventDefault();
    setProfileError('');
    if (!editName.trim()) {
      setProfileError('Name is required');
      return;
    }
    setSaving(true);
    try {
      const res = await fetch(`${API_BASE}/auth/me`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json', 'x-user-role': user.role, 'x-user-name': user.username },
        body: JSON.stringify({ name: editName.trim(), phone: editPhone.trim() }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setProfileError(data.error || 'Failed to update profile');
        return;
      }
      setProfile({ email, name: data.name, phone: data.phone || '' });
      setEditing(false);
      setProfileSaved(true);
    } catch {
      setProfileError('Could not reach the server. Please try again.');
    } finally {
      setSaving(false);
    }
  };

  const handleChange = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    if (!currentPassword) {
      setError('Enter your current password');
      return;
    }
    if (newPassword.length < 6) {
      setError('New password must be at least 6 characters long');
      return;
    }
    if (newPassword !== confirmPassword) {
      setError('New passwords do not match');
      return;
    }
    if (newPassword === currentPassword) {
      setError('New password must be different from the current password');
      return;
    }
    setBusy(true);
    try {
      await changePassword(currentPassword, newPassword);
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
    } catch {
      // The store already shows the server's error message in a dialog.
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="max-w-2xl mx-auto space-y-6">
      <h1 className="text-2xl font-bold tracking-tight">My Profile</h1>

      <section className="p-6 bg-card border border-foreground/10 rounded-xl space-y-4">
        {profileSaved && !editing && (
          <div className="p-3 bg-green-500/10 border border-green-500/30 text-green-600 text-xs rounded-lg font-medium">
            Profile updated successfully.
          </div>
        )}
        {editing ? (
          <form onSubmit={handleSaveProfile} className="space-y-4">
            {profileError && (
              <div className="p-3 bg-red-500/10 border border-red-500/30 text-red-500 text-xs rounded-lg font-medium flex items-center gap-2">
                <ShieldAlert size={14} className="shrink-0" />
                <span>{profileError}</span>
              </div>
            )}
            <label className="block">
              <span className={labelClass}>Name</span>
              <input
                type="text"
                value={editName}
                onChange={(e) => setEditName(e.target.value)}
                maxLength={100}
                className={inputClass}
              />
            </label>
            <label className="block">
              <span className={labelClass}>Email (cannot be changed)</span>
              <input type="email" value={email} readOnly disabled className={`${inputClass} opacity-60 cursor-not-allowed`} />
            </label>
            <label className="block">
              <span className={labelClass}>Mobile</span>
              <input
                type="tel"
                value={editPhone}
                onChange={(e) => setEditPhone(e.target.value.replace(/[^0-9+\s()-]/g, ''))}
                maxLength={20}
                placeholder="+91 98765 43210"
                className={inputClass}
              />
            </label>
            <div className="flex gap-2">
              <button
                type="submit"
                disabled={saving}
                className="px-4 py-2 bg-secondary hover:bg-secondary/90 text-secondary-foreground font-semibold rounded-lg text-sm transition disabled:opacity-60"
              >
                {saving ? 'Saving...' : 'Save Changes'}
              </button>
              <button
                type="button"
                onClick={() => setEditing(false)}
                disabled={saving}
                className="px-4 py-2 border border-foreground/10 hover:bg-muted/30 font-semibold rounded-lg text-sm transition"
              >
                Cancel
              </button>
            </div>
          </form>
        ) : (
          <>
            <dl className="space-y-4">
              <InfoRow icon={<UserIcon size={16} />} label="Name" value={name} />
              <InfoRow icon={<Mail size={16} />} label="Email" value={email} />
              <InfoRow icon={<Phone size={16} />} label="Mobile" value={phone} />
            </dl>
            <button
              type="button"
              onClick={startEdit}
              className="inline-flex items-center gap-2 px-4 py-2 border border-foreground/10 hover:bg-muted/30 font-semibold rounded-lg text-sm transition"
            >
              <Pencil size={14} /> Edit Profile
            </button>
          </>
        )}
      </section>

      <section className="p-6 bg-card border border-foreground/10 rounded-xl space-y-4">
        <h2 className="text-lg font-bold text-foreground">Change Password</h2>

        {error && (
          <div className="p-3 bg-red-500/10 border border-red-500/30 text-red-500 text-xs rounded-lg font-medium flex items-center gap-2">
            <ShieldAlert size={14} className="shrink-0" />
            <span>{error}</span>
          </div>
        )}

        <form onSubmit={handleChange} className="space-y-4 max-w-sm">
          <PasswordField
            label="Current Password"
            value={currentPassword}
            onChange={setCurrentPassword}
            autoComplete="current-password"
          />
          <PasswordField label="New Password" value={newPassword} onChange={setNewPassword} autoComplete="new-password" />
          <PasswordField
            label="Confirm New Password"
            value={confirmPassword}
            onChange={setConfirmPassword}
            autoComplete="new-password"
          />
          <button
            type="submit"
            disabled={busy}
            className="px-4 py-2 bg-secondary hover:bg-secondary/90 text-secondary-foreground font-semibold rounded-lg text-sm transition disabled:opacity-60"
          >
            {busy ? 'Updating...' : 'Update Password'}
          </button>
        </form>
      </section>
    </div>
  );
}
