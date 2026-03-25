import React, { useState, useEffect, useCallback } from 'react';
import SiteProjectTree from '../components/SiteProjectTree';


const API = 'http://localhost:5000/api';

const statusColor = { Ordered: '#f59e0b', Shipped: '#3b82f6', Delivered: '#22c55e', Cancelled: '#ef4444', QuoteRequested: '#7c3aed' };
const statusLabel = { Ordered: '발주완료', Shipped: '배송중', Delivered: '입고완료', Cancelled: '취소', QuoteRequested: '견적요청' };

// PO에서 현장/프로젝트/납품장소 추출
const getPOContext = (po) => {
    const prs = po.PurchaseRequests || [];
    const projects = new Set();
    const sites = new Set();
    prs.forEach(pr => {
        const proj = pr.BM?.Drawing?.Project;
        if (proj?.name) projects.add(proj.name);
        if (proj?.Site?.name) sites.add(proj.Site.name);
    });
    return { sites: [...sites], projects: [...projects], deliveryLocation: po.deliveryLocation || '' };
};


// ────────────────────────────────────────────────
// Tab 1: 입고 관리 (체크 + 처리)
// ────────────────────────────────────────────────
const IncomingTab = ({ onRefresh }) => {
    const [pos, setPos] = useState([]);
    const [deliveredPos, setDeliveredPos] = useState([]);
    const [expandedPO, setExpandedPO] = useState(null);
    const [activeSection, setActiveSection] = useState('pending'); // pending | completed

    // 입고수량 체크 모달
    const [checkModal, setCheckModal] = useState(null);
    const [checkItems, setCheckItems] = useState([]);
    const [saving, setSaving] = useState(false);

    // 입고처리 확정 모달
    const [receiveModal, setReceiveModal] = useState(null);
    const [receiveItems, setReceiveItems] = useState([]);
    const [receiveLocation, setReceiveLocation] = useState('창고 A');
    const [receiving, setReceiving] = useState(false);

    const fetchPos = useCallback(() => {
        fetch(`${API}/purchase-orders`)
            .then(r => r.json())
            .then(data => {
                setPos(data.filter(po => po.status === 'Ordered' || po.status === 'QuoteRequested'));
                setDeliveredPos(data.filter(po => po.status === 'Delivered'));
            })
            .catch(console.error);
    }, []);

    useEffect(() => { fetchPos(); }, [fetchPos]);

    // ── 입고수량 체크 모달 열기 ──
    const openCheckModal = (po) => {
        const items = (po.PurchaseRequests || []).map(pr => ({
            prId: pr.id,
            materialName: pr.BM?.materialName || '-',
            material: pr.BM?.material || '-',
            spec: pr.BM?.spec || '-',
            unit: pr.BM?.unit || 'EA',
            ordered: pr.quantity || 0,
            received: pr.receivedQuantity || 0,
            remaining: Math.max(0, (pr.quantity || 0) - (pr.receivedQuantity || 0)),
            thisQty: ''
        }));
        setCheckItems(items);
        setCheckModal(po);
    };

    const setCheckQty = (prId, val) =>
        setCheckItems(prev => prev.map(i => i.prId === prId ? { ...i, thisQty: val } : i));

    const handleSaveCheck = async () => {
        const toSave = checkItems.filter(i => parseFloat(i.thisQty) > 0);
        if (toSave.length === 0) { alert('이번에 입고된 수량을 입력해주세요.'); return; }
        setSaving(true);
        try {
            const res = await fetch(`${API}/purchase-orders/${checkModal.id}/check-quantities`, {
                method: 'POST', headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ items: toSave.map(i => ({ prId: i.prId, qty: parseFloat(i.thisQty) })) })
            });
            if (!res.ok) throw new Error((await res.json()).error);
            const data = await res.json();
            if (data.allConfirmed) {
                alert('✅ 모든 발주 수량 입고 확인 완료!\n[입고처리] 버튼으로 최종 재고 반영을 해주세요.');
            } else {
                const rem = data.summary.filter(s => s.remaining > 0).map(s => `잔여 ${s.remaining}개`).join(', ');
                alert(`💾 저장 완료!\n미입고 수량이 남아 있습니다. (${rem})\n다음 입고 때 다시 [입고수량 체크]를 눌러주세요.`);
            }
            setCheckModal(null);
            fetchPos();
            onRefresh();
        } catch (e) { alert('저장 실패: ' + e.message); }
        finally { setSaving(false); }
    };

    // ── 입고처리 최종 확정 모달 열기 ──
    const openReceiveModal = (po) => {
        const items = (po.PurchaseRequests || []).map(pr => ({
            prId: pr.id,
            materialName: pr.BM?.materialName || '-',
            unit: pr.BM?.unit || 'EA',
            ordered: pr.quantity || 0,
            received: pr.receivedQuantity || 0,
            checked: true
        }));
        setReceiveItems(items);
        setReceiveLocation('창고 A');
        setReceiveModal(po);
    };

    const toggleCheck = (prId) =>
        setReceiveItems(prev => prev.map(i => i.prId === prId ? { ...i, checked: !i.checked } : i));

    const handleReceive = async () => {
        const checked = receiveItems.filter(i => i.checked && i.received > 0);
        if (checked.length === 0) { alert('입고처리할 항목이 없습니다.'); return; }
        setReceiving(true);
        try {
            const res = await fetch(`${API}/purchase-orders/${receiveModal.id}/receive`, {
                method: 'POST', headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    items: checked.map(i => ({ prId: i.prId, quantityReceived: i.received, location: receiveLocation }))
                })
            });
            if (!res.ok) throw new Error((await res.json()).error);
            const data = await res.json();
            alert(data.allFullyReceived
                ? `✅ 입고완료!\n${data.receipts}개 품목 → 재고 반영\n이 발주서는 [입고완료] 목록으로 이동됩니다.`
                : `📦 부분 입고 처리됨 (${data.receipts}건)\n미입고 항목이 남아 발주서는 계속 [입고대기]로 유지됩니다.`
            );
            setReceiveModal(null);
            fetchPos();
            onRefresh();
        } catch (e) { alert('입고 실패: ' + e.message); }
        finally { setReceiving(false); }
    };

    const poProgress = (po) => {
        const prs = po.PurchaseRequests || [];
        const total = prs.reduce((s, p) => s + (p.quantity || 0), 0);
        const received = prs.reduce((s, p) => s + (p.receivedQuantity || 0), 0);
        const pct = total > 0 ? Math.round((received / total) * 100) : 0;
        return { total, received, pct, allConfirmed: total > 0 && received >= total };
    };

    const inpStyle = { width: '100%', boxSizing: 'border-box', background: '#0f172a', border: '1px solid rgba(255,255,255,0.12)', borderRadius: '6px', padding: '0.45rem 0.6rem', color: '#f8fafc', fontSize: '0.86rem', outline: 'none' };

    return (
        <div>
            {/* 섹션 탭 */}
            <div style={{ display: 'flex', gap: '0.5rem', marginBottom: '1rem' }}>
                {[
                    { key: 'pending', label: `📦 입고대기`, count: pos.length },
                    { key: 'completed', label: `✅ 입고완료`, count: deliveredPos.length }
                ].map(tab => (
                    <button key={tab.key} onClick={() => setActiveSection(tab.key)} style={{
                        padding: '0.35rem 1rem', borderRadius: '20px', fontSize: '0.85rem', cursor: 'pointer',
                        background: activeSection === tab.key ? (tab.key === 'completed' ? 'rgba(34,197,94,0.2)' : 'rgba(59,130,246,0.2)') : 'rgba(255,255,255,0.05)',
                        color: activeSection === tab.key ? (tab.key === 'completed' ? '#4ade80' : '#60a5fa') : '#94a3b8',
                        border: activeSection === tab.key ? `1px solid ${tab.key === 'completed' ? 'rgba(34,197,94,0.4)' : 'rgba(59,130,246,0.4)'}` : '1px solid rgba(255,255,255,0.1)'
                    }}>{tab.label} ({tab.count})</button>
                ))}
            </div>

            {/* ── 입고대기 목록 ── */}
            {activeSection === 'pending' && (
                <>
                    {pos.length === 0 && <div style={styles.empty}>입고 대기중인 발주서가 없습니다.</div>}
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
                        {pos.map(po => {
                            const { total, received, pct, allConfirmed } = poProgress(po);
                            const isExpanded = expandedPO === po.id;
                            return (
                                <div key={po.id} style={{ ...styles.poCard, borderLeft: `4px solid ${allConfirmed ? '#4ade80' : '#3b82f6'}` }}>
                                    {/* 헤더 */}
                                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                                        <div>
                                            <span style={styles.vendorName}>{po.vendorName}</span>
                                            <span style={{ ...styles.badge, background: statusColor[po.status] + '25', color: statusColor[po.status], border: `1px solid ${statusColor[po.status]}` }}>
                                                {statusLabel[po.status] || po.status}
                                            </span>
                                        </div>
                                        <span style={styles.dateText}>{new Date(po.orderDate || po.createdAt).toLocaleDateString('ko-KR')}</span>
                                    </div>

                                    {/* 진행률 */}
                                    <div style={{ margin: '0.5rem 0' }}>
                                        <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.75rem', color: '#64748b', marginBottom: '0.15rem' }}>
                                            <span>입고 진행</span>
                                            <span style={{ color: allConfirmed ? '#4ade80' : '#fbbf24', fontWeight: 600 }}>{received}/{total} ({pct}%){allConfirmed ? ' — 수량 확인 완료!' : ''}</span>
                                        </div>
                                        <div style={{ height: '5px', background: 'rgba(255,255,255,0.07)', borderRadius: '3px' }}>
                                            <div style={{ height: '100%', width: `${pct}%`, background: allConfirmed ? '#4ade80' : '#3b82f6', borderRadius: '3px', transition: 'width 0.4s' }} />
                                        </div>
                                    </div>

                                    {/* 현장/프로젝트/납품장소 */}
                                    {(() => {
                                        const ctx = getPOContext(po);
                                        return (ctx.sites.length > 0 || ctx.projects.length > 0 || ctx.deliveryLocation) ? (
                                            <div style={{ display: 'flex', gap: '0.3rem', flexWrap: 'wrap', margin: '0.3rem 0' }}>
                                                {ctx.sites.map(s => <span key={s} style={{ fontSize: '0.7rem', background: 'rgba(99,102,241,0.12)', color: '#a5b4fc', border: '1px solid rgba(99,102,241,0.25)', padding: '0.1rem 0.4rem', borderRadius: '4px' }}>🏗️ {s}</span>)}
                                                {ctx.projects.map(p => <span key={p} style={{ fontSize: '0.7rem', background: 'rgba(56,189,248,0.1)', color: '#7dd3fc', border: '1px solid rgba(56,189,248,0.25)', padding: '0.1rem 0.4rem', borderRadius: '4px' }}>📋 {p}</span>)}
                                                {ctx.deliveryLocation && <span style={{ fontSize: '0.7rem', background: 'rgba(251,191,36,0.1)', color: '#fde68a', border: '1px solid rgba(251,191,36,0.25)', padding: '0.1rem 0.4rem', borderRadius: '4px' }}>📍 {ctx.deliveryLocation}</span>}
                                            </div>
                                        ) : null;
                                    })()}

                                    {po.deliveryDate && <div style={{ fontSize: '0.78rem', color: '#fbbf24', marginBottom: '0.4rem' }}>납기 요청일: {po.deliveryDate}</div>}

                                    {/* 버튼 행 */}
                                    <div style={{ display: 'flex', gap: '0.4rem', flexWrap: 'wrap', marginTop: '0.25rem' }}>
                                        {/* 입고수량 체크 — 항상 가능 */}
                                        <button onClick={() => openCheckModal(po)}
                                            style={{ background: 'rgba(251,191,36,0.15)', color: '#fbbf24', border: '1px solid rgba(251,191,36,0.35)', padding: '0.3rem 0.8rem', borderRadius: '6px', fontSize: '0.8rem', cursor: 'pointer', fontWeight: 600 }}>
                                            📋 입고수량 체크
                                        </button>
                                        {/* 입고처리 — 수량 전체 확인 시에만 활성 */}
                                        <button onClick={() => openReceiveModal(po)} disabled={!allConfirmed}
                                            title={allConfirmed ? '' : '먼저 [입고수량 체크]로 모든 수량을 확인해주세요.'}
                                            style={{ background: allConfirmed ? 'rgba(34,197,94,0.2)' : 'rgba(255,255,255,0.05)', color: allConfirmed ? '#4ade80' : '#475569', border: `1px solid ${allConfirmed ? 'rgba(34,197,94,0.4)' : 'rgba(255,255,255,0.08)'}`, padding: '0.3rem 0.8rem', borderRadius: '6px', fontSize: '0.8rem', cursor: allConfirmed ? 'pointer' : 'not-allowed', fontWeight: allConfirmed ? 700 : 400 }}>
                                            ✅ 입고처리
                                        </button>
                                        <button onClick={() => setExpandedPO(isExpanded ? null : po.id)}
                                            style={{ background: 'rgba(56,189,248,0.08)', color: '#38bdf8', border: '1px solid rgba(56,189,248,0.2)', padding: '0.3rem 0.7rem', borderRadius: '6px', fontSize: '0.78rem', cursor: 'pointer' }}>
                                            {isExpanded ? '▲ 접기' : '▼ 품목 보기'}
                                        </button>
                                    </div>

                                    {/* 품목 상세 */}
                                    {isExpanded && (
                                        <div style={{ marginTop: '0.75rem', borderTop: '1px solid rgba(255,255,255,0.07)', paddingTop: '0.75rem' }}>
                                            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.82rem' }}>
                                                <thead><tr style={{ color: '#64748b' }}>
                                                    <th style={{ textAlign: 'left', padding: '0.25rem 0.4rem' }}>품목</th>
                                                    <th style={{ textAlign: 'left', padding: '0.25rem 0.4rem' }}>재질</th>
                                                    <th style={{ textAlign: 'right', padding: '0.25rem 0.4rem' }}>발주</th>
                                                    <th style={{ textAlign: 'right', padding: '0.25rem 0.4rem', color: '#4ade80' }}>입고</th>
                                                    <th style={{ textAlign: 'right', padding: '0.25rem 0.4rem', color: '#fbbf24' }}>잔여</th>
                                                    <th style={{ textAlign: 'center', padding: '0.25rem 0.4rem' }}>단위</th>
                                                </tr></thead>
                                                <tbody>
                                                    {(po.PurchaseRequests || []).map(pr => {
                                                        const rem = Math.max(0, (pr.quantity || 0) - (pr.receivedQuantity || 0));
                                                        return (
                                                            <tr key={pr.id} style={{ borderBottom: '1px solid rgba(255,255,255,0.04)', background: rem === 0 ? 'rgba(34,197,94,0.04)' : 'transparent' }}>
                                                                <td style={{ padding: '0.3rem 0.4rem', color: '#f8fafc' }}>{pr.BM?.materialName}</td>
                                                                <td style={{ padding: '0.3rem 0.4rem', color: '#94a3b8' }}>{pr.BM?.material || '-'}</td>
                                                                <td style={{ padding: '0.3rem 0.4rem', textAlign: 'right', color: '#94a3b8' }}>{pr.quantity}</td>
                                                                <td style={{ padding: '0.3rem 0.4rem', textAlign: 'right', color: '#4ade80', fontWeight: 600 }}>{pr.receivedQuantity || 0}</td>
                                                                <td style={{ padding: '0.3rem 0.4rem', textAlign: 'right', color: rem > 0 ? '#fbbf24' : '#4ade80', fontWeight: 600 }}>{rem}</td>
                                                                <td style={{ padding: '0.3rem 0.4rem', textAlign: 'center', color: '#64748b' }}>{pr.BM?.unit}</td>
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
                    </div>
                </>
            )}

            {/* ── 입고완료 목록 ── */}
            {activeSection === 'completed' && (
                <>
                    {deliveredPos.length === 0 && <div style={styles.empty}>입고완료된 발주서가 없습니다.</div>}
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '0.6rem' }}>
                        {deliveredPos.map(po => {
                            const isExpanded = expandedPO === po.id;
                            return (
                                <div key={po.id} style={{ ...styles.poCard, borderLeft: '4px solid #4ade80', background: 'rgba(34,197,94,0.05)' }}>
                                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                                        <div>
                                            <span style={styles.vendorName}>{po.vendorName}</span>
                                            <span style={{ ...styles.badge, background: '#22c55e25', color: '#4ade80', border: '1px solid rgba(34,197,94,0.4)' }}>✅ 입고완료</span>
                                        </div>
                                        <div style={{ display: 'flex', gap: '0.4rem', alignItems: 'center' }}>
                                            <span style={styles.dateText}>{new Date(po.createdAt).toLocaleDateString('ko-KR')}</span>
                                            <button onClick={() => setExpandedPO(isExpanded ? null : po.id)}
                                                style={{ background: 'rgba(56,189,248,0.08)', color: '#38bdf8', border: '1px solid rgba(56,189,248,0.2)', padding: '0.2rem 0.55rem', borderRadius: '6px', fontSize: '0.75rem', cursor: 'pointer' }}>
                                                {isExpanded ? '▲ 접기' : '▼ 보기'}
                                            </button>
                                        </div>
                                    </div>
                                    {po.deliveryDate && <div style={{ fontSize: '0.78rem', color: '#64748b', marginTop: '0.25rem' }}>납기: {po.deliveryDate}</div>}
                                    {isExpanded && (
                                        <div style={{ marginTop: '0.6rem', borderTop: '1px solid rgba(255,255,255,0.07)', paddingTop: '0.6rem' }}>
                                            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.82rem' }}>
                                                <thead><tr style={{ color: '#64748b' }}>
                                                    <th style={{ textAlign: 'left', padding: '0.25rem 0.4rem' }}>품목</th>
                                                    <th style={{ textAlign: 'right', padding: '0.25rem 0.4rem' }}>발주</th>
                                                    <th style={{ textAlign: 'right', padding: '0.25rem 0.4rem' }}>입고</th>
                                                </tr></thead>
                                                <tbody>
                                                    {(po.PurchaseRequests || []).map(pr => (
                                                        <tr key={pr.id} style={{ borderBottom: '1px solid rgba(255,255,255,0.04)' }}>
                                                            <td style={{ padding: '0.3rem 0.4rem', color: '#f8fafc' }}>{pr.BM?.materialName}</td>
                                                            <td style={{ padding: '0.3rem 0.4rem', textAlign: 'right', color: '#94a3b8' }}>{pr.quantity}</td>
                                                            <td style={{ padding: '0.3rem 0.4rem', textAlign: 'right', color: '#4ade80' }}>{pr.receivedQuantity || pr.quantity}</td>
                                                        </tr>
                                                    ))}
                                                </tbody>
                                            </table>
                                        </div>
                                    )}
                                </div>
                            );
                        })}
                    </div>
                </>
            )}

            {/* ── 입고수량 체크 모달 ── */}
            {checkModal && (
                <div style={styles.overlay} onClick={e => e.target === e.currentTarget && !saving && setCheckModal(null)}>
                    <div style={{ ...styles.modal, width: '680px' }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.75rem' }}>
                            <h3 style={{ margin: 0, fontSize: '1rem' }}>📋 입고수량 체크 — {checkModal.vendorName}</h3>
                            {!saving && <button onClick={() => setCheckModal(null)} style={styles.closeBtn}>✕</button>}
                        </div>
                        <p style={{ fontSize: '0.8rem', color: '#94a3b8', margin: '0 0 0.75rem' }}>이번에 들어온 수량을 입력하세요. 저장할 때마다 누적됩니다.</p>
                        <div style={{ maxHeight: '360px', overflowY: 'auto', border: '1px solid rgba(255,255,255,0.08)', borderRadius: '8px', marginBottom: '1rem' }}>
                            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.84rem' }}>
                                <thead><tr style={{ background: '#0f2744', color: '#64748b', position: 'sticky', top: 0 }}>
                                    <th style={{ padding: '0.45rem 0.6rem', textAlign: 'left' }}>품목</th>
                                    <th style={{ padding: '0.45rem 0.6rem', textAlign: 'left' }}>재질/규격</th>
                                    <th style={{ padding: '0.45rem 0.6rem', textAlign: 'right' }}>발주</th>
                                    <th style={{ padding: '0.45rem 0.6rem', textAlign: 'right', color: '#4ade80' }}>기입고</th>
                                    <th style={{ padding: '0.45rem 0.6rem', textAlign: 'right', color: '#fbbf24' }}>잔여</th>
                                    <th style={{ padding: '0.45rem 0.6rem', textAlign: 'right', color: '#38bdf8' }}>이번입고</th>
                                    <th style={{ padding: '0.45rem 0.5rem', textAlign: 'center' }}>단위</th>
                                </tr></thead>
                                <tbody>
                                    {checkItems.map(item => (
                                        <tr key={item.prId} style={{ borderBottom: '1px solid rgba(255,255,255,0.05)', background: item.remaining === 0 ? 'rgba(34,197,94,0.04)' : 'transparent' }}>
                                            <td style={{ padding: '0.4rem 0.6rem', fontWeight: 600, color: item.remaining === 0 ? '#4ade80' : '#f8fafc' }}>
                                                {item.materialName}{item.remaining === 0 && ' ✅'}
                                            </td>
                                            <td style={{ padding: '0.4rem 0.6rem', color: '#94a3b8', fontSize: '0.78rem' }}>{item.material}{item.spec !== '-' ? ` / ${item.spec}` : ''}</td>
                                            <td style={{ padding: '0.4rem 0.6rem', textAlign: 'right', color: '#64748b' }}>{item.ordered}</td>
                                            <td style={{ padding: '0.4rem 0.6rem', textAlign: 'right', color: '#4ade80' }}>{item.received}</td>
                                            <td style={{ padding: '0.4rem 0.6rem', textAlign: 'right', color: item.remaining > 0 ? '#fbbf24' : '#4ade80', fontWeight: 600 }}>{item.remaining}</td>
                                            <td style={{ padding: '0.4rem 0.4rem', textAlign: 'right' }}>
                                                <input type="number" value={item.thisQty} onChange={e => setCheckQty(item.prId, e.target.value)}
                                                    disabled={item.remaining === 0} min={0} max={item.remaining} placeholder={item.remaining === 0 ? '-' : '0'}
                                                    style={{ width: '65px', background: '#0f172a', border: `1px solid ${item.remaining === 0 ? 'rgba(34,197,94,0.2)' : 'rgba(56,189,248,0.4)'}`, borderRadius: '4px', padding: '0.25rem 0.4rem', color: '#38bdf8', textAlign: 'right', fontSize: '0.85rem', outline: 'none' }} />
                                            </td>
                                            <td style={{ padding: '0.4rem 0.5rem', textAlign: 'center', color: '#64748b', fontSize: '0.78rem' }}>{item.unit}</td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.5rem' }}>
                            <button onClick={() => setCheckModal(null)} disabled={saving} style={{ padding: '0.4rem 1rem', borderRadius: '6px', border: 'none', background: 'rgba(255,255,255,0.08)', color: '#94a3b8', cursor: 'pointer' }}>닫기</button>
                            <button onClick={handleSaveCheck} disabled={saving || checkItems.every(i => !parseFloat(i.thisQty))}
                                style={{ padding: '0.4rem 1.2rem', borderRadius: '6px', border: 'none', background: saving ? '#475569' : 'linear-gradient(135deg,#f59e0b,#d97706)', color: 'white', cursor: saving ? 'not-allowed' : 'pointer', fontWeight: 700, fontSize: '0.88rem' }}>
                                {saving ? '저장 중...' : '💾 수량 저장'}
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {/* ── 입고처리 확정 모달 ── */}
            {receiveModal && (
                <div style={styles.overlay} onClick={e => e.target === e.currentTarget && !receiving && setReceiveModal(null)}>
                    <div style={{ ...styles.modal, width: '560px' }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.75rem' }}>
                            <h3 style={{ margin: 0, fontSize: '1rem' }}>✅ 입고처리 확정 — {receiveModal.vendorName}</h3>
                            {!receiving && <button onClick={() => setReceiveModal(null)} style={styles.closeBtn}>✕</button>}
                        </div>
                        <p style={{ fontSize: '0.8rem', color: '#94a3b8', margin: '0 0 0.75rem' }}>확인된 수량을 재고에 최종 반영합니다.</p>
                        <div style={{ marginBottom: '0.75rem' }}>
                            <label style={{ display: 'block', fontSize: '0.75rem', color: '#94a3b8', marginBottom: '0.2rem' }}>입고 장소</label>
                            <input type="text" value={receiveLocation} onChange={e => setReceiveLocation(e.target.value)} style={inpStyle} placeholder="창고 A" />
                        </div>
                        <div style={{ maxHeight: '260px', overflowY: 'auto', border: '1px solid rgba(255,255,255,0.08)', borderRadius: '8px', marginBottom: '1rem' }}>
                            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.84rem' }}>
                                <thead><tr style={{ background: '#0f2744', color: '#64748b', position: 'sticky', top: 0 }}>
                                    <th style={{ padding: '0.45rem 0.6rem', width: '36px', textAlign: 'center' }}>✓</th>
                                    <th style={{ padding: '0.45rem 0.6rem', textAlign: 'left' }}>품목</th>
                                    <th style={{ padding: '0.45rem 0.6rem', textAlign: 'right' }}>발주</th>
                                    <th style={{ padding: '0.45rem 0.6rem', textAlign: 'right', color: '#4ade80' }}>확인수량</th>
                                    <th style={{ padding: '0.45rem 0.6rem', textAlign: 'center' }}>단위</th>
                                </tr></thead>
                                <tbody>
                                    {receiveItems.map(item => (
                                        <tr key={item.prId} style={{ borderBottom: '1px solid rgba(255,255,255,0.05)', background: item.checked ? 'rgba(34,197,94,0.05)' : 'transparent' }}>
                                            <td style={{ padding: '0.4rem 0.6rem', textAlign: 'center' }}>
                                                <input type="checkbox" checked={item.checked} onChange={() => toggleCheck(item.prId)} style={{ width: '15px', height: '15px', accentColor: '#4ade80' }} />
                                            </td>
                                            <td style={{ padding: '0.4rem 0.6rem', fontWeight: 600, color: item.checked ? '#f8fafc' : '#64748b' }}>{item.materialName}</td>
                                            <td style={{ padding: '0.4rem 0.6rem', textAlign: 'right', color: '#64748b' }}>{item.ordered}</td>
                                            <td style={{ padding: '0.4rem 0.6rem', textAlign: 'right', color: '#4ade80', fontWeight: 700 }}>{item.received}</td>
                                            <td style={{ padding: '0.4rem 0.6rem', textAlign: 'center', color: '#64748b' }}>{item.unit}</td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                        <div style={{ fontSize: '0.8rem', color: '#94a3b8', marginBottom: '0.75rem' }}>
                            선택: {receiveItems.filter(i => i.checked).length} / {receiveItems.length}건
                        </div>
                        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.5rem' }}>
                            <button onClick={() => setReceiveModal(null)} disabled={receiving} style={{ padding: '0.4rem 1rem', borderRadius: '6px', border: 'none', background: 'rgba(255,255,255,0.08)', color: '#94a3b8', cursor: 'pointer' }}>취소</button>
                            <button onClick={handleReceive} disabled={receiving || receiveItems.filter(i => i.checked).length === 0}
                                style={{ padding: '0.4rem 1.2rem', borderRadius: '6px', border: 'none', background: receiving ? '#475569' : 'linear-gradient(135deg,#16a34a,#15803d)', color: 'white', cursor: receiving ? 'not-allowed' : 'pointer', fontWeight: 700 }}>
                                {receiving ? '처리 중...' : `✅ 입고 최종 확정 (${receiveItems.filter(i => i.checked).length}건)`}
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
};

// ────────────────────────────────────────────────
// Tab 2: 재고 현황
// ────────────────────────────────────────────────
const StockTab = ({ refresh }) => {
    const [stocks, setStocks] = useState([]);

    const fetchStocks = useCallback(() => {
        fetch(`${API}/material-stocks`)
            .then(r => r.json())
            .then(setStocks)
            .catch(console.error);
    }, []);

    useEffect(() => { fetchStocks(); }, [fetchStocks, refresh]);

    const getStockLevel = (s) => {
        const current = s.totalReceived - s.totalIssued;
        const pct = s.totalReceived > 0 ? (current / s.totalReceived) * 100 : 0;
        if (pct <= 20) return { color: '#ef4444', label: '부족' };
        if (pct <= 50) return { color: '#f59e0b', label: '주의' };
        return { color: '#22c55e', label: '양호' };
    };

    return (
        <div>
            <h3 style={styles.sectionTitle}>📊 재고 현황</h3>
            {stocks.length === 0 ? (
                <div style={styles.empty}>등록된 재고가 없습니다. 입고 처리 후 표시됩니다.</div>
            ) : (
                <table style={styles.table}>
                    <thead>
                        <tr style={styles.thead}>
                            <th style={styles.th}>품목</th>
                            <th style={styles.th}>규격 / 재질</th>
                            <th style={{ ...styles.th, textAlign: 'right' }}>누적 입고</th>
                            <th style={{ ...styles.th, textAlign: 'right' }}>누적 출고</th>
                            <th style={{ ...styles.th, textAlign: 'right' }}>현재 잔량</th>
                            <th style={{ ...styles.th, textAlign: 'center' }}>상태</th>
                            <th style={styles.th}>위치</th>
                        </tr>
                    </thead>
                    <tbody>
                        {stocks.map(s => {
                            const current = s.totalReceived - s.totalIssued;
                            const level = getStockLevel(s);
                            return (
                                <tr key={s.id} style={styles.tr}>
                                    <td style={styles.td}><strong>{s.materialName}</strong></td>
                                    <td style={{ ...styles.td, color: '#94a3b8', fontSize: '0.85rem' }}>
                                        {[s.spec, s.size, s.material].filter(Boolean).join(' / ')}
                                    </td>
                                    <td style={{ ...styles.td, textAlign: 'right' }}>{s.totalReceived} {s.unit}</td>
                                    <td style={{ ...styles.td, textAlign: 'right', color: '#f87171' }}>{s.totalIssued} {s.unit}</td>
                                    <td style={{ ...styles.td, textAlign: 'right', fontWeight: 'bold', color: level.color }}>
                                        {current.toFixed(2)} {s.unit}
                                    </td>
                                    <td style={{ ...styles.td, textAlign: 'center' }}>
                                        <span style={{ ...styles.badge, background: level.color + '20', color: level.color, border: `1px solid ${level.color}` }}>
                                            {level.label}
                                        </span>
                                    </td>
                                    <td style={{ ...styles.td, color: '#94a3b8', fontSize: '0.85rem' }}>{s.location}</td>
                                </tr>
                            );
                        })}
                    </tbody>
                </table>
            )}
        </div>
    );
};

// ────────────────────────────────────────────────
// Tab 3: 출고 처리
// ────────────────────────────────────────────────
const IssueTab = ({ onRefresh }) => {
    const [stocks, setStocks] = useState([]);
    const [form, setForm] = useState({ MaterialStockId: '', quantity: '', issuedTo: '공사팀', purpose: '' });
    const [loading, setLoading] = useState(false);

    const fetchStocks = useCallback(() => {
        fetch(`${API}/material-stocks`)
            .then(r => r.json())
            .then(data => setStocks(data.filter(s => (s.totalReceived - s.totalIssued) > 0)))
            .catch(console.error);
    }, []);

    useEffect(() => { fetchStocks(); }, [fetchStocks]);

    const selectedStock = stocks.find(s => s.id === parseInt(form.MaterialStockId));
    const currentStock = selectedStock ? selectedStock.totalReceived - selectedStock.totalIssued : 0;

    const handleSubmit = async (e) => {
        e.preventDefault();
        if (!form.MaterialStockId || !form.quantity) { alert('자재와 수량을 입력해주세요.'); return; }
        if (parseFloat(form.quantity) > currentStock) { alert(`재고 부족: 현재 잔량 ${currentStock}`); return; }
        setLoading(true);
        try {
            const res = await fetch(`${API}/material-issues`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ ...form, quantity: parseFloat(form.quantity) })
            });
            const data = await res.json();
            if (!res.ok) { alert(data.error || '출고 처리 실패'); return; }
            alert('✅ 출고 처리 완료!');
            setForm({ MaterialStockId: '', quantity: '', issuedTo: '공사팀', purpose: '' });
            fetchStocks();
            onRefresh();
        } catch (e) {
            alert('오류: ' + e.message);
        } finally {
            setLoading(false);
        }
    };

    return (
        <div>
            <h3 style={styles.sectionTitle}>📤 출고 처리</h3>
            <div style={styles.formCard}>
                <form onSubmit={handleSubmit}>
                    <div style={styles.formGrid}>
                        <div style={{ gridColumn: '1 / -1' }}>
                            <label style={styles.label}>자재 선택 *</label>
                            <select
                                style={styles.input}
                                value={form.MaterialStockId}
                                onChange={e => setForm(f => ({ ...f, MaterialStockId: e.target.value, quantity: '' }))}
                                required
                            >
                                <option value="">— 자재를 선택하세요 —</option>
                                {stocks.map(s => (
                                    <option key={s.id} value={s.id}>
                                        {s.materialName} {s.spec ? `(${s.spec})` : ''} — 잔량: {(s.totalReceived - s.totalIssued).toFixed(2)} {s.unit}
                                    </option>
                                ))}
                            </select>
                            {selectedStock && (
                                <div style={{ marginTop: '0.25rem', fontSize: '0.82rem', color: '#22c55e' }}>
                                    현재 잔량: {currentStock.toFixed(2)} {selectedStock.unit} (위치: {selectedStock.location})
                                </div>
                            )}
                        </div>
                        <div>
                            <label style={styles.label}>출고 수량 *</label>
                            <input
                                type="number" min="0.01" step="0.01"
                                style={styles.input}
                                value={form.quantity}
                                onChange={e => setForm(f => ({ ...f, quantity: e.target.value }))}
                                placeholder="수량 입력"
                                required
                            />
                        </div>
                        <div>
                            <label style={styles.label}>출고 대상</label>
                            <input
                                style={styles.input}
                                value={form.issuedTo}
                                onChange={e => setForm(f => ({ ...f, issuedTo: e.target.value }))}
                                placeholder="예: 공사팀, 현장A"
                            />
                        </div>
                        <div style={{ gridColumn: '1 / -1' }}>
                            <label style={styles.label}>출고 목적</label>
                            <input
                                style={styles.input}
                                value={form.purpose}
                                onChange={e => setForm(f => ({ ...f, purpose: e.target.value }))}
                                placeholder="예: 기초 공사, 철골 조립"
                            />
                        </div>
                    </div>
                    <button type="submit" style={{ ...styles.btnPrimary, marginTop: '1rem', padding: '0.6rem 2rem', width: '100%' }} disabled={loading}>
                        {loading ? '처리중...' : '출고 처리하기'}
                    </button>
                </form>
            </div>
        </div>
    );
};

// ────────────────────────────────────────────────
// Tab 4: 입출고 이력
// ────────────────────────────────────────────────
const HistoryTab = ({ refresh }) => {
    const [receipts, setReceipts] = useState([]);
    const [issues, setIssues] = useState([]);
    const [filter, setFilter] = useState('all');

    const fetchAll = useCallback(() => {
        fetch(`${API}/material-receipts`).then(r => r.json()).then(setReceipts).catch(console.error);
        fetch(`${API}/material-issues`).then(r => r.json()).then(setIssues).catch(console.error);
    }, []);

    useEffect(() => { fetchAll(); }, [fetchAll, refresh]);

    const combined = [
        ...receipts.map(r => ({ ...r, type: 'in', date: r.receiptDate || r.createdAt })),
        ...issues.map(i => ({ ...i, type: 'out', date: i.issueDate || i.createdAt }))
    ].sort((a, b) => new Date(b.date) - new Date(a.date));

    const filtered = filter === 'all' ? combined : combined.filter(r => r.type === filter);

    return (
        <div>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem' }}>
                <h3 style={{ ...styles.sectionTitle, margin: 0 }}>🗂️ 입출고 이력</h3>
                <div style={{ display: 'flex', gap: '0.5rem' }}>
                    {['all', 'in', 'out'].map(f => (
                        <button key={f} onClick={() => setFilter(f)} style={{ ...styles.filterBtn, background: filter === f ? '#3b82f6' : 'rgba(255,255,255,0.05)' }}>
                            {f === 'all' ? '전체' : f === 'in' ? '입고만' : '출고만'}
                        </button>
                    ))}
                </div>
            </div>
            {filtered.length === 0 ? (
                <div style={styles.empty}>이력이 없습니다.</div>
            ) : (
                <table style={styles.table}>
                    <thead>
                        <tr style={styles.thead}>
                            <th style={styles.th}>구분</th>
                            <th style={styles.th}>품목</th>
                            <th style={{ ...styles.th, textAlign: 'right' }}>수량</th>
                            <th style={styles.th}>출처/대상</th>
                            <th style={styles.th}>목적/위치</th>
                            <th style={styles.th}>일시</th>
                        </tr>
                    </thead>
                    <tbody>
                        {filtered.map((row, i) => (
                            <tr key={`${row.type}_${row.id}_${i}`} style={styles.tr}>
                                <td style={styles.td}>
                                    <span style={{ ...styles.badge, background: row.type === 'in' ? '#22c55e20' : '#ef444420', color: row.type === 'in' ? '#22c55e' : '#ef4444', border: `1px solid ${row.type === 'in' ? '#22c55e' : '#ef4444'}` }}>
                                        {row.type === 'in' ? '▼ 입고' : '▲ 출고'}
                                    </span>
                                </td>
                                <td style={styles.td}>
                                    {row.type === 'in'
                                        ? (row.PurchaseOrder?.PurchaseRequests?.[0]?.BM?.materialName || '—')
                                        : (row.MaterialStock?.materialName || '—')}
                                </td>
                                <td style={{ ...styles.td, textAlign: 'right', fontWeight: 'bold', color: row.type === 'in' ? '#22c55e' : '#f87171' }}>
                                    {row.type === 'in' ? '+' : '-'}{row.quantityReceived || row.quantity}
                                    {' '}{row.type === 'in' ? '' : row.MaterialStock?.unit || ''}
                                </td>
                                <td style={styles.td}>{row.type === 'in' ? (row.PurchaseOrder?.vendorName || '—') : (row.issuedTo || '—')}</td>
                                <td style={{ ...styles.td, color: '#94a3b8', fontSize: '0.85rem' }}>
                                    {row.type === 'in' ? (row.location || '—') : (row.purpose || '—')}
                                </td>
                                <td style={{ ...styles.td, color: '#94a3b8', fontSize: '0.82rem' }}>{new Date(row.date).toLocaleString('ko-KR')}</td>
                            </tr>
                        ))}
                    </tbody>
                </table>
            )}
        </div>
    );
};

// ────────────────────────────────────────────────
// Main Component
// ────────────────────────────────────────────────
const Materials = () => {
    const [activeTab, setActiveTab] = useState('incoming');
    const [refreshKey, setRefreshKey] = useState(0);
    const [treeNode, setTreeNode] = useState(null);

    const tabs = [
        { id: 'incoming', label: '📦 입고 대기' },
        { id: 'stock', label: '📊 재고 현황' },
        { id: 'issue', label: '📤 출고 처리' },
        { id: 'history', label: '🗂️ 입출고 이력' }
    ];

    const refresh = () => setRefreshKey(k => k + 1);

    return (
        <div style={{ display: 'flex', flexDirection: 'column', height: 'calc(100vh - 1rem)' }}>
            <div className="page-header">
                <h1>자재 관리 (Materials)</h1>
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: '220px 1fr', gap: '0.75rem', flex: 1, minHeight: 0 }}>
                <SiteProjectTree selectedNode={treeNode} onSelect={setTreeNode} />
                <div style={{ overflowY: 'auto', display: 'flex', flexDirection: 'column' }}>

            {/* Tab Bar */}
            <div style={styles.tabBar}>
                {tabs.map(t => (
                    <button
                        key={t.id}
                        onClick={() => setActiveTab(t.id)}
                        style={{ ...styles.tabBtn, ...(activeTab === t.id ? styles.tabBtnActive : {}) }}
                    >
                        {t.label}
                    </button>
                ))}
            </div>

            {/* Tab Content */}
            <div className="card glass-panel" style={{ flex: 1, overflowY: 'auto' }}>
                {activeTab === 'incoming' && <IncomingTab onRefresh={refresh} />}
                {activeTab === 'stock' && <StockTab refresh={refreshKey} />}
                {activeTab === 'issue' && <IssueTab onRefresh={refresh} />}
                {activeTab === 'history' && <HistoryTab refresh={refreshKey} />}
            </div>
        </div>
            </div>
        </div>
    );
};

// ────────────────────────────────────────────────
// Styles
// ────────────────────────────────────────────────
const styles = {
    tabBar: { display: 'flex', gap: '0.25rem', marginBottom: '1rem', background: 'rgba(255,255,255,0.03)', borderRadius: '8px', padding: '0.25rem' },
    tabBtn: { flex: 1, padding: '0.6rem 1rem', borderRadius: '6px', border: 'none', background: 'transparent', color: '#94a3b8', cursor: 'pointer', fontWeight: '500', transition: 'all 0.2s', fontSize: '0.9rem' },
    tabBtnActive: { background: '#3b82f6', color: 'white' },
    sectionTitle: { color: '#e2e8f0', marginTop: 0, marginBottom: '1rem', fontSize: '1rem', fontWeight: '600' },
    poCard: { background: 'rgba(255,255,255,0.04)', border: '1px solid rgba(255,255,255,0.08)', borderRadius: '8px', padding: '1rem' },
    vendorName: { fontWeight: 'bold', marginRight: '0.75rem', fontSize: '1rem' },
    badge: { display: 'inline-block', padding: '0.15rem 0.5rem', borderRadius: '12px', fontSize: '0.78rem', fontWeight: '600' },
    chip: { display: 'inline-block', background: 'rgba(255,255,255,0.08)', borderRadius: '4px', padding: '0.2rem 0.5rem', fontSize: '0.8rem', marginRight: '0.5rem', marginTop: '0.5rem', color: '#cbd5e1' },
    dateText: { color: '#64748b', fontSize: '0.85rem' },
    empty: { textAlign: 'center', padding: '3rem', color: '#64748b', fontSize: '0.95rem' },
    table: { width: '100%', borderCollapse: 'collapse', fontSize: '0.9rem' },
    thead: { borderBottom: '1px solid #334155', position: 'sticky', top: 0, background: '#1e293b' },
    th: { padding: '0.6rem 0.75rem', textAlign: 'left', color: '#94a3b8', fontWeight: '600', fontSize: '0.82rem', whiteSpace: 'nowrap' },
    tr: { borderBottom: '1px solid rgba(255,255,255,0.04)', transition: 'background 0.15s' },
    td: { padding: '0.6rem 0.75rem', verticalAlign: 'middle' },
    formCard: { background: 'rgba(255,255,255,0.03)', border: '1px solid rgba(255,255,255,0.08)', borderRadius: '10px', padding: '1.5rem', maxWidth: '600px' },
    formGrid: { display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem' },
    label: { display: 'block', marginBottom: '0.35rem', color: '#94a3b8', fontSize: '0.82rem', fontWeight: '600' },
    input: { width: '100%', padding: '0.5rem 0.75rem', borderRadius: '6px', border: '1px solid #334155', background: '#0f172a', color: 'white', fontSize: '0.9rem', boxSizing: 'border-box', outline: 'none' },
    btnPrimary: { padding: '0.4rem 1rem', borderRadius: '6px', border: 'none', background: '#3b82f6', color: 'white', cursor: 'pointer', fontWeight: '600', fontSize: '0.85rem' },
    btnSuccess: { padding: '0.4rem 0.75rem', borderRadius: '6px', border: 'none', background: '#059669', color: 'white', cursor: 'pointer', fontWeight: '600', fontSize: '0.85rem', whiteSpace: 'nowrap' },
    overlay: { position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.7)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 1000 },
    modal: { background: '#1e293b', borderRadius: '12px', padding: '2rem', width: '90%', maxWidth: '550px', maxHeight: '80vh', overflowY: 'auto', border: '1px solid #334155' },
    closeBtn: { background: 'transparent', border: 'none', color: '#94a3b8', cursor: 'pointer', fontSize: '1.2rem' },
    itemRow: { display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '0.75rem', background: 'rgba(255,255,255,0.04)', borderRadius: '8px', marginBottom: '0.5rem', gap: '1rem' },
    filterBtn: { padding: '0.3rem 0.75rem', borderRadius: '6px', border: 'none', cursor: 'pointer', color: 'white', fontSize: '0.82rem' },
};

export default Materials;
