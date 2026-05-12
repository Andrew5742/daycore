export type TaskStatus = 'todo' | 'in_progress' | 'done' | 'moved' | 'cancelled';
export type Priority = 'low' | 'medium' | 'high';

export interface Routine {
  id: string;
  user_id: string;
  name: string;
  type: string;
  is_default: boolean;
  created_at: string;
}

export interface RoutineBlock {
  id: string;
  routine_id: string;
  user_id: string;
  start_time: string;
  end_time: string;
  title: string;
  description: string | null;
  sort_order: number;
}

export interface Task {
  id: string;
  user_id: string;
  title: string;
  task_date: string | null;
  status: TaskStatus;
  priority: Priority;
  category: string | null;
  notes: string | null;
  created_at: string;
  updated_at: string;
}

export interface DailyLog {
  id: string;
  user_id: string;
  log_date: string;
  routine_id: string | null;
  mood: number | null;
  focus_score: number | null;
  summary: string | null;
  tomorrow_main: string | null;
}
