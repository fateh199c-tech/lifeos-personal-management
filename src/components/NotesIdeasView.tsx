import React, { useMemo, useRef, useState } from 'react';
import {
  CheckSquare,
  Mic,
  MicOff,
  Pencil,
  Pin,
  Plus,
  Search,
  StickyNote,
  Trash2,
  X,
} from 'lucide-react';
import type { NoteItem, NoteKind, TaskItem } from '../types/lifeos';
import { toISODateString } from '../utils/lifeosLogic';

interface NotesIdeasViewProps {
  notes: NoteItem[];
  onSaveNote: (
    input: Omit<NoteItem, 'id' | 'createdAt' | 'updatedAt'> & { id?: string }
  ) => Promise<void>;
  onTogglePinNote: (id: string) => Promise<void>;
  onDeleteNote: (id: string) => Promise<void>;
  onConvertToTask: (input: Omit<TaskItem, 'id' | 'createdAt'>) => Promise<void>;
}

const DEFAULT_CATEGORIES = ['General', 'Study', 'Reading', 'Ideas', 'Journal', 'Voice Notes', 'Reference'];

interface SpeechRecognitionInstance {
  continuous: boolean;
  interimResults: boolean;
  lang: string;
  onresult: ((ev: { results: ArrayLike<{ 0: { transcript: string }; isFinal: boolean }> }) => void) | null;
  onerror: (() => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
}

export const NotesIdeasView: React.FC<NotesIdeasViewProps> = ({
  notes,
  onSaveNote,
  onTogglePinNote,
  onDeleteNote,
  onConvertToTask,
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [kindFilter, setKindFilter] = useState<'all' | NoteKind>('all');
  const [categoryFilter, setCategoryFilter] = useState('all');

  const [formOpen, setFormOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | undefined>(undefined);
  const [title, setTitle] = useState('');
  const [content, setContent] = useState('');
  const [category, setCategory] = useState('General');
  const [kind, setKind] = useState<NoteKind>('note');
  const [pinned, setPinned] = useState(false);
  const [audioDataUrl, setAudioDataUrl] = useState<string | undefined>(undefined);
  const [formError, setFormError] = useState<string | null>(null);
  const [convertedNoteId, setConvertedNoteId] = useState<string | null>(null);

  // Voice capture states
  const [isRecording, setIsRecording] = useState(false);
  const [voiceMessage, setVoiceMessage] = useState<string | null>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const speechRef = useRef<SpeechRecognitionInstance | null>(null);

  const speechCtor =
    typeof window !== 'undefined'
      ? ((window as unknown as { SpeechRecognition?: new () => SpeechRecognitionInstance; webkitSpeechRecognition?: new () => SpeechRecognitionInstance })
          .SpeechRecognition ||
          (window as unknown as { webkitSpeechRecognition?: new () => SpeechRecognitionInstance })
            .webkitSpeechRecognition)
      : undefined;

  const supportsAudioRecord =
    typeof navigator !== 'undefined' &&
    Boolean(navigator.mediaDevices && navigator.mediaDevices.getUserMedia) &&
    typeof MediaRecorder !== 'undefined';

  const availableCategories = useMemo(() => {
    const set = new Set<string>(DEFAULT_CATEGORIES);
    for (const n of notes) {
      if (n.category) set.add(n.category);
    }
    return Array.from(set);
  }, [notes]);

  const filteredNotes = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return [...notes]
      .filter((n) => {
        if (kindFilter !== 'all' && n.kind !== kindFilter) return false;
        if (categoryFilter !== 'all' && n.category !== categoryFilter) return false;
        if (q) {
          const hay = `${n.title} ${n.content} ${n.category}`.toLowerCase();
          if (!hay.includes(q)) return false;
        }
        return true;
      })
      .sort((a, b) => {
        if (a.pinned !== b.pinned) return a.pinned ? -1 : 1;
        return b.updatedAt.localeCompare(a.updatedAt);
      });
  }, [notes, searchQuery, kindFilter, categoryFilter]);

  const pinnedNotes = filteredNotes.filter((n) => n.pinned);
  const regularNotes = filteredNotes.filter((n) => !n.pinned);

  const openCreateForm = (defaultKind: NoteKind = 'note') => {
    setEditingId(undefined);
    setTitle('');
    setContent('');
    setCategory(
      defaultKind === 'idea' ? 'Ideas' : defaultKind === 'voice' ? 'Voice Notes' : 'General'
    );
    setKind(defaultKind);
    setPinned(false);
    setAudioDataUrl(undefined);
    setVoiceMessage(null);
    setFormError(null);
    setFormOpen(true);
  };

  const openEditForm = (note: NoteItem) => {
    setEditingId(note.id);
    setTitle(note.title);
    setContent(note.content);
    setCategory(note.category);
    setKind(note.kind);
    setPinned(note.pinned);
    setAudioDataUrl(note.audioDataUrl);
    setVoiceMessage(null);
    setFormError(null);
    setFormOpen(true);
  };

  const stopVoiceCapture = () => {
    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
      mediaRecorderRef.current.stop();
    }
    if (speechRef.current) {
      try {
        speechRef.current.stop();
      } catch {
        // ignore
      }
    }
    setIsRecording(false);
  };

  const startVoiceCapture = async () => {
    setVoiceMessage(null);
    if (!supportsAudioRecord && !speechCtor) {
      setVoiceMessage('Voice recording and speech dictation are not supported on this browser.');
      return;
    }

    setIsRecording(true);
    setKind('voice');
    if (!title.trim()) {
      setTitle(`Voice Note (${new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })})`);
    }

    if (speechCtor) {
      try {
        const rec = new speechCtor();
        rec.continuous = true;
        rec.interimResults = false;
        rec.lang = 'en-US';
        rec.onresult = (ev) => {
          let transcript = '';
          for (let i = 0; i < ev.results.length; i++) {
            if (ev.results[i].isFinal) {
              transcript += ev.results[i][0].transcript + ' ';
            }
          }
          if (transcript.trim()) {
            setContent((prev) => (prev ? `${prev}\n${transcript.trim()}` : transcript.trim()));
          }
        };
        rec.onerror = () => {
          // Audio recorder may still succeed
        };
        rec.start();
        speechRef.current = rec;
      } catch {
        // ignore
      }
    }

    if (supportsAudioRecord) {
      try {
        const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
        const recorder = new MediaRecorder(stream);
        const chunks: Blob[] = [];
        recorder.ondataavailable = (ev) => {
          if (ev.data.size > 0) chunks.push(ev.data);
        };
        recorder.onstop = () => {
          stream.getTracks().forEach((t) => t.stop());
          const blob = new Blob(chunks, { type: recorder.mimeType || 'audio/webm' });
          const reader = new FileReader();
          reader.onloadend = () => {
            if (typeof reader.result === 'string') {
              setAudioDataUrl(reader.result);
              setVoiceMessage('Voice audio attached. Click Save Entry to store it locally.');
            }
          };
          reader.readAsDataURL(blob);
        };
        recorder.start();
        mediaRecorderRef.current = recorder;
      } catch {
        setIsRecording(false);
        setVoiceMessage('Microphone access was denied or unavailable on this device.');
      }
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isRecording) stopVoiceCapture();
    if (!title.trim()) {
      setFormError('Please enter a title.');
      return;
    }
    await onSaveNote({
      id: editingId,
      title: title.trim(),
      content: content.trim(),
      category: category.trim() || 'General',
      kind,
      pinned,
      audioDataUrl,
    });
    setFormOpen(false);
  };

  const handleSendToPlanner = async (note: NoteItem) => {
    await onConvertToTask({
      title: note.title,
      notes: note.content || undefined,
      priority: 'medium',
      dueDate: toISODateString(new Date()),
      category: note.category || 'Personal',
      recurrence: 'none',
      completed: false,
    });
    setConvertedNoteId(note.id);
    window.setTimeout(() => setConvertedNoteId(null), 2500);
  };

  const renderNoteCard = (note: NoteItem) => (
    <article
      key={note.id}
      className="flex flex-col justify-between rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4"
    >
      <div>
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <h3 className="text-base font-semibold text-slate-900 dark:text-slate-50 break-words">
              {note.title}
            </h3>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              <span className="capitalize">{note.kind}</span>
              {' · '}
              <span>{note.category}</span>
              {' · '}
              <span className="font-mono">{note.updatedAt.slice(0, 10)}</span>
            </p>
          </div>
          <button
            type="button"
            onClick={() => void onTogglePinNote(note.id)}
            aria-label={note.pinned ? `Unpin "${note.title}"` : `Pin "${note.title}"`}
            className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg transition-colors ${
              note.pinned
                ? 'bg-blue-50 dark:bg-blue-950/50 text-blue-600 dark:text-blue-400'
                : 'text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800'
            }`}
          >
            <Pin className="h-4 w-4" />
          </button>
        </div>

        {note.content && (
          <p className="mt-3 whitespace-pre-wrap text-sm leading-relaxed text-slate-700 dark:text-slate-300">
            {note.content}
          </p>
        )}

        {note.audioDataUrl && (
          <div className="mt-3">
            <audio controls src={note.audioDataUrl} className="w-full h-9" />
          </div>
        )}
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 dark:border-slate-800 pt-3">
        <button
          type="button"
          onClick={() => void handleSendToPlanner(note)}
          className="inline-flex items-center gap-1 rounded-lg px-2 py-1.5 text-xs font-medium text-blue-600 dark:text-blue-400 hover:bg-blue-50 dark:hover:bg-blue-950/40"
        >
          <CheckSquare className="h-3.5 w-3.5" />
          <span>{convertedNoteId === note.id ? 'Added to Planner' : 'Send to Planner'}</span>
        </button>

        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => openEditForm(note)}
            aria-label={`Edit "${note.title}"`}
            className="inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <Pencil className="h-3.5 w-3.5" />
            <span>Edit</span>
          </button>
          <button
            type="button"
            onClick={() => void onDeleteNote(note.id)}
            aria-label={`Delete "${note.title}"`}
            className="inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-medium text-slate-500 hover:bg-red-50 dark:hover:bg-red-950/40 hover:text-red-600"
          >
            <Trash2 className="h-3.5 w-3.5" />
            <span>Delete</span>
          </button>
        </div>
      </div>
    </article>
  );

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between border-b border-slate-200 dark:border-slate-800 pb-5">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-50">
            Notes & Quick Capture
          </h1>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
            Capture notes, ideas, and voice memos, pin essentials, or convert ideas into tasks.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => openCreateForm('note')}
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg bg-blue-600 px-3.5 py-2 text-sm font-medium text-white hover:bg-blue-700 whitespace-nowrap"
          >
            <Plus className="h-4 w-4" />
            <span>New Note</span>
          </button>
          <button
            type="button"
            onClick={() => openCreateForm('idea')}
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3.5 py-2 text-sm font-medium text-slate-800 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 whitespace-nowrap"
          >
            <Plus className="h-4 w-4" />
            <span>Save Idea</span>
          </button>
          <button
            type="button"
            onClick={() => openCreateForm('voice')}
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3.5 py-2 text-sm font-medium text-slate-800 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 whitespace-nowrap"
          >
            <Mic className="h-4 w-4" />
            <span>Voice Note</span>
          </button>
        </div>
      </div>

      {/* Search & Filters */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="relative flex-1 max-w-md">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search notes, ideas, and categories..."
            aria-label="Search notes and ideas"
            className="w-full rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 py-2 pl-9 pr-3 text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-600"
          />
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="inline-flex rounded-lg bg-slate-100 dark:bg-slate-800 p-1">
            {(['all', 'note', 'idea', 'voice'] as const).map((k) => (
              <button
                key={k}
                type="button"
                onClick={() => setKindFilter(k)}
                className={`rounded-md px-3 py-1.5 text-xs font-medium capitalize transition-colors ${
                  kindFilter === k
                    ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-50 shadow-xs'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                }`}
              >
                {k === 'all' ? 'All' : k === 'voice' ? 'Voice' : `${k}s`}
              </button>
            ))}
          </div>

          <select
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
            aria-label="Filter notes by category"
            className="h-9 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 px-3 text-xs font-medium text-slate-700 dark:text-slate-200"
          >
            <option value="all">All categories</option>
            {availableCategories.map((cat) => (
              <option key={cat} value={cat}>
                {cat}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Add / Edit Note Form */}
      {formOpen && (
        <form
          onSubmit={handleSubmit}
          className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4"
        >
          <div className="flex items-center justify-between">
            <h2 className="text-base font-semibold text-slate-900 dark:text-slate-50">
              {editingId ? 'Edit Entry' : kind === 'idea' ? 'Save Idea' : kind === 'voice' ? 'Record Voice Note' : 'Create Note'}
            </h2>
            <button
              type="button"
              onClick={() => {
                if (isRecording) stopVoiceCapture();
                setFormOpen(false);
              }}
              aria-label="Close note form"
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

          {/* Voice recording toolbar */}
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/50 px-3.5 py-2.5">
            <div className="flex items-center gap-2 text-xs text-slate-600 dark:text-slate-400">
              <Mic className="h-4 w-4 text-slate-500" />
              <span>
                {isRecording
                  ? 'Recording audio & transcript...'
                  : supportsAudioRecord || speechCtor
                    ? 'Record a local voice memo or dictate text'
                    : 'Voice recording is unavailable in this browser'}
              </span>
            </div>
            {(supportsAudioRecord || speechCtor) && (
              <button
                type="button"
                onClick={isRecording ? stopVoiceCapture : () => void startVoiceCapture()}
                className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium text-white ${
                  isRecording ? 'bg-red-600 hover:bg-red-700' : 'bg-slate-900 dark:bg-slate-700 hover:bg-slate-800'
                }`}
              >
                {isRecording ? <MicOff className="h-3.5 w-3.5" /> : <Mic className="h-3.5 w-3.5" />}
                <span>{isRecording ? 'Stop Recording' : 'Start Recording'}</span>
              </button>
            )}
          </div>

          {voiceMessage && (
            <p className="text-xs text-blue-600 dark:text-blue-400">{voiceMessage}</p>
          )}

          {audioDataUrl && (
            <div className="flex items-center gap-3">
              <audio controls src={audioDataUrl} className="flex-1 h-9" />
              <button
                type="button"
                onClick={() => setAudioDataUrl(undefined)}
                className="text-xs text-red-600 hover:underline"
              >
                Remove audio
              </button>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="sm:col-span-2">
              <label htmlFor="note-title" className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                Title
              </label>
              <input
                id="note-title"
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Note or idea title"
                className="mt-1.5 w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm text-slate-900 dark:text-slate-100"
              />
            </div>

            <div>
              <label htmlFor="note-kind" className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                Type
              </label>
              <select
                id="note-kind"
                value={kind}
                onChange={(e) => setKind(e.target.value as NoteKind)}
                className="mt-1.5 w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm text-slate-900 dark:text-slate-100"
              >
                <option value="note">Note</option>
                <option value="idea">Idea</option>
                <option value="voice">Voice Note</option>
              </select>
            </div>

            <div className="sm:col-span-2">
              <label htmlFor="note-category" className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                Category
              </label>
              <input
                id="note-category"
                type="text"
                list="note-category-list"
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="mt-1.5 w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm text-slate-900 dark:text-slate-100"
              />
              <datalist id="note-category-list">
                {availableCategories.map((c) => (
                  <option key={c} value={c} />
                ))}
              </datalist>
            </div>

            <div className="flex items-end pb-2">
              <label className="inline-flex items-center gap-2 text-sm text-slate-700 dark:text-slate-300 cursor-pointer">
                <input
                  type="checkbox"
                  checked={pinned}
                  onChange={(e) => setPinned(e.target.checked)}
                  className="h-4 w-4 rounded border-slate-300 accent-blue-600"
                />
                <span>Pin to top</span>
              </label>
            </div>

            <div className="sm:col-span-3">
              <label htmlFor="note-content" className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                Content
              </label>
              <textarea
                id="note-content"
                rows={4}
                value={content}
                onChange={(e) => setContent(e.target.value)}
                placeholder="Write your thoughts, references, or outline..."
                className="mt-1.5 w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm text-slate-900 dark:text-slate-100"
              />
            </div>
          </div>

          <div className="flex justify-end gap-3">
            <button
              type="button"
              onClick={() => {
                if (isRecording) stopVoiceCapture();
                setFormOpen(false);
              }}
              className="rounded-lg border border-slate-200 dark:border-slate-700 px-4 py-2 text-sm font-medium text-slate-700 dark:text-slate-200"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700"
            >
              {editingId ? 'Save Changes' : 'Save Entry'}
            </button>
          </div>
        </form>
      )}

      {/* Notes Grid */}
      {filteredNotes.length === 0 ? (
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 px-6 py-12 text-center">
          <StickyNote className="mx-auto h-8 w-8 text-slate-300 dark:text-slate-600" />
          <p className="mt-3 text-sm font-medium text-slate-800 dark:text-slate-200">
            {notes.length === 0 ? 'No notes or ideas yet' : 'No matching notes found'}
          </p>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            {notes.length === 0
              ? 'Save study summaries, quick thoughts, voice memos, or future project ideas locally.'
              : 'Try adjusting your search query or filters.'}
          </p>
        </div>
      ) : (
        <div className="space-y-6">
          {pinnedNotes.length > 0 && (
            <section className="space-y-3">
              <h2 className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                Pinned ({pinnedNotes.length})
              </h2>
              <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
                {pinnedNotes.map(renderNoteCard)}
              </div>
            </section>
          )}

          {regularNotes.length > 0 && (
            <section className="space-y-3">
              {pinnedNotes.length > 0 && (
                <h2 className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                  All Notes & Ideas ({regularNotes.length})
                </h2>
              )}
              <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
                {regularNotes.map(renderNoteCard)}
              </div>
            </section>
          )}
        </div>
      )}
    </div>
  );
};
