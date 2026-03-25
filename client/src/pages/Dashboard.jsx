import React, { useEffect, useState, useCallback } from 'react';
import { Link } from 'react-router-dom';

const API = 'http://localhost:5000/api';

const WO_STATUS_COLOR = {
    Assigned:      '#f59e0b',
    'In Progress': '#3b82f6',
    InspectReady:  '#8b5cf6',
    Completed:     '#22c55e',
};

const PLAN_STATUS_COLOR = {
    Scheduled:    '#94a3b8',
    'In Progress': '#3b82f6',
    Completed:    '#22c55e',
    Delayed:      '#ef4444',
};

const StatCard = ({ label, value, color = '#e2e8f0', sub, linkTo }) => (
    <div className="card glass-panel" style={{ textAlign: 'center', position: 'relative', overflow: 'hidden' }}>
        <div style={{ fontSize: '2.2rem', fontWeight: '800', color, lineHeight: 1 }}>{value}</div>
        <div style={{ color: '#94a3b8', fontSize: '0.82rem', marginTop: '0.35rem', fontWeight: '500' }}>{label}</div>
        {sub && <div style={{ color: '#64748b', fontSize: '0.75rem', marginTop: '0.2rem' }}>{sub}</div>}
        {linkTo && (
            <Link to={linkTo} style={{ position: 'absolute', inset: 0, display: 'block', opacity: 0 }}>바로가기</Link>
        )}
        {/* subtle glow */}
        <div style={{ position: 'absolute', bottom: '-20px', right: '-20px', width: '70px', height: '70px', borderRadius: '50%', background: color, opacity: 0.07, filter: 'blur(10px)' }} />
    </div>
);

const Dashboard = () => {
    const [stats, setStats] = useState(null);
    const [loading, setLoading] = useState(true);
    const [lastUpdated, setLastUpdated] = useState(null);

    const fetchStats = useCallback(() => {
        setLoading(true);
        fetch(`${API}/stats`)
            .then(r => r.json())
            .then(data => {
                setStats(data);
                setLastUpdated(new Date());
            })
            .catch(console.error)
            .finally(() => setLoading(false));
    }, []);

    useEffect(() => {
        fetchStats();
        // 30초마다 자동 갱신
        const id = setInterval(fetchStats, 30000);
        return () => clearInterval(id);
    }, [fetchStats]);

    if (loading && !stats) return (
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', height: '50vh', color: '#64748b', fontSize: '0.9rem' }}>
            데이터 불러오는 중...
        </div>
    );

    const woCompRate = stats?.totalWo > 0 ? Math.round((stats.completedWo / stats.totalWo) * 100) : 0;

    return (
        <div>
            <div className="page-header">
                <div>
                    <h1>대시보드</h1>
                    {lastUpdated && (
                        <div style={{ fontSize: '0.75rem', color: '#64748b', marginTop: '0.2rem' }}>
                            마지막 갱신: {lastUpdated.toLocaleTimeString('ko-KR')} · 30초마다 자동갱신
                        </div>
                    )}
                </div>
                <button style={{ padding: '0.4rem 0.9rem', borderRadius: '6px', border: '1px solid #475569', background: 'transparent', color: '#cbd5e1', cursor: 'pointer', fontSize: '0.85rem' }} onClick={fetchStats}>
                    ↻ 새로고침
                </button>
            </div>

            {/* 핵심 KPI 6개 */}
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '0.75rem', marginBottom: '1.25rem' }}>
                <StatCard label="진행중 프로젝트" value={stats?.activeProjects ?? '—'} color="#3b82f6" linkTo="/" />
                <StatCard label="대기 구매요청 (PR)" value={stats?.pendingPRs ?? '—'} color="#f59e0b" sub="승인 대기중" linkTo="/purchasing" />
                <StatCard label="재고 부족 알림" value={stats?.materialAlerts ?? '—'} color={stats?.materialAlerts > 0 ? '#ef4444' : '#22c55e'} sub={stats?.materialAlerts > 0 ? '즉시 확인 필요' : '재고 양호'} linkTo="/materials" />
                <StatCard label="품질 합격률" value={`${stats?.passRate ?? 0}%`} color={stats?.passRate >= 90 ? '#22c55e' : stats?.passRate >= 70 ? '#f59e0b' : '#ef4444'} linkTo="/quality" />
                <StatCard label="작업지시서 완료율" value={`${woCompRate}%`} color="#8b5cf6" sub={`${stats?.completedWo ?? 0} / ${stats?.totalWo ?? 0} 건`} linkTo="/construction" />
                <StatCard label="납품 진행" value={stats?.pendingDeliveries ?? '—'} color="#06b6d4" sub={`완료 ${stats?.completedDeliveries ?? 0}건`} linkTo="/delivery" />
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem', marginBottom: '1rem' }}>
                {/* 마스터 공정 현황 */}
                <div className="card glass-panel">
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem' }}>
                        <h3 style={{ margin: 0, fontSize: '0.95rem' }}>📅 마스터 공정 현황</h3>
                        <Link to="/construction" style={{ fontSize: '0.78rem', color: '#3b82f6', textDecoration: 'none' }}>바로가기 →</Link>
                    </div>
                    {stats?.planStats ? (
                        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
                            {[
                                { label: '예정', value: stats.planStats.total - stats.planStats.inProgress - stats.planStats.completed - stats.planStats.delayed, color: PLAN_STATUS_COLOR.Scheduled },
                                { label: '진행중', value: stats.planStats.inProgress, color: PLAN_STATUS_COLOR['In Progress'] },
                                { label: '완료', value: stats.planStats.completed, color: PLAN_STATUS_COLOR.Completed },
                                { label: '지연', value: stats.planStats.delayed, color: PLAN_STATUS_COLOR.Delayed },
                            ].map(row => (
                                <div key={row.label} style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                                    <div style={{ width: '52px', fontSize: '0.8rem', color: '#94a3b8' }}>{row.label}</div>
                                    <div style={{ flex: 1, background: 'rgba(255,255,255,0.06)', borderRadius: '4px', height: '10px', overflow: 'hidden' }}>
                                        <div style={{ height: '100%', borderRadius: '4px', background: row.color, width: `${stats.planStats.total > 0 ? (row.value / stats.planStats.total) * 100 : 0}%`, transition: 'width 0.5s' }} />
                                    </div>
                                    <div style={{ width: '28px', textAlign: 'right', fontSize: '0.85rem', fontWeight: '700', color: row.color }}>{row.value}</div>
                                </div>
                            ))}
                        </div>
                    ) : <div style={{ color: '#64748b', fontSize: '0.85rem' }}>데이터 없음</div>}
                </div>

                {/* 최근 작업지시서 */}
                <div className="card glass-panel">
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem' }}>
                        <h3 style={{ margin: 0, fontSize: '0.95rem' }}>📋 최근 작업지시서</h3>
                        <Link to="/construction" style={{ fontSize: '0.78rem', color: '#3b82f6', textDecoration: 'none' }}>바로가기 →</Link>
                    </div>
                    {stats?.recentWos && stats.recentWos.length > 0 ? (
                        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.45rem' }}>
                            {stats.recentWos.map(wo => (
                                <div key={wo.id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '0.4rem 0.6rem', background: 'rgba(255,255,255,0.03)', borderRadius: '6px', borderLeft: `3px solid ${WO_STATUS_COLOR[wo.status] || '#64748b'}` }}>
                                    <div>
                                        <div style={{ fontSize: '0.85rem', color: '#e2e8f0', fontWeight: '500' }}>{wo.instruction?.slice(0, 28)}{wo.instruction?.length > 28 ? '…' : ''}</div>
                                        <div style={{ fontSize: '0.75rem', color: '#64748b' }}>{wo.teamName || '팀 미배정'} · WO #{wo.id}</div>
                                    </div>
                                    <span style={{ fontSize: '0.75rem', fontWeight: '700', color: WO_STATUS_COLOR[wo.status] || '#64748b', flexShrink: 0, marginLeft: '0.5rem' }}>
                                        {wo.status === 'In Progress' ? '진행중' : wo.status === 'Completed' ? '완료' : wo.status === 'InspectReady' ? '검수중' : '배정됨'}
                                    </span>
                                </div>
                            ))}
                        </div>
                    ) : (
                        <div style={{ color: '#64748b', fontSize: '0.85rem', textAlign: 'center', padding: '1rem' }}>작업지시서가 없습니다</div>
                    )}
                </div>
            </div>

            {/* 전체 진행 흐름 */}
            <div className="card glass-panel">
                <h3 style={{ margin: '0 0 1rem 0', fontSize: '0.95rem' }}>🔄 업무 흐름 현황</h3>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '0.5rem' }}>
                    {[
                        { label: '설계', icon: '📐', desc: '도면 관리', path: '/design', color: '#8b5cf6' },
                        { label: '공무', icon: '📋', desc: 'BM / PR', path: '/public-affairs', color: '#6366f1' },
                        { label: '구매', icon: '🛒', desc: `PR ${stats?.pendingPRs ?? 0}건 대기`, path: '/purchasing', color: '#f59e0b' },
                        { label: '자재', icon: '📦', desc: `알림 ${stats?.materialAlerts ?? 0}건`, path: '/materials', color: '#06b6d4' },
                        { label: '공사', icon: '🏗️', desc: `WO ${stats?.totalWo ?? 0}건`, path: '/construction', color: '#3b82f6' },
                        { label: '품질', icon: '🔍', desc: `합격률 ${stats?.passRate ?? 0}%`, path: '/quality', color: '#22c55e' },
                        { label: '납품', icon: '🚚', desc: `진행 ${stats?.pendingDeliveries ?? 0}건`, path: '/delivery', color: '#f472b6' },
                    ].map((step, i) => (
                        <React.Fragment key={step.label}>
                            <Link to={step.path} style={{ textDecoration: 'none', flex: '1 1 70px' }}>
                                <div style={{ textAlign: 'center', padding: '0.65rem 0.5rem', background: 'rgba(255,255,255,0.04)', borderRadius: '8px', border: `1px solid ${step.color}30`, transition: 'all 0.2s', cursor: 'pointer' }}>
                                    <div style={{ fontSize: '1.5rem' }}>{step.icon}</div>
                                    <div style={{ fontSize: '0.82rem', fontWeight: '700', color: step.color, marginTop: '0.25rem' }}>{step.label}</div>
                                    <div style={{ fontSize: '0.72rem', color: '#64748b', marginTop: '0.1rem' }}>{step.desc}</div>
                                </div>
                            </Link>
                            {i < 6 && <div style={{ color: '#334155', fontSize: '1.2rem', flexShrink: 0 }}>→</div>}
                        </React.Fragment>
                    ))}
                </div>
            </div>
        </div>
    );
};

export default Dashboard;
