import React, { useMemo, useState } from 'react';
import {
  CheckCircle2,
  Circle,
  FolderKanban,
  Pencil,
  Plus,
  Trash2,
  X,
} from 'lucide-react';
import type { ProjectItem, ProjectStatus, ProjectTask } from '../types/lifeos';
import { computeProjectProgress, daysUntil, generateId, toISODateString } from '../utils/lifeosLogic';

interface ProjectsViewProps {
  projects: ProjectItem[];
  onSaveProject: (
    input: Omit<ProjectItem, 'id' | 'createdAt' | 'updatedAt'> & { id?: string }
  ) => Promise<void>;
  onDeleteProject: (id: string) => Promise<void>;
}

const STATUS_LABELS: Record<ProjectStatus, string> = {
  planning: 'Planning',
  active: 'Active',
  'on-hold': 'On Hold',
  completed: 'Completed',
};

export const ProjectsView: React.FC<ProjectsViewProps> = ({
  projects,
  onSaveProject,
  onDeleteProject,
}) => {
  const todayStr = toISODateString(new Date());
  const [groupTab, setGroupTab] = useState<'active' | 'completed'>('active');
  const [newTaskInputs, setNewTaskInputs] = useState<Record<string, string>>({});

  const [formOpen, setFormOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | undefined>(undefined);
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [status, setStatus] = useState<ProjectStatus>('active');
  const [deadline, setDeadline] = useState('');
  const [formError, setFormError] = useState<string | null>(null);

  const activeProjects = useMemo(
    () => projects.filter((p) => p.status !== 'completed'),
    [projects]
  );
  const completedProjects = useMemo(
    () => projects.filter((p) => p.status === 'completed'),
    [projects]
  );

  const visibleProjects = groupTab === 'active' ? activeProjects : completedProjects;

  const openCreateForm = () => {
    setEditingId(undefined);
    setTitle('');
    setDescription('');
    setStatus('active');
    setDeadline('');
    setFormError(null);
    setFormOpen(true);
  };

  const openEditForm = (proj: ProjectItem) => {
    setEditingId(proj.id);
    setTitle(proj.title);
    setDescription(proj.description);
    setStatus(proj.status);
    setDeadline(proj.deadline || '');
    setFormError(null);
    setFormOpen(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) {
      setFormError('Please enter a project title.');
      return;
    }
    const existing = editingId ? projects.find((p) => p.id === editingId) : undefined;
    await onSaveProject({
      id: editingId,
      title: title.trim(),
      description: description.trim(),
      status,
      deadline: deadline || undefined,
      tasks: existing ? existing.tasks : [],
    });
    setFormOpen(false);
  };

  const handleAddProjectTask = async (project: ProjectItem, e: React.FormEvent) => {
    e.preventDefault();
    const taskTitle = (newTaskInputs[project.id] || '').trim();
    if (!taskTitle) return;
    const nextTasks: ProjectTask[] = [
      ...project.tasks,
      { id: generateId(), title: taskTitle, completed: false },
    ];
    await onSaveProject({
      id: project.id,
      title: project.title,
      description: project.description,
      status: project.status,
      deadline: project.deadline,
      tasks: nextTasks,
    });
    setNewTaskInputs((prev) => ({ ...prev, [project.id]: '' }));
  };

  const handleToggleProjectTask = async (project: ProjectItem, taskId: string) => {
    const nextTasks = project.tasks.map((t) =>
      t.id === taskId ? { ...t, completed: !t.completed } : t
    );
    await onSaveProject({
      id: project.id,
      title: project.title,
      description: project.description,
      status: project.status,
      deadline: project.deadline,
      tasks: nextTasks,
    });
  };

  const handleDeleteProjectTask = async (project: ProjectItem, taskId: string) => {
    const nextTasks = project.tasks.filter((t) => t.id !== taskId);
    await onSaveProject({
      id: project.id,
      title: project.title,
      description: project.description,
      status: project.status,
      deadline: project.deadline,
      tasks: nextTasks,
    });
  };

  const handleStatusChange = async (project: ProjectItem, nextStatus: ProjectStatus) => {
    await onSaveProject({
      id: project.id,
      title: project.title,
      description: project.description,
      status: nextStatus,
      deadline: project.deadline,
      tasks: project.tasks,
    });
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between border-b border-slate-200 dark:border-slate-800 pb-5">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-50">
            Projects
          </h1>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
            Organise multi-step work with descriptions, deadlines, tasks, and status tracking.
          </p>
        </div>

        <button
          type="button"
          onClick={openCreateForm}
          className="inline-flex min-h-[40px] items-center justify-center gap-2 rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700 transition-colors whitespace-nowrap shrink-0"
        >
          <Plus className="h-4 w-4" />
          <span>New Project</span>
        </button>
      </div>

      {/* Active vs Completed Segmented Tab */}
      <div className="inline-flex rounded-lg bg-slate-100 dark:bg-slate-800 p-1" role="tablist">
        <button
          type="button"
          role="tab"
          aria-selected={groupTab === 'active'}
          onClick={() => setGroupTab('active')}
          className={`rounded-md px-4 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
            groupTab === 'active'
              ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-50 shadow-xs'
              : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
          }`}
        >
          Active ({activeProjects.length})
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={groupTab === 'completed'}
          onClick={() => setGroupTab('completed')}
          className={`rounded-md px-4 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
            groupTab === 'completed'
              ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-50 shadow-xs'
              : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
          }`}
        >
          Completed ({completedProjects.length})
        </button>
      </div>

      {/* Create / Edit Project Form */}
      {formOpen && (
        <form
          onSubmit={handleSubmit}
          className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4"
        >
          <div className="flex items-center justify-between">
            <h2 className="text-base font-semibold text-slate-900 dark:text-slate-50">
              {editingId ? 'Edit Project' : 'Create Project'}
            </h2>
            <button
              type="button"
              onClick={() => setFormOpen(false)}
              aria-label="Close project form"
              className="flex h-8 w-8 items-center justify-center rounded-lg text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          {formError && (
            <p className="rounded-lg bg-red-50 dark:bg-red-950/50 px-3 py-2 text-xs font-medium text-red-700 dark:text-red-300">
              {formError}
            </p>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="sm:col-span-2">
              <label htmlFor="project-title" className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                Project title
              </label>
              <input
                id="project-title"
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g., Dissertation Literature Review"
                className="mt-1.5 w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm text-slate-900 dark:text-slate-100"
              />
            </div>

            <div>
              <label htmlFor="project-status" className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                Status
              </label>
              <select
                id="project-status"
                value={status}
                onChange={(e) => setStatus(e.target.value as ProjectStatus)}
                className="mt-1.5 w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm text-slate-900 dark:text-slate-100"
              >
                <option value="planning">Planning</option>
                <option value="active">Active</option>
                <option value="on-hold">On Hold</option>
                <option value="completed">Completed</option>
              </select>
            </div>

            <div>
              <label htmlFor="project-deadline" className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                Deadline (optional)
              </label>
              <input
                id="project-deadline"
                type="date"
                value={deadline}
                onChange={(e) => setDeadline(e.target.value)}
                className="mt-1.5 w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm font-mono text-slate-900 dark:text-slate-100"
              />
            </div>

            <div className="sm:col-span-2">
              <label htmlFor="project-desc" className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                Description
              </label>
              <textarea
                id="project-desc"
                rows={3}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Scope, key deliverables, or notes..."
                className="mt-1.5 w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm text-slate-900 dark:text-slate-100"
              />
            </div>
          </div>

          <div className="flex justify-end gap-3">
            <button
              type="button"
              onClick={() => setFormOpen(false)}
              className="rounded-lg border border-slate-200 dark:border-slate-700 px-4 py-2 text-sm font-medium text-slate-700 dark:text-slate-200"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700"
            >
              {editingId ? 'Save Project' : 'Create Project'}
            </button>
          </div>
        </form>
      )}

      {/* Project List */}
      {visibleProjects.length === 0 ? (
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 px-6 py-12 text-center">
          <FolderKanban className="mx-auto h-8 w-8 text-slate-300 dark:text-slate-600" />
          <p className="mt-3 text-sm font-medium text-slate-800 dark:text-slate-200">
            {groupTab === 'active' ? 'No active projects' : 'No completed projects yet'}
          </p>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            {groupTab === 'active'
              ? 'Create a project to break large efforts into concrete tasks and deadlines.'
              : 'Completed projects appear here when marked as Completed.'}
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {visibleProjects.map((project) => {
            const progress = computeProjectProgress(project);
            const daysLeft = project.deadline ? daysUntil(project.deadline, todayStr) : null;

            return (
              <section
                key={project.id}
                className="flex flex-col rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <h3 className="text-lg font-semibold text-slate-900 dark:text-slate-50">
                      {project.title}
                    </h3>
                    <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                      <span
                        className={
                          project.status === 'completed'
                            ? 'text-emerald-600 dark:text-emerald-400 font-medium'
                            : project.status === 'active'
                              ? 'text-blue-600 dark:text-blue-400 font-medium'
                              : ''
                        }
                      >
                        {STATUS_LABELS[project.status]}
                      </span>
                      {project.deadline && (
                        <>
                          {' · '}
                          <span className="font-mono">Due {project.deadline}</span>
                          {daysLeft !== null && project.status !== 'completed' && (
                            <>
                              {' · '}
                              <span
                                className={`font-mono ${
                                  daysLeft < 0
                                    ? 'text-red-600 dark:text-red-400 font-medium'
                                    : daysLeft <= 3
                                      ? 'text-amber-600 dark:text-amber-400 font-medium'
                                      : ''
                                }`}
                              >
                                {daysLeft < 0
                                  ? `${Math.abs(daysLeft)}d overdue`
                                  : daysLeft === 0
                                    ? 'Today'
                                    : `${daysLeft}d left`}
                              </span>
                            </>
                          )}
                        </>
                      )}
                    </p>
                  </div>

                  <div className="flex items-center gap-1 shrink-0">
                    <select
                      value={project.status}
                      onChange={(e) =>
                        void handleStatusChange(project, e.target.value as ProjectStatus)
                      }
                      aria-label={`Change status for "${project.title}"`}
                      className="rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-2 py-1 text-xs font-medium text-slate-700 dark:text-slate-200"
                    >
                      <option value="planning">Planning</option>
                      <option value="active">Active</option>
                      <option value="on-hold">On Hold</option>
                      <option value="completed">Completed</option>
                    </select>
                    <button
                      type="button"
                      onClick={() => openEditForm(project)}
                      aria-label={`Edit project "${project.title}"`}
                      className="flex h-8 w-8 items-center justify-center rounded-lg text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
                    >
                      <Pencil className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => void onDeleteProject(project.id)}
                      aria-label={`Delete project "${project.title}"`}
                      className="flex h-8 w-8 items-center justify-center rounded-lg text-slate-400 hover:bg-red-50 dark:hover:bg-red-950/40 hover:text-red-600"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>

                {project.description && (
                  <p className="text-sm text-slate-600 dark:text-slate-400">
                    {project.description}
                  </p>
                )}

                {/* Progress bar */}
                {progress.totalTasks > 0 && (
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
                      <span>Tasks completed</span>
                      <span className="font-mono">
                        {progress.completedTasks} / {progress.totalTasks} ({progress.percent}%)
                      </span>
                    </div>
                    <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                      <div
                        className="h-full rounded-full bg-blue-600 dark:bg-blue-500 transition-all"
                        style={{ width: `${progress.percent || 0}%` }}
                      />
                    </div>
                  </div>
                )}

                {/* Project Tasks */}
                <div className="border-t border-slate-100 dark:border-slate-800 pt-4 space-y-3">
                  <form
                    onSubmit={(e) => void handleAddProjectTask(project, e)}
                    className="flex gap-2"
                  >
                    <input
                      type="text"
                      value={newTaskInputs[project.id] || ''}
                      onChange={(e) =>
                        setNewTaskInputs((prev) => ({
                          ...prev,
                          [project.id]: e.target.value,
                        }))
                      }
                      placeholder="Add project task..."
                      aria-label={`Add task to "${project.title}"`}
                      className="flex-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-1.5 text-sm text-slate-900 dark:text-slate-100"
                    />
                    <button
                      type="submit"
                      className="rounded-lg bg-slate-900 dark:bg-slate-100 px-3 py-1.5 text-xs font-medium text-white dark:text-slate-900 hover:bg-slate-800 dark:hover:bg-slate-200 whitespace-nowrap"
                    >
                      Add
                    </button>
                  </form>

                  {project.tasks.length > 0 && (
                    <ul className="divide-y divide-slate-100 dark:divide-slate-800">
                      {project.tasks.map((t) => (
                        <li key={t.id} className="flex items-center justify-between gap-2 py-2">
                          <button
                            type="button"
                            onClick={() => void handleToggleProjectTask(project, t.id)}
                            className="flex items-center gap-2.5 min-w-0 text-left flex-1"
                          >
                            {t.completed ? (
                              <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
                            ) : (
                              <Circle className="h-4 w-4 shrink-0 text-slate-400" />
                            )}
                            <span
                              className={`text-sm truncate ${
                                t.completed
                                  ? 'line-through text-slate-400'
                                  : 'text-slate-800 dark:text-slate-200'
                              }`}
                            >
                              {t.title}
                            </span>
                          </button>
                          <button
                            type="button"
                            onClick={() => void handleDeleteProjectTask(project, t.id)}
                            aria-label={`Delete task "${t.title}"`}
                            className="text-slate-400 hover:text-red-600 p-1"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              </section>
            );
          })}
        </div>
      )}
    </div>
  );
};
