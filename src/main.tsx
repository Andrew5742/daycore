import React, { useEffect, useMemo, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { CalendarDays, CheckCircle2, ClipboardList, LogOut, Plus, RefreshCw, Settings, Trash2 } from 'lucide-react';
import type { Session } from '@supabase/supabase-js';
import { Auth } from './components/Auth';
import { Setup } from './components/Setup';
import { clearConfig, getSavedConfig, getSupabase, resetSupabaseClient } from './lib/supabase';
import type { DailyLog, Priority, Routine, RoutineBlock, Task, TaskStatus } from './lib/types';
import { prettyDate, todayISO } from './lib/date';
import './styles.css';

const statusLabels: Record<TaskStatus, string> = {
  todo: 'Не почато',
  in_progress: 'В процесі',
  done: 'Готово',
  moved: 'Перенести',
  cancelled: 'Скасовано'
};

const priorityLabels: Record<Priority, string> = {
  low: 'Низький',
  medium: 'Середній',
  high: 'Високий'
};

function App() {
  const config = getSavedConfig();
  const supabase = getSupabase();
  const [session, setSession] = useState<Session | null>(null);
  const [loadingSession, setLoadingSession] = useState(true);

  useEffect(() => {
    if (!supabase) return;
    supabase.auth.getSession().then(({ data }) => {
      setSession(data.session);
      setLoadingSession(false);
    });
    const { data } = supabase.auth.onAuthStateChange((_event, nextSession) => setSession(nextSession));
    return () => data.subscription.unsubscribe();
  }, [supabase]);

  if (!config || !supabase) return <Setup />;
  if (loadingSession) return <main className="center-page"><div className="loader">Завантаження…</div></main>;
  if (!session) return <Auth />;
  return <Dashboard userId={session.user.id} userEmail={session.user.email ?? ''} />;
}

function Dashboard({ userId, userEmail }: { userId: string; userEmail: string }) {
  const supabase = getSupabase();
  const [activeDate, setActiveDate] = useState(todayISO());
  const [tasks, setTasks] = useState<Task[]>([]);
  const [routines, setRoutines] = useState<Routine[]>([]);
  const [blocks, setBlocks] = useState<RoutineBlock[]>([]);
  const [dailyLog, setDailyLog] = useState<DailyLog | null>(null);
  const [newTask, setNewTask] = useState('');
  const [newRoutine, setNewRoutine] = useState('');
  const [newBlock, setNewBlock] = useState({ start_time: '05:30', end_time: '06:30', title: '' });
  const [selectedRoutineId, setSelectedRoutineId] = useState<string>('');
  const [notice, setNotice] = useState('');

  const todayTasks = useMemo(
    () => tasks.filter((task) => task.task_date === activeDate || task.task_date === null),
    [tasks, activeDate]
  );

  const activeRoutine = routines.find((routine) => routine.id === (dailyLog?.routine_id || selectedRoutineId)) ?? routines[0];
  const activeBlocks = activeRoutine
    ? blocks.filter((block) => block.routine_id === activeRoutine.id).sort((a, b) => a.start_time.localeCompare(b.start_time))
    : [];

  async function loadAll() {
    if (!supabase) return;
    setNotice('Оновлюю дані…');
    const [tasksResult, routinesResult, blocksResult, logsResult] = await Promise.all([
      supabase.from('tasks').select('*').order('created_at', { ascending: false }),
      supabase.from('routines').select('*').order('created_at', { ascending: true }),
      supabase.from('routine_blocks').select('*').order('sort_order', { ascending: true }),
      supabase.from('daily_logs').select('*').eq('log_date', activeDate).maybeSingle()
    ]);

    if (tasksResult.error || routinesResult.error || blocksResult.error || logsResult.error) {
      setNotice(tasksResult.error?.message || routinesResult.error?.message || blocksResult.error?.message || logsResult.error?.message || 'Помилка завантаження');
      return;
    }

    setTasks(tasksResult.data ?? []);
    setRoutines(routinesResult.data ?? []);
    setBlocks(blocksResult.data ?? []);
    setDailyLog(logsResult.data ?? null);
    setSelectedRoutineId(logsResult.data?.routine_id ?? routinesResult.data?.[0]?.id ?? '');
    setNotice('Дані синхронізовано');
  }

  useEffect(() => { loadAll(); }, [activeDate]);

  async function createDefaults() {
    if (!supabase) return;
    const { data: routine, error } = await supabase.from('routines').insert({
      user_id: userId,
      name: 'Базовий день',
      type: 'basic',
      is_default: true
    }).select('*').single();
    if (error || !routine) { setNotice(error?.message || 'Не вдалося створити режим'); return; }

    await supabase.from('routine_blocks').insert([
      { user_id: userId, routine_id: routine.id, start_time: '05:00', end_time: '05:30', title: 'Підйом, вода, легка зарядка', sort_order: 1 },
      { user_id: userId, routine_id: routine.id, start_time: '05:30', end_time: '06:30', title: 'Англійська', sort_order: 2 },
      { user_id: userId, routine_id: routine.id, start_time: '09:00', end_time: '15:30', title: 'Робота', sort_order: 3 },
      { user_id: userId, routine_id: routine.id, start_time: '20:30', end_time: '21:30', title: 'Підсумок дня і підготовка до сну', sort_order: 4 }
    ]);
    await loadAll();
  }

  async function addTask(e: React.FormEvent) {
    e.preventDefault();
    if (!supabase || !newTask.trim()) return;
    const { error } = await supabase.from('tasks').insert({
      user_id: userId,
      title: newTask.trim(),
      task_date: activeDate,
      status: 'todo',
      priority: 'medium'
    });
    if (error) { setNotice(error.message); return; }
    setNewTask('');
    await loadAll();
  }

  async function updateTask(task: Task, patch: Partial<Task>) {
    if (!supabase) return;
    const { error } = await supabase.from('tasks').update(patch).eq('id', task.id);
    if (error) { setNotice(error.message); return; }
    setTasks((current) => current.map((item) => item.id === task.id ? { ...item, ...patch } : item));
  }

  async function deleteTask(task: Task) {
    if (!supabase) return;
    const { error } = await supabase.from('tasks').delete().eq('id', task.id);
    if (error) { setNotice(error.message); return; }
    setTasks((current) => current.filter((item) => item.id !== task.id));
  }

  async function addRoutine(e: React.FormEvent) {
    e.preventDefault();
    if (!supabase || !newRoutine.trim()) return;
    const { error } = await supabase.from('routines').insert({
      user_id: userId,
      name: newRoutine.trim(),
      type: 'custom',
      is_default: false
    });
    if (error) { setNotice(error.message); return; }
    setNewRoutine('');
    await loadAll();
  }

  async function addBlock(e: React.FormEvent) {
    e.preventDefault();
    if (!supabase || !activeRoutine || !newBlock.title.trim()) return;
    const { error } = await supabase.from('routine_blocks').insert({
      user_id: userId,
      routine_id: activeRoutine.id,
      start_time: newBlock.start_time,
      end_time: newBlock.end_time,
      title: newBlock.title.trim(),
      sort_order: activeBlocks.length + 1
    });
    if (error) { setNotice(error.message); return; }
    setNewBlock({ start_time: '05:30', end_time: '06:30', title: '' });
    await loadAll();
  }

  async function saveDailyLog(patch: Partial<DailyLog>) {
    if (!supabase) return;
    const payload = {
      user_id: userId,
      log_date: activeDate,
      routine_id: selectedRoutineId || activeRoutine?.id || null,
      ...patch
    };
    const { data, error } = await supabase.from('daily_logs').upsert(payload, {
      onConflict: 'user_id,log_date'
    }).select('*').single();
    if (error) { setNotice(error.message); return; }
    setDailyLog(data);
    setNotice('Підсумок збережено');
  }

  async function logout() {
    await supabase?.auth.signOut();
  }

  function resetConnection() {
    clearConfig();
    resetSupabaseClient();
    window.location.reload();
  }

  return (
    <main className="app-shell">
      <aside className="sidebar">
        <div>
          <div className="app-logo">DayCore</div>
          <p className="muted">Локальний застосунок + Supabase</p>
        </div>
        <nav>
          <a href="#today"><CalendarDays size={18} /> Сьогодні</a>
          <a href="#tasks"><ClipboardList size={18} /> Задачі</a>
          <a href="#routines"><RefreshCw size={18} /> Режими</a>
          <a href="#settings"><Settings size={18} /> Налаштування</a>
        </nav>
        <div className="sidebar-bottom">
          <small>{userEmail}</small>
          <button className="ghost" onClick={logout}><LogOut size={16} /> Вийти</button>
        </div>
      </aside>

      <section className="content">
        <header className="topbar">
          <div>
            <p className="eyebrow">Сьогодні</p>
            <h1>{prettyDate(activeDate)}</h1>
          </div>
          <div className="top-actions">
            <input type="date" value={activeDate} onChange={(e) => setActiveDate(e.target.value)} />
            <button className="secondary" onClick={loadAll}><RefreshCw size={16} /> Оновити</button>
          </div>
        </header>

        {notice && <div className="notice-bar">{notice}</div>}

        <section id="today" className="grid two">
          <div className="card">
            <div className="card-header">
              <h2>Режим дня</h2>
              {routines.length === 0 && <button onClick={createDefaults}>Створити базовий</button>}
            </div>
            {routines.length > 0 && (
              <label className="compact-label">
                Активний режим
                <select value={selectedRoutineId} onChange={(e) => { setSelectedRoutineId(e.target.value); saveDailyLog({ routine_id: e.target.value }); }}>
                  {routines.map((routine) => <option key={routine.id} value={routine.id}>{routine.name}</option>)}
                </select>
              </label>
            )}
            <div className="timeline">
              {activeBlocks.map((block) => (
                <div className="timeline-item" key={block.id}>
                  <time>{block.start_time.slice(0, 5)}–{block.end_time.slice(0, 5)}</time>
                  <strong>{block.title}</strong>
                  {block.description && <span>{block.description}</span>}
                </div>
              ))}
              {activeBlocks.length === 0 && <p className="muted">Поки немає блоків розкладу.</p>}
            </div>
          </div>

          <div className="card" id="tasks">
            <div className="card-header">
              <h2>Задачі дня</h2>
              <span className="pill">{todayTasks.filter((t) => t.status === 'done').length}/{todayTasks.length}</span>
            </div>
            <form className="inline-form" onSubmit={addTask}>
              <input value={newTask} onChange={(e) => setNewTask(e.target.value)} placeholder="Нова задача…" />
              <button type="submit"><Plus size={16} /> Додати</button>
            </form>
            <div className="task-list">
              {todayTasks.map((task) => (
                <article className={`task ${task.status === 'done' ? 'done' : ''}`} key={task.id}>
                  <button className="check" onClick={() => updateTask(task, { status: task.status === 'done' ? 'todo' : 'done' })}>
                    <CheckCircle2 size={20} />
                  </button>
                  <div className="task-main">
                    <strong>{task.title}</strong>
                    <span>{statusLabels[task.status]} · {priorityLabels[task.priority]}</span>
                  </div>
                  <select value={task.status} onChange={(e) => updateTask(task, { status: e.target.value as TaskStatus })}>
                    {Object.entries(statusLabels).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
                  </select>
                  <select value={task.priority} onChange={(e) => updateTask(task, { priority: e.target.value as Priority })}>
                    {Object.entries(priorityLabels).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
                  </select>
                  <button className="icon-danger" onClick={() => deleteTask(task)}><Trash2 size={16} /></button>
                </article>
              ))}
              {todayTasks.length === 0 && <p className="muted">На цей день задач ще немає.</p>}
            </div>
          </div>
        </section>

        <section id="routines" className="grid two">
          <div className="card">
            <h2>Додати режим</h2>
            <form className="inline-form" onSubmit={addRoutine}>
              <input value={newRoutine} onChange={(e) => setNewRoutine(e.target.value)} placeholder="Наприклад: День із заняттями" />
              <button type="submit"><Plus size={16} /> Додати</button>
            </form>
            <div className="chips">
              {routines.map((routine) => <button key={routine.id} onClick={() => setSelectedRoutineId(routine.id)} className={routine.id === selectedRoutineId ? 'active-chip' : ''}>{routine.name}</button>)}
            </div>
          </div>

          <div className="card">
            <h2>Додати блок до режиму</h2>
            <form className="block-form" onSubmit={addBlock}>
              <input type="time" value={newBlock.start_time} onChange={(e) => setNewBlock({ ...newBlock, start_time: e.target.value })} />
              <input type="time" value={newBlock.end_time} onChange={(e) => setNewBlock({ ...newBlock, end_time: e.target.value })} />
              <input value={newBlock.title} onChange={(e) => setNewBlock({ ...newBlock, title: e.target.value })} placeholder="Назва блоку" />
              <button type="submit"><Plus size={16} /> Додати</button>
            </form>
          </div>
        </section>

        <section className="card">
          <h2>Підсумок дня</h2>
          <div className="log-grid">
            <label>
              Настрій 1–10
              <input type="number" min={1} max={10} defaultValue={dailyLog?.mood ?? ''} onBlur={(e) => saveDailyLog({ mood: e.target.value ? Number(e.target.value) : null })} />
            </label>
            <label>
              Фокус 1–10
              <input type="number" min={1} max={10} defaultValue={dailyLog?.focus_score ?? ''} onBlur={(e) => saveDailyLog({ focus_score: e.target.value ? Number(e.target.value) : null })} />
            </label>
          </div>
          <label>
            Що зроблено / що завадило?
            <textarea defaultValue={dailyLog?.summary ?? ''} onBlur={(e) => saveDailyLog({ summary: e.target.value })} rows={4} />
          </label>
          <label>
            Завтра головне
            <textarea defaultValue={dailyLog?.tomorrow_main ?? ''} onBlur={(e) => saveDailyLog({ tomorrow_main: e.target.value })} rows={2} />
          </label>
        </section>

        <section id="settings" className="card muted-card">
          <h2>Налаштування</h2>
          <p>Код програми можна тримати на GitHub. Дані синхронізуються через Supabase.</p>
          <button className="danger" onClick={resetConnection}>Скинути підключення Supabase</button>
        </section>
      </section>
    </main>
  );
}

createRoot(document.getElementById('root')!).render(<React.StrictMode><App /></React.StrictMode>);
