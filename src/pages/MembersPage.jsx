import { useEffect, useMemo, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  CloudUpload,
  Loader2,
  MessageCircle,
  Pencil,
  Phone,
  Plus,
  Search,
  Trash2,
  User,
  X,
} from 'lucide-react';
import { postAction } from '../api/client';
import AIAssistant from '../components/AIAssistant';
import DeleteConfirmModal from '../components/DeleteConfirmModal';
import Layout from '../components/Layout';
import ScheduleGrid from '../components/ScheduleGrid';
import { SpotlightCard, useCardStagger } from '../components/motion/ReactBits';
import { useArchive } from '../context/ArchiveContext';
import { useToast } from '../context/ToastContext';
import { logoutAdminSession, useArchiveGuard } from '../utils/auth';
import { parseBusySlots } from '../utils/schedule';
import { cleanDirectImageUrl, getDirectWhatsAppUrl } from '../utils/security';

const INITIAL_MEMBER_FORM = {
  name: '',
  studentId: '',
  phone: '',
  major: '',
  photoUrl: '',
  notes: '',
  status: 'نشط',
  schedule: [],
};

const STATUS_BADGE = {
  نشط: 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/20',
  'غير نشط': 'bg-slate-500/10 text-slate-500 border-slate-500/20',
  متخرج: 'bg-blue-500/10 text-blue-600 dark:text-blue-400 border-blue-500/20',
};

function readFileAsBase64(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const res = String(reader.result || '');
      resolve(res.includes(',') ? res.split(',')[1] : res);
    };
    reader.onerror = () => reject(new Error('READ_FAILED'));
    reader.readAsDataURL(file);
  });
}

export default function MembersPage() {
  const { isAuthenticated, adminName, token, handleUnauthorized } = useArchiveGuard();
  const { members, loading, loaded, loadArchiveData, clearArchiveData } = useArchive();
  const { showToast } = useToast();
  const [searchParams] = useSearchParams();
  const scopeRef = useRef(null);
  const fileInputRef = useRef(null);

  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState(() =>
    searchParams.get('filter') === 'active' ? 'نشط' : 'الكل'
  );
  const [selectedMember, setSelectedMember] = useState(null);
  const [formModal, setFormModal] = useState(null); // { mode: 'add'|'edit', id?, form }
  const [saving, setSaving] = useState(false);
  const [uploadingPhoto, setUploadingPhoto] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState(null);

  useEffect(() => {
    if (isAuthenticated && token && !loaded) {
      loadArchiveData(token, handleUnauthorized);
    }
  }, [isAuthenticated, token, loaded, loadArchiveData, handleUnauthorized]);

  const filteredMembers = useMemo(() => {
    const q = searchQuery.toLowerCase().trim();
    return members.filter((m) => {
      const status = String(m['الحالة'] || 'نشط').trim();
      const matchStatus = statusFilter === 'الكل' || status === statusFilter;
      const text = `${m['الاسم الكامل'] || ''} ${m['رقم الملف'] || ''} ${m['الاختصاص والسنة'] || ''} ${m['المواهب والملاحظات'] || ''} ${m['رقم الهاتف'] || ''}`.toLowerCase();
      return matchStatus && (!q || text.includes(q));
    });
  }, [members, statusFilter, searchQuery]);

  useCardStagger(scopeRef, '.js-member-card', [isAuthenticated, loading, statusFilter]);

  if (!isAuthenticated) return null;

  async function handleLogout() {
    await logoutAdminSession();
    clearArchiveData();
    handleUnauthorized('تم تسجيل الخروج بنجاح.');
  }

  function openAdd() {
    setFormModal({ mode: 'add', form: { ...INITIAL_MEMBER_FORM, schedule: [] } });
  }

  function openEdit(member) {
    setSelectedMember(null);
    setFormModal({
      mode: 'edit',
      id: member['المعرف'],
      form: {
        name: member['الاسم الكامل'] || '',
        studentId: String(member['رقم الملف'] || ''),
        phone: String(member['رقم الهاتف'] || ''),
        major: member['الاختصاص والسنة'] || '',
        photoUrl: cleanDirectImageUrl(member['الصورة'] || ''),
        notes: member['المواهب والملاحظات'] || '',
        status: member['الحالة'] || 'نشط',
        schedule: Array.from(parseBusySlots(member['جدول الانشغال'])),
      },
    });
  }

  async function handlePhotoUpload(e) {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (!/^image\/(jpeg|png|webp|gif)$/.test(file.type)) {
      showToast('يُسمح فقط بصور JPG أو PNG أو WebP أو GIF.', 'error');
      return;
    }
    if (file.size > 8 * 1024 * 1024) {
      showToast('حجم الصورة يتجاوز 8MB.', 'error');
      return;
    }

    setUploadingPhoto(true);
    try {
      const imageBase64 = await readFileAsBase64(file);
      const res = await postAction({
        action: 'upload_image',
        adminToken: token,
        filename: file.name,
        imageBase64,
      });
      if (res?.status === 'unauthorized') {
        handleUnauthorized();
        return;
      }
      const safeUrl = cleanDirectImageUrl(res?.url);
      if (res?.status === 'success' && safeUrl) {
        setFormModal((p) => (p ? { ...p, form: { ...p.form, photoUrl: safeUrl } } : p));
        showToast('تم رفع الصورة بنجاح.', 'success');
      } else {
        showToast(res?.message || 'فشل رفع الصورة.', 'error');
      }
    } catch {
      showToast('تعذر رفع الصورة.', 'error');
    } finally {
      setUploadingPhoto(false);
    }
  }

  async function handleFormSubmit(e) {
    e.preventDefault();
    if (!formModal) return;
    setSaving(true);
    try {
      const isEdit = formModal.mode === 'edit';
      const res = await postAction({
        action: isEdit ? 'edit_member' : 'add_member',
        adminToken: token,
        ...(isEdit ? { id: formModal.id } : {}),
        ...formModal.form,
      });
      if (res?.status === 'unauthorized') {
        handleUnauthorized();
        return;
      }
      if (res?.status === 'success') {
        showToast(isEdit ? 'تم تحديث بيانات العضو.' : 'تمت إضافة العضو بنجاح.', 'success');
        setFormModal(null);
        await loadArchiveData(token, handleUnauthorized);
      } else {
        showToast(res?.message || 'تعذر حفظ العضو.', 'error');
      }
    } catch {
      showToast('تعذر الاتصال بالخادم.', 'error');
    } finally {
      setSaving(false);
    }
  }

  async function handleConfirmDelete() {
    if (!deleteTarget) return;
    const id = deleteTarget.id;
    setDeleteTarget(null);
    setSelectedMember(null);
    try {
      const res = await postAction({ action: 'delete_member', adminToken: token, id });
      if (res?.status === 'unauthorized') {
        handleUnauthorized();
        return;
      }
      if (res?.status === 'success') {
        showToast('تم حذف العضو نهائياً.', 'success');
        await loadArchiveData(token, handleUnauthorized);
      }
    } catch {
      showToast('تعذر الحذف.', 'error');
    }
  }

  return (
    <Layout isAuthenticated={isAuthenticated} adminName={adminName} onLogout={handleLogout}>
      <div ref={scopeRef} className="space-y-6">
        {/* Header */}
        <div className="p-6 sm:p-7 rounded-3xl border border-amber-900/10 dark:border-[#152033] bg-white/85 dark:bg-[#0a0f1d]/90 backdrop-blur-md shadow-sm space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <span className="text-xs font-bold text-gold-500">سجل الكادر والطلاب</span>
              <h1 className="text-xl sm:text-2xl font-black text-slate-900 dark:text-white mt-0.5">
                الأعضاء ({members.length})
              </h1>
            </div>

            <button
              type="button"
              onClick={openAdd}
              className="self-start sm:self-auto px-5 py-2.5 rounded-full bg-clubNavy-light dark:bg-gold-500 text-white dark:text-slate-950 text-xs font-bold flex items-center gap-2 shadow-md hover:opacity-95 transition cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>إضافة عضو</span>
            </button>
          </div>

          <div className="flex flex-col sm:flex-row gap-3 justify-between items-center pt-3 border-t border-slate-100 dark:border-slate-800">
            <div className="relative w-full sm:w-80">
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="بحث بالاسم، الاختصاص، الموهبة، أو الهاتف..."
                className="w-full text-xs p-3 pr-9 rounded-full border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-slate-900 dark:text-white focus:outline-none focus:border-gold-500"
              />
              <Search className="w-4 h-4 text-slate-400 absolute top-3 right-3 pointer-events-none" />
            </div>

            <div className="flex items-center gap-1.5 overflow-x-auto w-full sm:w-auto pb-1 sm:pb-0">
              {['الكل', 'نشط', 'غير نشط', 'متخرج'].map((st) => (
                <button
                  key={st}
                  type="button"
                  onClick={() => setStatusFilter(st)}
                  className={`px-3.5 py-1.5 rounded-full text-xs font-bold transition shrink-0 cursor-pointer ${
                    statusFilter === st
                      ? 'bg-gold-500 text-white shadow-sm'
                      : 'bg-slate-100 dark:bg-[#131e3a] text-slate-600 dark:text-slate-300'
                  }`}
                >
                  {st}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Members Grid */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-5">
          {loading && !loaded ? (
            [0, 1, 2].map((i) => (
              <div key={i} className="h-44 rounded-3xl skeleton-shimmer border border-slate-200 dark:border-slate-800" />
            ))
          ) : filteredMembers.length === 0 ? (
            <div className="col-span-full py-14 text-center text-xs text-slate-400">
              لا يوجد أعضاء مطابقون.
            </div>
          ) : (
            filteredMembers.map((m) => {
              const id = m['المعرف'];
              const name = m['الاسم الكامل'] || 'عضو';
              const major = m['الاختصاص والسنة'] || '';
              const notes = m['المواهب والملاحظات'] || '';
              const photo = cleanDirectImageUrl(m['الصورة'] || '');
              const status = m['الحالة'] || 'نشط';
              const waUrl = getDirectWhatsAppUrl(m['رقم الهاتف']);

              return (
                <SpotlightCard key={id || name} className="js-member-card rounded-3xl h-full">
                  <div
                    onClick={() => setSelectedMember(m)}
                    className="service-card h-full p-5 rounded-3xl flex flex-col justify-between gap-4 cursor-pointer"
                  >
                    <div className="flex items-start gap-3.5">
                      {photo ? (
                        <img
                          src={photo}
                          alt={name}
                          referrerPolicy="no-referrer"
                          className="w-12 h-12 rounded-2xl object-cover border border-slate-200 dark:border-slate-700 shrink-0"
                        />
                      ) : (
                        <div className="w-12 h-12 rounded-2xl bg-gold-500/10 border border-gold-500/20 text-gold-500 flex items-center justify-center shrink-0">
                          <User className="w-6 h-6" />
                        </div>
                      )}
                      <div className="min-w-0 flex-1 space-y-1">
                        <div className="flex items-center justify-between gap-2">
                          <h3 className="font-bold text-sm text-slate-900 dark:text-white truncate">
                            {name}
                          </h3>
                          <span
                            className={`px-2 py-0.5 rounded-full text-[10px] font-bold border shrink-0 ${
                              STATUS_BADGE[status] || STATUS_BADGE['نشط']
                            }`}
                          >
                            {status}
                          </span>
                        </div>
                        {major && <p className="text-[11px] text-gold-600 dark:text-gold-400 font-semibold truncate">{major}</p>}
                        {notes && (
                          <p className="text-xs text-slate-500 dark:text-slate-400 line-clamp-2 leading-relaxed">
                            {notes}
                          </p>
                        )}
                      </div>
                    </div>

                    <div
                      onClick={(e) => e.stopPropagation()}
                      className="pt-3 border-t border-slate-100 dark:border-slate-800/80 flex items-center justify-between gap-2"
                    >
                      {waUrl ? (
                        <a
                          href={waUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="px-3 py-1.5 rounded-full bg-emerald-500/10 hover:bg-emerald-600 text-emerald-600 dark:text-emerald-400 hover:text-white text-xs font-bold flex items-center gap-1.5 transition"
                        >
                          <MessageCircle className="w-3.5 h-3.5" />
                          <span>واتساب</span>
                        </a>
                      ) : (
                        <span className="text-[11px] text-slate-400">اضغط للتفاصيل</span>
                      )}

                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => openEdit(m)}
                          className="p-2 rounded-full bg-slate-100 dark:bg-slate-800 hover:text-gold-500 text-slate-600 dark:text-slate-300 transition cursor-pointer"
                          title="تعديل"
                        >
                          <Pencil className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setDeleteTarget({ id, name })}
                          className="p-2 rounded-full bg-rose-500/10 hover:bg-rose-600 text-rose-500 hover:text-white transition cursor-pointer"
                          title="حذف"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  </div>
                </SpotlightCard>
              );
            })
          )}
        </div>
      </div>

      {/* Member Full Profile Modal */}
      {selectedMember && (
        <div
          role="dialog"
          aria-modal="true"
          onClick={(e) => {
            if (e.target === e.currentTarget) setSelectedMember(null);
          }}
          className="fixed inset-0 z-50 bg-black/65 backdrop-blur-sm flex items-center justify-center p-4"
        >
          <div className="w-full max-w-2xl rounded-3xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0c1427] p-6 sm:p-7 shadow-2xl space-y-5 max-h-[90vh] overflow-y-auto custom-scrollbar">
            <div className="flex items-start justify-between gap-3 pb-4 border-b border-slate-100 dark:border-slate-800">
              <div className="flex items-center gap-3.5">
                {cleanDirectImageUrl(selectedMember['الصورة']) ? (
                  <img
                    src={cleanDirectImageUrl(selectedMember['الصورة'])}
                    alt={selectedMember['الاسم الكامل']}
                    referrerPolicy="no-referrer"
                    className="w-16 h-16 rounded-2xl object-cover border border-slate-200 dark:border-slate-700"
                  />
                ) : (
                  <div className="w-16 h-16 rounded-2xl bg-gold-500/10 text-gold-500 flex items-center justify-center">
                    <User className="w-8 h-8" />
                  </div>
                )}
                <div>
                  <h3 className="font-black text-base sm:text-lg text-slate-900 dark:text-white">
                    {selectedMember['الاسم الكامل']}
                  </h3>
                  <p className="text-xs text-gold-500 font-semibold">
                    {selectedMember['الاختصاص والسنة'] || 'بدون اختصاص'}
                    {selectedMember['رقم الملف'] ? ` • ID: ${selectedMember['رقم الملف']}` : ''}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setSelectedMember(null)}
                className="p-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-500 hover:text-rose-500 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {selectedMember['المواهب والملاحظات'] && (
              <div className="p-4 rounded-2xl bg-slate-50 dark:bg-[#111b33] border border-slate-200/70 dark:border-slate-800 text-xs space-y-1">
                <span className="font-bold text-gold-500">المواهب والملاحظات:</span>
                <p className="text-slate-700 dark:text-slate-200 leading-relaxed whitespace-pre-wrap">
                  {selectedMember['المواهب والملاحظات']}
                </p>
              </div>
            )}

            <ScheduleGrid
              value={Array.from(parseBusySlots(selectedMember['جدول الانشغال']))}
              readOnly
            />

            <div className="pt-3 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between flex-wrap gap-2">
              <div className="flex items-center gap-2">
                {getDirectWhatsAppUrl(selectedMember['رقم الهاتف']) && (
                  <a
                    href={getDirectWhatsAppUrl(selectedMember['رقم الهاتف'])}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="px-4 py-2 rounded-full bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold flex items-center gap-1.5"
                  >
                    <MessageCircle className="w-3.5 h-3.5" />
                    <span>مراسلة واتساب</span>
                  </a>
                )}
                {selectedMember['رقم الهاتف'] && (
                  <span dir="ltr" className="text-xs font-mono text-slate-500 flex items-center gap-1">
                    <Phone className="w-3.5 h-3.5" />
                    {selectedMember['رقم الهاتف']}
                  </span>
                )}
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => openEdit(selectedMember)}
                  className="px-4 py-2 rounded-full bg-gold-500 text-slate-950 text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                >
                  <Pencil className="w-3.5 h-3.5" />
                  <span>تعديل العضو</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Add / Edit Member Modal */}
      {formModal && (
        <div
          role="dialog"
          aria-modal="true"
          onClick={(e) => {
            if (e.target === e.currentTarget) setFormModal(null);
          }}
          className="fixed inset-0 z-50 bg-black/65 backdrop-blur-sm flex items-center justify-center p-4"
        >
          <div className="w-full max-w-2xl rounded-3xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0c1427] p-6 sm:p-7 shadow-2xl space-y-5 max-h-[90vh] overflow-y-auto custom-scrollbar">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800">
              <h3 className="font-bold text-sm text-slate-900 dark:text-white">
                {formModal.mode === 'edit' ? 'تعديل بيانات العضو' : 'إضافة عضو جديد للأرشيف'}
              </h3>
              <button
                type="button"
                onClick={() => setFormModal(null)}
                className="p-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-500 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleFormSubmit} className="space-y-4 text-xs">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold mb-1">الاسم الكامل *</label>
                  <input
                    type="text"
                    required
                    value={formModal.form.name}
                    onChange={(e) =>
                      setFormModal((p) => ({ ...p, form: { ...p.form, name: e.target.value } }))
                    }
                    className="w-full p-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900"
                  />
                </div>
                <div>
                  <label className="block font-bold mb-1">رقم الهاتف للتواصل *</label>
                  <input
                    type="tel"
                    required
                    dir="ltr"
                    value={formModal.form.phone}
                    onChange={(e) =>
                      setFormModal((p) => ({ ...p, form: { ...p.form, phone: e.target.value } }))
                    }
                    placeholder="71336458"
                    className="w-full p-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 font-mono text-left"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block font-bold mb-1">رقم الملف الجامعي</label>
                  <input
                    type="text"
                    dir="ltr"
                    value={formModal.form.studentId}
                    onChange={(e) =>
                      setFormModal((p) => ({ ...p, form: { ...p.form, studentId: e.target.value } }))
                    }
                    className="w-full p-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 font-mono text-left"
                  />
                </div>
                <div>
                  <label className="block font-bold mb-1">الاختصاص والسنة</label>
                  <input
                    type="text"
                    value={formModal.form.major}
                    onChange={(e) =>
                      setFormModal((p) => ({ ...p, form: { ...p.form, major: e.target.value } }))
                    }
                    placeholder="هندسة كومبيوتر - سنة ثالثة"
                    className="w-full p-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900"
                  />
                </div>
                <div>
                  <label className="block font-bold mb-1">الحالة</label>
                  <select
                    value={formModal.form.status}
                    onChange={(e) =>
                      setFormModal((p) => ({ ...p, form: { ...p.form, status: e.target.value } }))
                    }
                    className="w-full p-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900"
                  >
                    {['نشط', 'غير نشط', 'متخرج'].map((s) => (
                      <option key={s} value={s}>
                        {s}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="block font-bold mb-1">صورة العضو (اختياري)</label>
                <div className="flex gap-2 items-center">
                  <input
                    type="url"
                    dir="ltr"
                    value={formModal.form.photoUrl}
                    onChange={(e) =>
                      setFormModal((p) => ({ ...p, form: { ...p.form, photoUrl: e.target.value } }))
                    }
                    placeholder="https://..."
                    className="flex-1 p-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 font-mono text-left"
                  />
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="image/jpeg,image/png,image/webp,image/gif"
                    className="hidden"
                    onChange={handlePhotoUpload}
                  />
                  <button
                    type="button"
                    disabled={uploadingPhoto}
                    onClick={() => fileInputRef.current?.click()}
                    className="px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-100 dark:bg-slate-800 hover:border-gold-500 font-bold flex items-center gap-1.5 shrink-0 cursor-pointer"
                  >
                    {uploadingPhoto ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <CloudUpload className="w-3.5 h-3.5 text-gold-500" />
                    )}
                    <span>رفع صورة</span>
                  </button>
                </div>
              </div>

              <div>
                <label className="block font-bold mb-1">المواهب والهوايات والملاحظات</label>
                <textarea
                  rows={2}
                  value={formModal.form.notes}
                  onChange={(e) =>
                    setFormModal((p) => ({ ...p, form: { ...p.form, notes: e.target.value } }))
                  }
                  placeholder="مثال: تصميم غرافيك، تصوير، تنظيم فعاليات..."
                  className="w-full p-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900"
                />
              </div>

              <ScheduleGrid
                value={formModal.form.schedule}
                onChange={(nextSchedule) =>
                  setFormModal((p) => ({ ...p, form: { ...p.form, schedule: nextSchedule } }))
                }
              />

              <div className="pt-3 border-t border-slate-100 dark:border-slate-800 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setFormModal(null)}
                  className="px-4 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 font-bold cursor-pointer"
                >
                  إلغاء
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="px-6 py-2 rounded-xl bg-gold-500 text-slate-950 font-bold cursor-pointer disabled:opacity-60"
                >
                  {saving ? 'جاري الحفظ...' : 'حفظ البيانات'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <DeleteConfirmModal
        isOpen={Boolean(deleteTarget)}
        message={deleteTarget ? `هل أنت متأكد من حذف العضو "${deleteTarget.name}" نهائياً؟` : ''}
        onCancel={() => setDeleteTarget(null)}
        onConfirm={handleConfirmDelete}
      />

      <AIAssistant token={token} onUnauthorized={handleUnauthorized} />
    </Layout>
  );
}
