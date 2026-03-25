import React, { useState, useEffect, useCallback } from 'react';

const API = 'http://localhost:5000/api';

const STATUS_CONFIG = {
    Scheduled:  { label: '납품예정', color: '#f59e0b', bg: '#f59e0b20', icon: '📅' },
    InTransit:  { label: '운송중',   color: '#3b82f6', bg: '#3b82f620', icon: '🚚' },
    Delivered:  { label: '납품완료', color: '#22c55e', bg: '#22c55e20', icon: '✅' },
    Cancelled:  { label: '취소',     color: '#64748b', bg: '#64748b20', icon: '❌' },
};

// ─── 납품 등록/수정 모달 ───────────────────────────────────────
const DeliveryModal = ({ editItem, onClose, onSaved }) => {
    const isEdit = !!editItem;
    const today = new Date().toISOString().split('T')[0];

    const parseItems = (raw) => {
        try { return typeof raw === 'string' ? JSON.parse(raw) : (raw || []); }
        catch { return []; }
    };

    const [form, setForm] = useState({
        recipient: editItem?.recipient || '',
        deliverySite: editItem?.deliverySite || '',
        deliveryDate: editItem?.deliveryDate || today,
        status: editItem?.status || 'Scheduled',
        notes: editItem?.notes || '',
    });
    const [items, setItems] = useState(isEdit ? parseItems(editItem.items) : [{ materialName: '', spec: '', quantity: '', unit: 'EA' }]);
    const [loading, setLoading] = useState(false);

    const addItem = () => setItems(prev => [...prev, { materialName: '', spec: '', quantity: '', unit: 'EA' }]);
    const removeItem = (i) => setItems(prev => prev.filter((_, idx) => idx !== i));
    const updateItem = (i, field, value) => setItems(prev => prev.map((item, idx) => idx === i ? { ...item, [field]: value } : item));

    const handleSubmit = async (e) => {
        e.preventDefault();
        if (!form.recipient) { alert('수령인을 입력해주세요.'); return; }
        if (!form.deliveryDate) { alert('납품일자를 입력해주세요.'); return; }
        const validItems = items.filter(it => it.materialName.trim() && it.quantity);
        if (validItems.length === 0) { alert('납품 품목을 1개 이상 입력해주세요.'); return; }
        setLoading(true);
        try {
            const url = isEdit ? `${API}/deliveries/${editItem.id}` : `${API}/deliveries`;
            const method = isEdit ? 'PUT' : 'POST';
            const res = await fetch(url, {
                method,
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ ...form, items: validItems })
            });
            const data = await res.json();
            if (!res.ok) { alert(data.error || '저장 실패'); return; }
            onSaved();
        } catch (err) { alert('오류: ' + err.message); }
        finally { setLoading(false); }
    };

    return (
        <div style={S.overlay}>
            <div style={{ ...S.modal, maxWidth: '620px' }}>
                <div style={S.modalHeader}>
                    <h3 style={{ margin: 0 }}>{isEdit ? '✏️ 납품 수정' : '🚚 납품 등록'}</h3>
                    <button onClick={onClose} style={S.closeBtn}>✕</button>
                </div>
                <form onSubmit={handleSubmit}>
                    <div style={S.formGrid2}>
                        <div>
                            <label style={S.label}>수령인 *</label>
                            <input style={S.input} value={form.recipient} onChange={e => setForm(f => ({ ...f, recipient: e.target.value }))} placeholder="현장 담당자명" required />
                        </div>
                        <div>
                            <label style={S.label}>납품일자 *</label>
                            <input type="date" style={S.input} value={form.deliveryDate} onChange={e => setForm(f => ({ ...f, deliveryDate: e.target.value }))} required />
                        </div>
                        <div style={{ gridColumn: '1 / -1' }}>
                            <label style={S.label}>납품 현장</label>
                            <input style={S.input} value={form.deliverySite} onChange={e => setForm(f => ({ ...f, deliverySite: e.target.value }))} placeholder="예: 부산 항만 현장 3공구" />
                        </div>
                        {isEdit && (
                            <div>
                                <label style={S.label}>상태</label>
                                <select style={S.input} value={form.status} onChange={e => setForm(f => ({ ...f, status: e.target.value }))}>
                                    {Object.entries(STATUS_CONFIG).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}
                                </select>
                            </div>
                        )}
                    </div>

                    {/* 납품 품목 */}
                    <div style={{ margin: '1rem 0 0.5rem' }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.5rem' }}>
                            <label style={{ ...S.label, margin: 0 }}>납품 품목 *</label>
                            <button type="button" onClick={addItem} style={S.btnSmall}>+ 품목 추가</button>
                        </div>
                        <div style={{ background: 'rgba(255,255,255,0.03)', borderRadius: '8px', padding: '0.5rem', display: 'flex', flexDirection: 'column', gap: '0.4rem', maxHeight: '200px', overflowY: 'auto' }}>
                            {/* 헤더 */}
                            <div style={{ display: 'grid', gridTemplateColumns: '2fr 2fr 1fr 1fr auto', gap: '0.4rem', padding: '0.2rem 0.4rem' }}>
                                {['품목명', '규격', '수량', '단위', ''].map(h => (
                                    <span key={h} style={{ fontSize: '0.75rem', color: '#64748b', fontWeight: '600' }}>{h}</span>
                                ))}
                            </div>
                            {items.map((item, i) => (
                                <div key={i} style={{ display: 'grid', gridTemplateColumns: '2fr 2fr 1fr 1fr auto', gap: '0.4rem', alignItems: 'center' }}>
                                    <input style={{ ...S.input, padding: '0.3rem 0.5rem', fontSize: '0.82rem' }} value={item.materialName} onChange={e => updateItem(i, 'materialName', e.target.value)} placeholder="품목명" />
                                    <input style={{ ...S.input, padding: '0.3rem 0.5rem', fontSize: '0.82rem' }} value={item.spec} onChange={e => updateItem(i, 'spec', e.target.value)} placeholder="규격" />
                                    <input type="number" style={{ ...S.input, padding: '0.3rem 0.5rem', fontSize: '0.82rem' }} value={item.quantity} onChange={e => updateItem(i, 'quantity', e.target.value)} placeholder="0" min="0" />
                                    <select style={{ ...S.input, padding: '0.3rem 0.4rem', fontSize: '0.82rem' }} value={item.unit} onChange={e => updateItem(i, 'unit', e.target.value)}>
                                        {['EA', 'TON', 'KG', 'M', 'M2', 'M3', 'SET', 'BOX'].map(u => <option key={u}>{u}</option>)}
                                    </select>
                                    <button type="button" onClick={() => removeItem(i)} style={{ background: 'transparent', border: 'none', color: '#ef4444', cursor: 'pointer', fontSize: '1rem' }}>✕</button>
                                </div>
                            ))}
                        </div>
                    </div>

                    <div style={{ marginTop: '0.75rem' }}>
                        <label style={S.label}>비고</label>
                        <textarea style={{ ...S.input, minHeight: '55px', resize: 'vertical' }} value={form.notes} onChange={e => setForm(f => ({ ...f, notes: e.target.value }))} placeholder="특이사항, 주의사항 등" />
                    </div>

                    <button type="submit" disabled={loading} style={{ ...S.btnPrimary, width: '100%', padding: '0.65rem', marginTop: '1rem' }}>
                        {loading ? '저장중...' : isEdit ? '수정 저장' : '납품 등록'}
                    </button>
                </form>
            </div>
        </div>
    );
};

// ─── 납품 카드 ────────────────────────────────────────────────
const DeliveryCard = ({ d, onEdit, onDelete, onStatusChange }) => {
    const sc = STATUS_CONFIG[d.status] || STATUS_CONFIG.Scheduled;
    const items = (() => { try { return JSON.parse(d.items || '[]'); } catch { return []; } })();
    const [expanded, setExpanded] = useState(false);

    return (
        <div style={{ ...S.card, borderLeft: `4px solid ${sc.color}` }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '1rem' }}>
                <div style={{ flex: 1 }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap', marginBottom: '0.3rem' }}>
                        <span style={{ ...S.badge, background: sc.bg, color: sc.color, border: `1px solid ${sc.color}` }}>{sc.icon} {sc.label}</span>
                        <span style={{ fontWeight: '700', fontSize: '0.92rem', color: '#e2e8f0' }}>
                            {d.deliveryNumber}
                        </span>
                        {d.deliverySite && <span style={{ fontSize: '0.82rem', color: '#94a3b8' }}>📍 {d.deliverySite}</span>}
                    </div>
                    <div style={{ fontSize: '0.88rem', color: '#cbd5e1', marginBottom: '0.2rem' }}>
                        👤 {d.recipient} &nbsp;|&nbsp; 📅 {d.deliveryDate}
                    </div>
                    {d.notes && <div style={{ fontSize: '0.8rem', color: '#64748b' }}>💬 {d.notes}</div>}
                    {items.length > 0 && (
                        <button onClick={() => setExpanded(e => !e)} style={{ ...S.btnSmall, marginTop: '0.35rem', fontSize: '0.75rem' }}>
                            {expanded ? '▲ 품목 접기' : `▼ 품목 ${items.length}건`}
                        </button>
                    )}
                </div>
                <div style={{ display: 'flex', flexDirection: 'column', gap: '0.35rem', flexShrink: 0, alignItems: 'flex-end' }}>
                    <select value={d.status} onChange={e => onStatusChange(d.id, e.target.value)}
                        style={{ ...S.statusSelect, borderColor: sc.color + '60', color: sc.color }}>
                        {Object.entries(STATUS_CONFIG).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}
                    </select>
                    <div style={{ display: 'flex', gap: '0.3rem' }}>
                        <button style={S.btnSmall} onClick={() => onEdit(d)}>수정</button>
                        <button style={{ ...S.btnSmall, color: '#f87171' }} onClick={() => onDelete(d.id)}>삭제</button>
                    </div>
                </div>
            </div>

            {/* 품목 상세 */}
            {expanded && items.length > 0 && (
                <div style={{ marginTop: '0.75rem', borderTop: '1px solid rgba(255,255,255,0.07)', paddingTop: '0.6rem' }}>
                    <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.83rem' }}>
                        <thead>
                            <tr style={{ color: '#64748b' }}>
                                {['품목명', '규격', '수량', '단위'].map(h => <th key={h} style={{ textAlign: 'left', padding: '0.2rem 0.5rem', fontWeight: '600' }}>{h}</th>)}
                            </tr>
                        </thead>
                        <tbody>
                            {items.map((item, i) => (
                                <tr key={i} style={{ color: '#cbd5e1', borderTop: '1px solid rgba(255,255,255,0.04)' }}>
                                    <td style={{ padding: '0.2rem 0.5rem' }}>{item.materialName}</td>
                                    <td style={{ padding: '0.2rem 0.5rem', color: '#94a3b8' }}>{item.spec}</td>
                                    <td style={{ padding: '0.2rem 0.5rem' }}>{item.quantity}</td>
                                    <td style={{ padding: '0.2rem 0.5rem', color: '#94a3b8' }}>{item.unit}</td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
            )}
        </div>
    );
};

// ─── Main ─────────────────────────────────────────────────────
const Delivery = () => {
    const [deliveries, setDeliveries] = useState([]);
    const [loading, setLoading] = useState(true);
    const [showModal, setShowModal] = useState(false);
    const [editItem, setEditItem] = useState(null);
    const [filterStatus, setFilterStatus] = useState('all');

    const fetchDeliveries = useCallback(() => {
        setLoading(true);
        fetch(`${API}/deliveries`)
            .then(r => r.json())
            .then(d => setDeliveries(Array.isArray(d) ? d : []))
            .catch(console.error)
            .finally(() => setLoading(false));
    }, []);

    useEffect(() => { fetchDeliveries(); }, [fetchDeliveries]);

    const handleDelete = async (id) => {
        if (!confirm('이 납품 기록을 삭제하시겠습니까?')) return;
        await fetch(`${API}/deliveries/${id}`, { method: 'DELETE' });
        fetchDeliveries();
    };

    const handleStatusChange = async (id, status) => {
        await fetch(`${API}/deliveries/${id}/status`, {
            method: 'PATCH',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ status })
        });
        fetchDeliveries();
    };

    const filtered = filterStatus === 'all' ? deliveries : deliveries.filter(d => d.status === filterStatus);

    const stats = {
        total: deliveries.length,
        scheduled: deliveries.filter(d => d.status === 'Scheduled').length,
        inTransit: deliveries.filter(d => d.status === 'InTransit').length,
        delivered: deliveries.filter(d => d.status === 'Delivered').length,
        cancelled: deliveries.filter(d => d.status === 'Cancelled').length,
    };

    return (
        <div style={{ height: 'calc(100vh - 2rem)', display: 'flex', flexDirection: 'column' }}>
            <div className="page-header">
                <h1>납품 관리 (Delivery)</h1>
                <button style={S.btnPrimary} onClick={() => { setEditItem(null); setShowModal(true); }}>+ 납품 등록</button>
            </div>

            {/* KPI */}
            <div style={S.kpiRow}>
                {[
                    { label: '전체', value: stats.total, color: '#94a3b8' },
                    { label: '납품예정', value: stats.scheduled, color: '#f59e0b' },
                    { label: '운송중', value: stats.inTransit, color: '#3b82f6' },
                    { label: '납품완료', value: stats.delivered, color: '#22c55e' },
                    { label: '취소', value: stats.cancelled, color: '#64748b' },
                ].map(k => (
                    <div key={k.label} style={S.kpiCard}>
                        <div style={{ fontSize: '1.5rem', fontWeight: 'bold', color: k.color }}>{k.value}</div>
                        <div style={{ fontSize: '0.75rem', color: '#64748b', marginTop: '0.2rem' }}>{k.label}</div>
                    </div>
                ))}
            </div>

            {/* 필터 */}
            <div style={{ display: 'flex', gap: '0.25rem', marginBottom: '0.75rem', background: 'rgba(255,255,255,0.03)', borderRadius: '8px', padding: '0.2rem', width: 'fit-content' }}>
                {['all', 'Scheduled', 'InTransit', 'Delivered', 'Cancelled'].map(s => (
                    <button key={s} onClick={() => setFilterStatus(s)}
                        style={{ ...S.filterBtn, background: filterStatus === s ? '#3b82f6' : 'transparent', color: filterStatus === s ? 'white' : '#94a3b8' }}>
                        {s === 'all' ? '전체' : STATUS_CONFIG[s]?.label}
                    </button>
                ))}
                <span style={{ fontSize: '0.8rem', color: '#64748b', alignSelf: 'center', paddingLeft: '0.5rem' }}>{filtered.length}건</span>
            </div>

            {/* 목록 */}
            <div className="card glass-panel" style={{ flex: 1, overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: '0.65rem' }}>
                {loading ? (
                    <div style={S.empty}>불러오는 중...</div>
                ) : filtered.length === 0 ? (
                    <div style={S.empty}>
                        <div style={{ fontSize: '2.5rem', marginBottom: '0.5rem' }}>🚚</div>
                        {filterStatus === 'all' ? '등록된 납품이 없습니다.' : `${STATUS_CONFIG[filterStatus]?.label} 납품이 없습니다.`}
                        {filterStatus === 'all' && (
                            <button style={{ ...S.btnPrimary, marginTop: '1rem' }} onClick={() => setShowModal(true)}>+ 첫 번째 납품 등록</button>
                        )}
                    </div>
                ) : (
                    filtered.map(d => (
                        <DeliveryCard key={d.id} d={d}
                            onEdit={item => { setEditItem(item); setShowModal(true); }}
                            onDelete={handleDelete}
                            onStatusChange={handleStatusChange}
                        />
                    ))
                )}
            </div>

            {showModal && (
                <DeliveryModal
                    editItem={editItem}
                    onClose={() => { setShowModal(false); setEditItem(null); }}
                    onSaved={() => { setShowModal(false); setEditItem(null); fetchDeliveries(); }}
                />
            )}
        </div>
    );
};

const S = {
    kpiRow: { display: 'flex', gap: '0.6rem', marginBottom: '1rem' },
    kpiCard: { flex: 1, background: 'rgba(255,255,255,0.04)', border: '1px solid rgba(255,255,255,0.07)', borderRadius: '10px', padding: '0.75rem 1rem', textAlign: 'center' },
    card: { background: 'rgba(255,255,255,0.04)', border: '1px solid rgba(255,255,255,0.07)', borderRadius: '8px', padding: '0.85rem 1rem', flexShrink: 0 },
    badge: { display: 'inline-block', padding: '0.15rem 0.55rem', borderRadius: '12px', fontSize: '0.78rem', fontWeight: '700' },
    empty: { textAlign: 'center', padding: '3rem 1rem', color: '#64748b', flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center' },
    overlay: { position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.75)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 1000, padding: '1rem' },
    modal: { background: '#1e293b', borderRadius: '12px', padding: '1.5rem', width: '100%', maxHeight: '90vh', overflowY: 'auto', border: '1px solid #334155' },
    modalHeader: { display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.25rem' },
    closeBtn: { background: 'transparent', border: 'none', color: '#94a3b8', cursor: 'pointer', fontSize: '1.2rem' },
    formGrid2: { display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.75rem' },
    label: { display: 'block', marginBottom: '0.3rem', color: '#94a3b8', fontSize: '0.8rem', fontWeight: '600' },
    input: { width: '100%', padding: '0.45rem 0.65rem', borderRadius: '6px', border: '1px solid #334155', background: '#0f172a', color: 'white', fontSize: '0.88rem', boxSizing: 'border-box', outline: 'none' },
    btnPrimary: { padding: '0.4rem 1rem', borderRadius: '6px', border: 'none', background: '#3b82f6', color: 'white', cursor: 'pointer', fontWeight: '600', fontSize: '0.88rem' },
    btnSmall: { padding: '0.25rem 0.65rem', borderRadius: '5px', border: '1px solid rgba(255,255,255,0.1)', background: 'rgba(255,255,255,0.05)', color: '#cbd5e1', cursor: 'pointer', fontSize: '0.78rem' },
    filterBtn: { padding: '0.25rem 0.6rem', borderRadius: '5px', border: 'none', cursor: 'pointer', fontSize: '0.8rem', transition: 'all 0.15s' },
    statusSelect: { background: '#0f172a', border: '1px solid', color: 'white', borderRadius: '6px', padding: '0.3rem 0.5rem', fontSize: '0.82rem', cursor: 'pointer', outline: 'none' },
};

export default Delivery;
