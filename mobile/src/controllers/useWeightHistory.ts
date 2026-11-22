import { useState } from 'react';
import { useOwnerData } from '../context/OwnerDataContext';
import { useAuth } from '../context/AuthContext';
import { weightsApi } from './weights.controller';
import { getFormError } from '../models/api-error.model';
import { text, num } from '../utils/format';

type FormState = { weight: string; date: string; method: string };
const emptyForm: FormState = { weight: '', date: '', method: '' };
const localDateTime = () => {
  const now = new Date();
  const local = new Date(now.getTime() - now.getTimezoneOffset() * 60_000);
  return local.toISOString().slice(0, 16).replace('T', ' ');
};

export function useWeightHistory() {
  const { data, loading, error, reload } = useOwnerData();
  const { user, token } = useAuth();
  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [form, setForm] = useState<FormState>(emptyForm);
  const [saving, setSaving] = useState(false);
  const [query, setQuery] = useState('');
  const [notice, setNotice] = useState<{ kind: 'success' | 'error'; message: string } | null>(null);

  const canWrite = user?.role === 'VETERINARIAN';
  const ranchId = data ? num(data.context?.ranchId) : 0;
  const average = data?.weights.length
    ? data.weights.reduce((sum, w) => sum + num(w.weight), 0) / data.weights.length
    : 0;

  const openEdit = (weight: Record<string, unknown>) => {
    setEditingId(num(weight.id));
    setForm({
      weight: text(weight.weight, ''),
      date: localDateTime(),
      method: text(weight.method, ''),
    });
    setNotice(null);
    setModalOpen(true);
  };

  const submit = async () => {
    if (!token || !editingId) return;
    if (!form.weight || !form.date) {
      setNotice({ kind: 'error', message: 'Completa el peso y la fecha.' });
      return;
    }
    const numericWeight = Number(form.weight);
    if (!Number.isFinite(numericWeight) || numericWeight < 10 || numericWeight > 2000) {
      setNotice({ kind: 'error', message: 'El peso debe ser de 10 a 2.000 kg.' });
      return;
    }
    const parsedDate = new Date(form.date.replace(' ', 'T'));
    if (Number.isNaN(parsedDate.getTime())) {
      setNotice({ kind: 'error', message: 'Fecha inválida. Usa AAAA-MM-DD HH:mm.' });
      return;
    }
    if (parsedDate.getTime() > Date.now() + 5 * 60 * 1000) {
      setNotice({ kind: 'error', message: 'La fecha del pesaje no puede estar en el futuro.' });
      return;
    }
    setSaving(true);
    setNotice(null);
    try {
      await weightsApi.update(token, editingId, {
        ranchId,
        weight: numericWeight,
        date: parsedDate.toISOString(),
        method: form.method.trim() || undefined,
      });
      setModalOpen(false);
      reload();
    } catch (caught) {
      setNotice({ kind: 'error', message: getFormError(caught) });
    } finally {
      setSaving(false);
    }
  };

  const status: 'loading' | 'error' | 'empty' | 'success' = loading
    ? 'loading'
    : error
      ? 'error'
      : !data
        ? 'empty'
        : 'success';
  const normalizedQuery = query.trim().toLocaleLowerCase('es');
  const visibleWeights = (data?.weights ?? []).filter((weight) =>
    `${text(weight.code)} ${text(weight.earTag)}`.toLocaleLowerCase('es').includes(normalizedQuery),
  );

  return {
    data,
    status,
    error,
    reload,
    query,
    setQuery,
    visibleWeights,
    average,
    canWrite,
    openEdit,
    modalOpen,
    setModalOpen,
    notice,
    form,
    setForm,
    saving,
    submit,
  };
}
