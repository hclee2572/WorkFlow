import React, { useState, useEffect, useCallback } from 'react';
import SiteProjectTree from '../components/SiteProjectTree';


const API = 'http://localhost:5000/api';

const RESULT_CONFIG = {
    Pass:    { label: '합격', color: '#22c55e', bg: '#22c55e20', icon: '✅' },
    Fail:    { label: '불합격', color: '#ef4444', bg: '#ef444420', icon: '❌' },
    Pending: { label: '검수중', color: '#f59e0b', bg: '#f59e0b20', icon: '🔍' }
};

const CATEGORY_CONFIG = {
    incoming: { label: '수입검사', color: '#8b5cf6' },
    process:  { label: '공정검사', color: '#3b82f6' },
    final:    { label: '최종검사', color: '#06b6d4' }
};

// 기본 체크리스트 항목 (카테고리별)
const DEFAULT_CHECKLIST = {
    incoming: ['치수 확인', '수량 확인', '외관 상태', '재질 인증서 확인', '보관 상태'],
    process:  ['작업 지시 준수', '치수 정확도', '용접 상태', '표면 처리', '안전 요소 확인'],
    final:    ['전체 치수 검토', '표면 품질', '기능 테스트', '도면 일치 여부', '청결 상태', '포장 상태']
};

// ────────────────────────────────────────────────
// 검수 등록 모달
// ────────────────────────────────────────────────
const InspectModal = ({ workOrders, onClose, onSaved, editQc }) => {
    const isEdit = !!editQc;
    const [form, setForm] = useState({
        WorkOrderId: editQc?.WorkOrderId || '',
        inspector: editQc?.inspector || '',
        category: editQc?.category || 'process',
        result: editQc?.result || 'Pending',
        comments: editQc?.comments || '',
    });
    const [checkItems, setCheckItems] = useState(() => {
        if (editQc?.checkItems) {
            try { return JSON.parse(editQc.checkItems); } catch { return []; }
        }
        return DEFAULT_CHECKLIST.process.map(l => ({ label: l, checked: false, note: '' }));
    });
    const [loading, setLoading] = useState(false);

    // 카테고리 바뀌면 체크리스트 초기화 (신규일 때만)
    useEffect(() => {
        if (!isEdit) {
            setCheckItems(DEFAULT_CHECKLIST[form.category].map(l => ({ label: l, checked: false, note: '' })));
        }
    }, [form.category, isEdit]);

    const toggleItem = (i) => setCheckItems(prev => prev.map((item, idx) => idx === i ? { ...item, checked: !item.checked } : item));
    const updateNote = (i, note) => setCheckItems(prev => prev.map((item, idx) => idx === i ? { ...item, note } : item));
    const addCustomItem = () => setCheckItems(prev => [...prev, { label: '항목 추가', checked: false, note: '' }]);
    const updateLabel = (i, label) => setCheckItems(prev => prev.map((item, idx) => idx === i ? { ...item, label } : item));
    const removeItem = (i) => setCheckItems(prev => prev.filter((_, idx) => idx !== i));

    const checkedCount = checkItems.filter(c => c.checked).length;
    const autoResult = checkedCount === checkItems.length && checkItems.length > 0 ? 'Pass' : form.result;

    const handleSubmit = async (e) => {
        e.preventDefault();
        if (!form.WorkOrderId) { alert('작업지시서를 선택해주세요.'); return; }
        if (!form.inspector) { alert('검수자를 입력해주세요.'); return; }
        setLoading(true);
        try {
            const payload = { ...form, checkItems, result: autoResult };
            const url = isEdit ? `${API}/quality-checks/${editQc.id}` : `${API}/quality-checks`;
            const method = isEdit ? 'PUT' : 'POST';
            const res = await fetch(url, {
                method,
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(payload)
            });
            const data = await res.json();
            if (!res.ok) { alert(data.error || '저장 실패'); return; }
            onSaved();
        } catch (e) {
            alert('오류: ' + e.message);
        } finally { setLoading(false); }
    };

    return (
        <div style={S.overlay}>
            <div style={S.modal}>
                <div style={S.modalHeader}>
                    <h3 style={{ margin: 0, fontSize: '1.05rem' }}>{isEdit ? '🔧 검수 수정' : '🔍 검수 등록'}</h3>
                    <button onClick={onClose} style={S.closeBtn}>✕</button>
                </div>

                <form onSubmit={handleSubmit}>
                    <div style={S.formGrid}>
                        <div>
                            <label style={S.label}>작업지시서 *</label>
                            <select style={S.input} value={form.WorkOrderId} onChange={e => setForm(f => ({ ...f, WorkOrderId: e.target.value }))} required disabled={isEdit}>
                                <option value="">— 선택 —</option>
                                {workOrders.map(wo => (
                                    <option key={wo.id} value={wo.id}>
                                        #{wo.id} {wo.instruction?.slice(0, 30)} ({wo.teamName || '미배정'})
                                    </option>
                                ))}
                            </select>
                        </div>
                        <div>
                            <label style={S.label}>검수 유형</label>
                            <select style={S.input} value={form.category} onChange={e => setForm(f => ({ ...f, category: e.target.value }))}>
                                {Object.entries(CATEGORY_CONFIG).map(([k, v]) => (
                                    <option key={k} value={k}>{v.label}</option>
                                ))}
                            </select>
                        </div>
                        <div style={{ gridColumn: '1 / -1' }}>
                            <label style={S.label}>검수자 *</label>
                            <input style={S.input} value={form.inspector} onChange={e => setForm(f => ({ ...f, inspector: e.target.value }))} placeholder="검수자 이름" required />
                        </div>
                    </div>

                    {/* 체크리스트 */}
                    <div style={{ margin: '1rem 0' }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.5rem' }}>
                            <label style={{ ...S.label, margin: 0 }}>검수 항목 ({checkedCount}/{checkItems.length})</label>
                            <button type="button" onClick={addCustomItem} style={S.btnSmall}>+ 항목 추가</button>
                        </div>
                        {/* Progress bar */}
                        <div style={{ background: 'rgba(255,255,255,0.08)', borderRadius: '4px', height: '6px', marginBottom: '0.75rem' }}>
                            <div style={{ height: '100%', borderRadius: '4px', background: checkedCount === checkItems.length ? '#22c55e' : '#3b82f6', width: `${checkItems.length ? (checkedCount / checkItems.length) * 100 : 0}%`, transition: 'width 0.3s' }} />
                        </div>
                        <div style={{ maxHeight: '220px', overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: '0.4rem' }}>
                            {checkItems.map((item, i) => (
                                <div key={i} style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', background: item.checked ? 'rgba(34,197,94,0.08)' : 'rgba(255,255,255,0.04)', borderRadius: '6px', padding: '0.5rem 0.75rem', border: `1px solid ${item.checked ? 'rgba(34,197,94,0.3)' : 'rgba(255,255,255,0.06)'}`, transition: 'all 0.15s' }}>
                                    <input type="checkbox" checked={item.checked} onChange={() => toggleItem(i)} style={{ cursor: 'pointer', accentColor: '#22c55e', width: '16px', height: '16px', flexShrink: 0 }} />
                                    <input value={item.label} onChange={e => updateLabel(i, e.target.value)} style={{ flex: 1, background: 'transparent', border: 'none', color: item.checked ? '#86efac' : '#e2e8f0', fontSize: '0.88rem', outline: 'none', textDecoration: item.checked ? 'line-through' : 'none' }} />
                                    <input value={item.note} onChange={e => updateNote(i, e.target.value)} placeholder="메모" style={{ width: '100px', background: 'rgba(255,255,255,0.05)', border: '1px solid rgba(255,255,255,0.1)', borderRadius: '4px', color: '#94a3b8', fontSize: '0.8rem', padding: '0.2rem 0.4rem', outline: 'none' }} />
                                    <button type="button" onClick={() => removeItem(i)} style={{ background: 'transparent', border: 'none', color: '#64748b', cursor: 'pointer', fontSize: '0.9rem', padding: '0 0.2rem' }}>✕</button>
                                </div>
                            ))}
                        </div>
                    </div>

                    {/* 결과 선택 */}
                    <div style={{ marginBottom: '0.75rem' }}>
                        <label style={S.label}>검수 결과</label>
                        <div style={{ display: 'flex', gap: '0.5rem' }}>
                            {Object.entries(RESULT_CONFIG).map(([k, v]) => (
                                <button key={k} type="button"
                                    onClick={() => setForm(f => ({ ...f, result: k }))}
                                    style={{ flex: 1, padding: '0.5rem', borderRadius: '8px', border: `2px solid ${(autoResult === k || form.result === k) ? v.color : 'rgba(255,255,255,0.1)'}`, background: (autoResult === k || form.result === k) ? v.bg : 'transparent', color: (autoResult === k || form.result === k) ? v.color : '#64748b', cursor: 'pointer', fontWeight: '600', transition: 'all 0.15s', fontSize: '0.88rem' }}>
                                    {v.icon} {v.label}
                                </button>
                            ))}
                        </div>
                        {checkedCount === checkItems.length && checkItems.length > 0 && (
                            <div style={{ marginTop: '0.35rem', fontSize: '0.78rem', color: '#22c55e' }}>✓ 모든 항목 완료 — 자동 합격 처리됩니다</div>
                        )}
                    </div>

                    <div style={{ marginBottom: '1rem' }}>
                        <label style={S.label}>비고 / 지적사항</label>
                        <textarea style={{ ...S.input, minHeight: '70px', resize: 'vertical' }} value={form.comments} onChange={e => setForm(f => ({ ...f, comments: e.target.value }))} placeholder="특이사항, 재검수 지시사항 등을 입력하세요" />
                    </div>

                    <button type="submit" style={{ ...S.btnPrimary, width: '100%', padding: '0.65rem' }} disabled={loading}>
                        {loading ? '저장 중...' : isEdit ? '수정 저장' : '검수 등록'}
                    </button>
                </form>
            </div>
        </div>
    );
};

// ────────────────────────────────────────────────
// 검수 결과 카드
// ────────────────────────────────────────────────
const QcCard = ({ qc, onEdit, onDelete }) => {
    const [expanded, setExpanded] = useState(false);
    const r = RESULT_CONFIG[qc.result] || RESULT_CONFIG.Pending;
    const cat = CATEGORY_CONFIG[qc.category] || CATEGORY_CONFIG.process;
    const items = (() => { try { return JSON.parse(qc.checkItems || '[]'); } catch { return []; } })();
    const checkedCount = items.filter(i => i.checked).length;

    return (
        <div style={{ ...S.card, borderLeft: `4px solid ${r.color}` }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                <div style={{ flex: 1 }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap', marginBottom: '0.3rem' }}>
                        <span style={{ ...S.badge, background: r.bg, color: r.color, border: `1px solid ${r.color}` }}>{r.icon} {r.label}</span>
                        <span style={{ ...S.badge, background: cat.color + '20', color: cat.color, border: `1px solid ${cat.color}` }}>{cat.label}</span>
                        <span style={{ fontSize: '0.85rem', fontWeight: 'bold', color: '#e2e8f0' }}>
                            WO #{qc.WorkOrderId} — {qc.WorkOrder?.instruction?.slice(0, 35) || '작업지시서'}
                        </span>
                    </div>
                    <div style={{ fontSize: '0.82rem', color: '#94a3b8', display: 'flex', gap: '1rem', flexWrap: 'wrap' }}>
                        <span>👤 {qc.inspector}</span>
                        <span>📅 {new Date(qc.checkDate).toLocaleString('ko-KR')}</span>
                        {qc.WorkOrder?.teamName && <span>🏗️ {qc.WorkOrder.teamName}</span>}
                        {items.length > 0 && <span>☑️ {checkedCount}/{items.length} 항목 완료</span>}
                    </div>
                    {qc.comments && <div style={{ marginTop: '0.4rem', fontSize: '0.85rem', color: '#cbd5e1', padding: '0.4rem 0.75rem', background: 'rgba(255,255,255,0.04)', borderRadius: '6px' }}>💬 {qc.comments}</div>}
                </div>
                <div style={{ display: 'flex', gap: '0.4rem', marginLeft: '0.75rem', flexShrink: 0 }}>
                    {items.length > 0 && (
                        <button onClick={() => setExpanded(e => !e)} style={S.btnSmall}>{expanded ? '▲ 접기' : '▼ 체크리스트'}</button>
                    )}
                    <button onClick={() => onEdit(qc)} style={S.btnSmall}>수정</button>
                    <button onClick={() => onDelete(qc.id)} style={{ ...S.btnSmall, color: '#f87171' }}>삭제</button>
                </div>
            </div>

            {/* 체크리스트 미리보기 */}
            {expanded && items.length > 0 && (
                <div style={{ marginTop: '0.75rem', display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(200px, 1fr))', gap: '0.35rem' }}>
                    {items.map((item, i) => (
                        <div key={i} style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', fontSize: '0.82rem', color: item.checked ? '#86efac' : '#94a3b8' }}>
                            <span>{item.checked ? '✅' : '⬜'}</span>
                            <span style={{ textDecoration: item.checked ? 'line-through' : 'none' }}>{item.label}</span>
                            {item.note && <span style={{ color: '#64748b' }}>({item.note})</span>}
                        </div>
                    ))}
                </div>
            )}
        </div>
    );
};

// ────────────────────────────────────────────────
// Main Component
// ────────────────────────────────────────────────
const Quality = () => {
    const [treeNode, setTreeNode] = useState(null);
    const [qcs, setQcs] = useState([]);
    const [workOrders, setWorkOrders] = useState([]);
    const [showModal, setShowModal] = useState(false);
    const [editQc, setEditQc] = useState(null);
    const [filterResult, setFilterResult] = useState('all');
    const [filterCat, setFilterCat] = useState('all');
    const [loading, setLoading] = useState(true);

    const fetchAll = useCallback(() => {
        setLoading(true);
        Promise.all([
            fetch(`${API}/quality-checks`).then(r => r.json()),
            fetch(`${API}/work-orders/inspect-ready`).then(r => r.json())
        ]).then(([qcsData, wosData]) => {
            setQcs(Array.isArray(qcsData) ? qcsData : []);
            setWorkOrders(Array.isArray(wosData) ? wosData : []);
        }).catch(console.error)
          .finally(() => setLoading(false));
    }, []);

    useEffect(() => { fetchAll(); }, [fetchAll]);

    const handleSaved = () => { setShowModal(false); setEditQc(null); fetchAll(); };
    const handleEdit = (qc) => { setEditQc(qc); setShowModal(true); };
    const handleDelete = async (id) => {
        if (!confirm('이 검수 기록을 삭제하시겠습니까?')) return;
        await fetch(`${API}/quality-checks/${id}`, { method: 'DELETE' });
        fetchAll();
    };

    const filtered = qcs.filter(q =>
        (filterResult === 'all' || q.result === filterResult) &&
        (filterCat === 'all' || q.category === filterCat)
    );

    const stats = {
        total: qcs.length,
        pass: qcs.filter(q => q.result === 'Pass').length,
        fail: qcs.filter(q => q.result === 'Fail').length,
        pending: qcs.filter(q => q.result === 'Pending').length,
    };
    const passRate = stats.total > 0 ? Math.round((stats.pass / stats.total) * 100) : 0;

    return (
        <div style={{ display: 'flex', flexDirection: 'column', height: 'calc(100vh - 1rem)' }}>
            <div className="page-header">
                <h1>품질 검수 (Quality)</h1>
                <button style={S.btnPrimary} onClick={() => { setEditQc(null); setShowModal(true); }}>
                    + 검수 등록
                </button>
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: '220px 1fr', gap: '0.75rem', flex: 1, minHeight: 0 }}>
                <SiteProjectTree selectedNode={treeNode} onSelect={setTreeNode} />
                <div style={{ overflowY: 'auto', display: 'flex', flexDirection: 'column' }}>

            {/* KPI 요약 */}
            <div style={S.kpiRow}>
                {[
                    { label: '전체 검수', value: stats.total, color: '#3b82f6' },
                    { label: '합격', value: stats.pass, color: '#22c55e' },
                    { label: '불합격', value: stats.fail, color: '#ef4444' },
                    { label: '검수중', value: stats.pending, color: '#f59e0b' },
                    { label: '합격률', value: `${passRate}%`, color: passRate >= 90 ? '#22c55e' : passRate >= 70 ? '#f59e0b' : '#ef4444' },
                ].map(k => (
                    <div key={k.label} style={S.kpiCard}>
                        <div style={{ fontSize: '1.6rem', fontWeight: 'bold', color: k.color }}>{k.value}</div>
                        <div style={{ fontSize: '0.78rem', color: '#94a3b8', marginTop: '0.2rem' }}>{k.label}</div>
                    </div>
                ))}
            </div>

            {/* 필터 바 */}
            <div style={{ display: 'flex', gap: '0.5rem', marginBottom: '0.75rem', flexWrap: 'wrap' }}>
                <div style={{ display: 'flex', gap: '0.25rem', background: 'rgba(255,255,255,0.04)', borderRadius: '6px', padding: '0.2rem' }}>
                    {['all', 'Pass', 'Fail', 'Pending'].map(r => (
                        <button key={r} onClick={() => setFilterResult(r)} style={{ ...S.filterBtn, background: filterResult === r ? '#3b82f6' : 'transparent', color: filterResult === r ? 'white' : '#94a3b8' }}>
                            {r === 'all' ? '전체' : RESULT_CONFIG[r].label}
                        </button>
                    ))}
                </div>
                <div style={{ display: 'flex', gap: '0.25rem', background: 'rgba(255,255,255,0.04)', borderRadius: '6px', padding: '0.2rem' }}>
                    {['all', 'incoming', 'process', 'final'].map(c => (
                        <button key={c} onClick={() => setFilterCat(c)} style={{ ...S.filterBtn, background: filterCat === c ? '#475569' : 'transparent', color: filterCat === c ? 'white' : '#94a3b8' }}>
                            {c === 'all' ? '전체 유형' : CATEGORY_CONFIG[c].label}
                        </button>
                    ))}
                </div>
                <span style={{ fontSize: '0.82rem', color: '#64748b', alignSelf: 'center', marginLeft: 'auto' }}>{filtered.length}건 표시</span>
            </div>

            {/* 검수 목록 */}
            <div className="card glass-panel" style={{ flex: 1, overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: '0.6rem' }}>
                {loading ? (
                    <div style={S.empty}>불러오는 중...</div>
                ) : filtered.length === 0 ? (
                    <div style={S.empty}>
                        <div style={{ fontSize: '2.5rem', marginBottom: '0.5rem' }}>🔍</div>
                        <div>검수 기록이 없습니다.</div>
                        <div style={{ fontSize: '0.82rem', color: '#64748b', marginTop: '0.25rem' }}>
                            공사팀에서 작업지시서를 생성한 후 검수를 등록하세요.
                        </div>
                        {workOrders.length > 0 && (
                            <button style={{ ...S.btnPrimary, marginTop: '1rem' }} onClick={() => setShowModal(true)}>
                                + 첫 번째 검수 등록 ({workOrders.length}개 WO 대기중)
                            </button>
                        )}
                    </div>
                ) : (
                    filtered.map(qc => (
                        <QcCard key={qc.id} qc={qc} onEdit={handleEdit} onDelete={handleDelete} />
                    ))
                )}
            </div>

            {/* 대기 중인 WO 배너 */}
            {workOrders.length > 0 && !loading && (
                <div style={S.banner}>
                    <span>🏗️ 검수 대기 중인 작업지시서 <strong>{workOrders.length}건</strong></span>
                    <button style={{ ...S.btnPrimary, padding: '0.3rem 0.75rem', fontSize: '0.82rem' }} onClick={() => { setEditQc(null); setShowModal(true); }}>
                        검수 등록하기
                    </button>
                </div>
            )}

            {showModal && (
                <InspectModal
                    workOrders={workOrders}
                    editQc={editQc}
                    onClose={() => { setShowModal(false); setEditQc(null); }}
                    onSaved={handleSaved}
                />
            )}
                </div>
            </div>
        </div>
    );
};

// ────────────────────────────────────────────────
// Styles
// ────────────────────────────────────────────────
const S = {
    kpiRow: { display: 'flex', gap: '0.75rem', marginBottom: '1rem' },
    kpiCard: { flex: 1, background: 'rgba(255,255,255,0.04)', border: '1px solid rgba(255,255,255,0.07)', borderRadius: '10px', padding: '0.85rem 1rem', textAlign: 'center', minWidth: '80px' },
    card: { background: 'rgba(255,255,255,0.04)', border: '1px solid rgba(255,255,255,0.07)', borderRadius: '8px', padding: '0.85rem 1rem', flexShrink: 0 },
    badge: { display: 'inline-block', padding: '0.15rem 0.55rem', borderRadius: '12px', fontSize: '0.78rem', fontWeight: '700' },
    empty: { textAlign: 'center', padding: '3rem 1rem', color: '#64748b', flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center' },
    overlay: { position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.75)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 1000, padding: '1rem' },
    modal: { background: '#1e293b', borderRadius: '12px', padding: '1.5rem', width: '100%', maxWidth: '560px', maxHeight: '90vh', overflowY: 'auto', border: '1px solid #334155' },
    modalHeader: { display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.25rem' },
    closeBtn: { background: 'transparent', border: 'none', color: '#94a3b8', cursor: 'pointer', fontSize: '1.2rem', padding: '0' },
    formGrid: { display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.75rem', marginBottom: '0.75rem' },
    label: { display: 'block', marginBottom: '0.3rem', color: '#94a3b8', fontSize: '0.8rem', fontWeight: '600' },
    input: { width: '100%', padding: '0.45rem 0.65rem', borderRadius: '6px', border: '1px solid #334155', background: '#0f172a', color: 'white', fontSize: '0.88rem', boxSizing: 'border-box', outline: 'none' },
    btnPrimary: { padding: '0.4rem 1rem', borderRadius: '6px', border: 'none', background: '#3b82f6', color: 'white', cursor: 'pointer', fontWeight: '600', fontSize: '0.88rem' },
    btnSmall: { padding: '0.25rem 0.65rem', borderRadius: '5px', border: '1px solid rgba(255,255,255,0.1)', background: 'rgba(255,255,255,0.05)', color: '#cbd5e1', cursor: 'pointer', fontSize: '0.78rem' },
    filterBtn: { padding: '0.25rem 0.6rem', borderRadius: '5px', border: 'none', cursor: 'pointer', fontSize: '0.8rem', transition: 'all 0.15s' },
    banner: { display: 'flex', justifyContent: 'space-between', alignItems: 'center', background: 'rgba(59,130,246,0.12)', border: '1px solid rgba(59,130,246,0.3)', borderRadius: '8px', padding: '0.65rem 1rem', marginTop: '0.75rem', fontSize: '0.88rem', color: '#93c5fd' },
};

export default Quality;
