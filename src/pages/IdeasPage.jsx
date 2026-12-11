import { useEffect, useMemo, useRef, useState } from 'react';
import { Lightbulb, Pencil, Plus, Search, Trash2, X } from 'lucide-react';
import { postAction } from '../api/client';
import AIAssistant from '../components/AIAssistant';
import DeleteConfirmModal from '../components/DeleteConfirmModal';
import Layout from '../components/Layout';
import { SpotlightCard, useCardStagger } from '../components/motion/ReactBits';
import { useArchive } from '../context/ArchiveContext';
import { useToast } from '../context/ToastContext';
import { logoutAdminSession, useArchiveGuard } from '../utils/auth';

const INITIAL_IDEA_FORM = {
  title: '',
  domain: 'أكاديمي',
  details: '',
  delayReason: '',
  status: 'فكرة خام',
  priority: 'متوسطة',
};

const IDEA_STATUS_BADGE = {
  'فكرة خام': 'bg-slate-500/10 text-slate-500 border-slate-500/20',
  'جاهزة للتنفيذ': 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/20',
  مؤجلة: 'bg-amber-500/10 text-amber-600 dark:text-amber-400 border-amber-500/20',
  'تم تنفيذها': 'bg-blue-500/10 text-blue-600 dark:text-blue-400 border-blue-500/20',
};

const PRIORITY_BADGE = {
  عالية: 'bg-rose-500/10 text-rose-500',
  متوسطة: 'bg-gold-500/10 text-gold-600 dark:text-gold-400',
  منخفضة: 'bg-slate-500/10 text-slate-400',
};

export default function IdeasPage() {
  const { isAuthenticated, adminName, token, handleUnauthorized } = useArchiveGuard();
  const { ideas, loading, loaded, loadArchiveData, clearArchiveData } = useArchive();
  const { showToast } = useToast();
  const scopeRef = useRef(null);

  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('الكل');
  const [formModal, setFormModal] = useState(null);
  const [saving, setSaving] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState(null);

  useEffect(() => {
    if (isAuthenticated && token && !loaded) {
      loadArchiveData(token, handleUnauthorized);
    }
  }, [isAuthenticated, token, loaded, loadArchiveData, handleUnauthorized]);

  const filteredIdeas = useMemo(() => {
    const q = searchQuery.toLowerCase().trim();
    return ideas.filter((item) => {
      const status = String(item['الحالة'] || 'فكرة خام').trim();
      const matchStatus = statusFilter === 'الكل' || status === statusFilter;
      const text = `${item['عنوان الفكرة'] || ''} ${item['المجال'] || ''} ${item['التفاصيل'] || ''} ${item['سبب التأجيل'] || ''}`.toLowerCase();
      return matchStatus && (!q || text.includes(q));
    });
  }, [ideas, statusFilter, searchQuery]);

  useCardStagger(scopeRef, '.js-idea-card', [isAuthenticated, loading, statusFilter]);

  if (!isAuthenticated) return null;

  async function handleLogout() {
    await logoutAdminSession();
    clearArchiveData();
    handleUnauthorized('تم تسجيل الخروج بنجاح.');
  }

  async function handleFormSubmit(e) {
    e.preventDefault();
    if (!formModal) return;
    setSaving(true);
    try {
      const isEdit = formModal.mode === 'edit';
      const res = await postAction({
        action: isEdit ? 'edit_idea' : 'add_idea',
        adminToken: token,
        ...(isEdit ? { id: formModal.id } : {}),
        ...formModal.form,
      });
      if (res?.status === 'unauthorized') {
        handleUnauthorized();
        return;
      }
      if (res?.status === 'success') {
        showToast(isEdit ? 'تم تحديث الفكرة.' : 'تمت إضافة الفكرة لبنك المشاريع.', 'success');
        setFormModal(null);
        await loadArchiveData(token, handleUnauthorized);
      } else {
        showToast(res?.message || 'تعذر الحفظ.', 'error');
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
    try {
      const res = await postAction({ action: 'delete_idea', adminToken: token, id });
      if (res?.status === 'unauthorized') {
        handleUnauthorized();
        return;
      }
      if (res?.status === 'success') {
        showToast('تم حذف الفكرة.', 'success');
        await loadArchiveData(token, handleUnauthorized);
      }
    } catch {
      showToast('تعذر الحذف.', 'error');
    }
  }

  return (
    <Layout isAuthenticated={isAuthenticated} adminName={adminName} onLogout={handleLogout}>
      <div ref={scopeRef} className="space-y-6">
        <div className="p-6 sm:p-7 rounded-3xl border border-amber-900/10 dark:border-[#152033] bg-white/85 dark:bg-[#0a0f1d]/90 backdrop-blur-md shadow-sm space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <span className="text-xs font-bold text-gold-500">أرشيف المشاريع غير المنفذة والمبادرات</span>
              <h1 className="text-xl sm:text-2xl font-black text-slate-900 dark:text-white mt-0.5">
                الأفكار والمشاريع ({ideas.length})
              </h1>
            </div>

            <button
              type="button"
              onClick={() => setFormModal({ mode: 'add', form: INITIAL_IDEA_FORM })}
              className="self-start sm:self-auto px-5 py-2.5 rounded-full bg-clubNavy-light dark:bg-gold-500 text-white dark:text-slate-950 text-xs font-bold flex items-center gap-2 shadow-md hover:opacity-95 transition cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>إضافة فكرة / مشروع</span>
            </button>
          </div>

          <div className="flex flex-col sm:flex-row gap-3 justify-between items-center pt-3 border-t border-slate-100 dark:border-slate-800">
            <div className="relative w-full sm:w-80">
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="بحث بعنوان الفكرة، المجال، أو التفاصيل..."
                className="w-full text-xs p-3 pr-9 rounded-full border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-slate-900 dark:text-white focus:outline-none focus:border-gold-500"
              />
              <Search className="w-4 h-4 text-slate-400 absolute top-3 right-3 pointer-events-none" />
            </div>

            <div className="flex items-center gap-1.5 overflow-x-auto w-full sm:w-auto pb-1 sm:pb-0">
              {['الكل', 'فكرة خام', 'جاهزة للتنفيذ', 'مؤجلة', 'تم تنفيذها'].map((st) => (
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

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 sm:gap-5">
          {loading && !loaded ? (
            [0, 1].map((i) => (
              <div key={i} className="h-44 rounded-3xl skeleton-shimmer border border-slate-200 dark:border-slate-800" />
            ))
          ) : filteredIdeas.length === 0 ? (
            <div className="col-span-full py-14 text-center text-xs text-slate-400">
              لا توجد أفكار مسجلة مطابقة.
            </div>
          ) : (
            filteredIdeas.map((item) => {
              const id = item['المعرف'];
              const title = item['عنوان الفكرة'] || 'فكرة';
              const domain = item['المجال'] || 'عام';
              const details = item['التفاصيل'] || '';
              const delayReason = item['سبب التأجيل'] || '';
              const status = item['الحالة'] || 'فكرة خام';
              const priority = item['الأولوية'] || 'متوسطة';

              return (
                <SpotlightCard key={id || title} className="js-idea-card rounded-3xl h-full">
                  <div className="service-card h-full p-5 sm:p-6 rounded-3xl flex flex-col justify-between gap-4">
                    <div className="space-y-3">
                      <div className="flex items-center justify-between gap-2 flex-wrap">
                        <div className="flex items-center gap-1.5">
                          <span
                            className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold border ${
                              IDEA_STATUS_BADGE[status] || IDEA_STATUS_BADGE['فكرة خام']
                            }`}
                          >
                            {status}
                          </span>
                          <span
                            className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold ${
                              PRIORITY_BADGE[priority] || PRIORITY_BADGE['متوسطة']
                            }`}
                          >
                            أولوية {priority}
                          </span>
                        </div>
                        <span className="text-[11px] font-semibold text-gold-600 dark:text-gold-400 flex items-center gap-1">
                          <Lightbulb className="w-3.5 h-3.5" />
                          <span>{domain}</span>
                        </span>
                      </div>

                      <h3 className="font-bold text-sm sm:text-base text-slate-900 dark:text-white">
                        {title}
                      </h3>

                      {details && (
                        <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed whitespace-pre-wrap">
                          {details}
                        </p>
                      )}

                      {delayReason && (
                        <div className="p-3 rounded-xl bg-amber-500/10 border border-amber-500/20 text-[11px] text-amber-700 dark:text-amber-300">
                          <strong>سبب عدم التنفيذ سابقاً:</strong> {delayReason}
                        </div>
                      )}
                    </div>

                    <div className="pt-3 border-t border-slate-100 dark:border-slate-800/80 flex items-center justify-end gap-1.5">
                      <button
                        type="button"
                        onClick={() =>
                          setFormModal({
                            mode: 'edit',
                            id,
                            form: { title, domain, details, delayReason, status, priority },
                          })
                        }
                        className="px-3 py-1.5 rounded-full bg-slate-100 dark:bg-slate-800 hover:text-gold-500 text-xs font-bold flex items-center gap-1 cursor-pointer"
                      >
                        <Pencil className="w-3.5 h-3.5" />
                        <span>تعديل</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setDeleteTarget({ id, title })}
                        className="p-2 rounded-full bg-rose-500/10 hover:bg-rose-600 text-rose-500 hover:text-white transition cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                </SpotlightCard>
              );
            })
          )}
        </div>
      </div>

      {formModal && (
        <div
          role="dialog"
          aria-modal="true"
          onClick={(e) => {
            if (e.target === e.currentTarget) setFormModal(null);
          }}
          className="fixed inset-0 z-50 bg-black/65 backdrop-blur-sm flex items-center justify-center p-4"
        >
          <div className="w-full max-w-lg rounded-3xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0c1427] p-6 shadow-2xl space-y-4 max-h-[90vh] overflow-y-auto custom-scrollbar">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800">
              <h3 className="font-bold text-sm text-slate-900 dark:text-white">
                {formModal.mode === 'edit' ? 'تعديل الفكرة' : 'إضافة فكرة أو مشروع قديم'}
              </h3>
              <button
                type="button"
                onClick={() => setFormModal(null)}
                className="p-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-500 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleFormSubmit} className="space-y-3 text-xs">
              <div>
                <label className="block font-bold mb-1">عنوان الفكرة أو المشروع *</label>
                <input
                  type="text"
                  required
                  value={formModal.form.title}
                  onChange={(e) =>
                    setFormModal((p) => ({ ...p, form: { ...p.form, title: e.target.value } }))
                  }
                  className="w-full p-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900"
                />
              </div>

              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="block font-bold mb-1">المجال</label>
                  <input
                    type="text"
                    value={formModal.form.domain}
                    onChange={(e) =>
                      setFormModal((p) => ({ ...p, form: { ...p.form, domain: e.target.value } }))
                    }
                    placeholder="تطوعي / تقني / ثقافي"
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
                    {['فكرة خام', 'جاهزة للتنفيذ', 'مؤجلة', 'تم تنفيذها'].map((s) => (
                      <option key={s} value={s}>
                        {s}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block font-bold mb-1">الأولوية</label>
                  <select
                    value={formModal.form.priority}
                    onChange={(e) =>
                      setFormModal((p) => ({ ...p, form: { ...p.form, priority: e.target.value } }))
                    }
                    className="w-full p-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900"
                  >
                    {['عالية', 'متوسطة', 'منخفضة'].map((s) => (
                      <option key={s} value={s}>
                        {s}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="block font-bold mb-1">التفاصيل والخطة *</label>
                <textarea
                  rows={3}
                  required
                  value={formModal.form.details}
                  onChange={(e) =>
                    setFormModal((p) => ({ ...p, form: { ...p.form, details: e.target.value } }))
                  }
                  className="w-full p-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900"
                />
              </div>

              <div>
                <label className="block font-bold mb-1">سبب التأجيل / عدم التنفيذ سابقاً (اختياري)</label>
                <input
                  type="text"
                  value={formModal.form.delayReason}
                  onChange={(e) =>
                    setFormModal((p) => ({ ...p, form: { ...p.form, delayReason: e.target.value } }))
                  }
                  placeholder="مثال: ضيق الوقت قبل الامتحانات / بانتظار موافقة الإدارة"
                  className="w-full p-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900"
                />
              </div>

              <div className="pt-2 flex justify-end gap-2">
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
                  className="px-5 py-2 rounded-xl bg-gold-500 text-slate-950 font-bold cursor-pointer disabled:opacity-60"
                >
                  {saving ? 'جاري الحفظ...' : 'حفظ'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <DeleteConfirmModal
        isOpen={Boolean(deleteTarget)}
        message={deleteTarget ? `هل أنت متأكد من حذف فكرة "${deleteTarget.title}"؟` : ''}
        onCancel={() => setDeleteTarget(null)}
        onConfirm={handleConfirmDelete}
      />

      <AIAssistant token={token} onUnauthorized={handleUnauthorized} />
    </Layout>
  );
}
