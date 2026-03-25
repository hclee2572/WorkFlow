import React, { useState } from 'react';
import { useProject } from '../context/ProjectContext';

const API = 'http://localhost:5000/api';

const STATUS_COLORS = {
    Active: { bg: 'rgba(34,197,94,0.15)', text: '#4ade80', border: 'rgba(34,197,94,0.3)' },
    Planning: { bg: 'rgba(99,102,241,0.15)', text: '#818cf8', border: 'rgba(99,102,241,0.3)' },
    Completed: { bg: 'rgba(148,163,184,0.1)', text: '#94a3b8', border: 'rgba(148,163,184,0.2)' },
    OnHold: { bg: 'rgba(251,191,36,0.1)', text: '#fbbf24', border: 'rgba(251,191,36,0.2)' },
};

const SiteProjectAdmin = () => {
    const { sites, allProjects, refreshSites, refreshAllProjects } = useProject();

    // 현장 폼
    const [siteForm, setSiteForm] = useState({ name: '', location: '', description: '' });
    const [siteEdit, setSiteEdit] = useState(null);
    const [savingSite, setSavingSite] = useState(false);

    // 프로젝트 폼
    const [projForm, setProjForm] = useState({ name: '', SiteId: '', status: 'Planning', startDate: '', endDate: '' });
    const [projEdit, setProjEdit] = useState(null);
    const [savingProj, setSavingProj] = useState(false);

    const [activeTab, setActiveTab] = useState('sites');
    const [deleteSiteConfirm, setDeleteSiteConfirm] = useState(null); // id
    const [deleteProjConfirm, setDeleteProjConfirm] = useState(null); // id

    /* ── 현장 저장 ── */
    const handleSiteSave = async () => {
        if (!siteForm.name.trim()) { alert('현장명을 입력하세요.'); return; }
        setSavingSite(true);
        try {
            const url = siteEdit ? `${API}/sites/${siteEdit.id}` : `${API}/sites`;
            const method = siteEdit ? 'PUT' : 'POST';
            const res = await fetch(url, {
                method,
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(siteForm)
            });
            if (!res.ok) throw new Error((await res.json()).error);
            await refreshSites();
            await refreshAllProjects();
            setSiteForm({ name: '', location: '', description: '' });
            setSiteEdit(null);
        } catch (e) { alert('저장 실패: ' + e.message); }
        finally { setSavingSite(false); }
    };

    const handleSiteEdit = (s) => {
        setSiteEdit(s);
        setSiteForm({ name: s.name, location: s.location || '', description: s.description || '' });
    };

    const handleSiteDelete = async (id) => {
        try {
            const res = await fetch(`${API}/sites/${id}`, { method: 'DELETE' });
            if (!res.ok) throw new Error((await res.json().catch(() => ({}))).error || `HTTP ${res.status}`);
            await refreshSites();
            await refreshAllProjects();
        } catch (e) { alert('삭제 실패: ' + e.message); }
        finally { setDeleteSiteConfirm(null); }
    };

    /* ── 프로젝트 저장 ── */
    const handleProjSave = async () => {
        if (!projForm.name.trim()) { alert('프로젝트명을 입력하세요.'); return; }
        if (!projForm.SiteId) { alert('현장을 선택하세요.'); return; }
        setSavingProj(true);
        try {
            const url = projEdit ? `${API}/projects/${projEdit.id}` : `${API}/projects`;
            const method = projEdit ? 'PUT' : 'POST';
            const res = await fetch(url, {
                method,
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(projForm)
            });
            if (!res.ok) throw new Error((await res.json().catch(() => ({}))).error || `HTTP ${res.status}`);
            await refreshAllProjects();
            setProjForm({ name: '', SiteId: '', status: 'Planning', startDate: '', endDate: '' });
            setProjEdit(null);
        } catch (e) { alert('저장 실패: ' + e.message); }
        finally { setSavingProj(false); }
    };

    const handleProjEdit = (p) => {
        setProjEdit(p);
        // SiteId를 String으로 변환 — select value는 항상 string 비교
        setProjForm({
            name: p.name,
            SiteId: String(p.SiteId || ''),
            status: p.status || 'Planning',
            startDate: p.startDate || '',
            endDate: p.endDate || ''
        });
    };

    const handleProjDelete = async (id) => {
        try {
            const res = await fetch(`${API}/projects/${id}`, { method: 'DELETE' });
            if (!res.ok) {
                const err = await res.json().catch(() => ({}));
                throw new Error(err.error || `HTTP ${res.status}`);
            }
            await refreshAllProjects();
        } catch (e) { alert('삭제 실패: ' + e.message); }
        finally { setDeleteProjConfirm(null); }
    };

    return (
        <div>
            <div className="page-header">
                <h1>⚙️ 현장 / 프로젝트 관리</h1>
            </div>

            {/* 탭 */}
            <div style={{ display: 'flex', gap: '0.5rem', marginBottom: '1.5rem' }}>
                {[
                    { key: 'sites',    label: '🏗️ 현장 관리' },
                    { key: 'projects', label: '📋 프로젝트 관리' }
                ].map(t => (
                    <button
                        key={t.key}
                        onClick={() => setActiveTab(t.key)}
                        style={{
                            padding: '0.5rem 1.25rem',
                            borderRadius: '8px',
                            border: '1px solid',
                            borderColor: activeTab === t.key ? '#6366f1' : 'rgba(255,255,255,0.1)',
                            background: activeTab === t.key ? 'rgba(99,102,241,0.2)' : 'transparent',
                            color: activeTab === t.key ? '#f8fafc' : '#94a3b8',
                            cursor: 'pointer', fontWeight: activeTab === t.key ? 600 : 400
                        }}
                    >{t.label}</button>
                ))}
            </div>

            {/* ── 현장 관리 ── */}
            {activeTab === 'sites' && (
                <div style={{ display: 'grid', gridTemplateColumns: '360px 1fr', gap: '1.5rem' }}>
                    {/* 등록 폼 */}
                    <div className="card glass-panel">
                        <h3 style={{ margin: '0 0 1rem' }}>{siteEdit ? '✏️ 현장 수정' : '➕ 현장 등록'}</h3>
                        {[
                            { field: 'name',        label: '현장명 *',     placeholder: '예: 삼성전자 고덕' },
                            { field: 'location',    label: '위치/주소',    placeholder: '예: 경기도 평택시' },
                            { field: 'description', label: '비고',         placeholder: '메모' }
                        ].map(({ field, label, placeholder }) => (
                            <div key={field} style={{ marginBottom: '0.75rem' }}>
                                <label style={formLabel}>{label}</label>
                                {field === 'description' ? (
                                    <textarea
                                        value={siteForm[field]}
                                        onChange={e => setSiteForm(p => ({ ...p, [field]: e.target.value }))}
                                        placeholder={placeholder}
                                        style={{ ...formInput, minHeight: '70px', resize: 'vertical' }}
                                    />
                                ) : (
                                    <input
                                        type="text"
                                        value={siteForm[field]}
                                        onChange={e => setSiteForm(p => ({ ...p, [field]: e.target.value }))}
                                        placeholder={placeholder}
                                        style={formInput}
                                    />
                                )}
                            </div>
                        ))}
                        <div style={{ display: 'flex', gap: '0.5rem', marginTop: '0.5rem' }}>
                            {siteEdit && (
                                <button
                                    style={{ background: 'rgba(255,255,255,0.08)', color: '#94a3b8' }}
                                    onClick={() => { setSiteEdit(null); setSiteForm({ name: '', location: '', description: '' }); }}
                                >취소</button>
                            )}
                            <button onClick={handleSiteSave} disabled={savingSite} style={{ flex: 1 }}>
                                {savingSite ? '저장 중...' : siteEdit ? '수정 저장' : '현장 등록'}
                            </button>
                        </div>
                    </div>

                    {/* 현장 목록 */}
                    <div className="card glass-panel">
                        <h3 style={{ margin: '0 0 1rem' }}>현장 목록 ({sites.length}개)</h3>
                        {sites.length === 0 ? (
                            <p style={{ color: '#94a3b8' }}>등록된 현장이 없습니다.</p>
                        ) : (
                            <table style={{ width: '100%', borderCollapse: 'collapse' }}>
                                <thead>
                                    <tr style={{ borderBottom: '1px solid #475569' }}>
                                        {['현장명', '위치', '프로젝트 수', '작업'].map(h => (
                                            <th key={h} style={th}>{h}</th>
                                        ))}
                                    </tr>
                                </thead>
                                <tbody>
                                    {sites.map(s => {
                                        const pCount = allProjects.filter(p => p.SiteId === s.id).length;
                                        return (
                                            <tr key={s.id} style={rowStyle}>
                                                <td style={td}>
                                                    <span style={{ fontWeight: 600 }}>{s.name}</span>
                                                    {s.description && <div style={{ fontSize: '0.75rem', color: '#64748b' }}>{s.description}</div>}
                                                </td>
                                                <td style={{ ...td, color: '#94a3b8' }}>{s.location || '-'}</td>
                                                <td style={td}>
                                                    <span style={{ ...badge, background: 'rgba(99,102,241,0.15)', color: '#818cf8', border: '1px solid rgba(99,102,241,0.3)' }}>
                                                        {pCount}개
                                                    </span>
                                                </td>
                                                <td style={td}>
                                                    <div style={{ display: 'flex', gap: '0.35rem', alignItems: 'center' }}>
                                                        {deleteSiteConfirm === s.id ? (
                                                            <>
                                                                <span style={{ fontSize: '0.75rem', color: '#f87171' }}>삭제?</span>
                                                                <button style={confirmBtn} onClick={() => handleSiteDelete(s.id)}>확인</button>
                                                                <button style={cancelConfirmBtn} onClick={() => setDeleteSiteConfirm(null)}>취소</button>
                                                            </>
                                                        ) : (
                                                            <>
                                                                <button style={editBtn} onClick={() => handleSiteEdit(s)}>수정</button>
                                                                <button style={deleteBtn} onClick={() => setDeleteSiteConfirm(s.id)}>삭제</button>
                                                            </>
                                                        )}
                                                    </div>
                                                </td>
                                            </tr>
                                        );
                                    })}
                                </tbody>
                            </table>
                        )}
                    </div>
                </div>
            )}

            {/* ── 프로젝트 관리 ── */}
            {activeTab === 'projects' && (
                <div style={{ display: 'grid', gridTemplateColumns: '380px 1fr', gap: '1.5rem' }}>
                    {/* 등록 폼 */}
                    <div className="card glass-panel">
                        <h3 style={{ margin: '0 0 1rem' }}>{projEdit ? '✏️ 프로젝트 수정' : '➕ 프로젝트 등록'}</h3>

                        <div style={{ marginBottom: '0.75rem' }}>
                            <label style={formLabel}>현장 *</label>
                            <select
                                value={projForm.SiteId}
                                onChange={e => setProjForm(p => ({ ...p, SiteId: e.target.value }))}
                                style={formInput}
                            >
                                <option value="">-- 현장 선택 --</option>
                                {sites.map(s => <option key={s.id} value={s.id}>{s.name}</option>)}
                            </select>
                        </div>

                        <div style={{ marginBottom: '0.75rem' }}>
                            <label style={formLabel}>프로젝트명 *</label>
                            <input type="text" value={projForm.name} onChange={e => setProjForm(p => ({ ...p, name: e.target.value }))} placeholder="예: 정수장 프로젝트" style={formInput} />
                        </div>

                        <div style={{ marginBottom: '0.75rem' }}>
                            <label style={formLabel}>상태</label>
                            <select value={projForm.status} onChange={e => setProjForm(p => ({ ...p, status: e.target.value }))} style={formInput}>
                                {['Planning', 'Active', 'Completed', 'OnHold'].map(s => <option key={s} value={s}>{s}</option>)}
                            </select>
                        </div>

                        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.5rem', marginBottom: '0.75rem' }}>
                            <div>
                                <label style={formLabel}>시작일</label>
                                <input type="date" value={projForm.startDate} onChange={e => setProjForm(p => ({ ...p, startDate: e.target.value }))} style={formInput} />
                            </div>
                            <div>
                                <label style={formLabel}>종료 예정일</label>
                                <input type="date" value={projForm.endDate} onChange={e => setProjForm(p => ({ ...p, endDate: e.target.value }))} style={formInput} />
                            </div>
                        </div>

                        <div style={{ display: 'flex', gap: '0.5rem', marginTop: '0.5rem' }}>
                            {projEdit && (
                                <button
                                    style={{ background: 'rgba(255,255,255,0.08)', color: '#94a3b8' }}
                                    onClick={() => { setProjEdit(null); setProjForm({ name: '', SiteId: '', status: 'Planning', startDate: '', endDate: '' }); }}
                                >취소</button>
                            )}
                            <button onClick={handleProjSave} disabled={savingProj} style={{ flex: 1 }}>
                                {savingProj ? '저장 중...' : projEdit ? '수정 저장' : '프로젝트 등록'}
                            </button>
                        </div>
                    </div>

                    {/* 프로젝트 목록 */}
                    <div className="card glass-panel">
                        <h3 style={{ margin: '0 0 1rem' }}>프로젝트 목록 ({allProjects.length}개)</h3>
                        {allProjects.length === 0 ? (
                            <p style={{ color: '#94a3b8' }}>등록된 프로젝트가 없습니다.</p>
                        ) : (
                            <table style={{ width: '100%', borderCollapse: 'collapse' }}>
                                <thead>
                                    <tr style={{ borderBottom: '1px solid #475569' }}>
                                        {['현장', '프로젝트명', '상태', '기간', '작업'].map(h => (
                                            <th key={h} style={th}>{h}</th>
                                        ))}
                                    </tr>
                                </thead>
                                <tbody>
                                    {allProjects.map(p => {
                                        const site = sites.find(s => s.id === p.SiteId);
                                        const sc = STATUS_COLORS[p.status] || STATUS_COLORS.Planning;
                                        return (
                                            <tr key={p.id} style={rowStyle}>
                                                <td style={{ ...td, color: '#818cf8', fontSize: '0.82rem' }}>{site?.name || '-'}</td>
                                                <td style={td}><span style={{ fontWeight: 600 }}>{p.name}</span></td>
                                                <td style={td}>
                                                    <span style={{ ...badge, background: sc.bg, color: sc.text, border: `1px solid ${sc.border}` }}>{p.status}</span>
                                                </td>
                                                <td style={{ ...td, fontSize: '0.78rem', color: '#64748b' }}>
                                                    {p.startDate ? p.startDate : '-'} ~ {p.endDate ? p.endDate : '-'}
                                                </td>
                                                <td style={td}>
                                                    <div style={{ display: 'flex', gap: '0.35rem', alignItems: 'center' }}>
                                                        {deleteProjConfirm === p.id ? (
                                                            <>
                                                                <span style={{ fontSize: '0.75rem', color: '#f87171' }}>삭제?</span>
                                                                <button style={confirmBtn} onClick={() => handleProjDelete(p.id)}>확인</button>
                                                                <button style={cancelConfirmBtn} onClick={() => setDeleteProjConfirm(null)}>취소</button>
                                                            </>
                                                        ) : (
                                                            <>
                                                                <button style={editBtn} onClick={() => handleProjEdit(p)}>수정</button>
                                                                <button style={deleteBtn} onClick={() => setDeleteProjConfirm(p.id)}>삭제</button>
                                                            </>
                                                        )}
                                                    </div>
                                                </td>
                                            </tr>
                                        );
                                    })}
                                </tbody>
                            </table>
                        )}
                    </div>
                </div>
            )}
        </div>
    );
};

/* 스타일 */
const formLabel = { fontSize: '0.82rem', color: '#94a3b8', display: 'block', marginBottom: '0.3rem' };
const formInput = { width: '100%', background: '#0f172a', border: '1px solid rgba(255,255,255,0.15)', borderRadius: '8px', padding: '0.55rem 0.85rem', color: '#f8fafc', fontSize: '0.9rem', outline: 'none', boxSizing: 'border-box' };
const th = { padding: '0.5rem 0.75rem', color: '#94a3b8', fontWeight: 600, fontSize: '0.8rem', textAlign: 'left' };
const td = { padding: '0.5rem 0.75rem', verticalAlign: 'middle' };
const rowStyle = { borderBottom: '1px solid rgba(255,255,255,0.05)' };
const badge = { fontSize: '0.72rem', padding: '0.15rem 0.5rem', borderRadius: '10px', fontWeight: 600 };
const editBtn = { background: 'linear-gradient(135deg,#d97706,#b45309)', padding: '0.2rem 0.55rem', fontSize: '0.75rem', borderRadius: '6px', color: 'white', cursor: 'pointer', border: 'none' };
const deleteBtn = { background: 'linear-gradient(135deg,#dc2626,#b91c1c)', padding: '0.2rem 0.55rem', fontSize: '0.75rem', borderRadius: '6px', color: 'white', cursor: 'pointer', border: 'none' };
const confirmBtn = { background: 'linear-gradient(135deg,#dc2626,#b91c1c)', padding: '0.2rem 0.6rem', fontSize: '0.75rem', borderRadius: '6px', color: 'white', cursor: 'pointer', border: 'none', fontWeight: 700 };
const cancelConfirmBtn = { background: 'rgba(255,255,255,0.08)', padding: '0.2rem 0.5rem', fontSize: '0.75rem', borderRadius: '6px', color: '#94a3b8', cursor: 'pointer', border: '1px solid rgba(255,255,255,0.15)' };

export default SiteProjectAdmin;
