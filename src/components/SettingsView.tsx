import { useEffect, useState, type FormEvent } from 'react';
import { Check, Database, Download, ShieldCheck } from 'lucide-react';
import { apiRequest, ApiError } from '../lib/api';
import type { BackupEntry, UserProfile } from '../types';

interface SettingsViewProps {
  token: string;
  user: UserProfile;
  onUserUpdated: (user: UserProfile) => void;
}

export function SettingsView({
  token,
  user,
  onUserUpdated,
}: SettingsViewProps) {
  const [name, setName] = useState(user.name);
  const [title, setTitle] = useState(user.title);
  const [phone, setPhone] = useState(user.phone);
  const [location, setLocation] = useState(user.location);

  const [strictness, setStrictness] = useState(user.promptPreferences.strictness);
  const [industryFocus, setIndustryFocus] = useState(user.promptPreferences.industryFocus);
  const [bulletTone, setBulletTone] = useState(user.promptPreferences.bulletTone);
  const [customInstructions, setCustomInstructions] = useState(
    user.promptPreferences.customInstructions
  );

  const [scanCompletions, setScanCompletions] = useState(
    user.notificationPreferences.scanCompletions
  );
  const [weeklyDigest, setWeeklyDigest] = useState(user.notificationPreferences.weeklyDigest);

  const [backups, setBackups] = useState<BackupEntry[]>([]);
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    apiRequest<{ backups: BackupEntry[] }>('/api/backups', {}, token)
      .then((res) => setBackups(res.backups))
      .catch(() => {});
  }, [token]);

  const handleSaveSettings = async (e: FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setNotice('');
    setError('');
    try {
      const res = await apiRequest<{ user: UserProfile }>(
        '/api/settings',
        {
          method: 'PATCH',
          body: JSON.stringify({
            name,
            title,
            phone,
            location,
            avatarUrl: '',
            promptPreferences: {
              strictness,
              industryFocus,
              bulletTone,
              customInstructions,
            },
            notificationPreferences: {
              scanCompletions,
              weeklyDigest,
            },
          }),
        },
        token
      );
      onUserUpdated(res.user);
      setNotice('Profile, prompt tuning, and notification preferences saved.');
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Unable to save settings.');
    } finally {
      setSaving(false);
    }
  };

  const handleCreateBackup = async () => {
    setNotice('');
    try {
      const res = await apiRequest<{ backups: BackupEntry[] }>(
        '/api/backups/create',
        { method: 'POST' },
        token
      );
      setBackups(res.backups);
      setNotice('Server database snapshot created.');
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Backup failed.');
    }
  };

  const handleDownloadArchive = async () => {
    try {
      const data = await apiRequest<Record<string, unknown>>('/api/backups/export', {}, token);
      const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `smart-ats-backup-${user.id}.json`;
      a.click();
      URL.revokeObjectURL(url);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Export failed.');
    }
  };

  const initials =
    name
      .trim()
      .split(/\s+/)
      .slice(0, 2)
      .map((part) => part[0]?.toUpperCase() ?? '')
      .join('') || 'U';

  return (
    <div className="space-y-8 max-w-4xl">
      <div>
        <div className="text-[11px] font-mono uppercase tracking-[0.2em] text-[#92400E] font-semibold">
          System Calibration
        </div>
        <h1 className="font-hud text-xl sm:text-2xl font-bold text-[#0F2342] tracking-wide mt-1">
          Settings &amp; Data Safety
        </h1>
        <p className="text-sm text-[#384D6B] mt-1">
          Manage your profile, AI prompt tuning preferences, notifications, and database backups.
        </p>
      </div>

      {notice && (
        <div className="p-3.5 rounded-lg bg-[#ECFDF5] border border-[#6EE7B7] text-xs text-[#065F46] font-medium flex items-center gap-2">
          <Check className="w-4 h-4 shrink-0" />
          <span>{notice}</span>
        </div>
      )}

      {error && (
        <div className="p-3.5 rounded-lg bg-[#FFF1F2] border border-[#FDA4AF] text-xs text-[#9F1239]">
          {error}
        </div>
      )}

      <form onSubmit={handleSaveSettings} className="space-y-6">
        <section className="p-6 rounded-2xl bg-[#F4EDE0] border border-[#C7B99E] space-y-5">
          <div className="flex items-center justify-between gap-4">
            <h2 className="font-hud text-sm tracking-wider uppercase text-[#0F2342]">
              Profile Information
            </h2>
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-full bg-[#0F2342] border border-[#F59E0B] flex items-center justify-center text-sm font-semibold text-[#FBBF24]">
                {initials}
              </div>
              <div className="text-xs text-[#384D6B]">
                <div className="text-[#0F2342] font-medium">{user.email}</div>
                <div>Monogram badge</div>
              </div>
            </div>
          </div>

          <div className="grid sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="set-name" className="block text-xs font-medium text-[#1E3557] mb-1.5">
                Full Name
              </label>
              <input
                id="set-name"
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="w-full px-3.5 py-2 holo-input rounded-lg text-sm"
              />
            </div>
            <div>
              <label htmlFor="set-title" className="block text-xs font-medium text-[#1E3557] mb-1.5">
                Professional Title
              </label>
              <input
                id="set-title"
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                className="w-full px-3.5 py-2 holo-input rounded-lg text-sm"
              />
            </div>
            <div>
              <label htmlFor="set-phone" className="block text-xs font-medium text-[#1E3557] mb-1.5">
                Contact Phone
              </label>
              <input
                id="set-phone"
                type="text"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="+1 (555) 010-9988"
                className="w-full px-3.5 py-2 holo-input rounded-lg text-sm"
              />
            </div>
            <div>
              <label htmlFor="set-location" className="block text-xs font-medium text-[#1E3557] mb-1.5">
                Location
              </label>
              <input
                id="set-location"
                type="text"
                value={location}
                onChange={(e) => setLocation(e.target.value)}
                placeholder="City, Country"
                className="w-full px-3.5 py-2 holo-input rounded-lg text-sm"
              />
            </div>
          </div>
        </section>

        <section className="p-6 rounded-2xl bg-[#F4EDE0] border border-[#C7B99E] space-y-5">
          <div>
            <h2 className="font-hud text-sm tracking-wider uppercase text-[#0F2342]">
              ATS Prompt Tuning &amp; Analysis Preferences
            </h2>
            <p className="text-xs text-[#384D6B] mt-0.5">
              Customize how the matching engine scores keywords and calibrates bullet point rewrites.
            </p>
          </div>

          <div className="grid sm:grid-cols-3 gap-4">
            <div>
              <label htmlFor="pref-strictness" className="block text-xs font-medium text-[#1E3557] mb-1.5">
                Scoring Strictness
              </label>
              <select
                id="pref-strictness"
                value={strictness}
                onChange={(e) => setStrictness(e.target.value as 'balanced' | 'strict' | 'lenient')}
                className="w-full px-3 py-2 holo-input rounded-lg text-sm"
              >
                <option value="balanced">Balanced (Standard ATS)</option>
                <option value="strict">Strict Enterprise</option>
                <option value="lenient">Lenient / Transferable</option>
              </select>
            </div>

            <div>
              <label htmlFor="pref-industry" className="block text-xs font-medium text-[#1E3557] mb-1.5">
                Industry Domain Focus
              </label>
              <input
                id="pref-industry"
                type="text"
                value={industryFocus}
                onChange={(e) => setIndustryFocus(e.target.value)}
                className="w-full px-3 py-2 holo-input rounded-lg text-sm"
              />
            </div>

            <div>
              <label htmlFor="pref-tone" className="block text-xs font-medium text-[#1E3557] mb-1.5">
                Default Bullet Tone
              </label>
              <select
                id="pref-tone"
                value={bulletTone}
                onChange={(e) => setBulletTone(e.target.value as 'executive' | 'technical' | 'leadership')}
                className="w-full px-3 py-2 holo-input rounded-lg text-sm"
              >
                <option value="executive">Executive &amp; Metrics</option>
                <option value="technical">Technical Precision</option>
                <option value="leadership">Leadership &amp; Strategy</option>
              </select>
            </div>
          </div>

          <div>
            <label htmlFor="pref-instructions" className="block text-xs font-medium text-[#1E3557] mb-1.5">
              Custom AI Evaluation Instructions
            </label>
            <textarea
              id="pref-instructions"
              rows={3}
              value={customInstructions}
              onChange={(e) => setCustomInstructions(e.target.value)}
              placeholder="e.g. Emphasize distributed systems scale, cloud security certifications, or executive stakeholder communication."
              className="w-full p-3 holo-input rounded-lg text-xs"
            />
          </div>
        </section>

        <section className="p-6 rounded-2xl bg-[#F4EDE0] border border-[#C7B99E] space-y-4">
          <h2 className="font-hud text-sm tracking-wider uppercase text-[#0F2342]">
            Notification Preferences
          </h2>
          <div className="space-y-3 text-sm text-[#1E3557]">
            <label className="flex items-center gap-3 cursor-pointer">
              <input
                type="checkbox"
                checked={scanCompletions}
                onChange={(e) => setScanCompletions(e.target.checked)}
                className="rounded border-[#B4A486] bg-[#E7DEC9] accent-[#B45309]"
              />
              <span>Notify me when asynchronous ATS analyses finish</span>
            </label>
            <label className="flex items-center gap-3 cursor-pointer">
              <input
                type="checkbox"
                checked={weeklyDigest}
                onChange={(e) => setWeeklyDigest(e.target.checked)}
                className="rounded border-[#B4A486] bg-[#E7DEC9] accent-[#B45309]"
              />
              <span>Receive weekly application match-score digest</span>
            </label>
          </div>

          <div className="pt-3 border-t border-[#C7B99E] flex justify-end">
            <button
              type="submit"
              disabled={saving}
              className="px-5 py-2.5 bg-gradient-to-r from-[#F59E0B] to-[#FBBF24] hover:from-[#D97706] hover:to-[#F59E0B] disabled:opacity-60 text-[#0F2342] text-sm font-semibold rounded-lg transition-all shadow-sm cursor-pointer"
            >
              {saving ? 'Saving Preferences...' : 'Save All Preferences'}
            </button>
          </div>
        </section>
      </form>

      {/* Backup & Data Safety (Deep Navy 30% Anchor Card) */}
      <section className="p-6 rounded-2xl bg-[#0F2342] border border-[#19325A] text-[#F4EDE0] space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <h2 className="font-hud text-sm tracking-wider uppercase text-[#F4EDE0] flex items-center gap-2">
              <ShieldCheck className="w-4 h-4 text-[#FBBF24]" />
              <span>Backup &amp; Data Safety</span>
            </h2>
            <p className="text-xs text-[#C8D3E4] mt-0.5">
              Automatic hourly SQLite snapshots, local session draft caching, and full personal JSON archive export.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={handleCreateBackup}
              className="px-3.5 py-2 bg-[#19325A] hover:bg-[#234170] border border-[#2B4A7C] text-xs font-medium text-[#F4EDE0] rounded-lg flex items-center gap-2 whitespace-nowrap cursor-pointer"
            >
              <Database className="w-3.5 h-3.5 text-[#FBBF24]" />
              <span>Create Snapshot</span>
            </button>
            <button
              type="button"
              onClick={handleDownloadArchive}
              className="px-3.5 py-2 bg-gradient-to-r from-[#F59E0B] to-[#FBBF24] hover:from-[#D97706] hover:to-[#F59E0B] text-xs font-semibold text-[#0F2342] rounded-lg flex items-center gap-2 whitespace-nowrap cursor-pointer"
            >
              <Download className="w-3.5 h-3.5 text-[#0F2342]" />
              <span>Export JSON Archive</span>
            </button>
          </div>
        </div>

        <div className="divide-y divide-[#2B4A7C] border-t border-[#2B4A7C] pt-2">
          {backups.slice(0, 4).map((bk) => (
            <div key={bk.filename} className="py-2.5 flex items-center justify-between text-xs">
              <span className="font-mono text-[#E2D9C8] truncate pr-4">{bk.filename}</span>
              <span className="font-mono text-[#C8D3E4] tabular-nums shrink-0">
                {(bk.sizeBytes / 1024).toFixed(1)} KB · {new Date(bk.createdAt).toLocaleString()}
              </span>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
