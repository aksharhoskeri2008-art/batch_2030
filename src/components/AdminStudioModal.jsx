import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  BookOpen,
  CalendarPlus,
  CalendarRange,
  CheckCircle2,
  Eye,
  FileCheck2,
  Link2,
  Loader2,
  Megaphone,
  Pencil,
  Plus,
  Power,
  RotateCcw,
  Shield,
  Trash2,
  UploadCloud,
  UserCog,
  X,
} from 'lucide-react';
import { supabase } from '../lib/supabaseClient';
import {
  formatDateShort,
  formatFileSize,
  MATERIAL_TYPE_STYLES,
} from '../utils/formatters';
import {
  deleteNoteFile,
  deriveTitleFromFilename,
  NOTE_FILE_ACCEPT_ATTR,
  uploadNoteFile,
  validateNoteFile,
} from '../utils/noteStorage';
import {
  BATCH_OPTIONS,
  DEFAULT_TIMETABLE,
  STANDARD_TIME_SLOTS,
  getWeekDays,
} from '../data/defaultTimetable';

const ACCENT_PRESETS = [
  '#F5A623',
  '#6366F1',
  '#06B6D4',
  '#10B981',
  '#EC4899',
  '#8B5CF6',
];

const ANNOUNCEMENT_TAGS = ['Pinned', 'Exam', 'Assignment', 'Lab', 'Notice'];
const NOTE_MODULE_NUMBERS = [1, 2, 3, 4, 5, 6];
const NOTE_MATERIAL_TYPES = ['Notes', 'Slides', 'PYQ', 'Lab', 'Important Qs'];

function getTodayIso() {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

const inputClass =
  'w-full rounded-xl border border-[#E8E5DF] bg-white px-3 py-2 text-sm text-[#131313] placeholder-[#737373] focus:border-[#F5A623] focus:outline-none focus:ring-2 focus:ring-[#FFF7E8] dark:border-[#322F28] dark:bg-[#161512] dark:text-[#F5F4F0] dark:placeholder-[#8A877F] dark:focus:ring-[#2B2316]';

export default function AdminStudioModal({
  isOpen,
  onClose,
  profile,
  subjects,
  classLogs,
  onDataChanged,
  onPreviewResource,
  onToast,
}) {
  const [activeTab, setActiveTab] = useState('subjects');

  // Subjects form state
  const [subCode, setSubCode] = useState('');
  const [subName, setSubName] = useState('');
  const [subShortName, setSubShortName] = useState('');
  const [subFaculty, setSubFaculty] = useState('');
  const [subColor, setSubColor] = useState('#F5A623');
  const [subSubmitting, setSubSubmitting] = useState(false);

  // Class log form state
  const [logSubjectId, setLogSubjectId] = useState('');
  const [logDate, setLogDate] = useState(getTodayIso());
  const [logTopic, setLogTopic] = useState('');
  const [logHomework, setLogHomework] = useState('');
  const [logResourceUrl, setLogResourceUrl] = useState('');
  const [logSubmitting, setLogSubmitting] = useState(false);

  // Announcements form state
  const [annTitle, setAnnTitle] = useState('');
  const [annDetails, setAnnDetails] = useState('');
  const [annDueDate, setAnnDueDate] = useState('');
  const [annTag, setAnnTag] = useState('Pinned');
  const [annSubmitting, setAnnSubmitting] = useState(false);

  // Studio-fetched admin lists
  const [allAnnouncements, setAllAnnouncements] = useState([]);
  const [profilesList, setProfilesList] = useState([]);
  const [pendingNotes, setPendingNotes] = useState([]);
  const [approvedNotes, setApprovedNotes] = useState([]);
  const [weekOverrides, setWeekOverrides] = useState([]);
  const [studioLoading, setStudioLoading] = useState(false);
  const [busyId, setBusyId] = useState(null);

  // Direct Publish Note form state
  const [pubMode, setPubMode] = useState('file'); // 'file' | 'link'
  const [pubFile, setPubFile] = useState(null);
  const pubFileInputRef = useRef(null);
  const [pubSubjectId, setPubSubjectId] = useState('');
  const [pubModuleNo, setPubModuleNo] = useState('1');
  const [pubTitle, setPubTitle] = useState('');
  const [pubMaterialType, setPubMaterialType] = useState('Notes');
  const [pubResourceUrl, setPubResourceUrl] = useState('');
  const [pubSubmitting, setPubSubmitting] = useState(false);

  // Weekly Timetable Override state
  const [ttDate, setTtDate] = useState(getTodayIso());
  const [ttSlotChoice, setTtSlotChoice] = useState(STANDARD_TIME_SLOTS[0]);
  const [ttCustomSlot, setTtCustomSlot] = useState('');
  const [ttAction, setTtAction] = useState('modified');
  const [ttSubjectName, setTtSubjectName] = useState('');
  const [ttBatch, setTtBatch] = useState('ALL');
  const [ttNote, setTtNote] = useState('');
  const [ttSubmitting, setTtSubmitting] = useState(false);

  // Inline Edit states
  const [editingSubjectId, setEditingSubjectId] = useState(null);
  const [editSubDraft, setEditSubDraft] = useState({
    code: '',
    name: '',
    short_name: '',
    faculty_name: '',
    accent_color: '#F5A623',
  });
  const [editingLogId, setEditingLogId] = useState(null);
  const [editLogDraft, setEditLogDraft] = useState({
    class_date: '',
    topic_covered: '',
    homework: '',
    resource_url: '',
  });
  const [editingAnnId, setEditingAnnId] = useState(null);
  const [editAnnDraft, setEditAnnDraft] = useState({
    title: '',
    details: '',
    due_date: '',
    tag: 'Pinned',
  });
  const [editingNoteId, setEditingNoteId] = useState(null);
  const [editNoteDraft, setEditNoteDraft] = useState({
    subject_id: '',
    module_no: '1',
    material_type: 'Notes',
    title: '',
    resource_url: '',
  });

  useEffect(() => {
    if (!logSubjectId && subjects.length > 0) {
      setLogSubjectId(subjects[0].id);
    }
    if (!pubSubjectId && subjects.length > 0) {
      setPubSubjectId(subjects[0].id);
    }
  }, [subjects, logSubjectId, pubSubjectId]);

  const fetchAdminLists = useCallback(async () => {
    if (!supabase) return;
    setStudioLoading(true);
    try {
      const currentWeekDays = getWeekDays(0);
      const nextWeekDays = getWeekDays(1);
      const rangeStart = currentWeekDays[0]?.dateIso || getTodayIso();
      const rangeEnd =
        nextWeekDays[nextWeekDays.length - 1]?.dateIso || getTodayIso();

      const [annRes, profRes, pendingNotesRes, approvedNotesRes, overridesRes] =
        await Promise.all([
          supabase
            .from('announcements')
            .select('id, title, details, due_date, tag, is_active, created_at')
            .order('created_at', { ascending: false }),
          supabase
            .from('profiles')
            .select('id, email, full_name, role, created_at')
            .order('created_at', { ascending: false }),
          supabase
            .from('notes')
            .select(
              'id, subject_id, module_no, title, material_type, resource_url, uploader_name, status, created_at, subjects(code, name, short_name, accent_color)'
            )
            .eq('status', 'pending')
            .order('created_at', { ascending: false }),
          supabase
            .from('notes')
            .select(
              'id, subject_id, module_no, title, material_type, resource_url, uploader_name, status, created_at, subjects(code, name, short_name, accent_color)'
            )
            .eq('status', 'approved')
            .order('created_at', { ascending: false }),
          supabase
            .from('timetable_overrides')
            .select(
              'id, override_date, slot_time, action_type, subject_name, batch, note, updated_by, created_at'
            )
            .gte('override_date', rangeStart)
            .lte('override_date', rangeEnd)
            .order('override_date', { ascending: true })
            .order('slot_time', { ascending: true }),
        ]);

      if (annRes.error) throw annRes.error;
      if (profRes.error) throw profRes.error;
      if (pendingNotesRes.error) throw pendingNotesRes.error;
      if (approvedNotesRes.error) throw approvedNotesRes.error;
      if (overridesRes.error) throw overridesRes.error;

      setAllAnnouncements(annRes.data || []);
      setProfilesList(profRes.data || []);
      setPendingNotes(pendingNotesRes.data || []);
      setApprovedNotes(approvedNotesRes.data || []);
      setWeekOverrides(overridesRes.data || []);
    } catch (err) {
      onToast({
        type: 'error',
        title: 'Failed to load admin records',
        message: err?.message || 'Check RLS permissions for admin access.',
      });
    } finally {
      setStudioLoading(false);
    }
  }, [onToast]);

  useEffect(() => {
    if (isOpen && profile?.role === 'admin') {
      fetchAdminLists();
    }
  }, [isOpen, profile?.role, fetchAdminLists]);

  if (!isOpen || profile?.role !== 'admin') return null;

  // --- Subjects Actions ---
  const handleAddSubject = async (e) => {
    e.preventDefault();
    if (!supabase) return;
    setSubSubmitting(true);
    try {
      const cleanCode = subCode.trim().toUpperCase();
      const { error } = await supabase.from('subjects').insert({
        code: cleanCode,
        name: subName.trim(),
        short_name: subShortName.trim() || cleanCode,
        faculty_name: subFaculty.trim() || 'Faculty TBA',
        accent_color: subColor,
      });
      if (error) throw error;

      setSubCode('');
      setSubName('');
      setSubShortName('');
      setSubFaculty('');
      await onDataChanged('subjects');
      onToast({
        type: 'success',
        title: 'Subject added',
        message: `${cleanCode} is now live across ClassHub.`,
      });
    } catch (err) {
      onToast({
        type: 'error',
        title: 'Could not add subject',
        message: err?.message || 'Unknown database error.',
      });
    } finally {
      setSubSubmitting(false);
    }
  };

  const handleDeleteSubject = async (sub) => {
    if (!supabase) return;
    setBusyId(sub.id);
    try {
      const { error } = await supabase.from('subjects').delete().eq('id', sub.id);
      if (error) throw error;
      await onDataChanged('subjects');
      onToast({
        type: 'success',
        title: 'Subject deleted',
        message: `${sub.code} was removed.`,
      });
    } catch (err) {
      onToast({
        type: 'error',
        title: 'Could not delete subject',
        message: err?.message || 'Remove linked logs or check permissions.',
      });
    } finally {
      setBusyId(null);
    }
  };

  const handleSaveSubjectEdit = async (e) => {
    e.preventDefault();
    if (!supabase || !editingSubjectId) return;
    setBusyId(editingSubjectId);
    try {
      const cleanCode = editSubDraft.code.trim().toUpperCase();
      const { error } = await supabase
        .from('subjects')
        .update({
          code: cleanCode,
          name: editSubDraft.name.trim(),
          short_name: editSubDraft.short_name.trim() || cleanCode,
          faculty_name: editSubDraft.faculty_name.trim() || 'Faculty TBA',
          accent_color: editSubDraft.accent_color,
        })
        .eq('id', editingSubjectId);
      if (error) throw error;
      setEditingSubjectId(null);
      await onDataChanged('subjects');
      onToast({
        type: 'success',
        title: 'Subject updated',
        message: `${cleanCode} saved.`,
      });
    } catch (err) {
      onToast({
        type: 'error',
        title: 'Could not update subject',
        message: err?.message,
      });
    } finally {
      setBusyId(null);
    }
  };

  // --- Class Logs Actions ---
  const handleLogClass = async (e) => {
    e.preventDefault();
    if (!supabase || !logSubjectId) return;
    setLogSubmitting(true);
    try {
      const trimmedTopic = logTopic.trim();
      const trimmedHw = logHomework.trim();
      const trimmedUrl = logResourceUrl.trim() || null;

      const basePayload = {
        subject_id: logSubjectId,
        class_date: logDate,
        topic_covered: trimmedTopic,
        resource_url: trimmedUrl,
        created_by: profile.id,
      };

      let insertError = null;
      if (trimmedHw) {
        const resWithHw = await supabase
          .from('class_logs')
          .insert({ ...basePayload, homework: trimmedHw });
        insertError = resWithHw.error;

        if (
          insertError &&
          insertError.message?.toLowerCase().includes('homework')
        ) {
          const fallbackRes = await supabase.from('class_logs').insert({
            ...basePayload,
            topic_covered: `${trimmedTopic}\n\nHomework: ${trimmedHw}`,
          });
          insertError = fallbackRes.error;
        }
      } else {
        const res = await supabase.from('class_logs').insert(basePayload);
        insertError = res.error;
      }

      if (insertError) throw insertError;

      setLogTopic('');
      setLogHomework('');
      setLogResourceUrl('');
      await onDataChanged('class_logs');
      onToast({
        type: 'success',
        title: 'Class logged',
        message: `Added session for ${formatDateShort(logDate)}.`,
      });
    } catch (err) {
      onToast({
        type: 'error',
        title: 'Could not log class',
        message: err?.message || 'Unknown database error.',
      });
    } finally {
      setLogSubmitting(false);
    }
  };

  const handleDeleteClassLog = async (log) => {
    if (!supabase) return;
    setBusyId(log.id);
    try {
      const { error } = await supabase
        .from('class_logs')
        .delete()
        .eq('id', log.id);
      if (error) throw error;
      await onDataChanged('class_logs');
      onToast({
        type: 'success',
        title: 'Class log deleted',
        message: `Removed "${log.topic}".`,
      });
    } catch (err) {
      onToast({
        type: 'error',
        title: 'Could not delete class log',
        message: err?.message || 'Check admin permissions.',
      });
    } finally {
      setBusyId(null);
    }
  };

  const handleSaveLogEdit = async (e) => {
    e.preventDefault();
    if (!supabase || !editingLogId) return;
    setBusyId(editingLogId);
    try {
      const trimmedTopic = editLogDraft.topic_covered.trim();
      const trimmedHw = editLogDraft.homework.trim();
      const trimmedUrl = editLogDraft.resource_url.trim() || null;

      const baseUpdate = {
        class_date: editLogDraft.class_date,
        topic_covered: trimmedTopic,
        resource_url: trimmedUrl,
      };

      let updateError = null;
      if (trimmedHw) {
        const resWithHw = await supabase
          .from('class_logs')
          .update({ ...baseUpdate, homework: trimmedHw })
          .eq('id', editingLogId);
        updateError = resWithHw.error;

        if (
          updateError &&
          updateError.message?.toLowerCase().includes('homework')
        ) {
          const fallbackRes = await supabase
            .from('class_logs')
            .update({
              ...baseUpdate,
              topic_covered: `${trimmedTopic}\n\nHomework: ${trimmedHw}`,
            })
            .eq('id', editingLogId);
          updateError = fallbackRes.error;
        }
      } else {
        const res = await supabase
          .from('class_logs')
          .update(baseUpdate)
          .eq('id', editingLogId);
        updateError = res.error;
      }

      if (updateError) throw updateError;
      setEditingLogId(null);
      await onDataChanged('class_logs');
      onToast({
        type: 'success',
        title: 'Class log updated',
      });
    } catch (err) {
      onToast({
        type: 'error',
        title: 'Could not update class log',
        message: err?.message,
      });
    } finally {
      setBusyId(null);
    }
  };

  // --- Announcements Actions ---
  const handleAddAnnouncement = async (e) => {
    e.preventDefault();
    if (!supabase) return;
    setAnnSubmitting(true);
    try {
      const { error } = await supabase.from('announcements').insert({
        title: annTitle.trim(),
        details: annDetails.trim(),
        due_date: annDueDate || null,
        tag: annTag,
        is_active: true,
      });
      if (error) throw error;

      setAnnTitle('');
      setAnnDetails('');
      setAnnDueDate('');
      await Promise.all([onDataChanged('announcements'), fetchAdminLists()]);
      onToast({
        type: 'success',
        title: 'Announcement published',
        message: 'Pinned to the Dashboard.',
      });
    } catch (err) {
      onToast({
        type: 'error',
        title: 'Could not create announcement',
        message: err?.message || 'Unknown database error.',
      });
    } finally {
      setAnnSubmitting(false);
    }
  };

  const handleToggleAnnouncement = async (ann) => {
    if (!supabase) return;
    setBusyId(ann.id);
    try {
      const { error } = await supabase
        .from('announcements')
        .update({ is_active: !ann.is_active })
        .eq('id', ann.id);
      if (error) throw error;
      await Promise.all([onDataChanged('announcements'), fetchAdminLists()]);
      onToast({
        type: 'success',
        title: !ann.is_active ? 'Announcement activated' : 'Announcement paused',
      });
    } catch (err) {
      onToast({
        type: 'error',
        title: 'Failed to update announcement',
        message: err?.message,
      });
    } finally {
      setBusyId(null);
    }
  };

  const handleDeleteAnnouncement = async (ann) => {
    if (!supabase) return;
    setBusyId(ann.id);
    try {
      const { error } = await supabase
        .from('announcements')
        .delete()
        .eq('id', ann.id);
      if (error) throw error;
      await Promise.all([onDataChanged('announcements'), fetchAdminLists()]);
      onToast({
        type: 'success',
        title: 'Announcement deleted',
      });
    } catch (err) {
      onToast({
        type: 'error',
        title: 'Failed to delete announcement',
        message: err?.message,
      });
    } finally {
      setBusyId(null);
    }
  };

  const handleSaveAnnouncementEdit = async (e) => {
    e.preventDefault();
    if (!supabase || !editingAnnId) return;
    setBusyId(editingAnnId);
    try {
      const { error } = await supabase
        .from('announcements')
        .update({
          title: editAnnDraft.title.trim(),
          details: editAnnDraft.details.trim(),
          due_date: editAnnDraft.due_date || null,
          tag: editAnnDraft.tag,
        })
        .eq('id', editingAnnId);
      if (error) throw error;
      setEditingAnnId(null);
      await Promise.all([onDataChanged('announcements'), fetchAdminLists()]);
      onToast({
        type: 'success',
        title: 'Announcement updated',
      });
    } catch (err) {
      onToast({
        type: 'error',
        title: 'Failed to update announcement',
        message: err?.message,
      });
    } finally {
      setBusyId(null);
    }
  };

  // --- Profile Role Actions ---
  const handleToggleUserRole = async (targetProfile) => {
    if (!supabase || targetProfile.id === profile.id) return;
    const nextRole = targetProfile.role === 'admin' ? 'student' : 'admin';
    setBusyId(targetProfile.id);
    try {
      const { error } = await supabase
        .from('profiles')
        .update({ role: nextRole })
        .eq('id', targetProfile.id);
      if (error) throw error;
      await fetchAdminLists();
      onToast({
        type: 'success',
        title: 'Role updated',
        message: `${targetProfile.full_name || targetProfile.email} is now ${nextRole.toUpperCase()}.`,
      });
    } catch (err) {
      onToast({
        type: 'error',
        title: 'Could not update role',
        message: err?.message,
      });
    } finally {
      setBusyId(null);
    }
  };

  // --- Notes & Approvals Actions ---
  const handleApproveNote = async (note) => {
    if (!supabase) return;
    setBusyId(note.id);
    try {
      const { error } = await supabase
        .from('notes')
        .update({ status: 'approved' })
        .eq('id', note.id);
      if (error) throw error;
      await Promise.all([onDataChanged('notes'), fetchAdminLists()]);
      onToast({
        type: 'success',
        title: 'Note approved',
        message: `"${note.title}" is now live in the Notes Vault.`,
      });
    } catch (err) {
      onToast({
        type: 'error',
        title: 'Could not approve note',
        message: err?.message,
      });
    } finally {
      setBusyId(null);
    }
  };

  const handleRejectNote = async (note) => {
    if (!supabase) return;
    setBusyId(note.id);
    try {
      const { error } = await supabase.from('notes').delete().eq('id', note.id);
      if (error) throw error;
      await deleteNoteFile(supabase, note.resource_url);
      await Promise.all([onDataChanged('notes'), fetchAdminLists()]);
      onToast({
        type: 'success',
        title: 'Note rejected',
        message: `Removed "${note.title}".`,
      });
    } catch (err) {
      onToast({
        type: 'error',
        title: 'Could not reject note',
        message: err?.message,
      });
    } finally {
      setBusyId(null);
    }
  };

  const handleSelectPubFile = (file) => {
    if (!file) return;
    const validationErr = validateNoteFile(file);
    if (validationErr) {
      onToast({
        type: 'error',
        title: 'Invalid file',
        message: validationErr,
      });
      return;
    }
    setPubFile(file);
    if (!pubTitle.trim()) {
      setPubTitle(deriveTitleFromFilename(file.name));
    }
  };

  const handleDirectPublishNote = async (e) => {
    e.preventDefault();
    if (!supabase || !pubSubjectId) return;

    if (pubMode === 'file' && !pubFile) {
      onToast({
        type: 'error',
        title: 'File required',
        message: 'Choose a file to upload or switch to Paste Link.',
      });
      return;
    }

    if (pubMode === 'link' && !pubResourceUrl.trim()) {
      onToast({
        type: 'error',
        title: 'URL required',
        message: 'Paste a resource URL or switch to Upload File.',
      });
      return;
    }

    setPubSubmitting(true);
    try {
      let finalUrl = pubResourceUrl.trim();
      if (pubMode === 'file') {
        const subObj = subjects.find((s) => s.id === pubSubjectId);
        const uploaded = await uploadNoteFile({
          supabase,
          file: pubFile,
          subjectCode: subObj?.code || 'GEN',
          moduleNo: pubModuleNo,
        });
        finalUrl = uploaded.publicUrl;
      }

      const { error } = await supabase.from('notes').insert({
        subject_id: pubSubjectId,
        module_no: Number(pubModuleNo),
        title: pubTitle.trim(),
        material_type: pubMaterialType,
        resource_url: finalUrl,
        uploaded_by: profile.id,
        uploader_name: profile.full_name || profile.email || 'Admin/CR',
        status: 'approved',
      });
      if (error) throw error;

      setPubTitle('');
      setPubResourceUrl('');
      setPubFile(null);
      if (pubFileInputRef.current) pubFileInputRef.current.value = '';
      setPubModuleNo('1');
      setPubMaterialType('Notes');
      await Promise.all([onDataChanged('notes'), fetchAdminLists()]);
      onToast({
        type: 'success',
        title: 'Note published',
        message: 'Added directly to the public Notes Vault.',
      });
    } catch (err) {
      onToast({
        type: 'error',
        title: 'Could not publish note',
        message: err?.message || 'Unknown database error.',
      });
    } finally {
      setPubSubmitting(false);
    }
  };

  const handleSaveNoteEdit = async (e) => {
    e.preventDefault();
    if (!supabase || !editingNoteId) return;
    setBusyId(editingNoteId);
    try {
      const { error } = await supabase
        .from('notes')
        .update({
          subject_id: editNoteDraft.subject_id,
          module_no: Number(editNoteDraft.module_no),
          material_type: editNoteDraft.material_type,
          title: editNoteDraft.title.trim(),
          resource_url: editNoteDraft.resource_url.trim(),
        })
        .eq('id', editingNoteId);
      if (error) throw error;
      setEditingNoteId(null);
      await Promise.all([onDataChanged('notes'), fetchAdminLists()]);
      onToast({
        type: 'success',
        title: 'Note updated',
        message: 'Changes are now live in Notes Vault.',
      });
    } catch (err) {
      onToast({
        type: 'error',
        title: 'Could not update note',
        message: err?.message,
      });
    } finally {
      setBusyId(null);
    }
  };

  const handleDeletePublishedNote = async (note) => {
    if (!supabase) return;
    setBusyId(note.id);
    try {
      const { error } = await supabase.from('notes').delete().eq('id', note.id);
      if (error) throw error;
      await deleteNoteFile(supabase, note.resource_url);
      await Promise.all([onDataChanged('notes'), fetchAdminLists()]);
      onToast({
        type: 'success',
        title: 'Note deleted',
        message: `Removed "${note.title}".`,
      });
    } catch (err) {
      onToast({
        type: 'error',
        title: 'Could not delete note',
        message: err?.message,
      });
    } finally {
      setBusyId(null);
    }
  };

  // --- Weekly Timetable Overrides Actions ---
  const handleAddTimetableOverride = async (e) => {
    e.preventDefault();
    if (!supabase) return;

    const resolvedSlot =
      ttSlotChoice === '__custom__' ? ttCustomSlot.trim() : ttSlotChoice;
    if (!resolvedSlot) {
      onToast({
        type: 'error',
        title: 'Time slot required',
        message: 'Select a standard slot or enter a custom time slot.',
      });
      return;
    }

    let resolvedSubject = ttSubjectName.trim();
    if (!resolvedSubject && ttAction === 'cancelled') {
      const [y, m, d] = ttDate.split('-').map(Number);
      const dayName = new Date(y, m - 1, d).toLocaleDateString('en-US', {
        weekday: 'long',
      });
      const baseMatch = (DEFAULT_TIMETABLE[dayName] || []).find(
        (s) =>
          s.timeSlot === resolvedSlot &&
          (ttBatch === 'ALL' || s.batch === 'ALL' || s.batch === ttBatch)
      );
      resolvedSubject = baseMatch?.subject || 'Cancelled Class';
    }

    if (!resolvedSubject) {
      onToast({
        type: 'error',
        title: 'Subject name required',
        message: 'Enter the subject name for this schedule update.',
      });
      return;
    }

    setTtSubmitting(true);
    try {
      const { error } = await supabase.from('timetable_overrides').insert({
        override_date: ttDate,
        slot_time: resolvedSlot,
        action_type: ttAction,
        subject_name: resolvedSubject,
        batch: ttBatch,
        note: ttNote.trim() || null,
        updated_by: profile.id,
      });
      if (error) throw error;

      setTtSubjectName('');
      setTtNote('');
      setTtCustomSlot('');
      await Promise.all([
        onDataChanged('timetable_overrides'),
        fetchAdminLists(),
      ]);
      onToast({
        type: 'success',
        title: 'Timetable updated',
        message: `${formatDateShort(ttDate)} (${resolvedSlot}) saved.`,
      });
    } catch (err) {
      onToast({
        type: 'error',
        title: 'Could not save override',
        message: err?.message || 'Unknown database error.',
      });
    } finally {
      setTtSubmitting(false);
    }
  };

  const handleRevertTimetableOverride = async (ov) => {
    if (!supabase) return;
    setBusyId(ov.id);
    try {
      const { error } = await supabase
        .from('timetable_overrides')
        .delete()
        .eq('id', ov.id);
      if (error) throw error;
      await Promise.all([
        onDataChanged('timetable_overrides'),
        fetchAdminLists(),
      ]);
      onToast({
        type: 'success',
        title: 'Override reverted',
        message: 'Default timetable slot restored.',
      });
    } catch (err) {
      onToast({
        type: 'error',
        title: 'Could not revert override',
        message: err?.message,
      });
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#131313]/35 p-3 backdrop-blur-[2px] dark:bg-black/65 sm:p-6"
      role="dialog"
      aria-modal="true"
      aria-labelledby="admin-studio-title"
    >
      <div className="bento-card flex max-h-[90vh] w-full max-w-4xl flex-col overflow-hidden rounded-2xl shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-[#EFECE6] px-5 py-4 dark:border-[#2C2A24] sm:px-6">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-[#FFCD71] to-[#F5A623] text-[#734A00]">
              <Shield className="h-5 w-5" />
            </div>
            <div>
              <h2 id="admin-studio-title" className="text-lg font-bold text-[#131313] dark:text-[#F5F4F0]">
                CR / Admin Studio
              </h2>
              <p className="text-xs text-[#737373] dark:text-[#A19E95]">
                Manage subjects, class logs, announcements, note approvals, and weekly timetable
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close Admin Studio"
            className="rounded-xl p-1.5 text-[#737373] transition-colors hover:bg-[#F6F6F3] hover:text-[#131313] dark:hover:bg-[#25231F] dark:hover:text-[#F5F4F0]"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Studio Tabs */}
        <div className="no-scrollbar flex gap-1.5 overflow-x-auto border-b border-[#EFECE6] bg-[#FBFBF9] px-5 py-2.5 dark:border-[#2C2A24] dark:bg-[#161512] sm:px-6">
          {[
            { id: 'subjects', label: `Subjects (${subjects.length})`, icon: BookOpen },
            { id: 'logs', label: `Log Class (${classLogs.length})`, icon: CalendarPlus },
            { id: 'announcements', label: 'Announcements & Admins', icon: Megaphone },
            {
              id: 'notes',
              label: 'Notes & Approvals',
              icon: FileCheck2,
              badge: pendingNotes.length,
            },
            { id: 'timetable', label: 'Weekly Timetable', icon: CalendarRange },
          ].map((tab) => {
            const Icon = tab.icon;
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`inline-flex shrink-0 items-center gap-2 rounded-xl px-3.5 py-2 text-xs font-semibold transition-all ${
                  active
                    ? 'bg-[#FFF7E8] text-[#734A00] ring-1 ring-[#FFCD71] dark:bg-[#2B2316] dark:text-[#FFCD71] dark:ring-[#4A3B22]'
                    : 'text-[#737373] hover:bg-white hover:text-[#131313] dark:text-[#A19E95] dark:hover:bg-[#1C1B18] dark:hover:text-[#F5F4F0]'
                }`}
              >
                <Icon
                  className={`h-4 w-4 ${active ? 'text-[#F5A623] dark:text-[#FFCD71]' : 'text-[#737373] dark:text-[#A19E95]'}`}
                />
                <span>{tab.label}</span>
                {typeof tab.badge === 'number' && (
                  <span
                    className={`rounded-full px-1.5 py-0.5 font-mono text-[10px] font-bold ${
                      tab.badge > 0
                        ? 'bg-[#FFCD71] text-[#734A00] dark:bg-[#F5A623] dark:text-[#131313]'
                        : 'bg-[#EFECE6] text-[#737373] dark:bg-[#2C2A24] dark:text-[#A19E95]'
                    }`}
                  >
                    {tab.badge}
                  </span>
                )}
              </button>
            );
          })}
        </div>

        {/* Scrollable Content */}
        <div className="flex-1 overflow-y-auto p-5 sm:p-6">
          {/* TAB 1: SUBJECTS */}
          {activeTab === 'subjects' && (
            <div className="space-y-6">
              <form
                onSubmit={handleAddSubject}
                className="space-y-4 rounded-2xl border border-[#EFECE6] bg-[#FBFBF9] p-4 dark:border-[#2C2A24] dark:bg-[#161512]"
              >
                <h3 className="text-sm font-bold text-[#131313] dark:text-[#F5F4F0]">Add New Subject</h3>
                <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-[#131313] dark:text-[#F5F4F0]">
                      Subject Code *
                    </label>
                    <input
                      type="text"
                      required
                      value={subCode}
                      onChange={(e) => setSubCode(e.target.value)}
                      placeholder="e.g., MA11CT01"
                      className={`${inputClass} font-mono`}
                    />
                  </div>

                  <div className="sm:col-span-2">
                    <label className="mb-1 block text-xs font-semibold text-[#131313] dark:text-[#F5F4F0]">
                      Full Subject Name *
                    </label>
                    <input
                      type="text"
                      required
                      value={subName}
                      onChange={(e) => setSubName(e.target.value)}
                      placeholder="e.g., Advanced Calculus"
                      className={inputClass}
                    />
                  </div>

                  <div>
                    <label className="mb-1 block text-xs font-semibold text-[#131313] dark:text-[#F5F4F0]">
                      Short Name
                    </label>
                    <input
                      type="text"
                      value={subShortName}
                      onChange={(e) => setSubShortName(e.target.value)}
                      placeholder="e.g., Adv. Calculus"
                      className={inputClass}
                    />
                  </div>
                </div>

                <div className="grid gap-3 sm:grid-cols-2">
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-[#131313] dark:text-[#F5F4F0]">
                      Faculty Name
                    </label>
                    <input
                      type="text"
                      value={subFaculty}
                      onChange={(e) => setSubFaculty(e.target.value)}
                      placeholder="e.g., Prof. Raghavendra Kulkarni"
                      className={inputClass}
                    />
                  </div>

                  <div>
                    <label className="mb-1 block text-xs font-semibold text-[#131313] dark:text-[#F5F4F0]">
                      Accent Color
                    </label>
                    <div className="flex flex-wrap items-center gap-2">
                      <input
                        type="color"
                        value={subColor}
                        onChange={(e) => setSubColor(e.target.value)}
                        aria-label="Choose accent color"
                        className="h-9 w-12 cursor-pointer rounded-lg border border-[#E8E5DF] bg-white p-0.5"
                      />
                      {ACCENT_PRESETS.map((hex) => (
                        <button
                          key={hex}
                          type="button"
                          onClick={() => setSubColor(hex)}
                          aria-label={`Use color ${hex}`}
                          className={`h-6 w-6 rounded-full transition-transform ${
                            subColor.toLowerCase() === hex.toLowerCase()
                              ? 'scale-110 ring-2 ring-[#131313]'
                              : 'opacity-80 hover:opacity-100'
                          }`}
                          style={{ backgroundColor: hex }}
                        />
                      ))}
                    </div>
                  </div>
                </div>

                <div className="flex justify-end">
                  <button
                    type="submit"
                    disabled={subSubmitting}
                    className="inline-flex items-center gap-2 rounded-xl bg-[#131313] px-4 py-2 text-xs font-semibold text-white hover:bg-[#2A2A2A] disabled:opacity-60 dark:bg-[#FFCD71] dark:text-[#131313] dark:hover:bg-[#F5A623]"
                  >
                    {subSubmitting ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin text-[#FFCD71]" />
                    ) : (
                      <Plus className="h-3.5 w-3.5 text-[#FFCD71]" />
                    )}
                    <span>Add Subject</span>
                  </button>
                </div>
              </form>

              <div className="space-y-2.5">
                <h3 className="text-xs font-semibold uppercase tracking-wider text-[#737373] dark:text-[#A19E95]">
                  Existing Subjects ({subjects.length})
                </h3>
                {subjects.length === 0 ? (
                  <p className="rounded-xl border border-dashed border-[#E8E5DF] dark:border-[#322F28] p-6 text-center text-xs text-[#737373] dark:text-[#A19E95]">
                    No subjects in Supabase yet. Add your first course above.
                  </p>
                ) : (
                  <div className="divide-y divide-[#EFECE6] rounded-2xl border border-[#EFECE6] bg-white dark:divide-[#2C2A24] dark:border-[#2C2A24] dark:bg-[#1C1B18]">
                    {subjects.map((sub) => (
                      <div key={sub.id} className="p-3.5">
                        {editingSubjectId === sub.id ? (
                          <form onSubmit={handleSaveSubjectEdit} className="space-y-3">
                            <div className="grid gap-2.5 sm:grid-cols-4">
                              <input
                                type="text"
                                required
                                value={editSubDraft.code}
                                onChange={(e) =>
                                  setEditSubDraft((d) => ({ ...d, code: e.target.value }))
                                }
                                placeholder="Code"
                                className={`${inputClass} font-mono`}
                              />
                              <input
                                type="text"
                                required
                                value={editSubDraft.name}
                                onChange={(e) =>
                                  setEditSubDraft((d) => ({ ...d, name: e.target.value }))
                                }
                                placeholder="Full Name"
                                className={`${inputClass} sm:col-span-2`}
                              />
                              <input
                                type="text"
                                value={editSubDraft.short_name}
                                onChange={(e) =>
                                  setEditSubDraft((d) => ({
                                    ...d,
                                    short_name: e.target.value,
                                  }))
                                }
                                placeholder="Short Name"
                                className={inputClass}
                              />
                            </div>
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <div className="flex flex-1 items-center gap-2">
                                <input
                                  type="text"
                                  value={editSubDraft.faculty_name}
                                  onChange={(e) =>
                                    setEditSubDraft((d) => ({
                                      ...d,
                                      faculty_name: e.target.value,
                                    }))
                                  }
                                  placeholder="Faculty Name"
                                  className={inputClass}
                                />
                                <input
                                  type="color"
                                  value={editSubDraft.accent_color}
                                  onChange={(e) =>
                                    setEditSubDraft((d) => ({
                                      ...d,
                                      accent_color: e.target.value,
                                    }))
                                  }
                                  className="h-9 w-11 shrink-0 cursor-pointer rounded-lg border border-[#E8E5DF] bg-white p-0.5"
                                />
                              </div>
                              <div className="flex items-center gap-1.5">
                                <button
                                  type="button"
                                  onClick={() => setEditingSubjectId(null)}
                                  className="rounded-lg border border-[#EFECE6] px-2.5 py-1.5 text-xs font-semibold text-[#737373] hover:bg-[#F6F6F3] dark:border-[#2C2A24] dark:text-[#A19E95] dark:hover:bg-[#25231F]"
                                >
                                  Cancel
                                </button>
                                <button
                                  type="submit"
                                  disabled={busyId === sub.id}
                                  className="rounded-lg bg-[#131313] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#2A2A2A] disabled:opacity-50 dark:bg-[#FFCD71] dark:text-[#131313] dark:hover:bg-[#F5A623]"
                                >
                                  Save
                                </button>
                              </div>
                            </div>
                          </form>
                        ) : (
                          <div className="flex items-center justify-between gap-3">
                            <div className="flex min-w-0 items-center gap-3">
                              <span
                                className="h-8 w-1.5 shrink-0 rounded-full"
                                style={{ backgroundColor: sub.accentColor }}
                              />
                              <div className="min-w-0">
                                <div className="flex items-center gap-2">
                                  <span className="rounded bg-[#FFF7E8] px-1.5 py-0.5 font-mono text-xs font-bold text-[#734A00] dark:bg-[#2B2316] dark:text-[#FFCD71]">
                                    {sub.code}
                                  </span>
                                  <span className="truncate text-sm font-semibold text-[#131313] dark:text-[#F5F4F0]">
                                    {sub.name}
                                  </span>
                                </div>
                                <p className="truncate text-xs text-[#737373] dark:text-[#A19E95]">
                                  {sub.shortName} · {sub.faculty}
                                </p>
                              </div>
                            </div>

                            <div className="flex shrink-0 items-center gap-1.5">
                              <button
                                type="button"
                                onClick={() => {
                                  setEditingSubjectId(sub.id);
                                  setEditSubDraft({
                                    code: sub.code,
                                    name: sub.name,
                                    short_name: sub.shortName || '',
                                    faculty_name: sub.faculty || '',
                                    accent_color: sub.accentColor || '#F5A623',
                                  });
                                }}
                                className="inline-flex items-center gap-1 rounded-lg border border-[#EFECE6] bg-[#FBFBF9] px-2.5 py-1.5 text-xs font-semibold text-[#131313] hover:bg-[#FFF7E8] dark:border-[#2C2A24] dark:bg-[#161512] dark:text-[#F5F4F0] dark:hover:bg-[#2B2316]"
                              >
                                <Pencil className="h-3.5 w-3.5 text-[#F5A623]" />
                                <span>Edit</span>
                              </button>
                              <button
                                type="button"
                                onClick={() => handleDeleteSubject(sub)}
                                disabled={busyId === sub.id}
                                className="inline-flex items-center gap-1 rounded-lg border border-rose-200 bg-rose-50 px-2.5 py-1.5 text-xs font-semibold text-[#B01212] hover:bg-rose-100 dark:border-red-900/50 dark:bg-red-950/40 dark:text-[#F87171] dark:hover:bg-red-950/60 disabled:opacity-50"
                              >
                                {busyId === sub.id ? (
                                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                                ) : (
                                  <Trash2 className="h-3.5 w-3.5" />
                                )}
                                <span>Delete</span>
                              </button>
                            </div>
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* TAB 2: LOG CLASS */}
          {activeTab === 'logs' && (
            <div className="space-y-6">
              <form
                onSubmit={handleLogClass}
                className="space-y-4 rounded-2xl border border-[#EFECE6] bg-[#FBFBF9] p-4 dark:border-[#2C2A24] dark:bg-[#161512]"
              >
                <h3 className="text-sm font-bold text-[#131313] dark:text-[#F5F4F0]">
                  Log a Class Session
                </h3>

                {subjects.length === 0 ? (
                  <div className="rounded-xl border border-[#FDE6BD] bg-[#FFF7E8] p-3 text-xs text-[#734A00] dark:border-[#4A3B22] dark:bg-[#2B2316] dark:text-[#FFCD71]">
                    Add at least one subject in the <strong>Subjects</strong> tab before logging a class.
                  </div>
                ) : (
                  <>
                    <div className="grid gap-3 sm:grid-cols-2">
                      <div>
                        <label className="mb-1 block text-xs font-semibold text-[#131313] dark:text-[#F5F4F0]">
                          Subject *
                        </label>
                        <select
                          required
                          value={logSubjectId}
                          onChange={(e) => setLogSubjectId(e.target.value)}
                          className={inputClass}
                        >
                          {subjects.map((sub) => (
                            <option key={sub.id} value={sub.id}>
                              {sub.code} — {sub.name}
                            </option>
                          ))}
                        </select>
                      </div>

                      <div>
                        <label className="mb-1 block text-xs font-semibold text-[#131313] dark:text-[#F5F4F0]">
                          Class Date *
                        </label>
                        <input
                          type="date"
                          required
                          value={logDate}
                          onChange={(e) => setLogDate(e.target.value)}
                          className={`${inputClass} font-mono`}
                        />
                      </div>
                    </div>

                    <div>
                      <label className="mb-1 block text-xs font-semibold text-[#131313] dark:text-[#F5F4F0]">
                        Topic Covered *
                      </label>
                      <input
                        type="text"
                        required
                        value={logTopic}
                        onChange={(e) => setLogTopic(e.target.value)}
                        placeholder="e.g., Partial Derivatives, Euler's Theorem & Solved Examples"
                        className={inputClass}
                      />
                    </div>

                    <div className="grid gap-3 sm:grid-cols-2">
                      <div>
                        <label className="mb-1 block text-xs font-semibold text-[#131313] dark:text-[#F5F4F0]">
                          Homework / Deadlines (Optional)
                        </label>
                        <input
                          type="text"
                          value={logHomework}
                          onChange={(e) => setLogHomework(e.target.value)}
                          placeholder="e.g., Complete Tutorial Sheet 4 by Monday"
                          className={inputClass}
                        />
                      </div>

                      <div>
                        <label className="mb-1 block text-xs font-semibold text-[#131313] dark:text-[#F5F4F0]">
                          Resource URL (Optional)
                        </label>
                        <input
                          type="url"
                          value={logResourceUrl}
                          onChange={(e) => setLogResourceUrl(e.target.value)}
                          placeholder="https://..."
                          className={inputClass}
                        />
                      </div>
                    </div>

                    <div className="flex justify-end">
                      <button
                        type="submit"
                        disabled={logSubmitting}
                        className="inline-flex items-center gap-2 rounded-xl bg-[#131313] px-4 py-2 text-xs font-semibold text-white hover:bg-[#2A2A2A] disabled:opacity-60 dark:bg-[#FFCD71] dark:text-[#131313] dark:hover:bg-[#F5A623]"
                      >
                        {logSubmitting ? (
                          <Loader2 className="h-3.5 w-3.5 animate-spin text-[#FFCD71]" />
                        ) : (
                          <Plus className="h-3.5 w-3.5 text-[#FFCD71]" />
                        )}
                        <span>Publish Class Log</span>
                      </button>
                    </div>
                  </>
                )}
              </form>

              <div className="space-y-2.5">
                <h3 className="text-xs font-semibold uppercase tracking-wider text-[#737373] dark:text-[#A19E95]">
                  Existing Class Logs ({classLogs.length})
                </h3>
                {classLogs.length === 0 ? (
                  <p className="rounded-xl border border-dashed border-[#E8E5DF] dark:border-[#322F28] p-6 text-center text-xs text-[#737373] dark:text-[#A19E95]">
                    No class logs logged yet.
                  </p>
                ) : (
                  <div className="divide-y divide-[#EFECE6] rounded-2xl border border-[#EFECE6] bg-white dark:divide-[#2C2A24] dark:border-[#2C2A24] dark:bg-[#1C1B18]">
                    {classLogs.map((log) => (
                      <div key={log.id} className="p-3.5">
                        {editingLogId === log.id ? (
                          <form onSubmit={handleSaveLogEdit} className="space-y-2.5">
                            <div className="grid gap-2.5 sm:grid-cols-3">
                              <input
                                type="date"
                                required
                                value={editLogDraft.class_date}
                                onChange={(e) =>
                                  setEditLogDraft((d) => ({
                                    ...d,
                                    class_date: e.target.value,
                                  }))
                                }
                                className={`${inputClass} font-mono`}
                              />
                              <input
                                type="text"
                                required
                                value={editLogDraft.topic_covered}
                                onChange={(e) =>
                                  setEditLogDraft((d) => ({
                                    ...d,
                                    topic_covered: e.target.value,
                                  }))
                                }
                                placeholder="Topic Covered"
                                className={`${inputClass} sm:col-span-2`}
                              />
                            </div>
                            <div className="grid gap-2.5 sm:grid-cols-2">
                              <input
                                type="text"
                                value={editLogDraft.homework}
                                onChange={(e) =>
                                  setEditLogDraft((d) => ({
                                    ...d,
                                    homework: e.target.value,
                                  }))
                                }
                                placeholder="Homework / Deadlines (Optional)"
                                className={inputClass}
                              />
                              <input
                                type="url"
                                value={editLogDraft.resource_url}
                                onChange={(e) =>
                                  setEditLogDraft((d) => ({
                                    ...d,
                                    resource_url: e.target.value,
                                  }))
                                }
                                placeholder="Resource URL (Optional)"
                                className={inputClass}
                              />
                            </div>
                            <div className="flex justify-end gap-1.5">
                              <button
                                type="button"
                                onClick={() => setEditingLogId(null)}
                                className="rounded-lg border border-[#EFECE6] px-2.5 py-1.5 text-xs font-semibold text-[#737373] hover:bg-[#F6F6F3] dark:border-[#2C2A24] dark:text-[#A19E95] dark:hover:bg-[#25231F]"
                              >
                                Cancel
                              </button>
                              <button
                                type="submit"
                                disabled={busyId === log.id}
                                className="rounded-lg bg-[#131313] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#2A2A2A] disabled:opacity-50 dark:bg-[#FFCD71] dark:text-[#131313] dark:hover:bg-[#F5A623]"
                              >
                                Save
                              </button>
                            </div>
                          </form>
                        ) : (
                          <div className="flex items-start justify-between gap-3">
                            <div className="min-w-0">
                              <div className="flex flex-wrap items-center gap-2">
                                <span className="font-mono text-xs text-[#737373] dark:text-[#A19E95]">
                                  {formatDateShort(log.date)}
                                </span>
                                <span className="rounded bg-[#FFF7E8] px-1.5 py-0.5 font-mono text-[11px] font-bold text-[#734A00] dark:bg-[#2B2316] dark:text-[#FFCD71]">
                                  {log.subjectCode}
                                </span>
                                <span className="text-sm font-semibold text-[#131313] dark:text-[#F5F4F0]">
                                  {log.topic}
                                </span>
                              </div>
                              {log.homework && (
                                <p className="mt-1 text-xs text-[#734A00]">
                                  HW: {log.homework}
                                </p>
                              )}
                            </div>

                            <div className="flex shrink-0 items-center gap-1.5">
                              <button
                                type="button"
                                onClick={() => {
                                  setEditingLogId(log.id);
                                  setEditLogDraft({
                                    class_date: log.date || getTodayIso(),
                                    topic_covered: log.topic || '',
                                    homework: log.homework || '',
                                    resource_url: log.resources?.[0]?.url || '',
                                  });
                                }}
                                className="inline-flex items-center gap-1 rounded-lg border border-[#EFECE6] bg-[#FBFBF9] px-2.5 py-1.5 text-xs font-semibold text-[#131313] hover:bg-[#FFF7E8] dark:border-[#2C2A24] dark:bg-[#161512] dark:text-[#F5F4F0] dark:hover:bg-[#2B2316]"
                              >
                                <Pencil className="h-3.5 w-3.5 text-[#F5A623]" />
                                <span>Edit</span>
                              </button>
                              <button
                                type="button"
                                onClick={() => handleDeleteClassLog(log)}
                                disabled={busyId === log.id}
                                className="inline-flex items-center gap-1 rounded-lg border border-rose-200 bg-rose-50 px-2.5 py-1.5 text-xs font-semibold text-[#B01212] hover:bg-rose-100 dark:border-red-900/50 dark:bg-red-950/40 dark:text-[#F87171] dark:hover:bg-red-950/60 disabled:opacity-50"
                              >
                                {busyId === log.id ? (
                                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                                ) : (
                                  <Trash2 className="h-3.5 w-3.5" />
                                )}
                                <span>Delete</span>
                              </button>
                            </div>
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* TAB 3: ANNOUNCEMENTS & ADMINS */}
          {activeTab === 'announcements' && (
            <div className="space-y-8">
              <form
                onSubmit={handleAddAnnouncement}
                className="space-y-4 rounded-2xl border border-[#EFECE6] bg-[#FBFBF9] p-4 dark:border-[#2C2A24] dark:bg-[#161512]"
              >
                <h3 className="text-sm font-bold text-[#131313] dark:text-[#F5F4F0]">
                  Create Announcement
                </h3>
                <div className="grid gap-3 sm:grid-cols-3">
                  <div className="sm:col-span-2">
                    <label className="mb-1 block text-xs font-semibold text-[#131313] dark:text-[#F5F4F0]">
                      Title *
                    </label>
                    <input
                      type="text"
                      required
                      value={annTitle}
                      onChange={(e) => setAnnTitle(e.target.value)}
                      placeholder="e.g., IA-2 Timetable Released"
                      className={inputClass}
                    />
                  </div>

                  <div>
                    <label className="mb-1 block text-xs font-semibold text-[#131313] dark:text-[#F5F4F0]">
                      Tag
                    </label>
                    <select
                      value={annTag}
                      onChange={(e) => setAnnTag(e.target.value)}
                      className={inputClass}
                    >
                      {ANNOUNCEMENT_TAGS.map((t) => (
                        <option key={t} value={t}>
                          {t}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div className="grid gap-3 sm:grid-cols-3">
                  <div className="sm:col-span-2">
                    <label className="mb-1 block text-xs font-semibold text-[#131313] dark:text-[#F5F4F0]">
                      Details
                    </label>
                    <input
                      type="text"
                      value={annDetails}
                      onChange={(e) => setAnnDetails(e.target.value)}
                      placeholder="Short note, venue, or instructions..."
                      className={inputClass}
                    />
                  </div>

                  <div>
                    <label className="mb-1 block text-xs font-semibold text-[#131313] dark:text-[#F5F4F0]">
                      Due Date (Optional)
                    </label>
                    <input
                      type="date"
                      value={annDueDate}
                      onChange={(e) => setAnnDueDate(e.target.value)}
                      className={`${inputClass} font-mono`}
                    />
                  </div>
                </div>

                <div className="flex justify-end">
                  <button
                    type="submit"
                    disabled={annSubmitting}
                    className="inline-flex items-center gap-2 rounded-xl bg-[#131313] px-4 py-2 text-xs font-semibold text-white hover:bg-[#2A2A2A] disabled:opacity-60 dark:bg-[#FFCD71] dark:text-[#131313] dark:hover:bg-[#F5A623]"
                  >
                    {annSubmitting ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin text-[#FFCD71]" />
                    ) : (
                      <Plus className="h-3.5 w-3.5 text-[#FFCD71]" />
                    )}
                    <span>Post Announcement</span>
                  </button>
                </div>
              </form>

              <div className="space-y-2.5">
                <h3 className="text-xs font-semibold uppercase tracking-wider text-[#737373] dark:text-[#A19E95]">
                  Manage Announcements ({allAnnouncements.length})
                </h3>
                {studioLoading ? (
                  <div className="flex items-center gap-2 text-xs text-[#737373] dark:text-[#A19E95]">
                    <Loader2 className="h-4 w-4 animate-spin text-[#F5A623]" />
                    <span>Loading announcements...</span>
                  </div>
                ) : allAnnouncements.length === 0 ? (
                  <p className="rounded-xl border border-dashed border-[#E8E5DF] dark:border-[#322F28] p-5 text-center text-xs text-[#737373] dark:text-[#A19E95]">
                    No announcements created yet.
                  </p>
                ) : (
                  <div className="divide-y divide-[#EFECE6] rounded-2xl border border-[#EFECE6] bg-white dark:divide-[#2C2A24] dark:border-[#2C2A24] dark:bg-[#1C1B18]">
                    {allAnnouncements.map((ann) => (
                      <div key={ann.id} className="p-3.5">
                        {editingAnnId === ann.id ? (
                          <form
                            onSubmit={handleSaveAnnouncementEdit}
                            className="space-y-2.5"
                          >
                            <div className="grid gap-2.5 sm:grid-cols-3">
                              <input
                                type="text"
                                required
                                value={editAnnDraft.title}
                                onChange={(e) =>
                                  setEditAnnDraft((d) => ({
                                    ...d,
                                    title: e.target.value,
                                  }))
                                }
                                placeholder="Title"
                                className={`${inputClass} sm:col-span-2`}
                              />
                              <select
                                value={editAnnDraft.tag}
                                onChange={(e) =>
                                  setEditAnnDraft((d) => ({
                                    ...d,
                                    tag: e.target.value,
                                  }))
                                }
                                className={inputClass}
                              >
                                {ANNOUNCEMENT_TAGS.map((t) => (
                                  <option key={t} value={t}>
                                    {t}
                                  </option>
                                ))}
                              </select>
                            </div>
                            <div className="grid gap-2.5 sm:grid-cols-3">
                              <input
                                type="text"
                                value={editAnnDraft.details}
                                onChange={(e) =>
                                  setEditAnnDraft((d) => ({
                                    ...d,
                                    details: e.target.value,
                                  }))
                                }
                                placeholder="Details"
                                className={`${inputClass} sm:col-span-2`}
                              />
                              <input
                                type="date"
                                value={editAnnDraft.due_date}
                                onChange={(e) =>
                                  setEditAnnDraft((d) => ({
                                    ...d,
                                    due_date: e.target.value,
                                  }))
                                }
                                className={`${inputClass} font-mono`}
                              />
                            </div>
                            <div className="flex justify-end gap-1.5">
                              <button
                                type="button"
                                onClick={() => setEditingAnnId(null)}
                                className="rounded-lg border border-[#EFECE6] px-2.5 py-1.5 text-xs font-semibold text-[#737373] hover:bg-[#F6F6F3] dark:border-[#2C2A24] dark:text-[#A19E95] dark:hover:bg-[#25231F]"
                              >
                                Cancel
                              </button>
                              <button
                                type="submit"
                                disabled={busyId === ann.id}
                                className="rounded-lg bg-[#131313] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#2A2A2A] disabled:opacity-50 dark:bg-[#FFCD71] dark:text-[#131313] dark:hover:bg-[#F5A623]"
                              >
                                Save
                              </button>
                            </div>
                          </form>
                        ) : (
                          <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
                            <div className="min-w-0">
                              <div className="flex flex-wrap items-center gap-2">
                                <span className="rounded bg-[#FFF7E8] px-1.5 py-0.5 text-[11px] font-semibold text-[#734A00] dark:bg-[#2B2316] dark:text-[#FFCD71]">
                                  {ann.tag || 'Notice'}
                                </span>
                                <span
                                  className={`rounded px-1.5 py-0.5 font-mono text-[10px] font-bold ${
                                    ann.is_active
                                      ? 'bg-[#EAFCEB] text-[#178E17] dark:bg-emerald-950/60 dark:text-emerald-300'
                                      : 'bg-[#F6F6F3] text-[#737373] dark:bg-[#25231F] dark:text-[#A19E95]'
                                  }`}
                                >
                                  {ann.is_active ? 'ACTIVE' : 'PAUSED'}
                                </span>
                                <span className="text-sm font-semibold text-[#131313] dark:text-[#F5F4F0]">
                                  {ann.title}
                                </span>
                              </div>
                              {ann.details && (
                                <p className="mt-1 text-xs text-[#737373] dark:text-[#A19E95]">
                                  {ann.details}
                                </p>
                              )}
                            </div>

                            <div className="flex shrink-0 items-center gap-1.5">
                              <button
                                type="button"
                                onClick={() => {
                                  setEditingAnnId(ann.id);
                                  setEditAnnDraft({
                                    title: ann.title || '',
                                    details: ann.details || '',
                                    due_date: ann.due_date || '',
                                    tag: ann.tag || 'Pinned',
                                  });
                                }}
                                className="inline-flex items-center gap-1 rounded-lg border border-[#EFECE6] bg-[#FBFBF9] px-2.5 py-1.5 text-xs font-semibold text-[#131313] hover:bg-[#FFF7E8] dark:border-[#2C2A24] dark:bg-[#161512] dark:text-[#F5F4F0] dark:hover:bg-[#2B2316]"
                              >
                                <Pencil className="h-3.5 w-3.5 text-[#F5A623]" />
                                <span>Edit</span>
                              </button>
                              <button
                                type="button"
                                onClick={() => handleToggleAnnouncement(ann)}
                                disabled={busyId === ann.id}
                                className="inline-flex items-center gap-1 rounded-lg border border-[#EFECE6] bg-[#FBFBF9] px-2.5 py-1.5 text-xs font-semibold text-[#131313] hover:bg-[#FFF7E8] dark:border-[#2C2A24] dark:bg-[#161512] dark:text-[#F5F4F0] dark:hover:bg-[#2B2316] disabled:opacity-50"
                              >
                                <Power className="h-3.5 w-3.5 text-[#F5A623]" />
                                <span>{ann.is_active ? 'Pause' : 'Activate'}</span>
                              </button>
                              <button
                                type="button"
                                onClick={() => handleDeleteAnnouncement(ann)}
                                disabled={busyId === ann.id}
                                className="inline-flex items-center gap-1 rounded-lg border border-rose-200 bg-rose-50 px-2.5 py-1.5 text-xs font-semibold text-[#B01212] hover:bg-rose-100 dark:border-red-900/50 dark:bg-red-950/40 dark:text-[#F87171] dark:hover:bg-red-950/60 disabled:opacity-50"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                                <span>Delete</span>
                              </button>
                            </div>
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Manage User Roles */}
              <div className="space-y-2.5">
                <div className="flex items-center gap-2">
                  <UserCog className="h-4 w-4 text-[#F5A623]" />
                  <h3 className="text-xs font-semibold uppercase tracking-wider text-[#737373] dark:text-[#A19E95]">
                    Class Members &amp; Admin Roles ({profilesList.length})
                  </h3>
                </div>

                {studioLoading ? (
                  <div className="flex items-center gap-2 text-xs text-[#737373] dark:text-[#A19E95]">
                    <Loader2 className="h-4 w-4 animate-spin text-[#F5A623]" />
                    <span>Loading profiles...</span>
                  </div>
                ) : profilesList.length === 0 ? (
                  <p className="rounded-xl border border-dashed border-[#E8E5DF] dark:border-[#322F28] p-5 text-center text-xs text-[#737373] dark:text-[#A19E95]">
                    No profiles found.
                  </p>
                ) : (
                  <div className="divide-y divide-[#EFECE6] rounded-2xl border border-[#EFECE6] bg-white dark:divide-[#2C2A24] dark:border-[#2C2A24] dark:bg-[#1C1B18]">
                    {profilesList.map((p) => {
                      const isTargetAdmin = p.role === 'admin';
                      const isSelf = p.id === profile.id;

                      return (
                        <div
                          key={p.id}
                          className="flex flex-col justify-between gap-3 p-3.5 sm:flex-row sm:items-center"
                        >
                          <div className="min-w-0">
                            <div className="flex items-center gap-2">
                              <span className="truncate text-sm font-semibold text-[#131313] dark:text-[#F5F4F0]">
                                {p.full_name || 'Unnamed User'}
                              </span>
                              <span
                                className={`rounded px-1.5 py-0.5 font-mono text-[10px] font-bold ${
                                  isTargetAdmin
                                    ? 'bg-[#FFCD71]/60 text-[#734A00] dark:bg-[#2B2316] dark:text-[#FFCD71]'
                                    : 'bg-[#F6F6F3] text-[#737373] dark:bg-[#25231F] dark:text-[#A19E95]'
                                }`}
                              >
                                {(p.role || 'student').toUpperCase()}
                              </span>
                              {isSelf && (
                                <span className="text-[11px] text-[#737373] dark:text-[#A19E95]">
                                  (You)
                                </span>
                              )}
                            </div>
                            <p className="truncate font-mono text-xs text-[#737373] dark:text-[#A19E95]">
                              {p.email}
                            </p>
                          </div>

                          <button
                            type="button"
                            disabled={isSelf || busyId === p.id}
                            onClick={() => handleToggleUserRole(p)}
                            className={`inline-flex shrink-0 items-center justify-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-45 ${
                              isTargetAdmin
                                ? 'border-amber-200 bg-amber-50 text-[#734A00] hover:bg-amber-100 dark:border-amber-800/50 dark:bg-amber-950/40 dark:text-amber-300 dark:hover:bg-amber-950/60'
                                : 'border-[#FDE6BD] bg-[#FFF7E8] text-[#734A00] hover:bg-[#FEEBC8] dark:border-[#4A3B22] dark:bg-[#2B2316] dark:text-[#FFCD71] dark:hover:bg-[#382D1C]'
                            }`}
                          >
                            {busyId === p.id && (
                              <Loader2 className="h-3.5 w-3.5 animate-spin" />
                            )}
                            <span>
                              {isTargetAdmin
                                ? 'Make Student'
                                : 'Promote to Admin'}
                            </span>
                          </button>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* TAB 4: NOTES & APPROVALS */}
          {activeTab === 'notes' && (
            <div className="space-y-8">
              <div className="space-y-3">
                <h3 className="text-xs font-semibold uppercase tracking-wider text-[#737373] dark:text-[#A19E95]">
                  Pending Student Submissions ({pendingNotes.length})
                </h3>

                {studioLoading ? (
                  <div className="flex items-center gap-2 text-xs text-[#737373] dark:text-[#A19E95]">
                    <Loader2 className="h-4 w-4 animate-spin text-[#F5A623]" />
                    <span>Loading pending notes...</span>
                  </div>
                ) : pendingNotes.length === 0 ? (
                  <p className="rounded-xl border border-dashed border-[#E8E5DF] dark:border-[#322F28] p-6 text-center text-xs text-[#737373] dark:text-[#A19E95]">
                    No pending notes waiting for approval.
                  </p>
                ) : (
                  <div className="divide-y divide-[#EFECE6] rounded-2xl border border-[#EFECE6] bg-white dark:divide-[#2C2A24] dark:border-[#2C2A24] dark:bg-[#1C1B18]">
                    {pendingNotes.map((note) => {
                      const sub = note.subjects;
                      const typeStyle =
                        MATERIAL_TYPE_STYLES[note.material_type] ||
                        MATERIAL_TYPE_STYLES.Notes;

                      return (
                        <div
                          key={note.id}
                          className="flex flex-col justify-between gap-3 p-4 sm:flex-row sm:items-center"
                        >
                          <div className="min-w-0 space-y-1.5">
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="rounded bg-[#FFF7E8] px-1.5 py-0.5 font-mono text-[11px] font-bold text-[#734A00] dark:bg-[#2B2316] dark:text-[#FFCD71]">
                                {sub?.code || 'SUB'}
                              </span>
                              <span className="rounded border border-[#EFECE6] bg-[#F6F6F3] px-1.5 py-0.5 font-mono text-[11px] text-[#737373] dark:border-[#2C2A24] dark:bg-[#25231F] dark:text-[#A19E95]">
                                Mod {note.module_no}
                              </span>
                              <span
                                className={`rounded border px-1.5 py-0.5 text-[11px] font-semibold ${typeStyle}`}
                              >
                                {note.material_type}
                              </span>
                            </div>

                            <p className="text-sm font-bold text-[#131313] dark:text-[#F5F4F0]">
                              {note.title}
                            </p>

                            <div className="flex flex-wrap items-center gap-3 text-xs text-[#737373] dark:text-[#A19E95]">
                              <span>Uploaded by {note.uploader_name || 'Student'}</span>
                              {note.resource_url && (
                                <button
                                  type="button"
                                  onClick={() =>
                                    onPreviewResource?.({
                                      title: note.title,
                                      subtitle: `${sub?.code || 'SUB'} · Mod ${note.module_no} · ${note.material_type}`,
                                      subjectCode: sub?.code || null,
                                      url: note.resource_url,
                                    })
                                  }
                                  className="inline-flex items-center gap-1 font-semibold text-[#734A00] hover:underline dark:text-[#FFCD71]"
                                >
                                  <Eye className="h-3.5 w-3.5" />
                                  <span>Preview Resource</span>
                                </button>
                              )}
                            </div>
                          </div>

                          <div className="flex shrink-0 items-center gap-2">
                            <button
                              type="button"
                              onClick={() => handleApproveNote(note)}
                              disabled={busyId === note.id}
                              className="inline-flex items-center gap-1.5 rounded-xl bg-[#EAFCEB] px-3 py-1.5 text-xs font-semibold text-[#178E17] ring-1 ring-emerald-200 transition-colors hover:bg-emerald-100 disabled:opacity-50 dark:bg-emerald-950/50 dark:text-emerald-300 dark:ring-emerald-800/50 dark:hover:bg-emerald-950"
                            >
                              {busyId === note.id ? (
                                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                              ) : (
                                <CheckCircle2 className="h-3.5 w-3.5 text-[#25CD25]" />
                              )}
                              <span>Approve</span>
                            </button>

                            <button
                              type="button"
                              onClick={() => handleRejectNote(note)}
                              disabled={busyId === note.id}
                              className="inline-flex items-center gap-1.5 rounded-xl border border-rose-200 bg-rose-50 px-3 py-1.5 text-xs font-semibold text-[#B01212] transition-colors hover:bg-rose-100 dark:border-red-900/50 dark:bg-red-950/40 dark:text-[#F87171] dark:hover:bg-red-950/60 disabled:opacity-50"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                              <span>Reject</span>
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

              <form
                onSubmit={handleDirectPublishNote}
                className="space-y-4 rounded-2xl border border-[#EFECE6] bg-[#FBFBF9] p-4 dark:border-[#2C2A24] dark:bg-[#161512]"
              >
                <div>
                  <h3 className="text-sm font-bold text-[#131313] dark:text-[#F5F4F0]">
                    Direct Publish Note
                  </h3>
                  <p className="text-xs text-[#737373] dark:text-[#A19E95]">
                    Publishes immediately to the Notes Vault with approved status
                  </p>
                </div>

                {subjects.length === 0 ? (
                  <div className="rounded-xl border border-[#FDE6BD] bg-[#FFF7E8] p-3 text-xs text-[#734A00] dark:border-[#4A3B22] dark:bg-[#2B2316] dark:text-[#FFCD71]">
                    Add at least one subject in the <strong>Subjects</strong> tab before publishing a note.
                  </div>
                ) : (
                  <>
                    <div className="grid gap-3 sm:grid-cols-4">
                      <div className="sm:col-span-2">
                        <label className="mb-1 block text-xs font-semibold text-[#131313] dark:text-[#F5F4F0]">
                          Subject *
                        </label>
                        <select
                          required
                          value={pubSubjectId}
                          onChange={(e) => setPubSubjectId(e.target.value)}
                          className={inputClass}
                        >
                          {subjects.map((sub) => (
                            <option key={sub.id} value={sub.id}>
                              {sub.code} — {sub.name}
                            </option>
                          ))}
                        </select>
                      </div>

                      <div>
                        <label className="mb-1 block text-xs font-semibold text-[#131313] dark:text-[#F5F4F0]">
                          Module *
                        </label>
                        <select
                          required
                          value={pubModuleNo}
                          onChange={(e) => setPubModuleNo(e.target.value)}
                          className={`${inputClass} font-mono`}
                        >
                          {NOTE_MODULE_NUMBERS.map((num) => (
                            <option key={num} value={String(num)}>
                              Module {num}
                            </option>
                          ))}
                        </select>
                      </div>

                      <div>
                        <label className="mb-1 block text-xs font-semibold text-[#131313] dark:text-[#F5F4F0]">
                          Material Type *
                        </label>
                        <select
                          required
                          value={pubMaterialType}
                          onChange={(e) => setPubMaterialType(e.target.value)}
                          className={inputClass}
                        >
                          {NOTE_MATERIAL_TYPES.map((t) => (
                            <option key={t} value={t}>
                              {t}
                            </option>
                          ))}
                        </select>
                      </div>
                    </div>

                    <div className="grid gap-3 sm:grid-cols-2">
                      <div>
                        <label className="mb-1 block text-xs font-semibold text-[#131313] dark:text-[#F5F4F0]">
                          Title *
                        </label>
                        <input
                          type="text"
                          required
                          value={pubTitle}
                          onChange={(e) => setPubTitle(e.target.value)}
                          placeholder="e.g., Module 1 Complete Faculty Slides"
                          className={inputClass}
                        />
                      </div>

                      <div>
                        <div className="mb-1 flex items-center justify-between gap-2">
                          <label className="text-xs font-semibold text-[#131313] dark:text-[#F5F4F0]">
                            {pubMode === 'file' ? 'Upload File *' : 'Resource URL *'}
                          </label>
                          <div className="inline-flex rounded-lg border border-[#EFECE6] bg-white p-0.5 text-[10px] font-semibold dark:border-[#2C2A24] dark:bg-[#1C1B18]">
                            <button
                              type="button"
                              onClick={() => setPubMode('file')}
                              className={`rounded-md px-2 py-0.5 ${
                                pubMode === 'file'
                                  ? 'bg-[#FFF7E8] text-[#734A00] dark:bg-[#2B2316] dark:text-[#FFCD71]'
                                  : 'text-[#737373] dark:text-[#A19E95]'
                              }`}
                            >
                              File
                            </button>
                            <button
                              type="button"
                              onClick={() => setPubMode('link')}
                              className={`rounded-md px-2 py-0.5 ${
                                pubMode === 'link'
                                  ? 'bg-[#FFF7E8] text-[#734A00] dark:bg-[#2B2316] dark:text-[#FFCD71]'
                                  : 'text-[#737373] dark:text-[#A19E95]'
                              }`}
                            >
                              Link
                            </button>
                          </div>
                        </div>

                        {pubMode === 'file' ? (
                          <div>
                            <input
                              ref={pubFileInputRef}
                              type="file"
                              accept={NOTE_FILE_ACCEPT_ATTR}
                              onChange={(e) => handleSelectPubFile(e.target.files?.[0])}
                              className="hidden"
                            />
                            <button
                              type="button"
                              onClick={() => pubFileInputRef.current?.click()}
                              className="flex w-full items-center justify-between gap-2 rounded-xl border border-dashed border-[#E8E5DF] bg-white px-3 py-2 text-left text-xs text-[#131313] transition-colors hover:border-[#FFCD71] hover:bg-[#FFF7E8] dark:border-[#322F28] dark:bg-[#161512] dark:text-[#F5F4F0] dark:hover:border-[#F5A623] dark:hover:bg-[#2B2316]"
                            >
                              <span className="flex min-w-0 items-center gap-2">
                                <UploadCloud className="h-4 w-4 shrink-0 text-[#F5A623]" />
                                <span className="truncate font-medium">
                                  {pubFile
                                    ? pubFile.name
                                    : 'Choose PDF, PPT, DOC, image (max 50 MB)'}
                                </span>
                              </span>
                              {pubFile && (
                                <span className="shrink-0 font-mono text-[10px] text-[#734A00] dark:text-[#FFCD71]">
                                  {formatFileSize(pubFile.size)}
                                </span>
                              )}
                            </button>
                          </div>
                        ) : (
                          <div className="relative">
                            <Link2 className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#737373] dark:text-[#8A877F]" />
                            <input
                              type="url"
                              required={pubMode === 'link'}
                              value={pubResourceUrl}
                              onChange={(e) => setPubResourceUrl(e.target.value)}
                              placeholder="https://example.com/notes.pdf"
                              className={`${inputClass} pl-9`}
                            />
                          </div>
                        )}
                      </div>
                    </div>

                    <div className="flex justify-end">
                      <button
                        type="submit"
                        disabled={pubSubmitting}
                        className="inline-flex items-center gap-2 rounded-xl bg-[#131313] px-4 py-2 text-xs font-semibold text-white hover:bg-[#2A2A2A] disabled:opacity-60 dark:bg-[#FFCD71] dark:text-[#131313] dark:hover:bg-[#F5A623]"
                      >
                        {pubSubmitting ? (
                          <Loader2 className="h-3.5 w-3.5 animate-spin text-[#FFCD71] dark:text-[#131313]" />
                        ) : (
                          <Plus className="h-3.5 w-3.5 text-[#FFCD71] dark:text-[#131313]" />
                        )}
                        <span>Publish Directly</span>
                      </button>
                    </div>
                  </>
                )}
              </form>

              {/* Published / Approved Notes Management */}
              <div className="space-y-3">
                <h3 className="text-xs font-semibold uppercase tracking-wider text-[#737373] dark:text-[#A19E95]">
                  Published Notes ({approvedNotes.length})
                </h3>

                {studioLoading ? (
                  <div className="flex items-center gap-2 text-xs text-[#737373] dark:text-[#A19E95]">
                    <Loader2 className="h-4 w-4 animate-spin text-[#F5A623]" />
                    <span>Loading published notes...</span>
                  </div>
                ) : approvedNotes.length === 0 ? (
                  <p className="rounded-xl border border-dashed border-[#E8E5DF] p-6 text-center text-xs text-[#737373] dark:border-[#322F28] dark:text-[#A19E95]">
                    No approved notes published yet.
                  </p>
                ) : (
                  <div className="divide-y divide-[#EFECE6] rounded-2xl border border-[#EFECE6] bg-white dark:divide-[#2C2A24] dark:border-[#2C2A24] dark:bg-[#1C1B18]">
                    {approvedNotes.map((note) => {
                      const sub = note.subjects;
                      const typeStyle =
                        MATERIAL_TYPE_STYLES[note.material_type] ||
                        MATERIAL_TYPE_STYLES.Notes;

                      return (
                        <div key={note.id} className="p-4">
                          {editingNoteId === note.id ? (
                            <form onSubmit={handleSaveNoteEdit} className="space-y-2.5">
                              <div className="grid gap-2.5 sm:grid-cols-4">
                                <select
                                  required
                                  value={editNoteDraft.subject_id}
                                  onChange={(e) =>
                                    setEditNoteDraft((d) => ({
                                      ...d,
                                      subject_id: e.target.value,
                                    }))
                                  }
                                  className={`${inputClass} sm:col-span-2`}
                                >
                                  {subjects.map((s) => (
                                    <option key={s.id} value={s.id}>
                                      {s.code} — {s.name}
                                    </option>
                                  ))}
                                </select>
                                <select
                                  required
                                  value={editNoteDraft.module_no}
                                  onChange={(e) =>
                                    setEditNoteDraft((d) => ({
                                      ...d,
                                      module_no: e.target.value,
                                    }))
                                  }
                                  className={`${inputClass} font-mono`}
                                >
                                  {NOTE_MODULE_NUMBERS.map((num) => (
                                    <option key={num} value={String(num)}>
                                      Module {num}
                                    </option>
                                  ))}
                                </select>
                                <select
                                  required
                                  value={editNoteDraft.material_type}
                                  onChange={(e) =>
                                    setEditNoteDraft((d) => ({
                                      ...d,
                                      material_type: e.target.value,
                                    }))
                                  }
                                  className={inputClass}
                                >
                                  {NOTE_MATERIAL_TYPES.map((t) => (
                                    <option key={t} value={t}>
                                      {t}
                                    </option>
                                  ))}
                                </select>
                              </div>
                              <div className="grid gap-2.5 sm:grid-cols-2">
                                <input
                                  type="text"
                                  required
                                  value={editNoteDraft.title}
                                  onChange={(e) =>
                                    setEditNoteDraft((d) => ({
                                      ...d,
                                      title: e.target.value,
                                    }))
                                  }
                                  placeholder="Title"
                                  className={inputClass}
                                />
                                <input
                                  type="url"
                                  required
                                  value={editNoteDraft.resource_url}
                                  onChange={(e) =>
                                    setEditNoteDraft((d) => ({
                                      ...d,
                                      resource_url: e.target.value,
                                    }))
                                  }
                                  placeholder="Resource URL"
                                  className={inputClass}
                                />
                              </div>
                              <div className="flex justify-end gap-1.5">
                                <button
                                  type="button"
                                  onClick={() => setEditingNoteId(null)}
                                  className="rounded-lg border border-[#EFECE6] px-2.5 py-1.5 text-xs font-semibold text-[#737373] hover:bg-[#F6F6F3] dark:border-[#2C2A24] dark:text-[#A19E95] dark:hover:bg-[#25231F]"
                                >
                                  Cancel
                                </button>
                                <button
                                  type="submit"
                                  disabled={busyId === note.id}
                                  className="rounded-lg bg-[#131313] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#2A2A2A] disabled:opacity-50 dark:bg-[#FFCD71] dark:text-[#131313] dark:hover:bg-[#F5A623]"
                                >
                                  Save
                                </button>
                              </div>
                            </form>
                          ) : (
                            <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
                              <div className="min-w-0 space-y-1">
                                <div className="flex flex-wrap items-center gap-2">
                                  <span className="rounded bg-[#FFF7E8] px-1.5 py-0.5 font-mono text-[11px] font-bold text-[#734A00] dark:bg-[#2B2316] dark:text-[#FFCD71]">
                                    {sub?.code || 'SUB'}
                                  </span>
                                  <span className="rounded border border-[#EFECE6] bg-[#F6F6F3] px-1.5 py-0.5 font-mono text-[11px] text-[#737373] dark:border-[#2C2A24] dark:bg-[#25231F] dark:text-[#A19E95]">
                                    Mod {note.module_no}
                                  </span>
                                  <span
                                    className={`rounded border px-1.5 py-0.5 text-[11px] font-semibold ${typeStyle}`}
                                  >
                                    {note.material_type}
                                  </span>
                                </div>
                                <p className="text-sm font-bold text-[#131313] dark:text-[#F5F4F0]">
                                  {note.title}
                                </p>
                                <div className="flex flex-wrap items-center gap-3 text-xs text-[#737373] dark:text-[#A19E95]">
                                  <span>By {note.uploader_name || 'Admin/CR'}</span>
                                  {note.resource_url && (
                                    <button
                                      type="button"
                                      onClick={() =>
                                        onPreviewResource?.({
                                          title: note.title,
                                          subtitle: `${sub?.code || 'SUB'} · Mod ${note.module_no} · ${note.material_type}`,
                                          subjectCode: sub?.code || null,
                                          url: note.resource_url,
                                        })
                                      }
                                      className="inline-flex items-center gap-1 font-semibold text-[#734A00] hover:underline dark:text-[#FFCD71]"
                                    >
                                      <Eye className="h-3.5 w-3.5" />
                                      <span>View Note</span>
                                    </button>
                                  )}
                                </div>
                              </div>

                              <div className="flex shrink-0 items-center gap-1.5">
                                <button
                                  type="button"
                                  onClick={() => {
                                    setEditingNoteId(note.id);
                                    setEditNoteDraft({
                                      subject_id: note.subject_id || subjects[0]?.id || '',
                                      module_no: String(note.module_no || 1),
                                      material_type: note.material_type || 'Notes',
                                      title: note.title || '',
                                      resource_url: note.resource_url || '',
                                    });
                                  }}
                                  className="inline-flex items-center gap-1 rounded-lg border border-[#EFECE6] bg-[#FBFBF9] px-2.5 py-1.5 text-xs font-semibold text-[#131313] hover:bg-[#FFF7E8] dark:border-[#2C2A24] dark:bg-[#161512] dark:text-[#F5F4F0] dark:hover:bg-[#2B2316]"
                                >
                                  <Pencil className="h-3.5 w-3.5 text-[#F5A623]" />
                                  <span>Edit</span>
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handleDeletePublishedNote(note)}
                                  disabled={busyId === note.id}
                                  className="inline-flex items-center gap-1 rounded-lg border border-rose-200 bg-rose-50 px-2.5 py-1.5 text-xs font-semibold text-[#B01212] hover:bg-rose-100 disabled:opacity-50 dark:border-red-900/50 dark:bg-red-950/40 dark:text-[#F87171] dark:hover:bg-red-950/60"
                                >
                                  {busyId === note.id ? (
                                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                                  ) : (
                                    <Trash2 className="h-3.5 w-3.5" />
                                  )}
                                  <span>Delete</span>
                                </button>
                              </div>
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* TAB 5: WEEKLY TIMETABLE OVERRIDES */}
          {activeTab === 'timetable' && (
            <div className="space-y-8">
              <form
                onSubmit={handleAddTimetableOverride}
                className="space-y-4 rounded-2xl border border-[#EFECE6] bg-[#FBFBF9] p-4 dark:border-[#2C2A24] dark:bg-[#161512]"
              >
                <div>
                  <h3 className="text-sm font-bold text-[#131313] dark:text-[#F5F4F0]">
                    Authorize Weekly Timetable Change
                  </h3>
                  <p className="text-xs text-[#737373] dark:text-[#A19E95]">
                    Override, cancel, or add an extra class for a specific date without altering the base semester schedule
                  </p>
                </div>

                <div className="grid gap-3 sm:grid-cols-3">
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-[#131313] dark:text-[#F5F4F0]">
                      Date *
                    </label>
                    <input
                      type="date"
                      required
                      value={ttDate}
                      onChange={(e) => setTtDate(e.target.value)}
                      className={`${inputClass} font-mono`}
                    />
                  </div>

                  <div>
                    <label className="mb-1 block text-xs font-semibold text-[#131313] dark:text-[#F5F4F0]">
                      Action *
                    </label>
                    <select
                      value={ttAction}
                      onChange={(e) => setTtAction(e.target.value)}
                      className={inputClass}
                    >
                      <option value="modified">Modified (Swap / Update)</option>
                      <option value="cancelled">Cancelled</option>
                      <option value="extra_class">Extra Class</option>
                    </select>
                  </div>

                  <div>
                    <label className="mb-1 block text-xs font-semibold text-[#131313] dark:text-[#F5F4F0]">
                      Batch *
                    </label>
                    <select
                      value={ttBatch}
                      onChange={(e) => setTtBatch(e.target.value)}
                      className={`${inputClass} font-mono`}
                    >
                      {BATCH_OPTIONS.map((b) => (
                        <option key={b} value={b}>
                          {b === 'ALL' ? 'ALL (Full Class)' : `Batch ${b}`}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div className="grid gap-3 sm:grid-cols-2">
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-[#131313] dark:text-[#F5F4F0]">
                      Time Slot *
                    </label>
                    <select
                      value={ttSlotChoice}
                      onChange={(e) => setTtSlotChoice(e.target.value)}
                      className={`${inputClass} font-mono`}
                    >
                      {STANDARD_TIME_SLOTS.map((slot) => (
                        <option key={slot} value={slot}>
                          {slot}
                        </option>
                      ))}
                      <option value="__custom__">Custom time slot...</option>
                    </select>

                    {ttSlotChoice === '__custom__' && (
                      <input
                        type="text"
                        required
                        value={ttCustomSlot}
                        onChange={(e) => setTtCustomSlot(e.target.value)}
                        placeholder="e.g., 4:10 PM – 5:00 PM"
                        className={`${inputClass} mt-2 font-mono`}
                      />
                    )}
                  </div>

                  <div>
                    <label className="mb-1 block text-xs font-semibold text-[#131313] dark:text-[#F5F4F0]">
                      Subject Name {ttAction === 'cancelled' ? '(Optional)' : '*'}
                    </label>
                    <input
                      type="text"
                      required={ttAction !== 'cancelled'}
                      value={ttSubjectName}
                      onChange={(e) => setTtSubjectName(e.target.value)}
                      placeholder={
                        ttAction === 'cancelled'
                          ? 'Auto-detects slot or enter subject'
                          : 'e.g., Classical and Quantum Physics'
                      }
                      className={inputClass}
                    />
                  </div>
                </div>

                <div>
                  <label className="mb-1 block text-xs font-semibold text-[#131313] dark:text-[#F5F4F0]">
                    Reason / Note
                  </label>
                  <input
                    type="text"
                    value={ttNote}
                    onChange={(e) => setTtNote(e.target.value)}
                    placeholder="e.g., Swapped with Physics or Prof on leave"
                    className={inputClass}
                  />
                </div>

                <div className="flex justify-end">
                  <button
                    type="submit"
                    disabled={ttSubmitting}
                    className="inline-flex items-center gap-2 rounded-xl bg-[#131313] px-4 py-2 text-xs font-semibold text-white hover:bg-[#2A2A2A] disabled:opacity-60 dark:bg-[#FFCD71] dark:text-[#131313] dark:hover:bg-[#F5A623]"
                  >
                    {ttSubmitting ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin text-[#FFCD71]" />
                    ) : (
                      <Plus className="h-3.5 w-3.5 text-[#FFCD71]" />
                    )}
                    <span>Authorize Override</span>
                  </button>
                </div>
              </form>

              <div className="space-y-3">
                <h3 className="text-xs font-semibold uppercase tracking-wider text-[#737373] dark:text-[#A19E95]">
                  Active Overrides (Current &amp; Next Week · {weekOverrides.length})
                </h3>

                {studioLoading ? (
                  <div className="flex items-center gap-2 text-xs text-[#737373] dark:text-[#A19E95]">
                    <Loader2 className="h-4 w-4 animate-spin text-[#F5A623]" />
                    <span>Loading schedule overrides...</span>
                  </div>
                ) : weekOverrides.length === 0 ? (
                  <p className="rounded-xl border border-dashed border-[#E8E5DF] dark:border-[#322F28] p-6 text-center text-xs text-[#737373] dark:text-[#A19E95]">
                    No weekly overrides set. Default UVCE timetable is active.
                  </p>
                ) : (
                  <div className="divide-y divide-[#EFECE6] rounded-2xl border border-[#EFECE6] bg-white dark:divide-[#2C2A24] dark:border-[#2C2A24] dark:bg-[#1C1B18]">
                    {weekOverrides.map((ov) => {
                      const badgeStyle =
                        ov.action_type === 'cancelled'
                          ? 'bg-[#FEE2E2] text-[#B01212] border-rose-200 dark:bg-red-950/60 dark:text-red-300 dark:border-red-900/50'
                          : ov.action_type === 'modified'
                            ? 'bg-[#FFF7E8] text-[#734A00] border-[#FFCD71] dark:bg-amber-950/60 dark:text-amber-300 dark:border-amber-800/50'
                            : 'bg-[#DCFCE7] text-[#15803D] border-emerald-200 dark:bg-emerald-950/60 dark:text-emerald-300 dark:border-emerald-800/50';

                      return (
                        <div
                          key={ov.id}
                          className="flex flex-col justify-between gap-3 p-4 sm:flex-row sm:items-center"
                        >
                          <div className="min-w-0 space-y-1">
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="font-mono text-xs font-bold text-[#131313] dark:text-[#F5F4F0]">
                                {formatDateShort(ov.override_date)}
                              </span>
                              <span className="font-mono text-xs text-[#737373] dark:text-[#A19E95]">
                                {ov.slot_time}
                              </span>
                              <span
                                className={`rounded border px-1.5 py-0.5 font-mono text-[10px] font-bold uppercase ${badgeStyle}`}
                              >
                                {ov.action_type}
                              </span>
                              <span className="rounded border border-[#EFECE6] bg-[#F6F6F3] px-1.5 py-0.5 font-mono text-[10px] text-[#737373] dark:border-[#2C2A24] dark:bg-[#25231F] dark:text-[#A19E95]">
                                {ov.batch}
                              </span>
                            </div>

                            <p className="text-sm font-semibold text-[#131313] dark:text-[#F5F4F0]">
                              {ov.subject_name}
                            </p>

                            {ov.note && (
                              <p className="text-xs text-[#737373] dark:text-[#A19E95]">
                                Note: {ov.note}
                              </p>
                            )}
                          </div>

                          <button
                            type="button"
                            onClick={() => handleRevertTimetableOverride(ov)}
                            disabled={busyId === ov.id}
                            className="inline-flex shrink-0 items-center gap-1.5 rounded-xl border border-rose-200 bg-rose-50 px-3 py-1.5 text-xs font-semibold text-[#B01212] hover:bg-rose-100 dark:border-red-900/50 dark:bg-red-950/40 dark:text-[#F87171] dark:hover:bg-red-950/60 disabled:opacity-50"
                          >
                            {busyId === ov.id ? (
                              <Loader2 className="h-3.5 w-3.5 animate-spin" />
                            ) : (
                              <RotateCcw className="h-3.5 w-3.5" />
                            )}
                            <span>Revert / Delete</span>
                          </button>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
