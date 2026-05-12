import { useState } from 'react';
import { saveConfig, resetSupabaseClient } from '../lib/supabase';

export function Setup() {
  const [url, setUrl] = useState('');
  const [anonKey, setAnonKey] = useState('');

  function submit(e: React.FormEvent) {
    e.preventDefault();
    saveConfig({ url: url.trim(), anonKey: anonKey.trim() });
    resetSupabaseClient();
    window.location.reload();
  }

  return (
    <main className="center-page">
      <section className="setup-card">
        <div className="badge">DayCore</div>
        <h1>Підключення Supabase</h1>
        <p>
          Встав URL проєкту та anon/public key із Supabase. Це потрібно один раз на кожному пристрої.
        </p>
        <form onSubmit={submit} className="form-stack">
          <label>
            Supabase URL
            <input value={url} onChange={(e) => setUrl(e.target.value)} placeholder="https://xxxxx.supabase.co" required />
          </label>
          <label>
            Supabase anon / publishable key
            <textarea value={anonKey} onChange={(e) => setAnonKey(e.target.value)} rows={4} required />
          </label>
          <button type="submit">Зберегти і підключити</button>
        </form>
      </section>
    </main>
  );
}
