import React, { useEffect, useState, useRef } from 'react';

const API = 'http://localhost:5000/api';

const CAD_EXTS = '.dwg,.dxf,.pdf,.dwf,.step,.stp,.igs,.iges';
const EMPTY_FORM = { drawingNumber: '', title: '', revision: '' };
const TAB_MANUAL = 'manual';
const TAB_EXCEL = 'excel';
const TAB_PASTE = 'paste';

// ── 리비전 그루핑 ─────────────────────────────────────────
function groupByDrawingNumber(drawings) {
    const map = new Map();
    for (const d of drawings) {
        if (!map.has(d.drawingNumber)) map.set(d.drawingNumber, []);
        map.get(d.drawingNumber).push(d);
    }
    return Array.from(map.entries()).map(([drawingNumber, revisions]) => ({
        drawingNumber,
        revisions: revisions.sort((a, b) => new Date(a.createdAt) - new Date(b.createdAt))
    }));
}

// ── sites + projects 기반 트리 구성 (도면 없는 폴더도 표시) ───
function buildTree(sites, projects) {
    return sites.map(site => ({
        ...site,
        projects: projects.filter(p => p.SiteId === site.id)
    })).sort((a, b) => a.name.localeCompare(b.name));
}

const Design = () => {
    const [allDrawings, setAllDrawings] = useState([]);
    const [allSites, setAllSites] = useState([]);
    const [allProjects, setAllProjects] = useState([]);
    const [tree, setTree] = useState([]); // 폴더 트리 데이터
    const [expandedSites, setExpandedSites] = useState(new Set());
    const [selectedNode, setSelectedNode] = useState(null);

    // 폴더 생성 상태
    const [addingSite, setAddingSite] = useState(false);       // 현장 입력씼 표시
    const [newSiteName, setNewSiteName] = useState('');
    const [addingProjectFor, setAddingProjectFor] = useState(null); // siteId — 어느 현장에 프로젝트 추가 중
    const [newProjectName, setNewProjectName] = useState('');
    const [folderSaving, setFolderSaving] = useState(false);

    // 도면 목록
    const [filtered, setFiltered] = useState([]);
    const [grouped, setGrouped] = useState([]);
    const [expandedNums, setExpandedNums] = useState(new Set());

    // 도면 등록 모달
    const [showModal, setShowModal] = useState(false);
    const [activeTab, setActiveTab] = useState(TAB_MANUAL);
    const [form, setForm] = useState(EMPTY_FORM);
    const [saving, setSaving] = useState(false);
    const [modalProject, setModalProject] = useState(null); // 등록할 프로젝트

    // 엑셀 업로드
    const fileInputRef = useRef(null);
    const [uploading, setUploading] = useState(false);

    // 셀 붙여넣기
    const [pasteText, setPasteText] = useState('');
    const [pasteRows, setPasteRows] = useState([]);
    const [pasteSaving, setPasteSaving] = useState(false);

    // 수정 모달
    const [editTarget, setEditTarget] = useState(null);
    const [editSaving, setEditSaving] = useState(false);

    // CAD 업로드
    const cadInputRefs = useRef({});
    const [cadUploading, setCadUploading] = useState({});

    // ── 데이터 로드 ──────────────────────────────────────────
    const fetchAll = () => {
        Promise.all([
            fetch(`${API}/drawings`).then(r => r.json()),
            fetch(`${API}/sites`).then(r => r.json()),
            fetch(`${API}/projects`).then(r => r.json())
        ]).then(([drawings, sites, projects]) => {
            setAllDrawings(drawings);
            setAllSites(sites);
            setAllProjects(projects);
            setTree(buildTree(sites, projects));
        }).catch(console.error);
    };

    useEffect(() => { fetchAll(); }, []);

    // 선택 노드 변경 시 필터링
    useEffect(() => {
        let result = allDrawings;
        if (selectedNode?.type === 'site') {
            result = allDrawings.filter(d => d.Project?.Site?.id === selectedNode.data.id
                || (!d.Project?.Site && selectedNode.data.id === 0));
        } else if (selectedNode?.type === 'project') {
            result = allDrawings.filter(d => d.Project?.id === selectedNode.data.id);
        }
        setFiltered(result);
        setGrouped(groupByDrawingNumber(result));
        setExpandedNums(new Set());
    }, [selectedNode, allDrawings]);

    // ── 트리 토글 ─────────────────────────────────────────
    const toggleSite = (siteId) => {
        setExpandedSites(prev => {
            const next = new Set(prev);
            next.has(siteId) ? next.delete(siteId) : next.add(siteId);
            return next;
        });
    };

    // ── 도면 등록 ──────────────────────────────────────────
    const openModal = (tab, project) => {
        if (!project) { alert('등록할 프로젝트를 선택해주세요.'); return; }
        setActiveTab(tab);
        setForm(EMPTY_FORM);
        setPasteText('');
        setPasteRows([]);
        setModalProject(project);
        setShowModal(true);
    };

    const handleManualSave = async () => {
        if (!form.drawingNumber.trim()) { alert('도면번호를 입력하세요.'); return; }
        setSaving(true);
        try {
            const res = await fetch(`${API}/drawings`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ ...form, ProjectId: modalProject?.id || null })
            });
            if (!res.ok) throw new Error((await res.json()).error);
            fetchAll();
            setForm(EMPTY_FORM);
            setShowModal(false);
            alert('도면이 등록되었습니다.');
        } catch (e) { alert('저장 실패: ' + e.message); }
        finally { setSaving(false); }
    };

    const handleFileUpload = async (e) => {
        const file = e.target.files[0];
        if (!file) return;
        setUploading(true);
        const formData = new FormData();
        formData.append('file', file);
        if (modalProject?.id) formData.append('ProjectId', modalProject.id);
        try {
            const res = await fetch(`${API}/drawings/upload`, { method: 'POST', body: formData });
            if (!res.ok) throw new Error((await res.json()).error);
            fetchAll();
            setShowModal(false);
            alert('엑셀 파일 업로드 완료!');
        } catch (e) { alert('업로드 실패: ' + e.message); }
        finally { setUploading(false); e.target.value = ''; }
    };

    const handlePasteChange = (text) => {
        setPasteText(text);
        if (!text.trim()) { setPasteRows([]); return; }
        const lines = text.trim().split(/\r?\n/).filter(l => l.trim());
        const parsed = lines.map(line => {
            const cols = line.split('\t');
            return { drawingNumber: (cols[0] || '').trim(), title: (cols[1] || '').trim(), revision: (cols[2] || '').trim() };
        }).filter(r => r.drawingNumber);
        setPasteRows(parsed);
    };

    const handlePasteSave = async () => {
        if (pasteRows.length === 0) { alert('붙여넣기 데이터가 없습니다.'); return; }
        setPasteSaving(true);
        try {
            const res = await fetch(`${API}/drawings/paste`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ rows: pasteRows, ProjectId: modalProject?.id || null })
            });
            if (!res.ok) throw new Error((await res.json()).error);
            fetchAll();
            setPasteText(''); setPasteRows([]);
            setShowModal(false);
            alert(`${pasteRows.length}건 등록 완료!`);
        } catch (e) { alert('저장 실패: ' + e.message); }
        finally { setPasteSaving(false); }
    };

    const handleEditSave = async () => {
        if (!editTarget.drawingNumber.trim()) { alert('도면번호를 입력하세요.'); return; }
        setEditSaving(true);
        try {
            const res = await fetch(`${API}/drawings/${editTarget.id}`, {
                method: 'PUT',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ drawingNumber: editTarget.drawingNumber.trim(), title: editTarget.title.trim(), revision: editTarget.revision.trim() })
            });
            if (!res.ok) throw new Error((await res.json()).error);
            fetchAll();
            setEditTarget(null);
        } catch (e) { alert('수정 실패: ' + e.message); }
        finally { setEditSaving(false); }
    };

    const handleCadUpload = async (drawingId, e) => {
        const file = e.target.files[0];
        if (!file) return;
        setCadUploading(p => ({ ...p, [drawingId]: true }));
        const formData = new FormData();
        formData.append('file', file);
        try {
            const res = await fetch(`${API}/drawings/${drawingId}/file`, { method: 'POST', body: formData });
            if (!res.ok) throw new Error((await res.json()).error);
            fetchAll();
            alert('CAD 파일이 업로드되었습니다.');
        } catch (e) { alert('CAD 업로드 실패: ' + e.message); }
        finally { setCadUploading(p => ({ ...p, [drawingId]: false })); e.target.value = ''; }
    };

    const handleDelete = async (id, drawingNumber, revision) => {
        if (!window.confirm(`[${drawingNumber}] Rev ${revision}을 삭제하시겠습니까?`)) return;
        try {
            const res = await fetch(`${API}/drawings/${id}`, { method: 'DELETE' });
            if (!res.ok) throw new Error((await res.json()).error);
            fetchAll();
        } catch (e) { alert('삭제 실패: ' + e.message); }
    };

    // ── 선택된 노드 타이틀 ──────────────────────────────────
    const nodeTitle = selectedNode?.type === 'project'
        ? `📋 ${selectedNode.data.name}`
        : selectedNode?.type === 'site'
            ? `🏗️ ${selectedNode.data.name} (전체)`
            : '📁 전체 도면';

    const selectedProjectForAdd = selectedNode?.type === 'project' ? selectedNode.data : null;

    return (
        <div style={{ display: 'flex', flexDirection: 'column', height: 'calc(100vh - 1rem)' }}>
            {/* 헤더 */}
            <div className="page-header">
                <h1>🗂️ 설계부서 — 도면 저장소</h1>
                <div style={{ display: 'flex', gap: '0.5rem' }}>
                    <button onClick={() => openModal(TAB_MANUAL, selectedProjectForAdd)}
                        style={{ background: 'linear-gradient(135deg,#6366f1,#4f46e5)', padding: '0.4rem 0.9rem', fontSize: '0.88rem' }}>
                        ✏️ 직접 작성
                    </button>
                    <button onClick={() => openModal(TAB_EXCEL, selectedProjectForAdd)}
                        style={{ background: 'linear-gradient(135deg,#16a34a,#15803d)', padding: '0.4rem 0.9rem', fontSize: '0.88rem' }}>
                        📂 엑셀 업로드
                    </button>
                    <button onClick={() => openModal(TAB_PASTE, selectedProjectForAdd)}
                        style={{ background: 'linear-gradient(135deg,#0284c7,#0369a1)', padding: '0.4rem 0.9rem', fontSize: '0.88rem' }}>
                        📋 셀 붙여넣기
                    </button>
                </div>
            </div>

            {/* 2-패널 레이아웃 */}
            <div style={{ display: 'grid', gridTemplateColumns: '260px 1fr', gap: '1rem', flex: 1, minHeight: 0 }}>

                {/* ── 좌측: 폴더 트리 ── */}
                <div className="card glass-panel" style={{ padding: '0.75rem 0', overflowY: 'auto' }}>
                    {/* 머리말 + 현장 추가 */}
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '0.35rem 0.75rem 0.6rem 1rem' }}>
                        <span style={{ fontSize: '0.72rem', color: '#64748b', fontWeight: 700, letterSpacing: '0.05em', textTransform: 'uppercase' }}>도면 저장소</span>
                        <button onClick={() => { setAddingSite(true); setNewSiteName(''); }} title="현장 새로 생성"
                            style={{ background: 'rgba(99,102,241,0.15)', color: '#818cf8', border: '1px solid rgba(99,102,241,0.3)', borderRadius: '5px', padding: '0.15rem 0.5rem', fontSize: '0.75rem', cursor: 'pointer', fontWeight: 700 }}>
                            + 현장
                        </button>
                    </div>

                    {/* 현장 추가 입력칢 */}
                    {addingSite && (
                        <div style={{ padding: '0.3rem 0.75rem 0.5rem', borderBottom: '1px solid rgba(255,255,255,0.07)' }}>
                            <input autoFocus value={newSiteName} onChange={e => setNewSiteName(e.target.value)}
                                onKeyDown={e => { if (e.key === 'Enter') handleAddSite(); if (e.key === 'Escape') setAddingSite(false); }}
                                placeholder="현장명 입력..."
                                style={{ width: '100%', boxSizing: 'border-box', background: '#0f172a', border: '1px solid rgba(99,102,241,0.5)', borderRadius: '5px', padding: '0.3rem 0.5rem', color: '#f8fafc', fontSize: '0.82rem', outline: 'none', marginBottom: '0.3rem' }} />
                            <div style={{ display: 'flex', gap: '0.3rem' }}>
                                <button onClick={handleAddSite} disabled={folderSaving || !newSiteName.trim()}
                                    style={{ flex: 1, background: 'rgba(99,102,241,0.2)', color: '#a5b4fc', border: '1px solid rgba(99,102,241,0.4)', borderRadius: '4px', padding: '0.22rem', fontSize: '0.75rem', cursor: 'pointer' }}>
                                    {folderSaving ? '저장...' : '확인'}
                                </button>
                                <button onClick={() => setAddingSite(false)}
                                    style={{ background: 'transparent', color: '#64748b', border: '1px solid rgba(255,255,255,0.1)', borderRadius: '4px', padding: '0.22rem 0.5rem', fontSize: '0.75rem', cursor: 'pointer' }}>
                                    취소
                                </button>
                            </div>
                        </div>
                    )}

                    {/* 전체 */}
                    <button onClick={() => setSelectedNode(null)} style={{
                        width: '100%', textAlign: 'left', padding: '0.45rem 1rem',
                        background: !selectedNode ? 'rgba(99,102,241,0.18)' : 'transparent',
                        color: !selectedNode ? '#a5b4fc' : '#94a3b8',
                        border: 'none', cursor: 'pointer', fontSize: '0.87rem', fontWeight: !selectedNode ? 700 : 400,
                        borderLeft: `3px solid ${!selectedNode ? '#6366f1' : 'transparent'}`
                    }}>
                        📁 전체 도면 <span style={{ float: 'right', fontSize: '0.72rem', opacity: 0.6 }}>{allDrawings.length}</span>
                    </button>

                    {/* 현장 → 프로젝트 */}
                    {tree.map(site => {
                        const siteSelected = selectedNode?.type === 'site' && selectedNode.data.id === site.id;
                        const siteExpanded = expandedSites.has(site.id);
                        const siteDrawingCount = allDrawings.filter(d => d.Project?.Site?.id === site.id).length;

                        return (
                            <div key={site.id}>
                                {/* 현장 행 */}
                                <div style={{ display: 'flex', alignItems: 'center' }} className="folder-row">
                                    <button onClick={() => toggleSite(site.id)} style={{
                                        background: 'none', border: 'none', cursor: 'pointer', color: '#64748b',
                                        padding: '0.4rem 0.3rem 0.4rem 0.5rem', fontSize: '0.7rem', flexShrink: 0
                                    }}>{siteExpanded ? '▼' : '▶'}</button>
                                    <button onClick={() => { setSelectedNode({ type: 'site', data: site }); if (!siteExpanded) toggleSite(site.id); }} style={{
                                        flex: 1, textAlign: 'left', padding: '0.4rem 0.3rem 0.4rem 0',
                                        background: siteSelected ? 'rgba(99,102,241,0.15)' : 'transparent',
                                        color: siteSelected ? '#a5b4fc' : '#cbd5e1',
                                        border: 'none', cursor: 'pointer', fontSize: '0.85rem', fontWeight: siteSelected ? 700 : 600,
                                        borderLeft: `3px solid ${siteSelected ? '#6366f1' : 'transparent'}`
                                    }}>
                                        🏗️ {site.name} <span style={{ fontSize: '0.68rem', opacity: 0.45, marginLeft: '0.2rem' }}>{siteDrawingCount}</span>
                                    </button>
                                    {/* 현장에 프로젝트 추가 + 삭제 */}
                                    <button onClick={() => { setAddingProjectFor(site.id); setNewProjectName(''); if (!siteExpanded) toggleSite(site.id); }}
                                        title="프로젝트 추가" style={{ background: 'none', border: 'none', cursor: 'pointer', color: '#38bdf8', fontSize: '0.75rem', padding: '0.3rem 0.25rem', flexShrink: 0 }}>+ ··</button>
                                    <button onClick={() => handleDeleteSite(site)}
                                        title="현장 삭제" style={{ background: 'none', border: 'none', cursor: 'pointer', color: '#475569', fontSize: '0.72rem', padding: '0.3rem 0.4rem 0.3rem 0.1rem', flexShrink: 0 }}>🗑</button>
                                </div>

                                {/* 프로젝트 추가 입력칢 */}
                                {siteExpanded && addingProjectFor === site.id && (
                                    <div style={{ padding: '0.25rem 0.75rem 0.4rem 2rem', background: 'rgba(56,189,248,0.04)', borderBottom: '1px solid rgba(255,255,255,0.05)' }}>
                                        <input autoFocus value={newProjectName} onChange={e => setNewProjectName(e.target.value)}
                                            onKeyDown={e => { if (e.key === 'Enter') handleAddProject(site.id); if (e.key === 'Escape') setAddingProjectFor(null); }}
                                            placeholder="프로젝트명 입력..."
                                            style={{ width: '100%', boxSizing: 'border-box', background: '#0f172a', border: '1px solid rgba(56,189,248,0.5)', borderRadius: '5px', padding: '0.28rem 0.5rem', color: '#f8fafc', fontSize: '0.8rem', outline: 'none', marginBottom: '0.3rem' }} />
                                        <div style={{ display: 'flex', gap: '0.3rem' }}>
                                            <button onClick={() => handleAddProject(site.id)} disabled={folderSaving || !newProjectName.trim()}
                                                style={{ flex: 1, background: 'rgba(56,189,248,0.15)', color: '#7dd3fc', border: '1px solid rgba(56,189,248,0.35)', borderRadius: '4px', padding: '0.2rem', fontSize: '0.75rem', cursor: 'pointer' }}>
                                                {folderSaving ? '저장...' : '확인'}
                                            </button>
                                            <button onClick={() => setAddingProjectFor(null)}
                                                style={{ background: 'transparent', color: '#64748b', border: '1px solid rgba(255,255,255,0.1)', borderRadius: '4px', padding: '0.2rem 0.5rem', fontSize: '0.75rem', cursor: 'pointer' }}>
                                                취소
                                            </button>
                                        </div>
                                    </div>
                                )}

                                {/* 프로젝트 목록 */}
                                {siteExpanded && site.projects.map(proj => {
                                    const projSelected = selectedNode?.type === 'project' && selectedNode.data.id === proj.id;
                                    const projCount = allDrawings.filter(d => d.Project?.id === proj.id).length;
                                    return (
                                        <div key={proj.id} style={{ display: 'flex', alignItems: 'center' }}>
                                            <button onClick={() => setSelectedNode({ type: 'project', data: proj })} style={{
                                                flex: 1, textAlign: 'left', padding: '0.35rem 0.5rem 0.35rem 2rem',
                                                background: projSelected ? 'rgba(56,189,248,0.15)' : 'transparent',
                                                color: projSelected ? '#7dd3fc' : '#94a3b8',
                                                border: 'none', cursor: 'pointer', fontSize: '0.83rem',
                                                fontWeight: projSelected ? 700 : 400,
                                                borderLeft: `3px solid ${projSelected ? '#38bdf8' : 'transparent'}`,
                                                display: 'flex', alignItems: 'center', gap: '0.25rem'
                                            }}>
                                                <span style={{ opacity: 0.4, fontSize: '0.65rem' }}>└</span>
                                                📋 {proj.name}
                                                <span style={{ marginLeft: 'auto', fontSize: '0.68rem', opacity: 0.45 }}>{projCount}</span>
                                            </button>
                                            <button onClick={() => handleDeleteProject(proj)}
                                                title="프로젝트 삭제" style={{ background: 'none', border: 'none', cursor: 'pointer', color: '#475569', fontSize: '0.72rem', padding: '0.3rem 0.4rem 0.3rem 0.1rem', flexShrink: 0 }}>🗑</button>
                                        </div>
                                    );
                                })}
                            </div>
                        );
                    })}

                    {tree.length === 0 && !addingSite && (
                        <div style={{ padding: '1.5rem 1rem', color: '#475569', fontSize: '0.82rem', textAlign: 'center' }}>
                            [우측 상단 ‘+현장’] 버튼으로 현장을 생성하세요
                        </div>
                    )}
                </div>

                {/* ── 우측: 도면 목록 ── */}
                <div className="card glass-panel" style={{ overflowY: 'auto', display: 'flex', flexDirection: 'column' }}>
                    {/* 상단 도구 */}
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.75rem', flexShrink: 0 }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem' }}>
                            <h3 style={{ margin: 0, fontSize: '0.95rem', color: '#f8fafc' }}>{nodeTitle}</h3>
                            {selectedNode?.type === 'project' && (
                                <div style={{ display: 'flex', gap: '0.4rem' }}>
                                    <button onClick={() => openModal(TAB_MANUAL, selectedProjectForAdd)} style={{ background: 'rgba(99,102,241,0.15)', color: '#a5b4fc', border: '1px solid rgba(99,102,241,0.3)', padding: '0.2rem 0.6rem', borderRadius: '5px', fontSize: '0.75rem', cursor: 'pointer' }}>✏️ 직접 등록</button>
                                    <button onClick={() => openModal(TAB_EXCEL, selectedProjectForAdd)} style={{ background: 'rgba(34,197,94,0.1)', color: '#4ade80', border: '1px solid rgba(34,197,94,0.25)', padding: '0.2rem 0.6rem', borderRadius: '5px', fontSize: '0.75rem', cursor: 'pointer' }}>📂 엑셀</button>
                                    <button onClick={() => openModal(TAB_PASTE, selectedProjectForAdd)} style={{ background: 'rgba(56,189,248,0.1)', color: '#38bdf8', border: '1px solid rgba(56,189,248,0.25)', padding: '0.2rem 0.6rem', borderRadius: '5px', fontSize: '0.75rem', cursor: 'pointer' }}>📋 붙여넣기</button>
                                </div>
                            )}
                        </div>
                        <span style={{ fontSize: '0.78rem', color: '#64748b' }}>도면 {filtered.length}건 / {grouped.length}종</span>
                    </div>

                    {/* 테이블 */}
                    <div style={{ overflowX: 'auto', flex: 1 }}>
                        <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.87rem', minWidth: '720px' }}>
                            <thead>
                                <tr style={{ borderBottom: '1px solid rgba(255,255,255,0.1)', color: '#64748b' }}>
                                    <th style={th}>도면번호</th>
                                    <th style={th}>제목</th>
                                    {!selectedNode || selectedNode.type !== 'project' ? <th style={th}>현장 / 프로젝트</th> : null}
                                    <th style={th}>Rev</th>
                                    <th style={th}>수정일</th>
                                    <th style={th}>CAD 파일</th>
                                    <th style={th}>이력 / 작업</th>
                                </tr>
                            </thead>
                            <tbody>
                                {grouped.length === 0 ? (
                                    <tr><td colSpan={8} style={{ padding: '2.5rem', textAlign: 'center', color: '#475569' }}>
                                        {selectedNode?.type === 'project'
                                            ? `[${selectedNode.data.name}] 등록된 도면이 없습니다. 위의 등록 버튼을 사용하세요.`
                                            : '왼쪽 트리에서 현장 또는 프로젝트를 선택하거나, 프로젝트 선택 후 도면을 등록하세요.'}
                                    </td></tr>
                                ) : grouped.map(({ drawingNumber, revisions }) => {
                                    const latest = revisions[revisions.length - 1];
                                    const isExpanded = expandedNums.has(drawingNumber);
                                    const hasHistory = revisions.length > 1;
                                    const showProjCol = !selectedNode || selectedNode.type !== 'project';

                                    return (
                                        <React.Fragment key={drawingNumber}>
                                            {/* 최신 리비전 */}
                                            <tr style={{ borderBottom: '1px solid rgba(255,255,255,0.05)', background: 'rgba(255,255,255,0.02)' }}>
                                                <td style={td}>
                                                    <span style={{ fontWeight: 700, color: '#f8fafc' }}>{latest.drawingNumber}</span>
                                                    {hasHistory && <span style={{ marginLeft: '0.35rem', fontSize: '0.68rem', background: 'rgba(99,102,241,0.2)', color: '#818cf8', padding: '0.05rem 0.35rem', borderRadius: '8px' }}>{revisions.length}개</span>}
                                                </td>
                                                <td style={{ ...td, color: '#e2e8f0' }}>{latest.title}</td>
                                                {showProjCol && (
                                                    <td style={td}>
                                                        <div style={{ lineHeight: 1.3 }}>
                                                            {latest.Project?.Site && <div style={{ fontSize: '0.7rem', color: '#818cf8' }}>🏗️ {latest.Project.Site.name}</div>}
                                                            {latest.Project && <div style={{ fontSize: '0.75rem', color: '#7dd3fc' }}>📋 {latest.Project.name}</div>}
                                                        </div>
                                                    </td>
                                                )}
                                                <td style={td}>
                                                    <span style={{ fontSize: '0.7rem', background: 'rgba(34,197,94,0.15)', color: '#4ade80', padding: '0.1rem 0.4rem', borderRadius: '4px', marginRight: '0.3rem' }}>최신</span>
                                                    Rev {latest.revision}
                                                </td>
                                                <td style={{ ...td, color: '#64748b', fontSize: '0.8rem' }}>{new Date(latest.updatedAt).toLocaleDateString('ko-KR')}</td>
                                                <td style={td}><CadCell drawing={latest} cadInputRefs={cadInputRefs} cadUploading={cadUploading} onUpload={handleCadUpload} /></td>
                                                <td style={td}>
                                                    <div style={{ display: 'flex', gap: '0.3rem', alignItems: 'center' }}>
                                                        {hasHistory && (
                                                            <button onClick={() => setExpandedNums(prev => { const n = new Set(prev); n.has(drawingNumber) ? n.delete(drawingNumber) : n.add(drawingNumber); return n; })}
                                                                style={{ padding: '0.15rem 0.45rem', borderRadius: '4px', border: '1px solid rgba(255,255,255,0.15)', background: 'transparent', color: '#94a3b8', cursor: 'pointer', fontSize: '0.75rem' }}>
                                                                {isExpanded ? '▲ 이력' : '▼ 이력'}
                                                            </button>
                                                        )}
                                                        <button onClick={() => setEditTarget({ id: latest.id, drawingNumber: latest.drawingNumber, title: latest.title || '', revision: latest.revision })}
                                                            style={editBtn}>수정</button>
                                                        <button onClick={() => handleDelete(latest.id, latest.drawingNumber, latest.revision)}
                                                            style={deleteBtn}>삭제</button>
                                                    </div>
                                                </td>
                                            </tr>
                                            {/* 구버전 리비전 */}
                                            {isExpanded && revisions.slice(0, -1).reverse().map(rev => (
                                                <tr key={rev.id} style={{ borderBottom: '1px solid rgba(255,255,255,0.03)', background: 'rgba(0,0,0,0.1)' }}>
                                                    <td style={{ ...td, paddingLeft: '1.8rem', color: '#475569' }}>
                                                        <span style={{ marginRight: '0.3rem', opacity: 0.4 }}>└</span>{rev.drawingNumber}
                                                    </td>
                                                    <td style={{ ...td, color: '#475569' }}>{rev.title}</td>
                                                    {showProjCol && <td style={td} />}
                                                    <td style={td}>
                                                        <span style={{ fontSize: '0.7rem', background: 'rgba(100,116,139,0.15)', color: '#64748b', padding: '0.1rem 0.4rem', borderRadius: '4px', marginRight: '0.3rem' }}>구버전</span>
                                                        Rev {rev.revision}
                                                    </td>
                                                    <td style={{ ...td, color: '#475569', fontSize: '0.8rem' }}>{new Date(rev.updatedAt).toLocaleDateString('ko-KR')}</td>
                                                    <td style={td}><CadCell drawing={rev} cadInputRefs={cadInputRefs} cadUploading={cadUploading} onUpload={handleCadUpload} /></td>
                                                    <td style={td}>
                                                        <div style={{ display: 'flex', gap: '0.3rem' }}>
                                                            <button onClick={() => setEditTarget({ id: rev.id, drawingNumber: rev.drawingNumber, title: rev.title || '', revision: rev.revision })} style={editBtn}>수정</button>
                                                            <button onClick={() => handleDelete(rev.id, rev.drawingNumber, rev.revision)} style={deleteBtn}>삭제</button>
                                                        </div>
                                                    </td>
                                                </tr>
                                            ))}
                                        </React.Fragment>
                                    );
                                })}
                            </tbody>
                        </table>
                    </div>
                </div>
            </div>

            {/* ── 도면 등록 모달 ── */}
            {showModal && (
                <div style={overlay} onClick={e => e.target === e.currentTarget && setShowModal(false)}>
                    <div style={modal}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem' }}>
                            <div>
                                <h2 style={{ margin: 0, fontSize: '1.05rem' }}>📄 도면 등록</h2>
                                <div style={{ fontSize: '0.78rem', color: '#38bdf8', marginTop: '0.2rem' }}>
                                    📋 {modalProject?.name || '프로젝트 미선택'}
                                </div>
                            </div>
                            <button onClick={() => setShowModal(false)} style={{ background: 'none', border: 'none', color: '#94a3b8', fontSize: '1.2rem', cursor: 'pointer' }}>✕</button>
                        </div>

                        {/* 탭 */}
                        <div style={{ display: 'flex', gap: '0.25rem', marginBottom: '1rem', background: 'rgba(255,255,255,0.04)', borderRadius: '8px', padding: '0.25rem' }}>
                            {[{ id: TAB_MANUAL, label: '✏️ 직접 작성' }, { id: TAB_EXCEL, label: '📂 엑셀 파일' }, { id: TAB_PASTE, label: '📋 셀 붙여넣기' }].map(({ id, label }) => (
                                <button key={id} onClick={() => setActiveTab(id)} style={{
                                    flex: 1, padding: '0.4rem', borderRadius: '6px', border: 'none', cursor: 'pointer', fontSize: '0.82rem',
                                    background: activeTab === id ? '#3b82f6' : 'transparent',
                                    color: activeTab === id ? 'white' : '#94a3b8', fontWeight: activeTab === id ? 700 : 400
                                }}>{label}</button>
                            ))}
                        </div>

                        {/* 직접 작성 */}
                        {activeTab === TAB_MANUAL && (
                            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
                                <div><label style={lbl}>도면번호 *</label><input style={inp} value={form.drawingNumber} onChange={e => setForm(f => ({ ...f, drawingNumber: e.target.value }))} placeholder="예: DWG-001" /></div>
                                <div><label style={lbl}>제목</label><input style={inp} value={form.title} onChange={e => setForm(f => ({ ...f, title: e.target.value }))} placeholder="예: 기초 도면" /></div>
                                <div><label style={lbl}>리비전</label><input style={inp} value={form.revision} onChange={e => setForm(f => ({ ...f, revision: e.target.value }))} placeholder="예: A (비워두면 자동)" /></div>
                                <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.5rem', marginTop: '0.5rem' }}>
                                    <button onClick={() => setShowModal(false)} style={{ background: 'rgba(255,255,255,0.08)', color: '#94a3b8', padding: '0.4rem 1rem' }}>취소</button>
                                    <button onClick={handleManualSave} disabled={saving} style={{ background: saving ? '#475569' : 'linear-gradient(135deg,#6366f1,#4f46e5)', padding: '0.4rem 1.2rem' }}>
                                        {saving ? '저장 중...' : '저장'}
                                    </button>
                                </div>
                            </div>
                        )}

                        {/* 엑셀 업로드 */}
                        {activeTab === TAB_EXCEL && (
                            <div style={{ textAlign: 'center', padding: '1.5rem' }}>
                                <input type="file" accept=".xlsx,.xls,.csv" ref={fileInputRef} style={{ display: 'none' }} onChange={handleFileUpload} />
                                <p style={{ color: '#94a3b8', fontSize: '0.85rem', marginBottom: '1rem' }}>
                                    엑셀 파일: 도면번호, 제목, 리비전 순으로 열 배치<br />
                                    <span style={{ fontSize: '0.78rem', opacity: 0.7 }}>(.xlsx .xls .csv 지원)</span>
                                </p>
                                <button onClick={() => fileInputRef.current?.click()} disabled={uploading}
                                    style={{ background: 'linear-gradient(135deg,#16a34a,#15803d)', padding: '0.6rem 2rem', fontSize: '0.9rem' }}>
                                    {uploading ? '업로드 중...' : '📂 파일 선택'}
                                </button>
                            </div>
                        )}

                        {/* 셀 붙여넣기 */}
                        {activeTab === TAB_PASTE && (
                            <div>
                                <p style={{ color: '#94a3b8', fontSize: '0.82rem', marginBottom: '0.5rem' }}>
                                    엑셀에서 3열(도면번호, 제목, 리비전) 복사 후 붙여넣기
                                </p>
                                <textarea value={pasteText} onChange={e => handlePasteChange(e.target.value)}
                                    placeholder={'DWG-001\t기초도면\tA\nDWG-002\t평면도\tB'}
                                    style={{ width: '100%', height: '130px', background: '#0f172a', border: '1px solid rgba(255,255,255,0.12)', borderRadius: '6px', padding: '0.5rem', color: '#f8fafc', fontSize: '0.82rem', resize: 'vertical', boxSizing: 'border-box', outline: 'none' }} />
                                {pasteRows.length > 0 && (
                                    <div style={{ fontSize: '0.78rem', color: '#4ade80', margin: '0.35rem 0' }}>✅ {pasteRows.length}건 인식됨</div>
                                )}
                                <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.5rem', marginTop: '0.5rem' }}>
                                    <button onClick={() => setShowModal(false)} style={{ background: 'rgba(255,255,255,0.08)', color: '#94a3b8', padding: '0.4rem 1rem' }}>취소</button>
                                    <button onClick={handlePasteSave} disabled={pasteSaving || pasteRows.length === 0}
                                        style={{ background: pasteSaving || pasteRows.length === 0 ? '#475569' : 'linear-gradient(135deg,#0284c7,#0369a1)', padding: '0.4rem 1.2rem' }}>
                                        {pasteSaving ? '저장 중...' : `${pasteRows.length}건 등록`}
                                    </button>
                                </div>
                            </div>
                        )}
                    </div>
                </div>
            )}

            {/* ── 수정 모달 ── */}
            {editTarget && (
                <div style={overlay} onClick={e => e.target === e.currentTarget && setEditTarget(null)}>
                    <div style={{ ...modal, width: '420px' }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem' }}>
                            <h2 style={{ margin: 0, fontSize: '1rem' }}>✏️ 도면 수정</h2>
                            <button onClick={() => setEditTarget(null)} style={{ background: 'none', border: 'none', color: '#94a3b8', fontSize: '1.2rem', cursor: 'pointer' }}>✕</button>
                        </div>
                        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
                            <div><label style={lbl}>도면번호</label><input style={inp} value={editTarget.drawingNumber} onChange={e => setEditTarget(t => ({ ...t, drawingNumber: e.target.value }))} /></div>
                            <div><label style={lbl}>제목</label><input style={inp} value={editTarget.title} onChange={e => setEditTarget(t => ({ ...t, title: e.target.value }))} /></div>
                            <div><label style={lbl}>리비전</label><input style={inp} value={editTarget.revision} onChange={e => setEditTarget(t => ({ ...t, revision: e.target.value }))} /></div>
                            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.5rem', marginTop: '0.5rem' }}>
                                <button onClick={() => setEditTarget(null)} style={{ background: 'rgba(255,255,255,0.08)', color: '#94a3b8', padding: '0.4rem 1rem' }}>취소</button>
                                <button onClick={handleEditSave} disabled={editSaving}
                                    style={{ background: editSaving ? '#475569' : 'linear-gradient(135deg,#f59e0b,#d97706)', padding: '0.4rem 1.2rem' }}>
                                    {editSaving ? '저장 중...' : '수정 저장'}
                                </button>
                            </div>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
};

// ── CAD 셀 서브컴포넌트 ────────────────────────────────────
const CadCell = ({ drawing, cadInputRefs, cadUploading, onUpload }) => {
    const hasFile = !!drawing.fileUrl;
    const isUploading = cadUploading[drawing.id];
    return (
        <>
            <input type="file" accept={CAD_EXTS} style={{ display: 'none' }}
                ref={el => cadInputRefs.current[drawing.id] = el}
                onChange={e => onUpload(drawing.id, e)} />
            <div style={{ display: 'flex', gap: '0.3rem', alignItems: 'center' }}>
                {hasFile ? (
                    <>
                        <span title={drawing.fileName} style={{ fontSize: '0.75rem', background: 'rgba(56,189,248,0.1)', color: '#38bdf8', border: '1px solid rgba(56,189,248,0.25)', padding: '0.1rem 0.4rem', borderRadius: '4px', whiteSpace: 'nowrap' }}>
                            📎 {drawing.fileName ? drawing.fileName.slice(0, 12) + (drawing.fileName.length > 12 ? '…' : '') : 'CAD'}
                        </span>
                        <button onClick={() => { window.location.href = `http://localhost:5000/api/drawings/${drawing.id}/file`; }}
                            style={{ padding: '0.15rem 0.4rem', borderRadius: '4px', border: '1px solid rgba(56,189,248,0.3)', background: 'transparent', color: '#38bdf8', cursor: 'pointer', fontSize: '0.75rem' }} title="다운로드">⬇</button>
                        <button onClick={() => cadInputRefs.current[drawing.id]?.click()} disabled={isUploading}
                            style={{ padding: '0.15rem 0.4rem', borderRadius: '4px', border: '1px solid rgba(255,255,255,0.15)', background: 'transparent', color: '#94a3b8', cursor: 'pointer', fontSize: '0.75rem' }} title="교체">🔄</button>
                    </>
                ) : (
                    <button onClick={() => cadInputRefs.current[drawing.id]?.click()} disabled={isUploading}
                        style={{ padding: '0.2rem 0.5rem', borderRadius: '4px', border: '1px solid rgba(255,255,255,0.15)', background: 'transparent', color: '#94a3b8', cursor: 'pointer', fontSize: '0.75rem' }}>
                        {isUploading ? '업로드 중…' : '📂 CAD 첨부'}
                    </button>
                )}
            </div>
        </>
    );
};

// ── 스타일 상수 ───────────────────────────────────────────
const overlay = { position: 'fixed', inset: 0, zIndex: 1000, background: 'rgba(0,0,0,0.6)', backdropFilter: 'blur(4px)', display: 'flex', alignItems: 'center', justifyContent: 'center' };
const modal = { background: '#1e293b', borderRadius: '14px', border: '1px solid rgba(255,255,255,0.1)', boxShadow: '0 25px 60px rgba(0,0,0,0.5)', padding: '1.75rem', width: '520px', maxWidth: '96vw', maxHeight: '90vh', overflowY: 'auto' };
const th = { padding: '0.5rem 0.75rem', textAlign: 'left', fontWeight: 600, fontSize: '0.8rem', whiteSpace: 'nowrap' };
const td = { padding: '0.5rem 0.75rem', verticalAlign: 'middle', color: '#94a3b8' };
const lbl = { display: 'block', fontSize: '0.76rem', color: '#94a3b8', marginBottom: '0.2rem' };
const inp = { width: '100%', boxSizing: 'border-box', background: '#0f172a', border: '1px solid rgba(255,255,255,0.12)', borderRadius: '6px', padding: '0.45rem 0.6rem', color: '#f8fafc', fontSize: '0.86rem', outline: 'none' };
const editBtn = { padding: '0.15rem 0.5rem', borderRadius: '4px', border: '1px solid rgba(251,191,36,0.4)', background: 'rgba(251,191,36,0.1)', color: '#fbbf24', cursor: 'pointer', fontSize: '0.75rem' };
const deleteBtn = { padding: '0.15rem 0.5rem', borderRadius: '4px', border: '1px solid rgba(248,113,113,0.4)', background: 'rgba(248,113,113,0.1)', color: '#f87171', cursor: 'pointer', fontSize: '0.75rem' };

export default Design;
