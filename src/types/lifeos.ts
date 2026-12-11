export type Priority = 'high' | 'medium' | 'low';

export type TaskRecurrence = 'none' | 'daily' | 'weekly' | 'monthly';

export type NavSection =
  | 'dashboard'
  | 'prayer'
  | 'islamic'
  | 'planner'
  | 'study'
  | 'habits'
  | 'calendar'
  | 'finance'
  | 'notes'
  | 'projects'
  | 'settings';

export type ThemeMode = 'light' | 'dark';

export type PrayerName = 'fajr' | 'dhuhr' | 'asr' | 'maghrib' | 'isha';

export type PrayerCalcMethod =
  | 'Karachi'
  | 'MuslimWorldLeague'
  | 'UmmAlQura'
  | 'Egyptian'
  | 'NorthAmerica'
  | 'Dubai'
  | 'MoonsightingCommittee';

export type PrayerMadhab = 'hanafi' | 'shafi';

export interface PrayerAlarmConfig {
  enabled: boolean;
  minutesBefore: number;
  sound: boolean;
  vibrate: boolean;
}

export interface PrayerLocation {
  city: string;
  country: string;
  latitude: number;
  longitude: number;
  configured: boolean;
}

export type DashboardWidgetId =
  | 'quickAccess'
  | 'nextPrayer'
  | 'todayTasks'
  | 'priorities'
  | 'habits'
  | 'study'
  | 'finance'
  | 'deadlines';

export interface TaskItem {
  id: string;
  title: string;
  notes?: string;
  priority: Priority;
  dueDate: string; // YYYY-MM-DD
  dueTime?: string; // HH:MM
  category: string;
  recurrence?: TaskRecurrence;
  completed: boolean;
  completedAt?: string;
  createdAt: string;
}

export interface StudySubject {
  id: string;
  name: string;
  examDate?: string; // YYYY-MM-DD
  targetHours?: number;
  createdAt: string;
}

export interface StudyTopic {
  id: string;
  subjectId: string;
  title: string;
  completed: boolean;
  revisionDate?: string; // YYYY-MM-DD
  revisionDone?: boolean;
  createdAt: string;
}

export interface StudySession {
  id: string;
  subjectId: string;
  topicId?: string;
  date: string; // YYYY-MM-DD
  durationMinutes: number;
  notes?: string;
  createdAt: string;
}

export interface StudyAssignment {
  id: string;
  subjectId: string;
  title: string;
  dueDate: string; // YYYY-MM-DD
  completed: boolean;
  notes?: string;
  createdAt: string;
}

export interface StudyGoal {
  id: string;
  title: string;
  targetHours: number;
  deadline?: string; // YYYY-MM-DD
  completed: boolean;
  createdAt: string;
}

export interface GoalItem {
  id: string;
  title: string;
  description?: string;
  category: string;
  targetDate: string; // YYYY-MM-DD
  progress: number; // 0 to 100
  completed: boolean;
  createdAt: string;
}

export type HabitFrequency = 'daily' | 'weekly';

export interface HabitItem {
  id: string;
  title: string;
  frequency: HabitFrequency;
  targetDaysOfWeek?: number[]; // 0 (Sun) - 6 (Sat)
  completedDates: string[]; // array of YYYY-MM-DD
  createdAt: string;
}

export type NoteKind = 'note' | 'idea' | 'voice';

export interface NoteItem {
  id: string;
  title: string;
  content: string;
  category: string;
  kind: NoteKind;
  pinned: boolean;
  audioDataUrl?: string;
  createdAt: string;
  updatedAt: string;
}

export type ProjectStatus = 'planning' | 'active' | 'on-hold' | 'completed';

export interface ProjectTask {
  id: string;
  title: string;
  completed: boolean;
}

export interface ProjectItem {
  id: string;
  title: string;
  description: string;
  status: ProjectStatus;
  deadline?: string; // YYYY-MM-DD
  tasks: ProjectTask[];
  createdAt: string;
  updatedAt: string;
}

export interface PrayerDayLog {
  id: string; // YYYY-MM-DD
  date: string;
  completed: Record<PrayerName, boolean>;
}

export interface QuranReadingLog {
  id: string;
  surahNumber: number;
  surahName: string;
  ayahNumber: number;
  pagesRead: number;
  date: string; // YYYY-MM-DD
  notes?: string;
  createdAt: string;
}

export interface AdhkarDayLog {
  id: string; // YYYY-MM-DD
  date: string;
  completedIds: string[];
}

export interface IslamicGoal {
  id: string;
  title: string;
  category: string;
  targetDate?: string;
  completed: boolean;
  notes?: string;
  createdAt: string;
}

export interface FastingLog {
  id: string; // YYYY-MM-DD
  date: string;
  fasted: boolean;
  kind: 'ramadan' | 'sunnah' | 'voluntary';
  notes?: string;
}

export type CalendarEventKind = 'event' | 'birthday' | 'important' | 'reminder';

export interface CalendarEvent {
  id: string;
  title: string;
  date: string; // YYYY-MM-DD
  time?: string; // HH:MM
  kind: CalendarEventKind;
  recurringYearly?: boolean;
  notes?: string;
  createdAt: string;
}

export type TransactionType = 'income' | 'expense';

export interface FinanceTransaction {
  id: string;
  type: TransactionType;
  amount: number;
  category: string;
  date: string; // YYYY-MM-DD
  description: string;
  createdAt: string;
}

export interface FinanceBudget {
  id: string; // category key
  category: string;
  monthlyLimit: number;
}

export interface SavingsGoal {
  id: string;
  title: string;
  targetAmount: number;
  savedAmount: number;
  targetDate?: string;
  createdAt: string;
}

export interface UserPreferences {
  id: 'preferences';
  displayName: string;
  theme: ThemeMode;
  currency: string;
  onboardingDismissed: boolean;
  dashboardWidgets: DashboardWidgetId[];
  prayerLocation: PrayerLocation;
  prayerMethod: PrayerCalcMethod;
  prayerMadhab: PrayerMadhab;
  prayerAlarms: Record<PrayerName, PrayerAlarmConfig>;
  customAdhkar: { id: string; title: string; timing: string }[];
}

export interface LifeOSDataSnapshot {
  tasks: TaskItem[];
  subjects: StudySubject[];
  topics: StudyTopic[];
  studySessions: StudySession[];
  assignments: StudyAssignment[];
  studyGoals: StudyGoal[];
  goals: GoalItem[];
  habits: HabitItem[];
  notes: NoteItem[];
  projects: ProjectItem[];
  prayerLogs: PrayerDayLog[];
  quranLogs: QuranReadingLog[];
  adhkarLogs: AdhkarDayLog[];
  islamicGoals: IslamicGoal[];
  fastingLogs: FastingLog[];
  calendarEvents: CalendarEvent[];
  transactions: FinanceTransaction[];
  budgets: FinanceBudget[];
  savingsGoals: SavingsGoal[];
  preferences: UserPreferences;
}

export interface LifeOSBackupFile {
  app: 'LifeOS';
  version: 1 | 2;
  exportedAt: string;
  data: Partial<LifeOSDataSnapshot> & {
    tasks: TaskItem[];
    subjects: StudySubject[];
    topics: StudyTopic[];
    studySessions: StudySession[];
    goals: GoalItem[];
    habits: HabitItem[];
    notes: NoteItem[];
    projects: ProjectItem[];
    preferences: Partial<UserPreferences> & { id: 'preferences' };
  };
}
