import React, { useState } from 'react';
import { NavLink, Outlet, useNavigate } from 'react-router-dom';
import { useProject } from '../context/ProjectContext';

const MainLayout = () => {
    const { sites, projects, selectedSite, selectedProject, setSite, setProject } = useProject();
    const [siteOpen, setSiteOpen] = useState(false);
    const [projOpen, setProjOpen] = useState(false);
    const navigate = useNavigate();

    const handleSiteSelect = async (site) => {
        await setSite(site);
        setSiteOpen(false);
    };

    const handleProjectSelect = (proj) => {
        setProject(proj);
        setProjOpen(false);
    };

    return (
        <div className="app-container" style={{ display: 'flex', flexDirection: 'column', height: '100vh' }}>
            {/* ── 상단 헤더 (현장/프로젝트 선택) ── */}
            <header style={styles.header}>
                <div style={styles.brand}>🏗️ 업무 관리 시스템</div>

                <div style={styles.selectors}>
                    {/* 현장 드롭다운 */}
                    <div style={styles.dropWrap}>
                        <button
                            style={styles.dropBtn}
                            onClick={() => { setSiteOpen(o => !o); setProjOpen(false); }}
                        >
                            <span style={styles.dropLabel}>현장</span>
                            <span style={styles.dropValue}>
                                {selectedSite ? selectedSite.name : '선택 안됨'}
                            </span>
                            <span style={{ marginLeft: '0.4rem', opacity: 0.6 }}>▼</span>
                        </button>
                        {siteOpen && (
                            <div style={styles.dropMenu}>
                                <div
                                    style={styles.dropItem}
                                    onClick={() => handleSiteSelect(null)}
                                >
                                    <span style={{ color: '#94a3b8' }}>전체 보기</span>
                                </div>
                                {sites.length === 0 && (
                                    <div style={{ ...styles.dropItem, color: '#64748b', fontSize: '0.82rem' }}>
                                        현장을 먼저 등록하세요
                                    </div>
                                )}
                                {sites.map(s => (
                                    <div
                                        key={s.id}
                                        style={{
                                            ...styles.dropItem,
                                            background: selectedSite?.id === s.id ? 'rgba(99,102,241,0.2)' : 'transparent',
                                            color: selectedSite?.id === s.id ? '#818cf8' : '#f8fafc'
                                        }}
                                        onClick={() => handleSiteSelect(s)}
                                    >
                                        {selectedSite?.id === s.id && <span style={{ marginRight: '0.4rem' }}>✓</span>}
                                        {s.name}
                                        {s.location && <span style={{ fontSize: '0.75rem', color: '#64748b', marginLeft: '0.4rem' }}>({s.location})</span>}
                                    </div>
                                ))}
                                <div
                                    style={{ ...styles.dropItem, borderTop: '1px solid rgba(255,255,255,0.08)', color: '#818cf8', fontSize: '0.82rem' }}
                                    onClick={() => { navigate('/admin/sites'); setSiteOpen(false); }}
                                >
                                    ⚙️ 현장/프로젝트 관리
                                </div>
                            </div>
                        )}
                    </div>

                    {/* 프로젝트 드롭다운 */}
                    <div style={styles.dropWrap}>
                        <button
                            style={{ ...styles.dropBtn, borderColor: 'rgba(56,189,248,0.3)', background: 'rgba(56,189,248,0.05)' }}
                            onClick={() => { setProjOpen(o => !o); setSiteOpen(false); }}
                        >
                            <span style={{ ...styles.dropLabel, color: '#38bdf8' }}>프로젝트</span>
                            <span style={styles.dropValue}>
                                {selectedProject ? selectedProject.name : '선택 안됨'}
                            </span>
                            <span style={{ marginLeft: '0.4rem', opacity: 0.6 }}>▼</span>
                        </button>
                        {projOpen && (
                            <div style={styles.dropMenu}>
                                {projects.length === 0 && (
                                    <div style={{ ...styles.dropItem, color: '#64748b', fontSize: '0.82rem' }}>
                                        {selectedSite ? '이 현장에 프로젝트가 없습니다' : '현장을 먼저 선택하세요'}
                                    </div>
                                )}
                                {projects.map(p => (
                                    <div
                                        key={p.id}
                                        style={{
                                            ...styles.dropItem,
                                            background: selectedProject?.id === p.id ? 'rgba(56,189,248,0.15)' : 'transparent',
                                            color: selectedProject?.id === p.id ? '#38bdf8' : '#f8fafc'
                                        }}
                                        onClick={() => handleProjectSelect(p)}
                                    >
                                        {selectedProject?.id === p.id && <span style={{ marginRight: '0.4rem' }}>✓</span>}
                                        {p.name}
                                        <span style={{
                                            marginLeft: '0.5rem', fontSize: '0.7rem',
                                            padding: '0.05rem 0.35rem', borderRadius: '4px',
                                            background: p.status === 'Active' ? 'rgba(34,197,94,0.15)' : 'rgba(148,163,184,0.1)',
                                            color: p.status === 'Active' ? '#4ade80' : '#94a3b8'
                                        }}>{p.status}</span>
                                    </div>
                                ))}
                            </div>
                        )}
                    </div>
                </div>

                {/* 현재 선택 요약 */}
                {selectedProject && (
                    <div style={styles.contextBadge}>
                        <span style={{ color: '#64748b', fontSize: '0.75rem' }}>작업 중:</span>
                        <span style={{ color: '#818cf8', fontSize: '0.82rem', marginLeft: '0.3rem' }}>{selectedSite?.name}</span>
                        <span style={{ color: '#475569', margin: '0 0.3rem' }}>›</span>
                        <span style={{ color: '#38bdf8', fontSize: '0.82rem', fontWeight: 600 }}>{selectedProject?.name}</span>
                    </div>
                )}
            </header>

            {/* ── 본문 (사이드바 + 콘텐츠) ── */}
            <div style={{ display: 'flex', flex: 1, overflow: 'hidden' }}>
                <aside className="sidebar">
                    <nav>
                        {[
                            { to: '/',               label: '대시보드' },
                            { to: '/design',         label: '설계 (Design)' },
                            { to: '/public-affairs', label: '공무 (Public Affairs)' },
                            { to: '/construction',   label: '공사 (Construction)' },
                            { to: '/purchasing',     label: '구매 (Purchasing)' },
                            { to: '/materials',      label: '자재 (Materials)' },
                            { to: '/quality',        label: '품질 (Quality)' },
                            { to: '/delivery',       label: '납품 (Delivery)' },
                        ].map(({ to, label }) => (
                            <NavLink
                                key={to}
                                to={to}
                                end={to === '/'}
                                className={({ isActive }) => isActive ? 'nav-link active' : 'nav-link'}
                            >
                                {label}
                            </NavLink>
                        ))}
                        <div style={{ borderTop: '1px solid rgba(255,255,255,0.08)', marginTop: '1rem', paddingTop: '0.5rem' }}>
                            <NavLink
                                to="/vendors"
                                className={({ isActive }) => isActive ? 'nav-link active' : 'nav-link'}
                                style={{ fontSize: '0.85rem' }}
                            >
                                🏢 거래처 관리
                            </NavLink>
                            <NavLink
                                to="/admin/sites"
                                className={({ isActive }) => isActive ? 'nav-link active' : 'nav-link'}
                                style={{ fontSize: '0.82rem', opacity: 0.7 }}
                            >
                                ⚙️ 현장/프로젝트 관리
                            </NavLink>
                        </div>
                    </nav>
                </aside>
                <main className="main-content" onClick={() => { setSiteOpen(false); setProjOpen(false); }}>
                    <Outlet />
                </main>
            </div>
        </div>
    );
};

const styles = {
    header: {
        display: 'flex',
        alignItems: 'center',
        gap: '1rem',
        padding: '0.6rem 1.5rem',
        background: 'rgba(15,23,42,0.95)',
        borderBottom: '1px solid rgba(255,255,255,0.08)',
        backdropFilter: 'blur(12px)',
        zIndex: 200,
        flexShrink: 0,
        flexWrap: 'wrap'
    },
    brand: {
        fontSize: '1rem',
        fontWeight: 700,
        color: '#f8fafc',
        whiteSpace: 'nowrap',
        marginRight: '0.5rem'
    },
    selectors: { display: 'flex', gap: '0.75rem', alignItems: 'center', flexWrap: 'wrap' },
    dropWrap: { position: 'relative' },
    dropBtn: {
        display: 'flex',
        alignItems: 'center',
        gap: '0.3rem',
        background: 'rgba(99,102,241,0.08)',
        border: '1px solid rgba(99,102,241,0.3)',
        borderRadius: '8px',
        padding: '0.38rem 0.85rem',
        cursor: 'pointer',
        color: '#f8fafc',
        fontSize: '0.88rem',
        whiteSpace: 'nowrap'
    },
    dropLabel: {
        fontSize: '0.72rem',
        color: '#818cf8',
        fontWeight: 700,
        marginRight: '0.2rem'
    },
    dropValue: {
        maxWidth: '150px',
        overflow: 'hidden',
        textOverflow: 'ellipsis',
        whiteSpace: 'nowrap'
    },
    dropMenu: {
        position: 'absolute',
        top: 'calc(100% + 6px)',
        left: 0,
        background: '#1e293b',
        border: '1px solid rgba(255,255,255,0.1)',
        borderRadius: '10px',
        boxShadow: '0 12px 40px rgba(0,0,0,0.5)',
        minWidth: '200px',
        maxHeight: '320px',
        overflowY: 'auto',
        zIndex: 500,
        padding: '0.4rem 0'
    },
    dropItem: {
        padding: '0.55rem 1rem',
        cursor: 'pointer',
        fontSize: '0.88rem',
        transition: 'background 0.1s',
        display: 'flex',
        alignItems: 'center'
    },
    contextBadge: {
        marginLeft: 'auto',
        display: 'flex',
        alignItems: 'center',
        background: 'rgba(99,102,241,0.08)',
        border: '1px solid rgba(99,102,241,0.2)',
        borderRadius: '20px',
        padding: '0.25rem 0.85rem',
        whiteSpace: 'nowrap'
    }
};

export default MainLayout;
