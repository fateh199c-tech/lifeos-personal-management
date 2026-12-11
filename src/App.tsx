import React, { useState } from 'react';
import { motion } from 'motion/react';
import { RotateCcw, X } from 'lucide-react';
import type { NavSection } from './types/lifeos';
import { useLifeOSStore } from './hooks/useLifeOSStore';
import { useOnlineStatus } from './hooks/useOnlineStatus';
import { usePrayerScheduler } from './hooks/usePrayerScheduler';
import { AppNavigation } from './components/AppNavigation';
import { QuickAddModal, type QuickAddTab } from './components/QuickAddModal';
import { DashboardView } from './components/DashboardView';
import { DailyPlannerView } from './components/DailyPlannerView';
import { PrayerView } from './components/PrayerView';
import { IslamicTrackerView } from './components/IslamicTrackerView';
import { StudyCentreView } from './components/StudyCentreView';
import { GoalsHabitsView } from './components/GoalsHabitsView';
import { CalendarView } from './components/CalendarView';
import { FinanceView } from './components/FinanceView';
import { NotesIdeasView } from './components/NotesIdeasView';
import { ProjectsView } from './components/ProjectsView';
import { SettingsDataView } from './components/SettingsDataView';

export default function App() {
  const [activeSection, setActiveSection] = useState<NavSection>('dashboard');
  const [quickAddOpen, setQuickAddOpen] = useState(false);
  const [quickAddTab, setQuickAddTab] = useState<QuickAddTab>('task');
  const isOnline = useOnlineStatus();
  const store = useLifeOSStore();
  const prayerScheduler = usePrayerScheduler(store.data.preferences);

  const openQuickAdd = (tab: QuickAddTab = 'task') => {
    setQuickAddTab(tab);
    setQuickAddOpen(true);
  };

  if (store.error) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50 dark:bg-slate-950 p-6">
        <div className="max-w-md w-full rounded-xl border border-red-200 dark:border-red-900 bg-white dark:bg-slate-900 p-6 space-y-2">
          <h1 className="text-lg font-semibold text-slate-900 dark:text-slate-50">
            Local Storage Unavailable
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-400">{store.error}</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen flex flex-col lg:flex-row bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100">
      <AppNavigation
        activeSection={activeSection}
        onSelectSection={setActiveSection}
        onOpenQuickAdd={() => openQuickAdd('task')}
        theme={store.data.preferences.theme}
        onToggleTheme={store.toggleTheme}
        isOnline={isOnline}
      />

      <main className="flex-1 min-w-0 pb-20 lg:pb-10">
        <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8 py-6 sm:py-8">
          {store.loading ? (
            <div className="space-y-6" aria-busy="true" aria-label="Loading workspace">
              <div className="h-10 w-64 rounded-lg bg-slate-200/70 dark:bg-slate-800/70" />
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                {[0, 1, 2, 3].map((idx) => (
                  <div
                    key={idx}
                    className="h-24 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900"
                  />
                ))}
              </div>
            </div>
          ) : (
            <motion.div
              key={activeSection}
              initial={{ opacity: 0, y: 4 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.14, ease: [0.16, 1, 0.3, 1] }}
            >
              {activeSection === 'dashboard' && (
                <DashboardView
                  data={store.data}
                  onNavigate={setActiveSection}
                  onOpenQuickAdd={openQuickAdd}
                  onToggleTask={store.toggleTask}
                  onToggleHabitToday={store.toggleHabitDate}
                  onTogglePrayerCompleted={store.togglePrayerCompleted}
                  onUpdatePreferences={store.updatePreferences}
                />
              )}

              {activeSection === 'planner' && (
                <DailyPlannerView
                  tasks={store.data.tasks}
                  onSaveTask={store.saveTask}
                  onToggleTask={store.toggleTask}
                  onDeleteTask={store.deleteTask}
                />
              )}

              {activeSection === 'prayer' && (
                <PrayerView
                  preferences={store.data.preferences}
                  prayerLogs={store.data.prayerLogs}
                  notificationPermission={prayerScheduler.permission}
                  onRequestNotificationPermission={prayerScheduler.requestPermission}
                  onSendTestNotification={prayerScheduler.sendTestNotification}
                  onUpdatePreferences={store.updatePreferences}
                  onTogglePrayerCompleted={store.togglePrayerCompleted}
                />
              )}

              {activeSection === 'islamic' && (
                <IslamicTrackerView
                  quranLogs={store.data.quranLogs}
                  adhkarLogs={store.data.adhkarLogs}
                  islamicGoals={store.data.islamicGoals}
                  prayerLogs={store.data.prayerLogs}
                  fastingLogs={store.data.fastingLogs}
                  preferences={store.data.preferences}
                  onAddQuranLog={store.addQuranLog}
                  onDeleteQuranLog={store.deleteQuranLog}
                  onToggleAdhkarItem={store.toggleAdhkarItem}
                  onUpdatePreferences={store.updatePreferences}
                  onSaveIslamicGoal={store.saveIslamicGoal}
                  onToggleIslamicGoal={store.toggleIslamicGoal}
                  onDeleteIslamicGoal={store.deleteIslamicGoal}
                  onTogglePrayerCompleted={store.togglePrayerCompleted}
                  onSaveFastingLog={store.saveFastingLog}
                  onDeleteFastingLog={store.deleteFastingLog}
                />
              )}

              {activeSection === 'study' && (
                <StudyCentreView
                  subjects={store.data.subjects}
                  topics={store.data.topics}
                  studySessions={store.data.studySessions}
                  assignments={store.data.assignments}
                  studyGoals={store.data.studyGoals}
                  onSaveSubject={store.saveSubject}
                  onDeleteSubject={store.deleteSubject}
                  onSaveTopic={store.saveTopic}
                  onToggleTopicCompleted={store.toggleTopicCompleted}
                  onToggleTopicRevision={store.toggleTopicRevision}
                  onDeleteTopic={store.deleteTopic}
                  onAddStudySession={store.addStudySession}
                  onDeleteStudySession={store.deleteStudySession}
                  onSaveAssignment={store.saveAssignment}
                  onToggleAssignment={store.toggleAssignment}
                  onDeleteAssignment={store.deleteAssignment}
                  onSaveStudyGoal={store.saveStudyGoal}
                  onToggleStudyGoal={store.toggleStudyGoal}
                  onDeleteStudyGoal={store.deleteStudyGoal}
                />
              )}

              {activeSection === 'habits' && (
                <GoalsHabitsView
                  goals={store.data.goals}
                  habits={store.data.habits}
                  onSaveGoal={store.saveGoal}
                  onDeleteGoal={store.deleteGoal}
                  onSaveHabit={store.saveHabit}
                  onToggleHabitDate={store.toggleHabitDate}
                  onDeleteHabit={store.deleteHabit}
                />
              )}

              {activeSection === 'calendar' && (
                <CalendarView
                  events={store.data.calendarEvents}
                  tasks={store.data.tasks}
                  subjects={store.data.subjects}
                  assignments={store.data.assignments}
                  goals={store.data.goals}
                  projects={store.data.projects}
                  onSaveEvent={store.saveCalendarEvent}
                  onDeleteEvent={store.deleteCalendarEvent}
                />
              )}

              {activeSection === 'finance' && (
                <FinanceView
                  transactions={store.data.transactions}
                  budgets={store.data.budgets}
                  savingsGoals={store.data.savingsGoals}
                  preferences={store.data.preferences}
                  onUpdatePreferences={store.updatePreferences}
                  onSaveTransaction={store.saveTransaction}
                  onDeleteTransaction={store.deleteTransaction}
                  onSaveBudget={store.saveBudget}
                  onDeleteBudget={store.deleteBudget}
                  onSaveSavingsGoal={store.saveSavingsGoal}
                  onDeleteSavingsGoal={store.deleteSavingsGoal}
                />
              )}

              {activeSection === 'notes' && (
                <NotesIdeasView
                  notes={store.data.notes}
                  onSaveNote={store.saveNote}
                  onTogglePinNote={store.togglePinNote}
                  onDeleteNote={store.deleteNote}
                  onConvertToTask={store.saveTask}
                />
              )}

              {activeSection === 'projects' && (
                <ProjectsView
                  projects={store.data.projects}
                  onSaveProject={store.saveProject}
                  onDeleteProject={store.deleteProject}
                />
              )}

              {activeSection === 'settings' && (
                <SettingsDataView
                  data={store.data}
                  isOnline={isOnline}
                  notificationPermission={prayerScheduler.permission}
                  onRequestNotificationPermission={prayerScheduler.requestPermission}
                  onSendTestNotification={prayerScheduler.sendTestNotification}
                  onNavigate={setActiveSection}
                  onUpdatePreferences={store.updatePreferences}
                  onExportBackupJson={store.exportBackupJson}
                  onImportBackupJson={store.importBackupJson}
                  onClearAllData={store.clearAllData}
                />
              )}
            </motion.div>
          )}
        </div>
      </main>

      <QuickAddModal
        open={quickAddOpen}
        initialTab={quickAddTab}
        currency={store.data.preferences.currency || 'PKR'}
        subjects={store.data.subjects}
        onClose={() => setQuickAddOpen(false)}
        onSaveTask={store.saveTask}
        onSaveTransaction={store.saveTransaction}
        onSaveNote={store.saveNote}
        onSaveCalendarEvent={store.saveCalendarEvent}
        onAddStudySession={store.addStudySession}
        onNavigateToStudy={() => setActiveSection('study')}
      />

      {store.undoItem && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-16 lg:bottom-6 right-4 left-4 sm:left-auto sm:w-96 z-40 flex items-center justify-between gap-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-900 dark:bg-slate-800 px-4 py-3 text-sm text-white shadow-xl"
        >
          <span className="truncate">{store.undoItem.label}</span>
          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() => void store.undoItem?.restore()}
              className="inline-flex items-center gap-1 rounded-md bg-blue-600 px-2.5 py-1 text-xs font-semibold text-white hover:bg-blue-500"
            >
              <RotateCcw className="h-3 w-3" />
              <span>Undo</span>
            </button>
            <button
              type="button"
              onClick={store.dismissUndo}
              aria-label="Dismiss undo notice"
              className="flex h-7 w-7 items-center justify-center rounded-md text-slate-400 hover:text-white"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
