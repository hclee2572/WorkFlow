import React, { useEffect, useState, useCallback } from 'react';
import SiteProjectTree from '../components/SiteProjectTree';


const API = 'http://localhost:5000/api';

const STATUS_CONFIG = {
    Scheduled:   { label: '예정',     color: '#94a3b8', bg: '#94a3b820' },
    'In Progress': { label: '진행중', color: '#3b82f6', bg: '#3b82f620' },
    Completed:   { label: '완료',     color: '#22c55e', bg: '#22c55e20' },
    Delayed:     { label: '지연',     color: '#ef4444', bg: '#ef444420' },
};

const WO_STATUS_CONFIG = {
    Assigned:      { label: '배정됨',   color: '#f59e0b' },
    'In Progress': { label: '진행중',   color: '#3b82f6' },
    InspectReady:  { label: '검수요청', color: '#8b5cf6' },
    Completed:     { label: '완료',     color: '#22c55e' },
};

// ────────────────────────────────────────────────
// 마스터플랜 등록/수정 모달
// ────────────────────────────────────────────────
const PlanModal = ({ editPlan, onClose, onSaved }) => {
    const isEdit = !!editPlan;
    const today = new Date().toISOString().split('T')[0];
    const [form, setForm] = useState({
        taskName: editPlan?.taskName || '',
        startDate: editPlan?.startDate || today,
        endDate: editPlan?.endDate || today,
        status: editPlan?.status || 'Scheduled',
        ProjectId: editPlan?.ProjectId || 1,
    });
    const [loading, setLoading] = useState(false);

    const handleSubmit = async (e) => {
        e.preventDefault();
        if (!form.taskName) { alert('공정명을 입력해주세요.'); return; }
        setLoading(true);
        try {
            const url = isEdit ? `${API}/masterplans/${editPlan.id}` : `${API}/masterplans`;
            const method = isEdit ? 'PUT' : 'POST';
            const res = await fetch(url, {
                method,
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(form)
            });
            const data = await res.json();
            if (!res.ok) { alert(data.error || '저장 실패'); return; }
            onSaved();
        } catch (e) { alert('오류: ' + e.message); }
        finally { setLoading(false); }
    };

    return (
        <div style={S.overlay}>
            <div style={{ ...S.modal, maxWidth: '440px' }}>
                <div style={S.modalHeader}>
                    <h3 style={{ margin: 0 }}>{isEdit ? '📝 공정 수정' : '📅 공정 등록 (Master Schedule)'}</h3>
                    <button onClick={onClose} style={S.closeBtn}>✕</button>
                </div>
                <form onSubmit={handleSubmit}>
                    <label style={S.label}>공정명 *</label>
                    <input style={S.input} value={form.taskName} onChange={e => setForm(f => ({ ...f, taskName: e.target.value }))} placeholder="예: 기초 공사, 구조물 조립" required />
                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.75rem', marginTop: '0.75rem' }}>
                        <div>
                            <label style={S.label}>시작일</label>
                            <input type="date" style={S.input} value={form.startDate} onChange={e => setForm(f => ({ ...f, startDate: e.target.value }))} />
                        </div>
                        <div>
                            <label style={S.label}>종료일</label>
                            <input type="date" style={S.input} value={form.endDate} onChange={e => setForm(f => ({ ...f, endDate: e.target.value }))} />
                        </div>
                    </div>
                    {isEdit && (
                        <div style={{ marginTop: '0.75rem' }}>
                            <label style={S.label}>상태</label>
                            <select style={S.input} value={form.status} onChange={e => setForm(f => ({ ...f, status: e.target.value }))}>
                                {Object.entries(STATUS_CONFIG).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}
                            </select>
                        </div>
                    )}
                    <button type="submit" disabled={loading} style={{ ...S.btnPrimary, width: '100%', marginTop: '1.25rem', padding: '0.6rem' }}>
                        {loading ? '저장중...' : isEdit ? '수정 저장' : '공정 등록'}
                    </button>
                </form>
            </div>
        </div>
    );
};

// ────────────────────────────────────────────────
// 작업지시서 등록/수정 모달
// ────────────────────────────────────────────────
const WorkOrderModal = ({ plans, editWo, onClose, onSaved }) => {
    const isEdit = !!editWo;
    const [form, setForm] = useState({
        instruction: editWo?.instruction || '',
        teamName: editWo?.teamName || '',
        status: editWo?.status || 'Assigned',
        MasterPlanId: editWo?.MasterPlanId || (plans[0]?.id || ''),
    });
    const [loading, setLoading] = useState(false);

    const handleSubmit = async (e) => {
        e.preventDefault();
        if (!form.instruction) { alert('작업 내용을 입력해주세요.'); return; }
        if (!form.MasterPlanId) { alert('마스터 공정을 선택해주세요.'); return; }
        setLoading(true);
        try {
            const url = isEdit ? `${API}/work-orders/${editWo.id}` : `${API}/work-orders`;
            const method = isEdit ? 'PUT' : 'POST';
            const res = await fetch(url, {
                method,
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(form)
            });
            const data = await res.json();
            if (!res.ok) { alert(data.error || '저장 실패'); return; }
            onSaved();
        } catch (e) { alert('오류: ' + e.message); }
        finally { setLoading(false); }
    };

    return (
        <div style={S.overlay}>
            <div style={{ ...S.modal, maxWidth: '480px' }}>
                <div style={S.modalHeader}>
                    <h3 style={{ margin: 0 }}>{isEdit ? '🔧 작업지시서 수정' : '📋 작업지시서 생성'}</h3>
                    <button onClick={onClose} style={S.closeBtn}>✕</button>
                </div>
                <form onSubmit={handleSubmit}>
                    <label style={S.label}>연결 공정 (Master Plan) *</label>
                    <select style={S.input} value={form.MasterPlanId} onChange={e => setForm(f => ({ ...f, MasterPlanId: e.target.value }))} required>
                        <option value="">— 공정 선택 —</option>
                        {plans.map(p => (
                            <option key={p.id} value={p.id}>
                                {p.taskName} ({p.startDate} ~ {p.endDate})
                            </option>
                        ))}
                    </select>

                    <label style={{ ...S.label, marginTop: '0.75rem' }}>작업 내용 *</label>
                    <textarea
                        style={{ ...S.input, minHeight: '90px', resize: 'vertical', marginBottom: 0 }}
                        value={form.instruction}
                        onChange={e => setForm(f => ({ ...f, instruction: e.target.value }))}
                        placeholder="구체적인 작업 내용을 입력하세요&#10;예: H-Beam 기초 용접 작업 (도면 A-01 기준)"
                        required
                    />

                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.75rem', marginTop: '0.75rem' }}>
                        <div>
                            <label style={S.label}>담당 팀</label>
                            <input style={S.input} value={form.teamName} onChange={e => setForm(f => ({ ...f, teamName: e.target.value }))} placeholder="예: A팀, 용접팀" />
                        </div>
                        {isEdit && (
                            <div>
                                <label style={S.label}>상태</label>
                                <select style={S.input} value={form.status} onChange={e => setForm(f => ({ ...f, status: e.target.value }))}>
                                    {Object.entries(WO_STATUS_CONFIG).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}
                                </select>
                            </div>
                        )}
                    </div>

                    <button type="submit" disabled={loading} style={{ ...S.btnPrimary, width: '100%', marginTop: '1.25rem', padding: '0.6rem' }}>
                        {loading ? '저장중...' : isEdit ? '수정 저장' : '작업지시서 발행'}
                    </button>
                </form>
            </div>
        </div>
    );
};

// ────────────────────────────────────────────────
// Main Component
// ────────────────────────────────────────────────
const Construction = () => {
    const [treeNode, setTreeNode] = useState(null);
    const [plans, setPlans] = useState([]);
    const [workOrders, setWorkOrders] = useState([]);
    const [activeTab, setActiveTab] = useState('schedule');
    const [showPlanModal, setShowPlanModal] = useState(false);
    const [showWoModal, setShowWoModal] = useState(false);
    const [editPlan, setEditPlan] = useState(null);
    const [editWo, setEditWo] = useState(null);

    const fetchAll = useCallback(() => {
        fetch(`${API}/masterplans`).then(r => r.json()).then(d => setPlans(Array.isArray(d) ? d : [])).catch(console.error);
        fetch(`${API}/work-orders`).then(r => r.json()).then(d => setWorkOrders(Array.isArray(d) ? d : [])).catch(console.error);
    }, []);

    useEffect(() => { fetchAll(); }, [fetchAll]);

    const handleDeletePlan = async (id) => {
        if (!confirm('이 공정을 삭제하시겠습니까? 연결된 작업지시서도 영향을 받을 수 있습니다.')) return;
        await fetch(`${API}/masterplans/${id}`, { method: 'DELETE' });
        fetchAll();
    };

    const handleDeleteWo = async (id) => {
        if (!confirm('이 작업지시서를 삭제하시겠습니까?')) return;
        await fetch(`${API}/work-orders/${id}`, { method: 'DELETE' });
        fetchAll();
    };

    const handleStatusChange = async (woId, newStatus) => {
        await fetch(`${API}/work-orders/${woId}/status`, {
            method: 'PATCH',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ status: newStatus })
        });
        fetchAll();
    };

    // 집계 stats
    const stats = {
        totalPlan: plans.length,
        inProgress: plans.filter(p => p.status === 'In Progress').length,
        delayed: plans.filter(p => p.status === 'Delayed').length,
        totalWo: workOrders.length,
        completed: workOrders.filter(w => w.status === 'Completed').length,
        inspectReady: workOrders.filter(w => w.status === 'InspectReady').length,
    };

    const tabs = [
        { id: 'schedule', label: '📅 마스터 스케줄' },
        { id: 'workorders', label: '📋 작업지시서' },
    ];

    return (
        <div style={{ display: 'flex', flexDirection: 'column', height: 'calc(100vh - 1rem)' }}>
            <div className="page-header">
                <h1>공사 관리 (Construction)</h1>
                <div style={{ display: 'flex', gap: '0.5rem' }}>
                    <button style={{ ...S.btnSecondary }} onClick={() => { setEditPlan(null); setShowPlanModal(true); }}>+ 공정 등록</button>
                    <button style={{ ...S.btnPrimary }} onClick={() => { setEditWo(null); setShowWoModal(true); }}>+ 작업지시서 생성</button>
                </div>
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: '220px 1fr', gap: '0.75rem', flex: 1, minHeight: 0 }}>
                <SiteProjectTree selectedNode={treeNode} onSelect={setTreeNode} />
                <div style={{ overflowY: 'auto', display: 'flex', flexDirection: 'column' }}>

            {/* KPI 통계 */}
            <div style={S.kpiRow}>
                {[
                    { label: '전체 공정', value: stats.totalPlan, color: '#94a3b8' },
                    { label: '진행중 공정', value: stats.inProgress, color: '#3b82f6' },
                    { label: '지연 공정', value: stats.delayed, color: '#ef4444' },
                    { label: '전체 작업지시', value: stats.totalWo, color: '#94a3b8' },
                    { label: '완료된 WO', value: stats.completed, color: '#22c55e' },
                    { label: '검수 요청', value: stats.inspectReady, color: '#8b5cf6' },
                ].map(k => (
                    <div key={k.label} style={S.kpiCard}>
                        <div style={{ fontSize: '1.5rem', fontWeight: 'bold', color: k.color }}>{k.value}</div>
                        <div style={{ fontSize: '0.75rem', color: '#64748b', marginTop: '0.2rem' }}>{k.label}</div>
                    </div>
                ))}
            </div>

            {/* 탭 */}
            <div style={S.tabBar}>
                {tabs.map(t => (
                    <button key={t.id} onClick={() => setActiveTab(t.id)}
                        style={{ ...S.tabBtn, ...(activeTab === t.id ? S.tabBtnActive : {}) }}>
                        {t.label}
                    </button>
                ))}
            </div>

            {/* 탭 콘텐츠 */}
            <div className="card glass-panel" style={{ flex: 1, overflowY: 'auto' }}>
                {activeTab === 'schedule' && (
                    <>
                        <h3 style={S.sectionTitle}>📅 마스터 스케줄</h3>
                        {plans.length === 0 ? (
                            <div style={S.empty}>
                                <div style={{ fontSize: '2rem', marginBottom: '0.5rem' }}>📅</div>
                                등록된 공정이 없습니다.
                                <button style={{ ...S.btnPrimary, marginTop: '1rem' }} onClick={() => setShowPlanModal(true)}>+ 첫 공정 등록</button>
                            </div>
                        ) : (
                            <table style={S.table}>
                                <thead>
                                    <tr style={S.thead}>
                                        <th style={S.th}>공정명</th>
                                        <th style={S.th}>시작일</th>
                                        <th style={S.th}>종료일</th>
                                        <th style={{ ...S.th, textAlign: 'center' }}>상태</th>
                                        <th style={{ ...S.th, textAlign: 'right' }}>WO 수</th>
                                        <th style={{ ...S.th, textAlign: 'center' }}>작업</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {plans.map(plan => {
                                        const sc = STATUS_CONFIG[plan.status] || STATUS_CONFIG.Scheduled;
                                        const woCount = workOrders.filter(w => w.MasterPlanId === plan.id).length;
                                        return (
                                            <tr key={plan.id} style={S.tr}>
                                                <td style={{ ...S.td, fontWeight: '600' }}>{plan.taskName}</td>
                                                <td style={{ ...S.td, color: '#94a3b8' }}>{plan.startDate}</td>
                                                <td style={{ ...S.td, color: '#94a3b8' }}>{plan.endDate}</td>
                                                <td style={{ ...S.td, textAlign: 'center' }}>
                                                    <span style={{ ...S.badge, background: sc.bg, color: sc.color, border: `1px solid ${sc.color}` }}>{sc.label}</span>
                                                </td>
                                                <td style={{ ...S.td, textAlign: 'right', color: woCount > 0 ? '#3b82f6' : '#64748b' }}>
                                                    {woCount > 0 ? `${woCount}건` : '—'}
                                                </td>
                                                <td style={{ ...S.td, textAlign: 'center' }}>
                                                    <div style={{ display: 'flex', gap: '0.4rem', justifyContent: 'center' }}>
                                                        <button style={S.btnSmall} onClick={() => { setEditPlan(plan); setShowPlanModal(true); }}>수정</button>
                                                        <button style={{ ...S.btnSmall, color: '#f87171' }} onClick={() => handleDeletePlan(plan.id)}>삭제</button>
                                                    </div>
                                                </td>
                                            </tr>
                                        );
                                    })}
                                </tbody>
                            </table>
                        )}
                    </>
                )}

                {activeTab === 'workorders' && (
                    <>
                        <h3 style={S.sectionTitle}>📋 작업지시서 목록</h3>
                        {workOrders.length === 0 ? (
                            <div style={S.empty}>
                                <div style={{ fontSize: '2rem', marginBottom: '0.5rem' }}>📋</div>
                                등록된 작업지시서가 없습니다.
                                <button style={{ ...S.btnPrimary, marginTop: '1rem' }} onClick={() => setShowWoModal(true)}>+ 작업지시서 생성</button>
                            </div>
                        ) : (
                            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
                                {workOrders.map(wo => {
                                    const wsc = WO_STATUS_CONFIG[wo.status] || WO_STATUS_CONFIG.Assigned;
                                    const linkedPlan = plans.find(p => p.id === wo.MasterPlanId);
                                    return (
                                        <div key={wo.id} style={{ ...S.woCard, borderLeft: `4px solid ${wsc.color}` }}>
                                            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '1rem' }}>
                                                <div style={{ flex: 1 }}>
                                                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '0.3rem', flexWrap: 'wrap' }}>
                                                        <span style={{ ...S.badge, background: wsc.color + '20', color: wsc.color, border: `1px solid ${wsc.color}` }}>
                                                            {wsc.label}
                                                        </span>
                                                        {wo.teamName && (
                                                            <span style={{ ...S.badge, background: 'rgba(255,255,255,0.06)', color: '#94a3b8', border: '1px solid rgba(255,255,255,0.1)' }}>
                                                                🏗️ {wo.teamName}
                                                            </span>
                                                        )}
                                                        {linkedPlan && (
                                                            <span style={{ fontSize: '0.78rem', color: '#64748b' }}>📅 {linkedPlan.taskName}</span>
                                                        )}
                                                    </div>
                                                    <div style={{ fontSize: '0.92rem', color: '#e2e8f0', lineHeight: 1.5 }}>
                                                        {wo.instruction}
                                                    </div>
                                                    <div style={{ fontSize: '0.78rem', color: '#64748b', marginTop: '0.35rem' }}>
                                                        WO #{wo.id} · {new Date(wo.createdAt).toLocaleDateString('ko-KR')}
                                                    </div>
                                                </div>

                                                {/* 상태 변경 드롭다운 + 액션 버튼 */}
                                                <div style={{ display: 'flex', flexDirection: 'column', gap: '0.4rem', alignItems: 'flex-end', flexShrink: 0 }}>
                                                    <select
                                                        value={wo.status}
                                                        onChange={e => handleStatusChange(wo.id, e.target.value)}
                                                        style={{ ...S.statusSelect, borderColor: wsc.color + '60', color: wsc.color }}
                                                    >
                                                        {Object.entries(WO_STATUS_CONFIG).map(([k, v]) => (
                                                            <option key={k} value={k}>{v.label}</option>
                                                        ))}
                                                    </select>
                                                    <div style={{ display: 'flex', gap: '0.3rem' }}>
                                                        <button style={S.btnSmall} onClick={() => { setEditWo(wo); setShowWoModal(true); }}>수정</button>
                                                        <button style={{ ...S.btnSmall, color: '#f87171' }} onClick={() => handleDeleteWo(wo.id)}>삭제</button>
                                                    </div>
                                                </div>
                                            </div>
                                        </div>
                                    );
                                })}
                            </div>
                        )}
                    </>
                )}
            </div>

            {showPlanModal && (
                <PlanModal editPlan={editPlan} onClose={() => { setShowPlanModal(false); setEditPlan(null); }} onSaved={() => { setShowPlanModal(false); setEditPlan(null); fetchAll(); }} />
            )}
            {showWoModal && (
                <WorkOrderModal plans={plans} editWo={editWo} onClose={() => { setShowWoModal(false); setEditWo(null); }} onSaved={() => { setShowWoModal(false); setEditWo(null); fetchAll(); }} />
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
    kpiRow: { display: 'flex', gap: '0.6rem', marginBottom: '1rem', flexWrap: 'wrap' },
    kpiCard: { flex: '1 1 80px', background: 'rgba(255,255,255,0.04)', border: '1px solid rgba(255,255,255,0.07)', borderRadius: '10px', padding: '0.75rem 1rem', textAlign: 'center' },
    tabBar: { display: 'flex', gap: '0.25rem', marginBottom: '0.75rem', background: 'rgba(255,255,255,0.03)', borderRadius: '8px', padding: '0.2rem' },
    tabBtn: { flex: 1, padding: '0.55rem 1rem', borderRadius: '6px', border: 'none', background: 'transparent', color: '#94a3b8', cursor: 'pointer', fontWeight: '500', fontSize: '0.9rem', transition: 'all 0.15s' },
    tabBtnActive: { background: '#3b82f6', color: 'white' },
    sectionTitle: { color: '#e2e8f0', marginTop: 0, marginBottom: '1rem', fontSize: '1rem', fontWeight: '600' },
    table: { width: '100%', borderCollapse: 'collapse', fontSize: '0.9rem' },
    thead: { borderBottom: '1px solid #334155' },
    th: { padding: '0.6rem 0.75rem', textAlign: 'left', color: '#94a3b8', fontWeight: '600', fontSize: '0.8rem' },
    tr: { borderBottom: '1px solid rgba(255,255,255,0.04)', transition: 'background 0.1s' },
    td: { padding: '0.65rem 0.75rem', verticalAlign: 'middle' },
    badge: { display: 'inline-block', padding: '0.15rem 0.55rem', borderRadius: '12px', fontSize: '0.75rem', fontWeight: '700' },
    woCard: { background: 'rgba(255,255,255,0.03)', border: '1px solid rgba(255,255,255,0.07)', borderRadius: '8px', padding: '0.85rem 1rem' },
    empty: { textAlign: 'center', padding: '3rem 1rem', color: '#64748b', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', minHeight: '200px' },
    overlay: { position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.75)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 1000, padding: '1rem' },
    modal: { background: '#1e293b', borderRadius: '12px', padding: '1.5rem', width: '100%', maxHeight: '90vh', overflowY: 'auto', border: '1px solid #334155' },
    modalHeader: { display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.25rem' },
    closeBtn: { background: 'transparent', border: 'none', color: '#94a3b8', cursor: 'pointer', fontSize: '1.2rem' },
    label: { display: 'block', marginBottom: '0.3rem', color: '#94a3b8', fontSize: '0.8rem', fontWeight: '600' },
    input: { width: '100%', padding: '0.45rem 0.65rem', borderRadius: '6px', border: '1px solid #334155', background: '#0f172a', color: 'white', fontSize: '0.88rem', boxSizing: 'border-box', outline: 'none' },
    btnPrimary: { padding: '0.4rem 1rem', borderRadius: '6px', border: 'none', background: '#3b82f6', color: 'white', cursor: 'pointer', fontWeight: '600', fontSize: '0.88rem' },
    btnSecondary: { padding: '0.4rem 1rem', borderRadius: '6px', border: '1px solid #475569', background: 'transparent', color: '#cbd5e1', cursor: 'pointer', fontWeight: '600', fontSize: '0.88rem' },
    btnSmall: { padding: '0.25rem 0.65rem', borderRadius: '5px', border: '1px solid rgba(255,255,255,0.1)', background: 'rgba(255,255,255,0.05)', color: '#cbd5e1', cursor: 'pointer', fontSize: '0.78rem' },
    statusSelect: { background: '#0f172a', border: '1px solid', color: 'white', borderRadius: '6px', padding: '0.3rem 0.5rem', fontSize: '0.82rem', cursor: 'pointer', outline: 'none' },
};

export default Construction;
