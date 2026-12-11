import React, { useEffect, useMemo, useState } from 'react';
import {
  BookOpen,
  Calendar,
  CheckCircle2,
  Circle,
  Clock,
  Pause,
  Play,
  Plus,
  RotateCcw,
  Trash2,
} from 'lucide-react';
import type {
  StudyAssignment,
  StudyGoal,
  StudySession,
  StudySubject,
  StudyTopic,
} from '../types/lifeos';
import { daysUntil, formatDurationMinutes, toISODateString } from '../utils/lifeosLogic';

interface StudyCentreViewProps {
  subjects: StudySubject[];
  topics: StudyTopic[];
  studySessions: StudySession[];
  assignments: StudyAssignment[];
  studyGoals: StudyGoal[];
  onSaveSubject: (input: Omit<StudySubject, 'id' | 'createdAt'> & { id?: string }) => Promise<void>;
  onDeleteSubject: (id: string) => Promise<void>;
  onSaveTopic: (input: Omit<StudyTopic, 'id' | 'createdAt'> & { id?: string }) => Promise<void>;
  onToggleTopicCompleted: (id: string) => Promise<void>;
  onToggleTopicRevision: (id: string) => Promise<void>;
  onDeleteTopic: (id: string) => Promise<void>;
  onAddStudySession: (input: Omit<StudySession, 'id' | 'createdAt'>) => Promise<void>;
  onDeleteStudySession: (id: string) => Promise<void>;
  onSaveAssignment: (
    input: Omit<StudyAssignment, 'id' | 'createdAt'> & { id?: string }
  ) => Promise<void>;
  onToggleAssignment: (id: string) => Promise<void>;
  onDeleteAssignment: (id: string) => Promise<void>;
  onSaveStudyGoal: (input: Omit<StudyGoal, 'id' | 'createdAt'> & { id?: string }) => Promise<void>;
  onToggleStudyGoal: (id: string) => Promise<void>;
  onDeleteStudyGoal: (id: string) => Promise<void>;
}

export const StudyCentreView: React.FC<StudyCentreViewProps> = ({
  subjects,
  topics,
  studySessions,
  assignments,
  studyGoals,
  onSaveSubject,
  onDeleteSubject,
  onSaveTopic,
  onToggleTopicCompleted,
  onToggleTopicRevision,
  onDeleteTopic,
  onAddStudySession,
  onDeleteStudySession,
  onSaveAssignment,
  onToggleAssignment,
  onDeleteAssignment,
  onSaveStudyGoal,
  onToggleStudyGoal,
  onDeleteStudyGoal,
}) => {
  const todayStr = toISODateString(new Date());
  const [selectedSubjectId, setSelectedSubjectId] = useState<string>('');
  const [tab, setTab] = useState<'subjects' | 'assignments' | 'sessions' | 'revisions' | 'goals'>(
    'subjects'
  );

  // Subject form
  const [subjectFormOpen, setSubjectFormOpen] = useState(false);
  const [subjectName, setSubjectName] = useState('');
  const [examDate, setExamDate] = useState('');
  const [subjectError, setSubjectError] = useState<string | null>(null);

  // Topic form
  const [topicTitle, setTopicTitle] = useState('');
  const [topicRevisionDate, setTopicRevisionDate] = useState('');

  // Assignment form
  const [assignSubjectId, setAssignSubjectId] = useState('');
  const [assignTitle, setAssignTitle] = useState('');
  const [assignDueDate, setAssignDueDate] = useState(todayStr);

  // Study Goal form
  const [goalTitle, setGoalTitle] = useState('');
  const [goalHours, setGoalHours] = useState('10');
  const [goalDeadline, setGoalDeadline] = useState('');

  // Study Session form + stopwatch
  const [sessionSubjectId, setSessionSubjectId] = useState('');
  const [sessionTopicId, setSessionTopicId] = useState('');
  const [sessionDate, setSessionDate] = useState(todayStr);
  const [sessionMinutes, setSessionMinutes] = useState('45');
  const [sessionNotes, setSessionNotes] = useState('');
  const [sessionError, setSessionError] = useState<string | null>(null);

  // Live timer
  const [timerRunning, setTimerRunning] = useState(false);
  const [timerSeconds, setTimerSeconds] = useState(0);

  useEffect(() => {
    if (!timerRunning) return;
    const id = window.setInterval(() => {
      setTimerSeconds((s) => s + 1);
    }, 1000);
    return () => window.clearInterval(id);
  }, [timerRunning]);

  const activeSubjectId = useMemo(() => {
    if (selectedSubjectId && subjects.some((s) => s.id === selectedSubjectId)) {
      return selectedSubjectId;
    }
    return subjects[0]?.id || '';
  }, [selectedSubjectId, subjects]);

  const activeSubject = subjects.find((s) => s.id === activeSubjectId);
  const activeTopics = topics.filter((t) => t.subjectId === activeSubjectId);

  const totalMinutesAll = studySessions.reduce((acc, s) => acc + s.durationMinutes, 0);
  const completedTopicsAll = topics.filter((t) => t.completed).length;

  const upcomingExam = useMemo(() => {
    return subjects
      .filter((s) => s.examDate && daysUntil(s.examDate, todayStr) >= 0)
      .sort((a, b) => (a.examDate || '').localeCompare(b.examDate || ''))[0];
  }, [subjects, todayStr]);

  const revisionTopics = useMemo(() => {
    return topics
      .filter((t) => Boolean(t.revisionDate))
      .sort((a, b) => {
        if (Boolean(a.revisionDone) !== Boolean(b.revisionDone)) {
          return a.revisionDone ? 1 : -1;
        }
        return (a.revisionDate || '').localeCompare(b.revisionDate || '');
      });
  }, [topics]);

  const handleCreateSubject = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = subjectName.trim();
    if (!trimmed) {
      setSubjectError('Please enter a subject name.');
      return;
    }
    await onSaveSubject({
      name: trimmed,
      examDate: examDate || undefined,
    });
    setSubjectName('');
    setExamDate('');
    setSubjectError(null);
    setSubjectFormOpen(false);
  };

  const handleUpdateExamDate = async (subject: StudySubject, nextExamDate: string) => {
    await onSaveSubject({
      id: subject.id,
      name: subject.name,
      examDate: nextExamDate || undefined,
      targetHours: subject.targetHours,
    });
  };

  const handleAddTopic = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeSubjectId || !topicTitle.trim()) return;
    await onSaveTopic({
      subjectId: activeSubjectId,
      title: topicTitle.trim(),
      completed: false,
      revisionDate: topicRevisionDate || undefined,
      revisionDone: false,
    });
    setTopicTitle('');
    setTopicRevisionDate('');
  };

  const handleAddAssignment = async (e: React.FormEvent) => {
    e.preventDefault();
    const subjId = assignSubjectId || activeSubjectId;
    if (!subjId || !assignTitle.trim()) return;
    await onSaveAssignment({
      subjectId: subjId,
      title: assignTitle.trim(),
      dueDate: assignDueDate || todayStr,
      completed: false,
    });
    setAssignTitle('');
  };

  const handleAddGoal = async (e: React.FormEvent) => {
    e.preventDefault();
    const hrs = Math.max(1, Number(goalHours) || 1);
    if (!goalTitle.trim()) return;
    await onSaveStudyGoal({
      title: goalTitle.trim(),
      targetHours: hrs,
      deadline: goalDeadline || undefined,
      completed: false,
    });
    setGoalTitle('');
    setGoalDeadline('');
  };

  const handleLogSession = async (e: React.FormEvent) => {
    e.preventDefault();
    const targetSubj = sessionSubjectId || activeSubjectId;
    if (!targetSubj) {
      setSessionError('Create and select a subject first.');
      return;
    }
    const mins = Number(sessionMinutes);
    if (!Number.isFinite(mins) || mins <= 0) {
      setSessionError('Enter a valid duration in minutes.');
      return;
    }
    await onAddStudySession({
      subjectId: targetSubj,
      topicId: sessionTopicId || undefined,
      date: sessionDate || todayStr,
      durationMinutes: Math.round(mins),
      notes: sessionNotes.trim() || undefined,
    });
    setSessionNotes('');
    setSessionError(null);
  };

  const applyTimerToSession = () => {
    const mins = Math.max(1, Math.round(timerSeconds / 60));
    setSessionMinutes(String(mins));
    setTimerRunning(false);
    setTimerSeconds(0);
    setTab('sessions');
  };

  const formatTimer = (secs: number) => {
    const h = Math.floor(secs / 3600);
    const m = Math.floor((secs % 3600) / 60);
    const s = secs % 60;
    return [h, m, s].map((v) => String(v).padStart(2, '0')).join(':');
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between border-b border-slate-200 dark:border-slate-800 pb-5">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-50">
            Study Centre
          </h1>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
            Manage subjects, topics, assignments, study goals, exam countdowns, and revision plans.
          </p>
        </div>

        <button
          type="button"
          onClick={() => setSubjectFormOpen((v) => !v)}
          className="inline-flex min-h-[40px] items-center justify-center gap-2 rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700 transition-colors whitespace-nowrap shrink-0"
        >
          <Plus className="h-4 w-4" />
          <span>Add Subject</span>
        </button>
      </div>

      {/* Summary strip + Live Timer */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
          <p className="text-xs text-slate-500 dark:text-slate-400">Subjects & Topics</p>
          <p className="mt-1 font-mono text-xl font-semibold text-slate-900 dark:text-slate-50">
            {completedTopicsAll} / {topics.length}
          </p>
          <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
            across {subjects.length} subjects
          </p>
        </div>
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
          <p className="text-xs text-slate-500 dark:text-slate-400">Next Exam Countdown</p>
          <p className="mt-1 font-mono text-xl font-semibold text-slate-900 dark:text-slate-50">
            {upcomingExam?.examDate
              ? daysUntil(upcomingExam.examDate, todayStr) === 0
                ? 'Today'
                : `${daysUntil(upcomingExam.examDate, todayStr)} days`
              : 'None set'}
          </p>
          <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400 truncate">
            {upcomingExam ? `${upcomingExam.name} (${upcomingExam.examDate})` : 'Add exam date on subject'}
          </p>
        </div>
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
          <p className="text-xs text-slate-500 dark:text-slate-400">Total Study Time</p>
          <p className="mt-1 font-mono text-xl font-semibold text-slate-900 dark:text-slate-50">
            {formatDurationMinutes(totalMinutesAll)}
          </p>
          <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
            {assignments.filter((a) => !a.completed).length} pending assignments
          </p>
        </div>
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 flex items-center justify-between gap-3">
          <div>
            <p className="text-xs text-slate-500 dark:text-slate-400">Study Timer</p>
            <p className="mt-1 font-mono text-xl font-semibold text-slate-900 dark:text-slate-50">
              {formatTimer(timerSeconds)}
            </p>
          </div>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => setTimerRunning((r) => !r)}
              aria-label={timerRunning ? 'Pause study timer' : 'Start study timer'}
              className="flex h-9 w-9 items-center justify-center rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-200 dark:hover:bg-slate-700"
            >
              {timerRunning ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />}
            </button>
            {timerSeconds > 0 && (
              <>
                <button
                  type="button"
                  onClick={applyTimerToSession}
                  className="rounded-lg bg-blue-600 px-2.5 py-1.5 text-xs font-medium text-white hover:bg-blue-700"
                >
                  Log
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setTimerRunning(false);
                    setTimerSeconds(0);
                  }}
                  aria-label="Reset study timer"
                  className="flex h-9 w-9 items-center justify-center rounded-lg text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                </button>
              </>
            )}
          </div>
        </div>
      </div>

      {/* Add Subject Form */}
      {subjectFormOpen && (
        <form
          onSubmit={handleCreateSubject}
          className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4"
        >
          <h2 className="text-base font-semibold text-slate-900 dark:text-slate-50">
            New Subject
          </h2>
          {subjectError && (
            <p className="rounded-lg bg-red-50 dark:bg-red-950/50 px-3 py-2 text-xs font-medium text-red-700 dark:text-red-300">
              {subjectError}
            </p>
          )}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="subject-name" className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                Subject name
              </label>
              <input
                id="subject-name"
                type="text"
                value={subjectName}
                onChange={(e) => setSubjectName(e.target.value)}
                placeholder="e.g., Linear Algebra"
                className="mt-1.5 w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm text-slate-900 dark:text-slate-100"
              />
            </div>
            <div>
              <label htmlFor="subject-exam-date" className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                Examination date (optional)
              </label>
              <input
                id="subject-exam-date"
                type="date"
                value={examDate}
                onChange={(e) => setExamDate(e.target.value)}
                className="mt-1.5 w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm font-mono text-slate-900 dark:text-slate-100"
              />
            </div>
          </div>
          <div className="flex justify-end gap-3">
            <button
              type="button"
              onClick={() => setSubjectFormOpen(false)}
              className="rounded-lg border border-slate-200 dark:border-slate-700 px-4 py-2 text-sm font-medium text-slate-700 dark:text-slate-200"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700"
            >
              Save Subject
            </button>
          </div>
        </form>
      )}

      {/* Section Tabs */}
      <div className="flex flex-wrap gap-1 rounded-lg bg-slate-100 dark:bg-slate-800 p-1 w-fit" role="tablist" aria-label="Study Centre sections">
        {(
          [
            { id: 'subjects', label: 'Subjects & Topics' },
            { id: 'assignments', label: `Assignments (${assignments.filter((a) => !a.completed).length})` },
            { id: 'sessions', label: 'Study Sessions' },
            { id: 'revisions', label: 'Revision Planner' },
            { id: 'goals', label: 'Study Goals' },
          ] as const
        ).map((t) => (
          <button
            key={t.id}
            type="button"
            role="tab"
            aria-selected={tab === t.id}
            onClick={() => setTab(t.id)}
            className={`rounded-md px-3.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
              tab === t.id
                ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-50 shadow-xs'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {/* Subjects & Topics */}
      {tab === 'subjects' && (
        <>
          {subjects.length === 0 ? (
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 px-6 py-12 text-center">
              <BookOpen className="mx-auto h-8 w-8 text-slate-300 dark:text-slate-600" />
              <p className="mt-3 text-sm font-medium text-slate-800 dark:text-slate-200">
                No study subjects yet
              </p>
              <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                Add your first subject to organise topics, track exam dates, and record sessions.
              </p>
              <button
                type="button"
                onClick={() => setSubjectFormOpen(true)}
                className="mt-4 inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-4 py-2 text-xs font-medium text-white hover:bg-blue-700"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>Add First Subject</span>
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
              <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
                <div className="border-b border-slate-200 dark:border-slate-800 px-4 py-3">
                  <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-50">
                    Your Subjects
                  </h2>
                </div>
                <ul className="divide-y divide-slate-100 dark:divide-slate-800">
                  {subjects.map((subj) => {
                    const subjTopics = topics.filter((t) => t.subjectId === subj.id);
                    const done = subjTopics.filter((t) => t.completed).length;
                    const mins = studySessions
                      .filter((s) => s.subjectId === subj.id)
                      .reduce((sum, s) => sum + s.durationMinutes, 0);
                    const isSelected = subj.id === activeSubjectId;
                    const examDays = subj.examDate ? daysUntil(subj.examDate, todayStr) : null;

                    return (
                      <li
                        key={subj.id}
                        className={`flex items-center justify-between gap-2 px-4 py-3 transition-colors ${
                          isSelected
                            ? 'bg-slate-100/80 dark:bg-slate-800/80'
                            : 'hover:bg-slate-50 dark:hover:bg-slate-800/40'
                        }`}
                      >
                        <button
                          type="button"
                          onClick={() => setSelectedSubjectId(subj.id)}
                          className="min-w-0 flex-1 text-left"
                        >
                          <p className="text-sm font-medium text-slate-900 dark:text-slate-100 truncate">
                            {subj.name}
                          </p>
                          <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400 font-mono">
                            {done}/{subjTopics.length} topics · {formatDurationMinutes(mins)}
                            {examDays !== null && (
                              <>
                                {' · '}
                                <span
                                  className={
                                    examDays <= 7 && examDays >= 0
                                      ? 'text-amber-600 dark:text-amber-400 font-medium'
                                      : ''
                                  }
                                >
                                  {examDays === 0
                                    ? 'Exam today'
                                    : examDays > 0
                                      ? `Exam in ${examDays}d`
                                      : `Exam ${Math.abs(examDays)}d ago`}
                                </span>
                              </>
                            )}
                          </p>
                        </button>
                        <button
                          type="button"
                          onClick={() => void onDeleteSubject(subj.id)}
                          aria-label={`Delete subject "${subj.name}"`}
                          className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-slate-400 hover:bg-red-50 dark:hover:bg-red-950/40 hover:text-red-600"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </li>
                    );
                  })}
                </ul>
              </div>

              {activeSubject && (
                <div className="lg:col-span-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-5">
                  <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between border-b border-slate-200 dark:border-slate-800 pb-4">
                    <div>
                      <h2 className="text-lg font-semibold text-slate-900 dark:text-slate-50">
                        {activeSubject.name}
                      </h2>
                      <p className="text-xs text-slate-500 dark:text-slate-400">
                        Manage syllabus topics, completion, and revision dates.
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      <label htmlFor="active-exam-date" className="text-xs font-medium text-slate-600 dark:text-slate-400 whitespace-nowrap">
                        Exam date:
                      </label>
                      <input
                        id="active-exam-date"
                        type="date"
                        value={activeSubject.examDate || ''}
                        onChange={(e) => void handleUpdateExamDate(activeSubject, e.target.value)}
                        className="rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-2.5 py-1.5 text-xs font-mono text-slate-800 dark:text-slate-200"
                      />
                    </div>
                  </div>

                  <form onSubmit={handleAddTopic} className="flex flex-col sm:flex-row gap-2.5">
                    <input
                      type="text"
                      value={topicTitle}
                      onChange={(e) => setTopicTitle(e.target.value)}
                      placeholder="Add study topic (e.g., Eigenvalues & Eigenvectors)"
                      aria-label="New study topic title"
                      className="flex-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm text-slate-900 dark:text-slate-100"
                    />
                    <input
                      type="date"
                      value={topicRevisionDate}
                      onChange={(e) => setTopicRevisionDate(e.target.value)}
                      aria-label="Optional revision date"
                      className="rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-xs font-mono text-slate-800 dark:text-slate-200"
                    />
                    <button
                      type="submit"
                      className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-slate-900 dark:bg-slate-100 px-4 py-2 text-xs font-medium text-white dark:text-slate-900 whitespace-nowrap"
                    >
                      <Plus className="h-3.5 w-3.5" />
                      <span>Add Topic</span>
                    </button>
                  </form>

                  {activeTopics.length === 0 ? (
                    <p className="py-6 text-center text-sm text-slate-500 dark:text-slate-400">
                      No topics added for {activeSubject.name} yet.
                    </p>
                  ) : (
                    <ul className="divide-y divide-slate-100 dark:divide-slate-800">
                      {activeTopics.map((topic) => (
                        <li key={topic.id} className="flex items-center justify-between gap-3 py-3">
                          <div className="flex items-center gap-3 min-w-0">
                            <button
                              type="button"
                              onClick={() => void onToggleTopicCompleted(topic.id)}
                              aria-label={`Toggle topic "${topic.title}"`}
                              className="shrink-0 text-slate-400 hover:text-blue-600"
                            >
                              {topic.completed ? (
                                <CheckCircle2 className="h-5 w-5 text-emerald-600 dark:text-emerald-400" />
                              ) : (
                                <Circle className="h-5 w-5" />
                              )}
                            </button>
                            <div className="min-w-0">
                              <p
                                className={`text-sm font-medium truncate ${
                                  topic.completed
                                    ? 'line-through text-slate-400 dark:text-slate-500'
                                    : 'text-slate-900 dark:text-slate-100'
                                }`}
                              >
                                {topic.title}
                              </p>
                              {topic.revisionDate && (
                                <p className="text-xs text-slate-500 dark:text-slate-400 font-mono">
                                  Revision: {topic.revisionDate} ·{' '}
                                  {topic.revisionDone ? 'Revised' : 'Scheduled'}
                                </p>
                              )}
                            </div>
                          </div>
                          <button
                            type="button"
                            onClick={() => void onDeleteTopic(topic.id)}
                            aria-label={`Delete topic "${topic.title}"`}
                            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-slate-400 hover:bg-red-50 dark:hover:bg-red-950/40 hover:text-red-600"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              )}
            </div>
          )}
        </>
      )}

      {/* Assignments Tab */}
      {tab === 'assignments' && (
        <div className="space-y-4">
          <form
            onSubmit={handleAddAssignment}
            className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 grid grid-cols-1 sm:grid-cols-4 gap-3"
          >
            <select
              value={assignSubjectId || activeSubjectId}
              onChange={(e) => setAssignSubjectId(e.target.value)}
              aria-label="Assignment subject"
              className="rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm text-slate-900 dark:text-slate-100"
            >
              {subjects.length === 0 && <option value="">Create a subject first</option>}
              {subjects.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </select>
            <input
              type="text"
              value={assignTitle}
              onChange={(e) => setAssignTitle(e.target.value)}
              placeholder="Assignment title..."
              aria-label="Assignment title"
              className="sm:col-span-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm text-slate-900 dark:text-slate-100"
            />
            <div className="flex gap-2">
              <input
                type="date"
                value={assignDueDate}
                onChange={(e) => setAssignDueDate(e.target.value)}
                aria-label="Assignment due date"
                className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-2.5 py-2 text-xs font-mono text-slate-900 dark:text-slate-100"
              />
              <button
                type="submit"
                disabled={subjects.length === 0}
                className="rounded-lg bg-blue-600 px-3.5 py-2 text-xs font-medium text-white hover:bg-blue-700 disabled:opacity-50 shrink-0"
              >
                Add
              </button>
            </div>
          </form>

          <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
            {assignments.length === 0 ? (
              <p className="px-6 py-10 text-center text-sm text-slate-500 dark:text-slate-400">
                No assignments tracked yet.
              </p>
            ) : (
              <ul className="divide-y divide-slate-100 dark:divide-slate-800">
                {[...assignments]
                  .sort((a, b) => a.dueDate.localeCompare(b.dueDate))
                  .map((a) => {
                    const subj = subjects.find((s) => s.id === a.subjectId);
                    const d = daysUntil(a.dueDate, todayStr);
                    return (
                      <li key={a.id} className="flex items-center justify-between gap-3 px-5 py-3.5">
                        <button
                          type="button"
                          onClick={() => void onToggleAssignment(a.id)}
                          className="flex items-center gap-3 min-w-0 text-left flex-1"
                        >
                          {a.completed ? (
                            <CheckCircle2 className="h-5 w-5 shrink-0 text-emerald-600 dark:text-emerald-400" />
                          ) : (
                            <Circle className="h-5 w-5 shrink-0 text-slate-400" />
                          )}
                          <div className="min-w-0">
                            <p
                              className={`text-sm font-medium truncate ${
                                a.completed
                                  ? 'line-through text-slate-400'
                                  : 'text-slate-900 dark:text-slate-100'
                              }`}
                            >
                              {a.title}
                            </p>
                            <p className="text-xs text-slate-500 dark:text-slate-400">
                              {subj?.name || 'Subject'} ·{' '}
                              <span className="font-mono">Due {a.dueDate}</span>
                              {!a.completed && (
                                <>
                                  {' · '}
                                  <span
                                    className={
                                      d < 0
                                        ? 'text-red-600 dark:text-red-400 font-medium'
                                        : d <= 2
                                          ? 'text-amber-600 dark:text-amber-400 font-medium'
                                          : ''
                                    }
                                  >
                                    {d < 0 ? `${Math.abs(d)}d overdue` : d === 0 ? 'Due today' : `${d}d left`}
                                  </span>
                                </>
                              )}
                            </p>
                          </div>
                        </button>
                        <button
                          type="button"
                          onClick={() => void onDeleteAssignment(a.id)}
                          aria-label={`Delete assignment "${a.title}"`}
                          className="p-1.5 text-slate-400 hover:text-red-600"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </li>
                    );
                  })}
              </ul>
            )}
          </section>
        </div>
      )}

      {/* Study Sessions */}
      {tab === 'sessions' && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <form
            onSubmit={handleLogSession}
            className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4 h-fit"
          >
            <h2 className="text-base font-semibold text-slate-900 dark:text-slate-50">
              Record Study Session
            </h2>
            {sessionError && (
              <p className="rounded-lg bg-red-50 dark:bg-red-950/50 px-3 py-2 text-xs font-medium text-red-700 dark:text-red-300">
                {sessionError}
              </p>
            )}
            <div>
              <label htmlFor="session-subject" className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                Subject
              </label>
              <select
                id="session-subject"
                value={sessionSubjectId || activeSubjectId}
                onChange={(e) => {
                  setSessionSubjectId(e.target.value);
                  setSessionTopicId('');
                }}
                className="mt-1.5 w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm text-slate-900 dark:text-slate-100"
              >
                {subjects.length === 0 && <option value="">No subjects yet</option>}
                {subjects.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="session-topic" className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                Topic (optional)
              </label>
              <select
                id="session-topic"
                value={sessionTopicId}
                onChange={(e) => setSessionTopicId(e.target.value)}
                className="mt-1.5 w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm text-slate-900 dark:text-slate-100"
              >
                <option value="">General study</option>
                {topics
                  .filter((t) => t.subjectId === (sessionSubjectId || activeSubjectId))
                  .map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.title}
                    </option>
                  ))}
              </select>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label htmlFor="session-duration" className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                  Minutes
                </label>
                <input
                  id="session-duration"
                  type="number"
                  min={1}
                  max={720}
                  value={sessionMinutes}
                  onChange={(e) => setSessionMinutes(e.target.value)}
                  className="mt-1.5 w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm font-mono text-slate-900 dark:text-slate-100"
                />
              </div>
              <div>
                <label htmlFor="session-date" className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                  Date
                </label>
                <input
                  id="session-date"
                  type="date"
                  value={sessionDate}
                  onChange={(e) => setSessionDate(e.target.value)}
                  className="mt-1.5 w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm font-mono text-slate-900 dark:text-slate-100"
                />
              </div>
            </div>

            <div>
              <label htmlFor="session-notes" className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                Session notes (optional)
              </label>
              <textarea
                id="session-notes"
                rows={2}
                value={sessionNotes}
                onChange={(e) => setSessionNotes(e.target.value)}
                placeholder="What did you cover?"
                className="mt-1.5 w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm text-slate-900 dark:text-slate-100"
              />
            </div>

            <button
              type="submit"
              disabled={subjects.length === 0}
              className="w-full rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700 disabled:opacity-50"
            >
              Log Study Session
            </button>
          </form>

          <div className="lg:col-span-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
            <div className="border-b border-slate-200 dark:border-slate-800 px-5 py-4 flex items-center justify-between">
              <h2 className="text-base font-semibold text-slate-900 dark:text-slate-50">
                Session History
              </h2>
              <span className="font-mono text-xs text-slate-500 dark:text-slate-400">
                {studySessions.length} sessions
              </span>
            </div>

            {studySessions.length === 0 ? (
              <div className="px-6 py-12 text-center">
                <Clock className="mx-auto h-7 w-7 text-slate-300 dark:text-slate-600" />
                <p className="mt-2 text-sm text-slate-600 dark:text-slate-400">
                  No study sessions logged yet.
                </p>
              </div>
            ) : (
              <ul className="divide-y divide-slate-100 dark:divide-slate-800">
                {studySessions.map((sess) => {
                  const subj = subjects.find((s) => s.id === sess.subjectId);
                  const topic = sess.topicId ? topics.find((t) => t.id === sess.topicId) : undefined;
                  return (
                    <li key={sess.id} className="flex items-start justify-between gap-3 px-5 py-3.5">
                      <div className="min-w-0">
                        <p className="text-sm font-medium text-slate-900 dark:text-slate-100">
                          {subj?.name || 'Subject'}
                          {topic ? ` · ${topic.title}` : ''}
                        </p>
                        {sess.notes && (
                          <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                            {sess.notes}
                          </p>
                        )}
                        <p className="mt-1 text-xs font-mono text-slate-500 dark:text-slate-400">
                          {sess.date} · {formatDurationMinutes(sess.durationMinutes)}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => void onDeleteStudySession(sess.id)}
                        aria-label="Delete study session"
                        className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-slate-400 hover:bg-red-50 dark:hover:bg-red-950/40 hover:text-red-600"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
        </div>
      )}

      {/* Revision Planner */}
      {tab === 'revisions' && (
        <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
          <div className="border-b border-slate-200 dark:border-slate-800 px-5 py-4 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Calendar className="h-4 w-4 text-slate-500" />
              <h2 className="text-base font-semibold text-slate-900 dark:text-slate-50">
                Revision Planner
              </h2>
            </div>
            <span className="font-mono text-xs text-slate-500 dark:text-slate-400">
              {revisionTopics.filter((t) => !t.revisionDone).length} pending
            </span>
          </div>

          {revisionTopics.length === 0 ? (
            <div className="px-6 py-12 text-center">
              <p className="text-sm text-slate-600 dark:text-slate-400">
                No revision dates scheduled. Add a revision date when creating a study topic.
              </p>
            </div>
          ) : (
            <ul className="divide-y divide-slate-100 dark:divide-slate-800">
              {revisionTopics.map((topic) => {
                const subj = subjects.find((s) => s.id === topic.subjectId);
                const d = topic.revisionDate ? daysUntil(topic.revisionDate, todayStr) : 0;
                return (
                  <li key={topic.id} className="flex items-center justify-between gap-4 px-5 py-3.5">
                    <div className="flex items-center gap-3 min-w-0">
                      <button
                        type="button"
                        onClick={() => void onToggleTopicRevision(topic.id)}
                        aria-label={`Toggle revision for "${topic.title}"`}
                        className="shrink-0 text-slate-400 hover:text-blue-600"
                      >
                        {topic.revisionDone ? (
                          <CheckCircle2 className="h-5 w-5 text-emerald-600 dark:text-emerald-400" />
                        ) : (
                          <Circle className="h-5 w-5" />
                        )}
                      </button>
                      <div className="min-w-0">
                        <p
                          className={`text-sm font-medium truncate ${
                            topic.revisionDone
                              ? 'line-through text-slate-400'
                              : 'text-slate-900 dark:text-slate-100'
                          }`}
                        >
                          {topic.title}
                        </p>
                        <p className="text-xs text-slate-500 dark:text-slate-400">
                          {subj?.name || 'Subject'}
                        </p>
                      </div>
                    </div>
                    <div className="text-right shrink-0">
                      <p
                        className={`font-mono text-xs ${
                          !topic.revisionDone && d < 0
                            ? 'text-red-600 dark:text-red-400 font-medium'
                            : !topic.revisionDone && d === 0
                              ? 'text-amber-600 dark:text-amber-400 font-medium'
                              : 'text-slate-500 dark:text-slate-400'
                        }`}
                      >
                        {topic.revisionDone
                          ? 'Completed'
                          : d < 0
                            ? `${Math.abs(d)}d overdue`
                            : d === 0
                              ? 'Today'
                              : `In ${d}d`}
                      </p>
                      <p className="font-mono text-[11px] text-slate-400">{topic.revisionDate}</p>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </section>
      )}

      {/* Study Goals Tab */}
      {tab === 'goals' && (
        <div className="space-y-4">
          <form
            onSubmit={handleAddGoal}
            className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 grid grid-cols-1 sm:grid-cols-4 gap-3 items-end"
          >
            <div className="sm:col-span-2">
              <label htmlFor="sg-title" className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                Study goal
              </label>
              <input
                id="sg-title"
                type="text"
                value={goalTitle}
                onChange={(e) => setGoalTitle(e.target.value)}
                placeholder="e.g., Complete 20 hours of past paper practice"
                className="mt-1.5 w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm text-slate-900 dark:text-slate-100"
              />
            </div>
            <div>
              <label htmlFor="sg-hours" className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                Target hours
              </label>
              <input
                id="sg-hours"
                type="number"
                min={1}
                value={goalHours}
                onChange={(e) => setGoalHours(e.target.value)}
                className="mt-1.5 w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm font-mono text-slate-900 dark:text-slate-100"
              />
            </div>
            <div className="flex gap-2">
              <input
                type="date"
                value={goalDeadline}
                onChange={(e) => setGoalDeadline(e.target.value)}
                aria-label="Study goal deadline"
                className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-2.5 py-2 text-xs font-mono text-slate-900 dark:text-slate-100"
              />
              <button
                type="submit"
                className="rounded-lg bg-blue-600 px-3.5 py-2 text-xs font-medium text-white hover:bg-blue-700 shrink-0"
              >
                Add
              </button>
            </div>
          </form>

          <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
            {studyGoals.length === 0 ? (
              <p className="px-6 py-10 text-center text-sm text-slate-500 dark:text-slate-400">
                No study goals created yet.
              </p>
            ) : (
              <ul className="divide-y divide-slate-100 dark:divide-slate-800">
                {studyGoals.map((g) => {
                  const loggedHours = Number((totalMinutesAll / 60).toFixed(1));
                  const pct = Math.min(100, Math.round((loggedHours / g.targetHours) * 100));
                  return (
                    <li key={g.id} className="p-5 space-y-2">
                      <div className="flex items-center justify-between gap-3">
                        <button
                          type="button"
                          onClick={() => void onToggleStudyGoal(g.id)}
                          className="flex items-center gap-3 min-w-0 text-left flex-1"
                        >
                          {g.completed ? (
                            <CheckCircle2 className="h-5 w-5 shrink-0 text-emerald-600 dark:text-emerald-400" />
                          ) : (
                            <Circle className="h-5 w-5 shrink-0 text-slate-400" />
                          )}
                          <div className="min-w-0">
                            <p
                              className={`text-sm font-medium truncate ${
                                g.completed
                                  ? 'line-through text-slate-400'
                                  : 'text-slate-900 dark:text-slate-100'
                              }`}
                            >
                              {g.title}
                            </p>
                            <p className="font-mono text-xs text-slate-500 dark:text-slate-400">
                              {loggedHours}h / {g.targetHours}h logged overall
                              {g.deadline ? ` · Target ${g.deadline}` : ''}
                            </p>
                          </div>
                        </button>
                        <button
                          type="button"
                          onClick={() => void onDeleteStudyGoal(g.id)}
                          aria-label={`Delete study goal "${g.title}"`}
                          className="p-1.5 text-slate-400 hover:text-red-600"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                      <div className="h-1.5 w-full rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                        <div
                          className="h-full rounded-full bg-blue-600 dark:bg-blue-500"
                          style={{ width: `${g.completed ? 100 : pct}%` }}
                        />
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
          </section>
        </div>
      )}
    </div>
  );
};
