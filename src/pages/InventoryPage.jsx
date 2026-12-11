import { useEffect, useMemo, useRef, useState } from 'react';
import {
  CloudUpload,
  Loader2,
  MapPin,
  Package,
  Pencil,
  Plus,
  Search,
  Trash2,
  UserCheck,
  X,
} from 'lucide-react';
import { postAction } from '../api/client';
import AIAssistant from '../components/AIAssistant';
import DeleteConfirmModal from '../components/DeleteConfirmModal';
import Layout from '../components/Layout';
import { SpotlightCard, useCardStagger } from '../components/motion/ReactBits';
import { useArchive } from '../context/ArchiveContext';
import { useToast } from '../context/ToastContext';
import { logoutAdminSession, useArchiveGuard } from '../utils/auth';
import { cleanDirectImageUrl } from '../utils/security';

const INITIAL_ITEM_FORM = {
  name: '',
  category: 'إلكترونيات وصوتيات',
  quantity: '1',
  status: 'متوفر',
  location: '',
  custodian: '',
  imageUrl: '',
  notes: '',
};

const ITEM_STATUS_BADGE = {
  متوفر: 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/20',
  معار: 'bg-amber-500/10 text-amber-600 dark:text-amber-400 border-amber-500/20',
  'يحتاج صيانة': 'bg-orange-500/10 text-orange-600 dark:text-orange-400 border-orange-500/20',
  مفقود: 'bg-rose-500/10 text-rose-600 dark:text-rose-400 border-rose-500/20',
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

export default function InventoryPage() {
  const { isAuthenticated, adminName, token, handleUnauthorized } = useArchiveGuard();
  const { inventory, loading, loaded, loadArchiveData, clearArchiveData } = useArchive();
  const { showToast } = useToast();
  const scopeRef = useRef(null);
  const fileInputRef = useRef(null);

  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('الكل');
  const [formModal, setFormModal] = useState(null);
  const [saving, setSaving] = useState(false);
  const [uploadingPhoto, setUploadingPhoto] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState(null);

  useEffect(() => {
    if (isAuthenticated && token && !loaded) {
      loadArchiveData(token, handleUnauthorized);
    }
  }, [isAuthenticated, token, loaded, loadArchiveData, handleUnauthorized]);

  const filteredItems = useMemo(() => {
    const q = searchQuery.toLowerCase().trim();
    return inventory.filter((item) => {
      const status = String(item['الحالة'] || 'متوفر').trim();
      const matchStatus = statusFilter === 'الكل' || status === statusFilter;
      const text = `${item['اسم الغرض'] || ''} ${item['التصنيف'] || ''} ${item['مكان التخزين'] || ''} ${item['المسؤول'] || ''} ${item['ملاحظات'] || ''}`.toLowerCase();
      return matchStatus && (!q || text.includes(q));
    });
  }, [inventory, statusFilter, searchQuery]);

  useCardStagger(scopeRef, '.js-inv-card', [isAuthenticated, loading, statusFilter]);

  if (!isAuthenticated) return null;

  async function handleLogout() {
    await logoutAdminSession();
    clearArchiveData();
    handleUnauthorized('تم تسجيل الخروج بنجاح.');
  }

  async function handlePhotoUpload(e) {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (!/^image\/(jpeg|png|webp|gif)$/.test(file.type)) {
      showToast('يُسمح فقط بصور JPG أو PNG أو WebP أو GIF.', 'error');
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
        setFormModal((p) => (p ? { ...p, form: { ...p.form, imageUrl: safeUrl } } : p));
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
        action: isEdit ? 'edit_item' : 'add_item',
        adminToken: token,
        ...(isEdit ? { id: formModal.id } : {}),
        ...formModal.form,
      });
      if (res?.status === 'unauthorized') {
        handleUnauthorized();
        return;
      }
      if (res?.status === 'success') {
        showToast(isEdit ? 'تم تعديل الغرض.' : 'تمت إضافة الغرض بنجاح.', 'success');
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
      const res = await postAction({ action: 'delete_item', adminToken: token, id });
      if (res?.status === 'unauthorized') {
        handleUnauthorized();
        return;
      }
      if (res?.status === 'success') {
        showToast('تم حذف الغرض نهائياً.', 'success');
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
              <span className="text-xs font-bold text-gold-500">جرد الممتلكات والمستلزمات</span>
              <h1 className="text-xl sm:text-2xl font-black text-slate-900 dark:text-white mt-0.5">
                الأغراض ({inventory.length})
              </h1>
            </div>

            <button
              type="button"
              onClick={() => setFormModal({ mode: 'add', form: INITIAL_ITEM_FORM })}
              className="self-start sm:self-auto px-5 py-2.5 rounded-full bg-clubNavy-light dark:bg-gold-500 text-white dark:text-slate-950 text-xs font-bold flex items-center gap-2 shadow-md hover:opacity-95 transition cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>إضافة غرض</span>
            </button>
          </div>

          <div className="flex flex-col sm:flex-row gap-3 justify-between items-center pt-3 border-t border-slate-100 dark:border-slate-800">
            <div className="relative w-full sm:w-80">
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="بحث باسم الغرض، المكان، أو المسؤول..."
                className="w-full text-xs p-3 pr-9 rounded-full border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-slate-900 dark:text-white focus:outline-none focus:border-gold-500"
              />
              <Search className="w-4 h-4 text-slate-400 absolute top-3 right-3 pointer-events-none" />
            </div>

            <div className="flex items-center gap-1.5 overflow-x-auto w-full sm:w-auto pb-1 sm:pb-0">
              {['الكل', 'متوفر', 'معار', 'يحتاج صيانة', 'مفقود'].map((st) => (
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

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-5">
          {loading && !loaded ? (
            [0, 1, 2].map((i) => (
              <div key={i} className="h-44 rounded-3xl skeleton-shimmer border border-slate-200 dark:border-slate-800" />
            ))
          ) : filteredItems.length === 0 ? (
            <div className="col-span-full py-14 text-center text-xs text-slate-400">
              لا توجد أغراض مسجلة مطابقة للبحث.
            </div>
          ) : (
            filteredItems.map((item) => {
              const id = item['المعرف'];
              const name = item['اسم الغرض'] || 'غرض';
              const category = item['التصنيف'] || 'عام';
              const qty = item['الكمية'] || '1';
              const status = item['الحالة'] || 'متوفر';
              const location = item['مكان التخزين'] || '';
              const custodian = item['المسؤول'] || '';
              const imgUrl = cleanDirectImageUrl(item['الصورة'] || '');
              const notes = item['ملاحظات'] || '';

              return (
                <SpotlightCard key={id || name} className="js-inv-card rounded-3xl h-full">
                  <div className="service-card h-full p-5 rounded-3xl flex flex-col justify-between gap-4">
                    <div className="space-y-3">
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex items-center gap-2.5 min-w-0">
                          {imgUrl ? (
                            <img
                              src={imgUrl}
                              alt={name}
                              referrerPolicy="no-referrer"
                              className="w-11 h-11 rounded-xl object-cover border border-slate-200 dark:border-slate-700 shrink-0"
                            />
                          ) : (
                            <div className="w-11 h-11 rounded-xl bg-gold-500/10 text-gold-500 flex items-center justify-center shrink-0">
                              <Package className="w-5 h-5" />
                            </div>
                          )}
                          <div className="min-w-0">
                            <h3 className="font-bold text-sm text-slate-900 dark:text-white truncate">
                              {name}
                            </h3>
                            <span className="text-[11px] text-slate-400">{category}</span>
                          </div>
                        </div>
                        <span
                          className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold border shrink-0 ${
                            ITEM_STATUS_BADGE[status] || ITEM_STATUS_BADGE['متوفر']
                          }`}
                        >
                          {status}
                        </span>
                      </div>

                      <div className="space-y-1 text-xs text-slate-600 dark:text-slate-300">
                        <div className="flex items-center justify-between">
                          <span>الكمية:</span>
                          <span className="font-mono font-bold text-gold-500">{qty}</span>
                        </div>
                        {location && (
                          <div className="flex items-center gap-1.5 text-[11px] text-slate-500 dark:text-slate-400">
                            <MapPin className="w-3.5 h-3.5 text-gold-500 shrink-0" />
                            <span className="truncate">{location}</span>
                          </div>
                        )}
                        {custodian && (
                          <div className="flex items-center gap-1.5 text-[11px] text-slate-500 dark:text-slate-400">
                            <UserCheck className="w-3.5 h-3.5 text-gold-500 shrink-0" />
                            <span className="truncate">العهدة: {custodian}</span>
                          </div>
                        )}
                        {notes && <p className="text-[11px] text-slate-400 line-clamp-2 pt-1">{notes}</p>}
                      </div>
                    </div>

                    <div className="pt-3 border-t border-slate-100 dark:border-slate-800/80 flex items-center justify-end gap-1.5">
                      <button
                        type="button"
                        onClick={() =>
                          setFormModal({
                            mode: 'edit',
                            id,
                            form: {
                              name,
                              category,
                              quantity: String(qty),
                              status,
                              location,
                              custodian,
                              imageUrl: imgUrl,
                              notes,
                            },
                          })
                        }
                        className="px-3 py-1.5 rounded-full bg-slate-100 dark:bg-slate-800 hover:text-gold-500 text-xs font-bold flex items-center gap-1 cursor-pointer"
                      >
                        <Pencil className="w-3.5 h-3.5" />
                        <span>تعديل</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setDeleteTarget({ id, name })}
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
                {formModal.mode === 'edit' ? 'تعديل بيانات الغرض' : 'إضافة غرض جديد'}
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
                <label className="block font-bold mb-1">اسم الغرض *</label>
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

              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="block font-bold mb-1">التصنيف</label>
                  <input
                    type="text"
                    value={formModal.form.category}
                    onChange={(e) =>
                      setFormModal((p) => ({ ...p, form: { ...p.form, category: e.target.value } }))
                    }
                    className="w-full p-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900"
                  />
                </div>
                <div>
                  <label className="block font-bold mb-1">الكمية *</label>
                  <input
                    type="number"
                    min={0}
                    required
                    dir="ltr"
                    value={formModal.form.quantity}
                    onChange={(e) =>
                      setFormModal((p) => ({ ...p, form: { ...p.form, quantity: e.target.value } }))
                    }
                    className="w-full p-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 font-mono text-left"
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
                    {['متوفر', 'معار', 'يحتاج صيانة', 'مفقود'].map((s) => (
                      <option key={s} value={s}>
                        {s}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold mb-1">مكان التخزين</label>
                  <input
                    type="text"
                    value={formModal.form.location}
                    onChange={(e) =>
                      setFormModal((p) => ({ ...p, form: { ...p.form, location: e.target.value } }))
                    }
                    placeholder="مكتب النادي / المستودع"
                    className="w-full p-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900"
                  />
                </div>
                <div>
                  <label className="block font-bold mb-1">المسؤول / العهدة</label>
                  <input
                    type="text"
                    value={formModal.form.custodian}
                    onChange={(e) =>
                      setFormModal((p) => ({ ...p, form: { ...p.form, custodian: e.target.value } }))
                    }
                    className="w-full p-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900"
                  />
                </div>
              </div>

              <div>
                <label className="block font-bold mb-1">صورة الغرض (اختياري)</label>
                <div className="flex gap-2">
                  <input
                    type="url"
                    dir="ltr"
                    value={formModal.form.imageUrl}
                    onChange={(e) =>
                      setFormModal((p) => ({ ...p, form: { ...p.form, imageUrl: e.target.value } }))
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
                    className="px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-100 dark:bg-slate-800 font-bold flex items-center gap-1.5 cursor-pointer"
                  >
                    {uploadingPhoto ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <CloudUpload className="w-3.5 h-3.5 text-gold-500" />
                    )}
                    <span>رفع</span>
                  </button>
                </div>
              </div>

              <div>
                <label className="block font-bold mb-1">ملاحظات</label>
                <textarea
                  rows={2}
                  value={formModal.form.notes}
                  onChange={(e) =>
                    setFormModal((p) => ({ ...p, form: { ...p.form, notes: e.target.value } }))
                  }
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
        message={deleteTarget ? `هل أنت متأكد من حذف "${deleteTarget.name}"؟` : ''}
        onCancel={() => setDeleteTarget(null)}
        onConfirm={handleConfirmDelete}
      />

      <AIAssistant token={token} onUnauthorized={handleUnauthorized} />
    </Layout>
  );
}
