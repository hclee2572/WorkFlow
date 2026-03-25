import React, { useState, useEffect, useMemo } from 'react';
import { useProject } from '../context/ProjectContext';

const API = 'http://localhost:5000/api';

// 긴급 깜빡이 애니메이션
const urgentStyle = document.createElement('style');
urgentStyle.textContent = '@keyframes urgentBlink { 0%,100%{opacity:1;} 50%{opacity:0.2;} }';
document.head.appendChild(urgentStyle);

// PO에서 현장/프로젝트 정보 추출 (중복 제거)
const getPOContext = (po) => {
    const prs = po.PurchaseRequests || [];
    const projects = new Set();
    const sites = new Set();
    prs.forEach(pr => {
        const proj = pr.BM?.Drawing?.Project;
        if (proj?.name) projects.add(proj.name);
        if (proj?.Site?.name) sites.add(proj.Site.name);
    });
    return {
        sites: [...sites],
        projects: [...projects],
        deliveryLocation: po.deliveryLocation || ''
    };
};


const Purchasing = () => {
    const { selectedProject, selectedSite } = useProject();
    const [prs, setPrs] = useState([]);
    const [pos, setPos] = useState([]);
    const [vendors, setVendors] = useState([]);
    const [sites, setSites] = useState([]);
    const [projects, setProjects] = useState([]);
    const [selectedPrs, setSelectedPrs] = useState([]);
    const [selectedVendorId, setSelectedVendorId] = useState('');
    const [expandedPO, setExpandedPO] = useState(null);

    const [filterSiteId, setFilterSiteId] = useState('');
    const [filterProjectId, setFilterProjectId] = useState('');

    // 트리 접힌/펼침 state
    const [expandedSites, setExpandedSites] = useState(new Set());
    const [expandedProjects, setExpandedProjects] = useState(new Set());
    const [expandedDrawings, setExpandedDrawings] = useState(new Set());

    const toggleSite = id => setExpandedSites(p => { const s = new Set(p); s.has(id) ? s.delete(id) : s.add(id); return s; });
    const toggleProject = id => setExpandedProjects(p => { const s = new Set(p); s.has(id) ? s.delete(id) : s.add(id); return s; });
    const toggleDrawing = id => setExpandedDrawings(p => { const s = new Set(p); s.has(id) ? s.delete(id) : s.add(id); return s; });

    // 발주 생성 모달
    const [showPOModal, setShowPOModal] = useState(false);
    const [isQuote, setIsQuote] = useState(false);
    const [deliveryDate, setDeliveryDate] = useState('');
    const [deliveryLocation, setDeliveryLocation] = useState('');
    const [creating, setCreating] = useState(false);
    const [emailStatus, setEmailStatus] = useState('');

    useEffect(() => { fetchData(); }, []);

    const fetchData = () => {
        fetch(`${API}/purchase-requests`).then(r => r.json()).then(d => setPrs(d.filter(p => p.status === 'Pending'))).catch(console.error);
        fetch(`${API}/purchase-orders`).then(r => r.json()).then(setPos).catch(console.error);
        fetch(`${API}/vendors`).then(r => r.json()).then(setVendors).catch(console.error);
        fetch(`${API}/sites`).then(r => r.json()).then(d => setSites(Array.isArray(d) ? d : [])).catch(console.error);
        fetch(`${API}/projects`).then(r => r.json()).then(d => setProjects(Array.isArray(d) ? d : [])).catch(console.error);
    };

    const selectedVendor = vendors.find(v => v.id === parseInt(selectedVendorId));
    const selectedPrItems = prs.filter(pr => selectedPrs.includes(pr.id));

    const openPOModal = () => {
        if (selectedPrs.length === 0) { alert('발주할 품목을 선택해주세요.'); return; }
        if (!selectedVendorId) { alert('거래처를 선택해주세요.'); return; }
        setIsQuote(false); setDeliveryDate(''); setDeliveryLocation(''); setEmailStatus('');
        setShowPOModal(true);
    };

    const handleCreatePO = async () => {
        if (!deliveryDate) { alert('날짜를 입력해주세요.'); return; }
        setCreating(true);
        try {
            const res = await fetch(`${API}/purchase-orders/create`, {
                method: 'POST', headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ VendorId: selectedVendorId, deliveryDate, deliveryLocation, requestIds: selectedPrs, isQuote })
            });
            if (!res.ok) throw new Error((await res.json()).error);
            const po = await res.json();
            setEmailStatus('이메일 처리 중...');
            if (selectedVendor?.email) {
                try {
                    const er = await fetch(`${API}/purchase-orders/${po.id}/send-email`, { method: 'POST' });
                    const ed = await er.json();
                    setEmailStatus(ed.success ? '✅ 이메일 발송 완료' : `⚠️ ${ed.message || '이메일 건너뜀'}`);
                } catch { setEmailStatus('⚠️ 이메일 발송 실패'); }
            } else { setEmailStatus('이메일 없음 — 발송 생략'); }
            setSelectedPrs([]);
            fetchData();
            setTimeout(() => { setShowPOModal(false); setEmailStatus(''); }, 2500);
        } catch (e) { alert('발주 실패: ' + e.message); }
        finally { setCreating(false); }
    };

    const handleCancelPR = async (prId) => {
        try {
            const res = await fetch(`${API}/purchase-requests/${prId}/cancel`, { method: 'PUT' });
            if (!res.ok) throw new Error((await res.json()).error);
            fetchData();
        } catch (e) { alert('PR 취소 실패: ' + e.message); }
    };

    const handleCancelPO = async (poId) => {
        if (!confirm('이 발주서를 취소하시겠습니까?')) return;
        try {
            const res = await fetch(`${API}/purchase-orders/${poId}/cancel`, { method: 'PUT' });
            if (!res.ok) throw new Error((await res.json()).error);
            fetchData();
        } catch (e) { alert('PO 취소 실패: ' + e.message); }
    };

    const togglePrSelection = (id) =>
        setSelectedPrs(prev => prev.includes(id) ? prev.filter(x => x !== id) : [...prev, id]);

    // 현장 필터링 시 프로젝트 목록 파생
    const filteredProjects = useMemo(() =>
        filterSiteId ? projects.filter(p => String(p.SiteId) === String(filterSiteId)) : projects
    , [projects, filterSiteId]);

    // PR 필터링: 선택된 현장/프로젝트에 해당하는 것만
    const filteredPrs = useMemo(() => {
        return prs.filter(pr => {
            const proj = pr.BM?.Drawing?.Project;
            if (filterProjectId && String(proj?.id) !== String(filterProjectId)) return false;
            if (filterSiteId && !filterProjectId && String(proj?.Site?.id) !== String(filterSiteId)) return false;
            return true;
        });
    }, [prs, filterSiteId, filterProjectId]);

    // 발주서 분류
    const activePOs = pos.filter(po => po.status === 'Ordered' || po.status === 'QuoteRequested');
    const deliveredPOs = pos.filter(po => po.status === 'Delivered');
    const cancelledPOs = pos.filter(po => po.status === 'Cancelled');

    // PR 트리 구조: { siteId: { name, projects: { projectId: { name, drawings: { drawingKey: { label, prs[] } } } } } }
    const prTree = useMemo(() => {
        const tree = {};
        filteredPrs.forEach(pr => {
            const proj = pr.BM?.Drawing?.Project;
            const site = proj?.Site;
            const drawing = pr.BM?.Drawing;

            const siteId = site?.id ?? 'unknown';
            const siteName = site?.name ?? '현장 미지정';
            const projId = proj?.id ?? 'unknown';
            const projName = proj?.name ?? '프로젝트 미지정';
            const drawingKey = drawing ? `${drawing.drawingNumber}__${drawing.id}` : 'unknown';
            const drawingLabel = drawing ? `${drawing.drawingNumber}${drawing.title ? ' - ' + drawing.title : ''}` : '미지정 도면';

            if (!tree[siteId]) tree[siteId] = { name: siteName, projects: {} };
            if (!tree[siteId].projects[projId]) tree[siteId].projects[projId] = { name: projName, drawings: {} };
            if (!tree[siteId].projects[projId].drawings[drawingKey]) tree[siteId].projects[projId].drawings[drawingKey] = { label: drawingLabel, prs: [] };
            tree[siteId].projects[projId].drawings[drawingKey].prs.push(pr);
        });
        return tree;
    }, [filteredPrs]);

    return (
        <div style={{ display: 'flex', flexDirection: 'column', height: 'calc(100vh - 1rem)' }}>
            <div className="page-header">
                <h1>🛒 구매 관리</h1>
                <p style={{ color: '#94a3b8', fontSize: '0.85rem', margin: '0.25rem 0 0' }}>
                    구매요청 검토 → 거래처 선택 → 견적/발주 | 입고 확인은 <strong style={{ color: '#38bdf8' }}>자재 관리</strong>에서 처리합니다
                </p>
            </div>
            <div style={{ overflowY: 'auto', flex: 1, minHeight: 0 }}>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1.5rem', padding: '0.25rem 0' }}>

                {/* ── 왼쪽: 구매요청 대기 ── */}
                <div>
                    <div className="card glass-panel">
                        {/* 헤더 */}
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.75rem' }}>
                            <h2 style={{ margin: 0, fontSize: '1rem' }}>📋 대기중인 구매요청</h2>
                            <span style={{ fontSize: '0.8rem', color: '#94a3b8' }}>{filteredPrs.length}/{prs.length}건</span>
                        </div>

                        {/* 현장 / 프로젝트 필터 */}
                        <div style={{ display: 'flex', gap: '0.5rem', marginBottom: '0.75rem' }}>
                            <select
                                value={filterSiteId}
                                onChange={e => { setFilterSiteId(e.target.value); setFilterProjectId(''); }}
                                style={{ flex: 1, background: '#0f172a', border: '1px solid rgba(255,255,255,0.12)', borderRadius: '6px', padding: '0.35rem 0.6rem', color: '#f8fafc', fontSize: '0.8rem' }}
                            >
                                <option value="">🏗️ 전체 현장</option>
                                {sites.map(s => <option key={s.id} value={s.id}>{s.name}</option>)}
                            </select>
                            <select
                                value={filterProjectId}
                                onChange={e => setFilterProjectId(e.target.value)}
                                style={{ flex: 1, background: '#0f172a', border: '1px solid rgba(255,255,255,0.12)', borderRadius: '6px', padding: '0.35rem 0.6rem', color: '#f8fafc', fontSize: '0.8rem' }}
                            >
                                <option value="">📋 전체 프로젝트</option>
                                {filteredProjects.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}
                            </select>
                        </div>

                        {/* 거래처 선택 + 발주 버튼 */}
                        <div style={{ marginBottom: '0.75rem', display: 'flex', gap: '0.5rem', alignItems: 'center' }}>
                            <select value={selectedVendorId} onChange={e => setSelectedVendorId(e.target.value)}
                                style={{ flex: 1, background: '#0f172a', border: '1px solid rgba(255,255,255,0.12)', borderRadius: '6px', padding: '0.4rem 0.6rem', color: '#f8fafc', fontSize: '0.85rem' }}>
                                <option value="">거래처 선택</option>
                                {vendors.filter(v => v.companyType === '거래처').map(v => (
                                    <option key={v.id} value={v.id}>{v.companyName}</option>
                                ))}
                            </select>
                            <button onClick={openPOModal} disabled={selectedPrs.length === 0 || !selectedVendorId}
                                style={{ background: selectedPrs.length > 0 && selectedVendorId ? 'linear-gradient(135deg,#6366f1,#4f46e5)' : '#334155', whiteSpace: 'nowrap', fontSize: '0.85rem' }}>
                                발주하기 ({selectedPrs.length})
                            </button>
                        </div>

                        {/* PR 파일 목록 */}
                        <div style={{ overflowY: 'auto', maxHeight: '450px', borderRadius: '8px', overflow: 'hidden', border: '1px solid rgba(255,255,255,0.07)' }}>
                            {filteredPrs.length === 0 && (
                                <div style={{ textAlign: 'center', padding: '2rem', color: '#475569' }}>대기중인 구매요청이 없습니다.</div>
                            )}
                            {/* prTree를 flat 파일 목록으로 변환 */}
                            {Object.entries(prTree).flatMap(([siteId, siteData]) =>
                                Object.entries(siteData.projects).flatMap(([projId, projData]) =>
                                    Object.entries(projData.drawings).map(([drawingKey, drawingData]) => {
                                        const fileLabel = `${siteData.name} > ${projData.name} > ${drawingData.label}`;
                                        const isOpen = expandedDrawings.has(drawingKey);
                                        const selectedCount = drawingData.prs.filter(pr => selectedPrs.includes(pr.id)).length;
                                        const hasUrgent = drawingData.prs.some(pr => pr.isUrgent);
                                        const minDate = drawingData.prs.reduce((m, pr) => pr.deliveryDate && (!m || pr.deliveryDate < m) ? pr.deliveryDate : m, null);
                                        return (
                                            <div key={drawingKey} style={{ borderBottom: '1px solid rgba(255,255,255,0.06)', background: hasUrgent ? 'rgba(248,113,113,0.04)' : 'transparent' }}>
                                                {/* 파일 행 */}
                                                <button
                                                    onClick={() => toggleDrawing(drawingKey)}
                                                    style={{ width: '100%', textAlign: 'left', padding: '0.5rem 0.75rem', background: isOpen ? (hasUrgent ? 'rgba(248,113,113,0.1)' : 'rgba(99,102,241,0.12)') : 'transparent', border: 'none', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '0.5rem' }}
                                                >
                                                    <span style={{ fontSize: '0.75rem', color: '#64748b', flexShrink: 0 }}>{isOpen ? '▼' : '▶'}</span>
                                                    {hasUrgent && <span style={{ animation: 'urgentBlink 0.8s ease-in-out infinite', flexShrink: 0, fontSize: '0.85rem' }}>🚨</span>}
                                                    <span style={{ fontSize: '0.75rem', flexShrink: 0 }}>📄</span>
                                                    <span style={{ fontSize: '0.82rem', color: hasUrgent ? '#fca5a5' : '#e2e8f0', flex: 1, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', fontWeight: hasUrgent ? 700 : 400 }}>{fileLabel}</span>
                                                    {minDate && <span style={{ fontSize: '0.68rem', color: hasUrgent ? '#f87171' : '#64748b', flexShrink: 0, whiteSpace: 'nowrap' }}>📅 {minDate}</span>}
                                                    {selectedCount > 0 && <span style={{ fontSize: '0.68rem', background: 'rgba(99,102,241,0.3)', color: '#a5b4fc', border: '1px solid rgba(99,102,241,0.4)', padding: '0.1rem 0.4rem', borderRadius: '10px', flexShrink: 0 }}>{selectedCount}선택</span>}
                                                    <span style={{ fontSize: '0.7rem', color: '#64748b', flexShrink: 0 }}>{drawingData.prs.length}건</span>
                                                </button>
                                                {/* PR 항목 */}
                                                {isOpen && (
                                                    <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.82rem', background: 'rgba(0,0,0,0.2)' }}>
                                                        <tbody>
                                                            {drawingData.prs.map(pr => (
                                                                <tr key={pr.id} style={{ borderBottom: '1px solid rgba(255,255,255,0.04)', background: pr.isUrgent ? 'rgba(248,113,113,0.08)' : 'transparent' }}>
                                                                    <td style={{ padding: '0.3rem 0.5rem 0.3rem 2rem', width: '36px' }}>
                                                                        <input type="checkbox" checked={selectedPrs.includes(pr.id)} onChange={() => togglePrSelection(pr.id)} style={{ accentColor: '#6366f1' }} />
                                                                    </td>
                                                                    <td style={{ padding: '0.3rem 0.5rem', color: pr.isUrgent ? '#fca5a5' : '#f1f5f9', fontWeight: pr.isUrgent ? 700 : 400 }}>
                                                                        {pr.isUrgent && <span style={{ animation: 'urgentBlink 0.8s infinite', marginRight: '0.25rem', fontSize: '0.7rem' }}>🚨</span>}
                                                                        {pr.BM?.materialName}
                                                                    </td>
                                                                    <td style={{ padding: '0.3rem 0.5rem', color: '#94a3b8', fontSize: '0.78rem' }}>{pr.BM?.spec || pr.BM?.material || '-'}</td>
                                                                    <td style={{ padding: '0.3rem 0.5rem', textAlign: 'right', color: '#38bdf8', whiteSpace: 'nowrap' }}>{pr.quantity} {pr.BM?.unit}</td>
                                                                    <td style={{ padding: '0.3rem 0.5rem', color: '#64748b', fontSize: '0.72rem', whiteSpace: 'nowrap' }}>{pr.deliveryDate || '-'}</td>
                                                                    <td style={{ padding: '0.3rem 0.5rem', color: '#64748b', fontSize: '0.72rem', maxWidth: '120px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{pr.deliveryLocation || '-'}</td>
                                                                    <td style={{ padding: '0.3rem 0.4rem', textAlign: 'center' }}>
                                                                        <button onClick={() => handleCancelPR(pr.id)} style={{ background: 'transparent', color: '#f87171', border: '1px solid rgba(248,113,113,0.4)', padding: '0.1rem 0.35rem', borderRadius: '4px', fontSize: '0.7rem', cursor: 'pointer' }}>취소</button>
                                                                    </td>
                                                                </tr>
                                                            ))}
                                                        </tbody>
                                                    </table>
                                                )}
                                            </div>
                                        );
                                    })
                                )
                            )}
                        </div>
                    </div>
                </div>

                {/* ── 오른쪽: 발주서 현황 ── */}
                <div>
                    <div className="card glass-panel" style={{ maxHeight: '520px', overflowY: 'auto' }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem' }}>
                            <h2 style={{ margin: 0, fontSize: '1rem' }}>📦 발주서 현황</h2>
                            <span style={{ fontSize: '0.78rem', color: '#94a3b8' }}>진행중 {activePOs.length}건 · 완료 {deliveredPOs.length}건</span>
                        </div>

                        {/* 진행중 발주서 */}
                        {activePOs.length === 0 && deliveredPOs.length === 0 && (
                            <div style={{ textAlign: 'center', padding: '2rem', color: '#475569' }}>발주서가 없습니다.</div>
                        )}

                        {activePOs.map(po => {
                            const isExpanded = expandedPO === po.id;
                            const total = (po.PurchaseRequests || []).reduce((s, p) => s + (p.quantity || 0), 0);
                            const received = (po.PurchaseRequests || []).reduce((s, p) => s + (p.receivedQuantity || 0), 0);
                            const pct = total > 0 ? Math.round((received / total) * 100) : 0;

                            return (
                                <div key={po.id} style={{ marginBottom: '0.75rem', padding: '0.85rem 1rem', background: po.status === 'QuoteRequested' ? 'rgba(124,58,237,0.08)' : 'rgba(59,130,246,0.08)', borderRadius: '8px', borderLeft: `4px solid ${po.status === 'QuoteRequested' ? '#7c3aed' : '#3b82f6'}` }}>
                                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                                        <div>
                                            <span style={{ fontWeight: 'bold' }}>{po.vendorName}</span>
                                            <span style={{ marginLeft: '0.5rem', fontSize: '0.72rem', color: po.status === 'QuoteRequested' ? '#a78bfa' : '#60a5fa', border: `1px solid ${po.status === 'QuoteRequested' ? 'rgba(124,58,237,0.4)' : 'rgba(59,130,246,0.4)'}`, padding: '0.1rem 0.4rem', borderRadius: '8px' }}>
                                                {po.status === 'QuoteRequested' ? '견적요청' : '발주완료'}
                                            </span>
                                        </div>
                                        <div style={{ display: 'flex', gap: '0.4rem', alignItems: 'center' }}>
                                            <span style={{ fontSize: '0.78rem', color: '#94a3b8' }}>{new Date(po.createdAt).toLocaleDateString('ko-KR')}</span>
                                            <button onClick={() => setExpandedPO(isExpanded ? null : po.id)}
                                                style={{ background: 'rgba(56,189,248,0.1)', color: '#38bdf8', border: '1px solid rgba(56,189,248,0.25)', padding: '0.2rem 0.55rem', borderRadius: '6px', fontSize: '0.75rem', cursor: 'pointer' }}>
                                                {isExpanded ? '▲' : '▼ 상세'}
                                            </button>
                                            <button onClick={() => handleCancelPO(po.id)}
                                                style={{ background: 'transparent', color: '#f87171', border: '1px solid rgba(248,113,113,0.35)', padding: '0.2rem 0.5rem', borderRadius: '6px', fontSize: '0.72rem', cursor: 'pointer' }}>
                                                취소
                                            </button>
                                        </div>
                                    </div>

                                    {/* 입고 진행률 */}
                                    <div style={{ marginTop: '0.4rem' }}>
                                        <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.75rem', color: '#64748b', marginBottom: '0.15rem' }}>
                                            <span>입고 진행 (자재부서)</span>
                                            <span style={{ color: pct === 100 ? '#4ade80' : '#94a3b8' }}>{received}/{total} ({pct}%)</span>
                                        </div>
                                        <div style={{ height: '3px', background: 'rgba(255,255,255,0.07)', borderRadius: '2px' }}>
                                            <div style={{ height: '100%', width: `${pct}%`, background: pct === 100 ? '#4ade80' : '#3b82f6', borderRadius: '2px' }} />
                                        </div>
                                    </div>

                                    {/* 현장/프로젝트/납품장소 정보 */}
                                    {(() => {
                                        const ctx = getPOContext(po);
                                        return (
                                            <div style={{ display: 'flex', gap: '0.35rem', flexWrap: 'wrap', margin: '0.35rem 0 0' }}>
                                                {ctx.sites.map(s => (
                                                    <span key={s} style={{ fontSize: '0.7rem', background: 'rgba(99,102,241,0.12)', color: '#a5b4fc', border: '1px solid rgba(99,102,241,0.25)', padding: '0.1rem 0.4rem', borderRadius: '4px' }}>🏗️ {s}</span>
                                                ))}
                                                {ctx.projects.map(p => (
                                                    <span key={p} style={{ fontSize: '0.7rem', background: 'rgba(56,189,248,0.1)', color: '#7dd3fc', border: '1px solid rgba(56,189,248,0.25)', padding: '0.1rem 0.4rem', borderRadius: '4px' }}>📋 {p}</span>
                                                ))}
                                                {ctx.deliveryLocation && (
                                                    <span style={{ fontSize: '0.7rem', background: 'rgba(251,191,36,0.1)', color: '#fde68a', border: '1px solid rgba(251,191,36,0.25)', padding: '0.1rem 0.4rem', borderRadius: '4px' }}>📍 {ctx.deliveryLocation}</span>
                                                )}
                                            </div>
                                        );
                                    })()}

                                    {po.deliveryDate && <div style={{ fontSize: '0.78rem', color: '#fbbf24', marginTop: '0.3rem' }}>납기: {po.deliveryDate}</div>}

                                    {isExpanded && (
                                        <div style={{ marginTop: '0.6rem', borderTop: '1px solid rgba(255,255,255,0.07)', paddingTop: '0.6rem' }}>
                                            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.8rem' }}>
                                                <thead><tr style={{ color: '#64748b' }}>
                                                    <th style={{ textAlign: 'left', padding: '0.2rem 0.35rem' }}>품목</th>
                                                    <th style={{ textAlign: 'right', padding: '0.2rem 0.35rem' }}>발주</th>
                                                    <th style={{ textAlign: 'right', padding: '0.2rem 0.35rem' }}>입고</th>
                                                    <th style={{ textAlign: 'right', padding: '0.2rem 0.35rem' }}>잔여</th>
                                                </tr></thead>
                                                <tbody>
                                                    {(po.PurchaseRequests || []).map(pr => {
                                                        const rem = Math.max(0, (pr.quantity || 0) - (pr.receivedQuantity || 0));
                                                        return (
                                                            <tr key={pr.id} style={{ borderBottom: '1px solid rgba(255,255,255,0.04)' }}>
                                                                <td style={{ padding: '0.25rem 0.35rem', color: '#f8fafc' }}>{pr.BM?.materialName}</td>
                                                                <td style={{ padding: '0.25rem 0.35rem', textAlign: 'right', color: '#94a3b8' }}>{pr.quantity}</td>
                                                                <td style={{ padding: '0.25rem 0.35rem', textAlign: 'right', color: '#4ade80' }}>{pr.receivedQuantity || 0}</td>
                                                                <td style={{ padding: '0.25rem 0.35rem', textAlign: 'right', color: rem > 0 ? '#fbbf24' : '#4ade80' }}>{rem}</td>
                                                            </tr>
                                                        );
                                                    })}
                                                </tbody>
                                            </table>
                                        </div>
                                    )}
                                </div>
                            );
                        })}

                        {/* 입고완료 발주서 */}
                        {deliveredPOs.length > 0 && (
                            <details style={{ marginTop: '0.75rem' }}>
                                <summary style={{ color: '#4ade80', cursor: 'pointer', fontSize: '0.85rem', padding: '0.4rem 0' }}>✅ 입고완료 발주서 ({deliveredPOs.length}건)</summary>
                                {deliveredPOs.map(po => (
                                    <div key={po.id} style={{ margin: '0.4rem 0', padding: '0.6rem 0.75rem', background: 'rgba(34,197,94,0.05)', borderRadius: '6px', borderLeft: '3px solid #4ade80', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                                        <span style={{ fontWeight: 600, color: '#f8fafc' }}>{po.vendorName}</span>
                                        <div style={{ display: 'flex', gap: '0.5rem', alignItems: 'center' }}>
                                            <span style={{ fontSize: '0.75rem', color: '#4ade80' }}>완전 입고</span>
                                            <span style={{ fontSize: '0.75rem', color: '#64748b' }}>{new Date(po.createdAt).toLocaleDateString('ko-KR')}</span>
                                        </div>
                                    </div>
                                ))}
                            </details>
                        )}

                        {/* 취소 발주서 */}
                        {cancelledPOs.length > 0 && (
                            <details style={{ marginTop: '0.5rem' }}>
                                <summary style={{ color: '#64748b', cursor: 'pointer', fontSize: '0.82rem', padding: '0.35rem 0' }}>취소된 발주서 ({cancelledPOs.length}건)</summary>
                                {cancelledPOs.map(po => (
                                    <div key={po.id} style={{ margin: '0.3rem 0', padding: '0.5rem 0.75rem', background: 'rgba(248,113,113,0.05)', borderRadius: '6px', opacity: 0.6, display: 'flex', justifyContent: 'space-between' }}>
                                        <span style={{ textDecoration: 'line-through', color: '#94a3b8', fontSize: '0.85rem' }}>{po.vendorName}</span>
                                        <span style={{ fontSize: '0.72rem', color: '#f87171' }}>취소</span>
                                    </div>
                                ))}
                            </details>
                        )}
                    </div>
                </div>
            </div>

            {/* ── 발주서 작성 모달 ── */}
            {showPOModal && (
                <div style={overlay} onClick={e => e.target === e.currentTarget && !creating && setShowPOModal(false)}>
                    <div style={modal}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem' }}>
                            <h2 style={{ margin: 0, fontSize: '1.1rem' }}>{isQuote ? '📋 견적요청서 작성' : '📦 발주서 작성'}</h2>
                            {!creating && <button onClick={() => setShowPOModal(false)} style={{ background: 'none', border: 'none', color: '#94a3b8', fontSize: '1.2rem', cursor: 'pointer' }}>✕</button>}
                        </div>

                        {/* 발주/견적 토글 */}
                        <div style={{ display: 'flex', gap: '0.5rem', marginBottom: '1rem' }}>
                            {[{ val: false, label: '📦 발주', c: '#3b82f6' }, { val: true, label: '📋 견적요청', c: '#7c3aed' }].map(({ val, label, c }) => (
                                <button key={String(val)} onClick={() => setIsQuote(val)} style={{ flex: 1, padding: '0.4rem 0', borderRadius: '8px', fontSize: '0.85rem', cursor: 'pointer', fontWeight: isQuote === val ? 700 : 400, background: isQuote === val ? `rgba(${val ? '124,58,237' : '59,130,246'},0.2)` : 'rgba(255,255,255,0.06)', color: isQuote === val ? c : '#94a3b8', border: isQuote === val ? `1px solid ${c}` : '1px solid rgba(255,255,255,0.1)' }}>{label}</button>
                            ))}
                        </div>

                        {/* 거래처 정보 */}
                        <div style={{ background: 'rgba(99,102,241,0.1)', border: '1px solid rgba(99,102,241,0.2)', borderRadius: '8px', padding: '0.75rem', marginBottom: '1rem' }}>
                            <div style={{ fontWeight: 600, color: '#818cf8', marginBottom: '0.25rem' }}>🏢 {selectedVendor?.companyName}</div>
                            <div style={{ fontSize: '0.82rem', color: '#94a3b8', display: 'flex', gap: '1rem', flexWrap: 'wrap' }}>
                                {selectedVendor?.contactName && <span>담당: {selectedVendor.contactName}</span>}
                                {selectedVendor?.email && <span>✉️ {selectedVendor.email}</span>}
                                {selectedVendor?.phone && <span>📞 {selectedVendor.phone}</span>}
                            </div>
                        </div>

                        {/* 날짜 / 장소 */}
                        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.75rem', marginBottom: '1rem' }}>
                            <div>
                                <label style={lbl}>{isQuote ? '견적 회신 기한 *' : '납기 요청일 *'}</label>
                                <input type="date" value={deliveryDate} onChange={e => setDeliveryDate(e.target.value)} style={inp} />
                            </div>
                            <div>
                                <label style={lbl}>{isQuote ? '견적요청 사유' : '납품 장소'}</label>
                                <input type="text" value={deliveryLocation} onChange={e => setDeliveryLocation(e.target.value)} placeholder={isQuote ? '예: 규격 미확정' : '예: 창고 A'} style={inp} />
                            </div>
                        </div>

                        {/* 품목 목록 */}
                        <div style={{ fontSize: '0.82rem', color: '#38bdf8', marginBottom: '0.4rem' }}>품목 {selectedPrItems.length}건</div>
                        <div style={{ maxHeight: '200px', overflowY: 'auto', border: '1px solid rgba(255,255,255,0.08)', borderRadius: '8px', marginBottom: '1rem' }}>
                            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.82rem' }}>
                                <thead><tr style={{ background: '#1e3a5f', color: '#94a3b8', position: 'sticky', top: 0 }}>
                                    <th style={th}>도면</th><th style={th}>품목</th><th style={th}>재질</th><th style={{ ...th, textAlign: 'right' }}>수량</th><th style={{ ...th, textAlign: 'center' }}>단위</th>
                                </tr></thead>
                                <tbody>
                                    {selectedPrItems.map(pr => (
                                        <tr key={pr.id} style={{ borderBottom: '1px solid rgba(255,255,255,0.04)' }}>
                                            <td style={td}>{pr.BM?.Drawing?.drawingNumber || '-'}</td>
                                            <td style={{ ...td, color: '#f8fafc', fontWeight: 600 }}>{pr.BM?.materialName}</td>
                                            <td style={td}>{pr.BM?.material || '-'}</td>
                                            <td style={{ ...td, textAlign: 'right', color: '#38bdf8' }}>{pr.quantity}</td>
                                            <td style={{ ...td, textAlign: 'center' }}>{pr.BM?.unit || 'EA'}</td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>

                        {emailStatus && <div style={{ padding: '0.5rem 0.75rem', borderRadius: '6px', background: 'rgba(56,189,248,0.08)', border: '1px solid rgba(56,189,248,0.2)', fontSize: '0.83rem', color: '#38bdf8', marginBottom: '0.75rem' }}>{emailStatus}</div>}

                        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.5rem' }}>
                            <button onClick={() => setShowPOModal(false)} disabled={creating} style={{ background: 'rgba(255,255,255,0.08)', color: '#94a3b8' }}>취소</button>
                            <button onClick={handleCreatePO} disabled={creating || !deliveryDate}
                                style={{ background: creating || !deliveryDate ? '#475569' : isQuote ? 'linear-gradient(135deg,#7c3aed,#6d28d9)' : 'linear-gradient(135deg,#3b82f6,#2563eb)', cursor: creating || !deliveryDate ? 'not-allowed' : 'pointer' }}>
                                {creating ? '처리 중...' : isQuote
                                    ? (selectedVendor?.email ? '견적요청 + 이메일 발송' : '견적요청 확정')
                                    : (selectedVendor?.email ? '발주 확정 + 이메일 발송' : '발주 확정')}
                            </button>
                        </div>
                        {!deliveryDate && <p style={{ fontSize: '0.75rem', color: '#f87171', textAlign: 'right', marginTop: '0.3rem' }}>날짜를 입력해주세요.</p>}
                    </div>
                </div>
            )}
            </div>
            </div>
    );
};

const lbl = { display: 'block', fontSize: '0.76rem', color: '#94a3b8', marginBottom: '0.2rem' };
const inp = { width: '100%', boxSizing: 'border-box', background: '#0f172a', border: '1px solid rgba(255,255,255,0.12)', borderRadius: '6px', padding: '0.45rem 0.6rem', color: '#f8fafc', fontSize: '0.86rem', outline: 'none' };
const th = { padding: '0.4rem 0.6rem', textAlign: 'left', fontWeight: 600 };
const td = { padding: '0.35rem 0.6rem', color: '#94a3b8' };
const overlay = { position: 'fixed', inset: 0, zIndex: 1000, background: 'rgba(0,0,0,0.6)', backdropFilter: 'blur(4px)', display: 'flex', alignItems: 'center', justifyContent: 'center' };
const modal = { background: '#1e293b', borderRadius: '14px', border: '1px solid rgba(255,255,255,0.1)', boxShadow: '0 25px 60px rgba(0,0,0,0.5)', padding: '1.75rem', width: '580px', maxWidth: '96vw', maxHeight: '92vh', overflowY: 'auto' };

export default Purchasing;
