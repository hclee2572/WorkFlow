/**
 * SiteProjectTree — 공용 폴더트리 사이드패널
 *
 * Props:
 *   selectedNode  : { type: 'all'|'site'|'project', data } | null
 *   onSelect      : (node) => void  (null = 전체)
 *   readOnly      : bool  (기본 false, true이면 추가/삭제 버튼 숨김)
 */
import React, { useEffect, useState } from 'react';

const API = 'http://localhost:5000/api';

const SiteProjectTree = ({ selectedNode, onSelect, readOnly = false }) => {
    const [sites, setSites] = useState([]);
    const [projects, setProjects] = useState([]);
    const [drawings, setDrawings] = useState([]); // 도면 수 카운트용
    const [expandedSites, setExpandedSites] = useState(new Set());

    // 폴더 추가 상태
    const [addingSite, setAddingSite] = useState(false);
    const [newSiteName, setNewSiteName] = useState('');
    const [addingProjectFor, setAddingProjectFor] = useState(null);
    const [newProjectName, setNewProjectName] = useState('');
    const [saving, setSaving] = useState(false);

    const fetchTree = () => {
        Promise.all([
            fetch(`${API}/sites`).then(r => r.json()),
            fetch(`${API}/projects`).then(r => r.json()),
            fetch(`${API}/drawings`).then(r => r.json()),
        ]).then(([s, p, d]) => {
            setSites(Array.isArray(s) ? s : []);
            setProjects(Array.isArray(p) ? p : []);
            setDrawings(Array.isArray(d) ? d : []);
        }).catch(console.error);
    };

    useEffect(() => { fetchTree(); }, []);

    const toggleSite = (id) => setExpandedSites(prev => {
        const n = new Set(prev); n.has(id) ? n.delete(id) : n.add(id); return n;
    });

    const handleAddSite = async () => {
        if (!newSiteName.trim()) return;
        setSaving(true);
        try {
            const res = await fetch(`${API}/sites`, {
                method: 'POST', headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ name: newSiteName.trim() })
            });
            if (!res.ok) throw new Error((await res.json()).error);
            setNewSiteName(''); setAddingSite(false); fetchTree();
        } catch (e) { alert('현장 생성 실패: ' + e.message); }
        finally { setSaving(false); }
    };

    const handleAddProject = async (siteId) => {
        if (!newProjectName.trim()) return;
        setSaving(true);
        try {
            const res = await fetch(`${API}/projects`, {
                method: 'POST', headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ name: newProjectName.trim(), SiteId: siteId, status: 'Active' })
            });
            if (!res.ok) throw new Error((await res.json()).error);
            setNewProjectName(''); setAddingProjectFor(null); fetchTree();
        } catch (e) { alert('프로젝트 생성 실패: ' + e.message); }
        finally { setSaving(false); }
    };

    const handleDeleteSite = async (site) => {
        if (!window.confirm(`[🏗️ ${site.name}] 현장을 삭제하시겠습니까?`)) return;
        const res = await fetch(`${API}/sites/${site.id}`, { method: 'DELETE' });
        const d = await res.json();
        if (!res.ok) { alert(d.error); return; }
        if (selectedNode?.data?.id === site.id) onSelect(null);
        fetchTree();
    };

    const handleDeleteProject = async (proj) => {
        if (!window.confirm(`[📋 ${proj.name}] 프로젝트를 삭제하시겠습니까?`)) return;
        const res = await fetch(`${API}/projects/${proj.id}`, { method: 'DELETE' });
        const d = await res.json();
        if (!res.ok) { alert(d.error); return; }
        if (selectedNode?.data?.id === proj.id) onSelect(null);
        fetchTree();
    };

    const drawingCount = (siteId, projId) => {
        if (projId) return drawings.filter(d => d.Project?.id === projId).length;
        return drawings.filter(d => d.Project?.Site?.id === siteId).length;
    };

    const tree = [...sites].sort((a, b) => a.name.localeCompare(b.name));

    return (
        <div className="card glass-panel" style={{ padding: '0', overflowY: 'auto', minWidth: 0, display: 'flex', flexDirection: 'column' }}>
            {/* 헤더 */}
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '0.6rem 0.75rem 0.5rem 1rem', borderBottom: '1px solid rgba(255,255,255,0.06)', flexShrink: 0 }}>
                <span style={{ fontSize: '0.72rem', color: '#64748b', fontWeight: 700, letterSpacing: '0.06em', textTransform: 'uppercase' }}>현장 / 프로젝트</span>
                {!readOnly && (
                    <button onClick={() => { setAddingSite(true); setNewSiteName(''); }}
                        style={{ background: 'rgba(99,102,241,0.15)', color: '#818cf8', border: '1px solid rgba(99,102,241,0.3)', borderRadius: '5px', padding: '0.13rem 0.45rem', fontSize: '0.73rem', cursor: 'pointer', fontWeight: 700 }}>
                        + 현장
                    </button>
                )}
            </div>

            {/* 현장 추가 입력 */}
            {addingSite && (
                <div style={{ padding: '0.35rem 0.75rem 0.45rem', background: 'rgba(99,102,241,0.06)', borderBottom: '1px solid rgba(255,255,255,0.06)' }}>
                    <input autoFocus value={newSiteName} onChange={e => setNewSiteName(e.target.value)}
                        onKeyDown={e => { if (e.key === 'Enter') handleAddSite(); if (e.key === 'Escape') setAddingSite(false); }}
                        placeholder="현장명..."
                        style={inp} />
                    <div style={{ display: 'flex', gap: '0.25rem', marginTop: '0.25rem' }}>
                        <button onClick={handleAddSite} disabled={saving || !newSiteName.trim()} style={confirmBtn}>확인</button>
                        <button onClick={() => setAddingSite(false)} style={cancelBtn}>취소</button>
                    </div>
                </div>
            )}

            {/* 전체 버튼 */}
            <TreeBtn
                label="📁 전체"
                selected={!selectedNode}
                count={drawings.length}
                onClick={() => onSelect(null)}
            />

            {/* 현장 → 프로젝트 */}
            <div style={{ flex: 1, overflowY: 'auto' }}>
                {tree.map(site => {
                    const siteProjects = projects.filter(p => p.SiteId === site.id);
                    const expanded = expandedSites.has(site.id);
                    const siteSel = selectedNode?.type === 'site' && selectedNode.data.id === site.id;

                    return (
                        <div key={site.id}>
                            {/* 현장 행 */}
                            <div style={{ display: 'flex', alignItems: 'center' }}>
                                <button onClick={() => toggleSite(site.id)}
                                    style={{ background: 'none', border: 'none', cursor: 'pointer', color: '#475569', padding: '0.35rem 0.3rem 0.35rem 0.45rem', fontSize: '0.65rem', flexShrink: 0 }}>
                                    {expanded ? '▼' : '▶'}
                                </button>
                                <button onClick={() => { onSelect({ type: 'site', data: site }); if (!expanded) toggleSite(site.id); }}
                                    style={{ flex: 1, textAlign: 'left', padding: '0.38rem 0.3rem 0.38rem 0', background: siteSel ? 'rgba(99,102,241,0.14)' : 'transparent', color: siteSel ? '#a5b4fc' : '#cbd5e1', border: 'none', cursor: 'pointer', fontSize: '0.84rem', fontWeight: siteSel ? 700 : 600, borderLeft: `3px solid ${siteSel ? '#6366f1' : 'transparent'}`, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                                    🏗️ {site.name} <span style={{ fontSize: '0.67rem', opacity: 0.45 }}>{drawingCount(site.id)}</span>
                                </button>
                                {!readOnly && (
                                    <>
                                        <button onClick={() => { setAddingProjectFor(site.id); setNewProjectName(''); if (!expanded) toggleSite(site.id); }}
                                            title="프로젝트 추가" style={iconBtn('#38bdf8')}>+</button>
                                        <button onClick={() => handleDeleteSite(site)}
                                            title="현장 삭제" style={iconBtn('#475569')}>🗑</button>
                                    </>
                                )}
                            </div>

                            {/* 프로젝트 추가 입력 */}
                            {expanded && addingProjectFor === site.id && (
                                <div style={{ padding: '0.25rem 0.75rem 0.35rem 1.8rem', background: 'rgba(56,189,248,0.05)', borderBottom: '1px solid rgba(255,255,255,0.05)' }}>
                                    <input autoFocus value={newProjectName} onChange={e => setNewProjectName(e.target.value)}
                                        onKeyDown={e => { if (e.key === 'Enter') handleAddProject(site.id); if (e.key === 'Escape') setAddingProjectFor(null); }}
                                        placeholder="프로젝트명..."
                                        style={{ ...inp, borderColor: 'rgba(56,189,248,0.5)' }} />
                                    <div style={{ display: 'flex', gap: '0.25rem', marginTop: '0.25rem' }}>
                                        <button onClick={() => handleAddProject(site.id)} disabled={saving || !newProjectName.trim()} style={{ ...confirmBtn, background: 'rgba(56,189,248,0.15)', color: '#7dd3fc', borderColor: 'rgba(56,189,248,0.35)' }}>확인</button>
                                        <button onClick={() => setAddingProjectFor(null)} style={cancelBtn}>취소</button>
                                    </div>
                                </div>
                            )}

                            {/* 프로젝트 목록 */}
                            {expanded && siteProjects.map(proj => {
                                const projSel = selectedNode?.type === 'project' && selectedNode.data.id === proj.id;
                                return (
                                    <div key={proj.id} style={{ display: 'flex', alignItems: 'center' }}>
                                        <button onClick={() => onSelect({ type: 'project', data: proj })}
                                            style={{ flex: 1, textAlign: 'left', padding: '0.33rem 0.3rem 0.33rem 1.8rem', background: projSel ? 'rgba(56,189,248,0.14)' : 'transparent', color: projSel ? '#7dd3fc' : '#94a3b8', border: 'none', cursor: 'pointer', fontSize: '0.81rem', fontWeight: projSel ? 700 : 400, borderLeft: `3px solid ${projSel ? '#38bdf8' : 'transparent'}`, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', display: 'flex', alignItems: 'center', gap: '0.2rem' }}>
                                            <span style={{ opacity: 0.4, fontSize: '0.6rem', flexShrink: 0 }}>└</span>
                                            <span style={{ overflow: 'hidden', textOverflow: 'ellipsis' }}>📋 {proj.name}</span>
                                            <span style={{ marginLeft: 'auto', fontSize: '0.67rem', opacity: 0.4, flexShrink: 0, paddingRight: '0.25rem' }}>{drawingCount(null, proj.id)}</span>
                                        </button>
                                        {!readOnly && (
                                            <button onClick={() => handleDeleteProject(proj)}
                                                title="프로젝트 삭제" style={iconBtn('#475569')}>🗑</button>
                                        )}
                                    </div>
                                );
                            })}

                            {/* 빈 현장 안내 */}
                            {expanded && siteProjects.length === 0 && addingProjectFor !== site.id && (
                                <div style={{ padding: '0.25rem 0.75rem 0.25rem 2rem', fontSize: '0.75rem', color: '#334155', fontStyle: 'italic' }}>
                                    프로젝트 없음
                                </div>
                            )}
                        </div>
                    );
                })}

                {tree.length === 0 && !addingSite && (
                    <div style={{ padding: '1.5rem 1rem', color: '#334155', fontSize: '0.8rem', textAlign: 'center' }}>
                        {readOnly ? '등록된 현장이 없습니다' : '[+ 현장] 버튼으로 현장을 추가하세요'}
                    </div>
                )}
            </div>
        </div>
    );
};

// ── 서브 컴포넌트 ──
const TreeBtn = ({ label, selected, count, onClick }) => (
    <button onClick={onClick} style={{
        width: '100%', textAlign: 'left', padding: '0.42rem 0.8rem',
        background: selected ? 'rgba(99,102,241,0.18)' : 'transparent',
        color: selected ? '#a5b4fc' : '#94a3b8',
        border: 'none', cursor: 'pointer', fontSize: '0.84rem', fontWeight: selected ? 700 : 400,
        borderLeft: `3px solid ${selected ? '#6366f1' : 'transparent'}`,
        display: 'flex', justifyContent: 'space-between', flexShrink: 0
    }}>
        <span>{label}</span>
        <span style={{ fontSize: '0.67rem', opacity: 0.5 }}>{count}</span>
    </button>
);

// ── 인라인 스타일 상수 ──
const inp = { width: '100%', boxSizing: 'border-box', background: '#0f172a', border: '1px solid rgba(99,102,241,0.5)', borderRadius: '5px', padding: '0.28rem 0.45rem', color: '#f8fafc', fontSize: '0.79rem', outline: 'none' };
const confirmBtn = { flex: 1, background: 'rgba(99,102,241,0.2)', color: '#a5b4fc', border: '1px solid rgba(99,102,241,0.4)', borderRadius: '4px', padding: '0.18rem', fontSize: '0.73rem', cursor: 'pointer' };
const cancelBtn = { background: 'transparent', color: '#475569', border: '1px solid rgba(255,255,255,0.08)', borderRadius: '4px', padding: '0.18rem 0.4rem', fontSize: '0.73rem', cursor: 'pointer' };
const iconBtn = (color) => ({ background: 'none', border: 'none', cursor: 'pointer', color, fontSize: '0.72rem', padding: '0.3rem 0.3rem 0.3rem 0.1rem', flexShrink: 0 });

export default SiteProjectTree;
