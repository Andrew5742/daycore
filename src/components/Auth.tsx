import { useState } from 'react';
import { getSupabase } from '../lib/supabase';

export function Auth() {
  const supabase = getSupabase();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [mode, setMode] = useState<'login' | 'signup'>('login');
  const [message, setMessage] = useState('');

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!supabase) return;
    setMessage('');

    const result = mode === 'login'
      ? await supabase.auth.signInWithPassword({ email, password })
      : await supabase.auth.signUp({ email, password });

    if (result.error) {
      setMessage(result.error.message);
      return;
    }

    setMessage(mode === 'signup'
      ? 'Акаунт створено. Якщо Supabase просить підтвердження пошти — підтверди email.'
      : 'Вхід виконано.');
  }

  return (
    <main className="center-page">
      <section className="setup-card">
        <div className="badge">DayCore</div>
        <h1>{mode === 'login' ? 'Вхід' : 'Створення акаунта'}</h1>
        <p>Один акаунт — один розклад на всіх твоїх пристроях.</p>
        <form onSubmit={submit} className="form-stack">
          <label>
            Email
            <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} required />
          </label>
          <label>
            Пароль
            <input type="password" minLength={6} value={password} onChange={(e) => setPassword(e.target.value)} required />
          </label>
          <button type="submit">{mode === 'login' ? 'Увійти' : 'Зареєструватися'}</button>
        </form>
        {message && <p className="notice">{message}</p>}
        <button className="link-button" onClick={() => setMode(mode === 'login' ? 'signup' : 'login')}>
          {mode === 'login' ? 'Створити новий акаунт' : 'У мене вже є акаунт'}
        </button>
      </section>
    </main>
  );
}
