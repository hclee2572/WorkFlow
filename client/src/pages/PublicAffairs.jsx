import React, { useState, useEffect, useMemo, useRef, useCallback } from 'react';
import { useProject } from '../context/ProjectContext';

const API = 'http://localhost:5000/api';

const PublicAffairs = () => {
    const { selectedProject, selectedSite } = useProject();

    // 트리 데이터
    const [sites, setSites] = useState([]);
    const [projects, setProjects] = useState([]);
    const [allDrawings, setAllDrawings] = useState([]);
    const [expandedSites, setExpandedSites] = useState(new Set());
    const [expandedProjects, setExpandedProjects] = useState(new Set());

    const [selectedDrawing, setSelectedDrawing] = useState(null);
    const [bms, setBms] = useState([]);
    const [selectedBms, setSelectedBms] = useState([]);
    const [isSummaryMode, setIsSummaryMode] = useState(false);
    const [editMode, setEditMode] = useState(false); // 저장된 BM 수정 모드

    // 구매요청 모달
    const [showOrderModal, setShowOrderModal] = useState(false);
    const [orderDeliveryDate, setOrderDeliveryDate] = useState('');
    const [orderDeliveryLocation, setOrderDeliveryLocation] = useState('');
    const [orderIsUrgent, setOrderIsUrgent] = useState(false);
    const [orderSubmitting, setOrderSubmitting] = useState(false);

    // 오늘 +3일 (최소 납기일)
    const minDeliveryDate = (() => { const d = new Date(); d.setDate(d.getDate() + 3); return d.toISOString().split('T')[0]; })();

    // 셀 붙여넣기 모달
    const [showPasteModal, setShowPasteModal] = useState(false);
    const [pasteText, setPasteText] = useState('');
    const [pasteRows, setPasteRows] = useState([]);
    const [pasteSaving, setPasteSaving] = useState(false);

    // Excel-like grid
    const COLS = ['materialName', 'material', 'spec', 'unit', 'quantity'];
    const [selectedCell, setSelectedCell] = useState(null); // { row, col }
    const cellRefs = useRef({});

    // 전체 데이터 로드
    const fetchAll = useCallback(() => {
        Promise.all([
            fetch(`${API}/sites`).then(r => r.json()),
            fetch(`${API}/projects`).then(r => r.json()),
            fetch(`${API}/drawings`).then(r => r.json()),
        ]).then(([s, p, d]) => {
            setSites(Array.isArray(s) ? s : []);
            setProjects(Array.isArray(p) ? p : []);
            setAllDrawings(Array.isArray(d) ? d : []);
        }).catch(console.error);
    }, []);

    useEffect(() => { fetchAll(); }, [fetchAll]);

    // drawings = 현재 선택 프로젝트 기준으로 파생
    const drawings = useMemo(() => {
        if (!selectedProject?.id) return allDrawings;
        return allDrawings.filter(d => d.ProjectId === selectedProject.id || d.Project?.id === selectedProject.id);
    }, [allDrawings, selectedProject]);

    // Fetch BMs when drawing is selected
    useEffect(() => {
        if (selectedDrawing) {
            fetch(`${API}/bms?DrawingId=${selectedDrawing.id}`)
                .then(res => res.json())
                .then(data => setBms(data))
                .catch(err => console.error(err));
        } else {
            setBms([]);
        }
        setSelectedBms([]);
    }, [selectedDrawing]);

    const refreshBms = () => {
        if (selectedDrawing) {
            fetch(`${API}/bms?DrawingId=${selectedDrawing.id}`)
                .then(res => res.json())
                .then(data => setBms(data));
        }
    };

    const handleBmUpload = async (event) => {
        if (!selectedDrawing) {
            alert('도면을 먼저 선택해주세요.');
            return;
        }
        const file = event.target.files[0];
        if (!file) return;

        const formData = new FormData();
        formData.append('file', file);
        formData.append('DrawingId', selectedDrawing.id);

        try {
            const response = await fetch(`${API}/bms/upload`, {
                method: 'POST',
                body: formData
            });
            if (response.ok) {
                refreshBms();
                alert('BM 업로드가 완료되었습니다.');
            } else {
                alert('업로드 실패');
            }
        } catch (err) {
            console.error(err);
            alert('오류 발생');
        }
        event.target.value = '';
    };


    const handleDeleteBms = async () => {
        if (selectedBms.length === 0) {
            alert('삭제할 항목을 선택해주세요.');
            return;
        }
        if (!window.confirm(`${selectedBms.length}개의 항목을 삭제하시겠습니까?`)) return;

        try {
            const response = await fetch(`${API}/bms`, {
                method: 'DELETE',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ ids: selectedBms })
            });

            if (response.ok) {
                setSelectedBms([]);
                refreshBms();
                alert('삭제되었습니다.');
            } else {
                const err = await response.json().catch(() => ({}));
                alert('삭제 실패: ' + (err.error || ''));
            }
        } catch (err) {
            console.error(err);
            alert('오류 발생: ' + err.message);
        }
    };

    const handleManualAdd = useCallback((focusRow = null, focusCol = 0) => {
        if (!selectedDrawing) {
            alert('도면을 먼저 선택해주세요.');
            return;
        }
        const newId = 'TEMP_' + Date.now();
        const newBm = {
            id: newId,
            DrawingId: selectedDrawing.id,
            materialName: '',
            spec: '',
            size: '',
            material: '',
            quantity: 0,
            unit: 'EA',
            isNew: true
        };
        setBms(prev => {
            const next = [newBm, ...prev];
            if (focusRow !== null) {
                setTimeout(() => {
                    const ref = cellRefs.current[`${focusRow}-${focusCol}`];
                    if (ref) ref.focus();
                }, 30);
            }
            return next;
        });
    }, [selectedDrawing]);

    // ─── Excel-like navigation ───
    const focusCell = useCallback((row, col) => {
        if (col < 0 || col >= COLS.length) return;
        if (row < 0) return;
        setSelectedCell({ row, col });
        // If row doesn't exist yet, add a new row first
        setBms(prev => {
            if (row >= prev.length) {
                const newId = 'TEMP_' + Date.now();
                const newBm = {
                    id: newId,
                    DrawingId: selectedDrawing?.id,
                    materialName: '', spec: '', size: '',
                    material: '', quantity: 0, unit: 'EA', isNew: true
                };
                const next = [...prev, newBm];
                setTimeout(() => {
                    const ref = cellRefs.current[`${row}-${col}`];
                    if (ref) ref.focus();
                }, 30);
                return next;
            }
            setTimeout(() => {
                const ref = cellRefs.current[`${row}-${col}`];
                if (ref) ref.focus();
            }, 0);
            return prev;
        });
    }, [selectedDrawing, COLS.length]);

    const handleCellKeyDown = useCallback((e, row, col) => {
        if (e.key === 'Tab') {
            e.preventDefault();
            if (e.shiftKey) {
                if (col > 0) focusCell(row, col - 1);
                else if (row > 0) focusCell(row - 1, COLS.length - 1);
            } else {
                if (col < COLS.length - 1) focusCell(row, col + 1);
                else focusCell(row + 1, 0); // 마지막 셀 → 다음 행 자동 추가
            }
        } else if (e.key === 'Enter') {
            e.preventDefault();
            focusCell(row + 1, col); // 아래 행으로
        } else if (e.key === 'ArrowUp' && e.ctrlKey === false) {
            const input = cellRefs.current[`${row}-${col}`];
            // 텍스트 커서가 맨 앞일 때만 ArrowUp 처리
            if (input && input.selectionStart === 0) {
                e.preventDefault();
                focusCell(row - 1, col);
            }
        } else if (e.key === 'ArrowDown' && e.ctrlKey === false) {
            const input = cellRefs.current[`${row}-${col}`];
            if (input && input.selectionStart === (input.value || '').length) {
                e.preventDefault();
                focusCell(row + 1, col);
            }
        }
    }, [focusCell, COLS.length]);

    const handleCellPaste = useCallback((e, startRow, startCol) => {
        e.preventDefault();
        const text = e.clipboardData.getData('text');
        if (!text) return;
        const lines = text.split(/\r?\n/).filter(l => l !== undefined);
        setBms(prev => {
            let next = [...prev];
            let maxRow = startRow;
            lines.forEach((line, lineIdx) => {
                const values = line.split('\t');
                const targetRow = startRow + lineIdx;
                maxRow = Math.max(maxRow, targetRow);
                // 행이 부족하면 새 행 추가
                while (next.length <= targetRow) {
                    next.push({
                        id: 'TEMP_' + Date.now() + next.length,
                        DrawingId: selectedDrawing?.id,
                        materialName: '', spec: '', size: '',
                        material: '', quantity: 0, unit: 'EA', isNew: true
                    });
                }
                values.forEach((val, valIdx) => {
                    const targetCol = startCol + valIdx;
                    if (targetCol >= COLS.length) return;
                    const field = COLS[targetCol];
                    const v = val.trim();
                    next[targetRow] = {
                        ...next[targetRow],
                        [field]: field === 'quantity' ? (parseFloat(v) || 0) : v,
                        isModified: true
                    };
                });
            });
            // 붙여넣기 후 마지막 붙여넣은 행의 다음 셀로 포커스
            setTimeout(() => {
                const ref = cellRefs.current[`${maxRow}-${startCol}`];
                if (ref) ref.focus();
            }, 30);
            return next;
        });
    }, [selectedDrawing, COLS]);

    const COL_LABELS = { materialName: '품목', material: '재질', spec: '규격', unit: '단위', quantity: '수량' };

    // 셀 붙여넣기 파싱
    // 컬럼 순서: 품목 | 재질 | 규격 | 단위 | 수량
    const handlePasteChange = (text) => {
        setPasteText(text);
        if (!text.trim()) { setPasteRows([]); return; }
        const lines = text.trim().split(/\r?\n/).filter(l => l.trim());
        const parsed = lines.map(line => {
            const cols = line.split('\t');
            return {
                materialName: (cols[0] || '').trim(),
                material:     (cols[1] || '').trim(),
                spec:         (cols[2] || '').trim(),
                unit:         (cols[3] || 'EA').trim() || 'EA',
                quantity:     parseFloat((cols[4] || '0').trim()) || 0,
            };
        }).filter(r => r.materialName);
        setPasteRows(parsed);
    };

    const handlePasteSave = async () => {
        if (!selectedDrawing) { alert('도면을 먼저 선택해주세요.'); return; }
        if (pasteRows.length === 0) { alert('붙여넣기 데이터가 없습니다.'); return; }
        setPasteSaving(true);
        try {
            const payload = pasteRows.map(r => ({ ...r, DrawingId: selectedDrawing.id }));
            const res = await fetch(`${API}/bms/save`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ changes: payload })
            });
            if (!res.ok) throw new Error((await res.json()).error);
            refreshBms();
            setShowPasteModal(false);
            setPasteText('');
            setPasteRows([]);
            alert(`${pasteRows.length}건 저장 완료!`);
        } catch (e) {
            alert('저장 실패: ' + e.message);
        } finally { setPasteSaving(false); }
    };

    const openPasteModal = () => {
        if (!selectedDrawing) { alert('도면을 먼저 선택해주세요.'); return; }
        setPasteText('');
        setPasteRows([]);
        setShowPasteModal(true);
    };

    const handleCellChange = (id, field, value) => {
        setBms(prev => prev.map(bm =>
            bm.id === id ? { ...bm, [field]: value, isModified: true } : bm
        ));
    };

    const handleSaveChanges = async () => {
        if (!selectedDrawing) return;
        const changedBms = bms.filter(bm => bm.isNew || bm.isModified);
        if (changedBms.length === 0) {
            alert('변경사항이 없습니다.');
            return;
        }

        const payload = changedBms.map(bm => {
            const { id, isNew, isModified, ...rest } = bm;
            return isNew ? { ...rest } : { id, ...rest };
        });

        try {
            const response = await fetch(`${API}/bms/save`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ changes: payload })
            });

            if (response.ok) {
                alert('저장되었습니다.');
                setEditMode(false);
                refreshBms();
            } else {
                alert('저장 실패');
            }
        } catch (err) {
            console.error(err);
            alert('오류 발생');
        }
    };

    const handleCreateOrder = () => {
        if (selectedBms.length === 0) { alert('구매요청할 항목을 선택해주세요.'); return; }
        setOrderDeliveryDate('');
        setOrderDeliveryLocation('');
        setOrderIsUrgent(false);
        setShowOrderModal(true);
    };

    const handleSubmitOrder = async () => {
        if (!orderDeliveryDate) { alert('납기일을 입력해주세요.'); return; }
        if (!orderIsUrgent && orderDeliveryDate < minDeliveryDate) {
            alert(`납기일은 최소 오늘로부터 3일 후(${minDeliveryDate}) 이상이어야 합니다.\n긴급 자재의 경우 긴급 체크박스를 선택해주세요.`);
            return;
        }
        if (!orderDeliveryLocation.trim()) { alert('납품장소를 입력해주세요.'); return; }
        setOrderSubmitting(true);
        try {
            const items = selectedBms.map(bmId => {
                const bm = bms.find(b => b.id === bmId);
                return { BMId: bmId, quantity: bm?.quantity || 1, deliveryDate: orderDeliveryDate, deliveryLocation: orderDeliveryLocation.trim(), isUrgent: orderIsUrgent };
            });
            const res = await fetch(`${API}/purchase-requests/bulk`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ items })
            });
            if (!res.ok) throw new Error((await res.json()).error || '요청 실패');
            alert(`구매요청이 완료되었습니다.${orderIsUrgent ? '\n⚠️ 긴급 요청이 전달되었습니다.' : ''}`);
            setShowOrderModal(false);
            setSelectedBms([]);
            refreshBms();
        } catch (e) { alert('구매요청 실패: ' + e.message); }
        finally { setOrderSubmitting(false); }
    };

    const toggleBmSelection = (id) => {
        setSelectedBms(prev =>
            prev.includes(id) ? prev.filter(x => x !== id) : [...prev, id]
        );
    };

    // Aggregate BMs
    const aggregatedBms = useMemo(() => {
        if (!isSummaryMode) return bms;
        const groups = {};
        bms.forEach(bm => {
            const key = `${bm.materialName}|${bm.spec}|${bm.size}|${bm.material}|${bm.unit}`;
            if (!groups[key]) {
                groups[key] = {
                    ...bm,
                    id: `AGG_${key}`,
                    quantity: 0,
                    originalIds: []
                };
            }
            groups[key].quantity += (bm.quantity || 0);
            groups[key].originalIds.push(bm.id);
        });
        return Object.values(groups);
    }, [bms, isSummaryMode]);

    const displayBms = isSummaryMode ? aggregatedBms : bms;

    // 트리 헬퍼
    const toggleSite = (id) => setExpandedSites(prev => { const s = new Set(prev); s.has(id) ? s.delete(id) : s.add(id); return s; });
    const toggleProject = (id) => setExpandedProjects(prev => { const s = new Set(prev); s.has(id) ? s.delete(id) : s.add(id); return s; });
    const getProjectDrawings = (projectId) => allDrawings.filter(d => d.ProjectId === projectId || d.Project?.id === projectId);

    return (
        <div style={{ display: 'flex', flexDirection: 'column', height: 'calc(100vh - 1rem)' }}>
            <div className="page-header" style={{ display: 'flex', alignItems: 'center', gap: '1rem' }}>
                <h1>공무 부서 (Public Affairs)</h1>
                <input type="file" accept=".xlsx, .xls" onChange={handleBmUpload} style={{ display: 'none' }} id="bm-upload" />
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: '260px 1fr', gap: '0.75rem', flex: 1, minHeight: 0 }}>

                {/* ─── 좌측: 현장 → 프로젝트 → 도면 트리 ─── */}
                <div className="card glass-panel" style={{ padding: '0.5rem 0', overflowY: 'auto', display: 'flex', flexDirection: 'column' }}>
                    <div style={{ padding: '0.4rem 0.75rem 0.6rem', fontSize: '0.72rem', color: '#64748b', fontWeight: 700, letterSpacing: '0.05em', textTransform: 'uppercase', borderBottom: '1px solid rgba(255,255,255,0.06)', marginBottom: '0.25rem' }}>
                        도면 저장소
                    </div>

                    {/* 전체 */}
                    <button onClick={() => { setSelectedDrawing(null); }}
                        style={{ width: '100%', textAlign: 'left', padding: '0.4rem 1rem', background: !selectedDrawing ? 'rgba(99,102,241,0.18)' : 'transparent', color: !selectedDrawing ? '#a5b4fc' : '#94a3b8', border: 'none', cursor: 'pointer', fontSize: '0.87rem', fontWeight: !selectedDrawing ? 700 : 400, borderLeft: `3px solid ${!selectedDrawing ? '#6366f1' : 'transparent'}` }}>
                        📁 전체 도면 <span style={{ float: 'right', fontSize: '0.72rem', opacity: 0.6 }}>{allDrawings.length}</span>
                    </button>

                    {/* 현장 목록 */}
                    {sites.map(site => {
                        const siteExpanded = expandedSites.has(site.id);
                        const siteProjects = projects.filter(p => p.SiteId === site.id);
                        const siteDrawingCount = allDrawings.filter(d => siteProjects.some(p => p.id === (d.ProjectId || d.Project?.id))).length;
                        return (
                            <div key={site.id}>
                                <button onClick={() => toggleSite(site.id)}
                                    style={{ width: '100%', textAlign: 'left', padding: '0.4rem 0.75rem', background: 'transparent', border: 'none', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '0.4rem', color: '#cbd5e1', fontSize: '0.87rem' }}>
                                    <span style={{ fontSize: '0.65rem', opacity: 0.5 }}>{siteExpanded ? '▼' : '▶'}</span>
                                    <span>🏗️</span>
                                    <span style={{ flex: 1 }}>{site.name}</span>
                                    <span style={{ fontSize: '0.72rem', opacity: 0.5 }}>{siteDrawingCount}</span>
                                </button>
                                {siteExpanded && siteProjects.map(proj => {
                                    const projExpanded = expandedProjects.has(proj.id);
                                    const projDrawings = getProjectDrawings(proj.id);
                                    return (
                                        <div key={proj.id}>
                                            <button onClick={() => toggleProject(proj.id)}
                                                style={{ width: '100%', textAlign: 'left', padding: '0.35rem 1.5rem', background: 'transparent', border: 'none', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '0.4rem', color: '#94a3b8', fontSize: '0.83rem' }}>
                                                <span style={{ fontSize: '0.6rem', opacity: 0.5 }}>{projExpanded ? '▼' : '▶'}</span>
                                                <span>📋</span>
                                                <span style={{ flex: 1, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{proj.name}</span>
                                                <span style={{ fontSize: '0.7rem', opacity: 0.5 }}>{projDrawings.length}</span>
                                            </button>
                                            {projExpanded && projDrawings.map(drawing => {
                                                const isSelected = selectedDrawing?.id === drawing.id;
                                                return (
                                                    <button key={drawing.id} onClick={() => setSelectedDrawing(drawing)}
                                                        style={{ width: '100%', textAlign: 'left', padding: '0.3rem 2.5rem', background: isSelected ? 'rgba(59,130,246,0.2)' : 'transparent', border: 'none', cursor: 'pointer', color: isSelected ? '#93c5fd' : '#64748b', fontSize: '0.8rem', borderLeft: `3px solid ${isSelected ? '#3b82f6' : 'transparent'}` }}>
                                                        📄 {drawing.drawingNumber}
                                                        {drawing.title && <div style={{ fontSize: '0.72rem', opacity: 0.7, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{drawing.title}</div>}
                                                    </button>
                                                );
                                            })}
                                            {projExpanded && projDrawings.length === 0 && (
                                                <div style={{ padding: '0.3rem 2.5rem', color: '#475569', fontSize: '0.75rem', fontStyle: 'italic' }}>도면 없음</div>
                                            )}
                                        </div>
                                    );
                                })}
                                {siteExpanded && siteProjects.length === 0 && (
                                    <div style={{ padding: '0.3rem 1.5rem', color: '#475569', fontSize: '0.75rem', fontStyle: 'italic' }}>프로젝트 없음</div>
                                )}
                            </div>
                        );
                    })}
                </div>

                {/* ─── 우측: BM 편집 영역 ─── */}
                <div style={{ overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>

                {/* BM List */}
                <div className="card glass-panel" style={{ flex: 3, display: 'flex', flexDirection: 'column' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem' }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '1rem' }}>
                            <h3>{selectedDrawing ? `${selectedDrawing.drawingNumber} - 자재명세서(BM)` : '도면을 선택해주세요'}</h3>
                            <label style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', fontSize: '0.9rem', cursor: 'pointer', background: 'rgba(255,255,255,0.05)', padding: '0.25rem 0.5rem', borderRadius: '4px' }}>
                                <input
                                    type="checkbox"
                                    checked={isSummaryMode}
                                    onChange={(e) => setIsSummaryMode(e.target.checked)}
                                />
                                중복 항목 합산 보기 (Total View)
                            </label>
                        </div>

                        <div style={{ display: 'flex', gap: '0.4rem', flexWrap: 'nowrap', alignItems: 'center' }}>
                            {!isSummaryMode && (
                                <>
                                    <button onClick={handleManualAdd} style={{ background: '#475569', fontSize: '0.75rem', padding: '0.3rem 0.6rem', whiteSpace: 'nowrap' }}>+ 수동 추가</button>
                                    <button onClick={openPasteModal} style={{ background: 'linear-gradient(135deg,#0284c7,#0369a1)', fontSize: '0.75rem', padding: '0.3rem 0.6rem', whiteSpace: 'nowrap' }}>📋 셀 붙여넣기</button>
                                    <button onClick={() => document.getElementById('bm-upload').click()} style={{ background: '#475569', fontSize: '0.75rem', padding: '0.3rem 0.6rem', whiteSpace: 'nowrap' }}>+ 엑셀 업로드</button>
                                    <button onClick={handleSaveChanges} style={{ background: '#059669', fontSize: '0.75rem', padding: '0.3rem 0.6rem', whiteSpace: 'nowrap' }}>저장하기</button>
                                    <div style={{ width: '1px', background: '#475569', margin: '0 0.25rem', height: '20px' }}></div>
                                    <button onClick={handleDeleteBms} style={{ background: '#dc2626', fontSize: '0.75rem', padding: '0.3rem 0.6rem', whiteSpace: 'nowrap' }}>선택 삭제</button>
                                    <div style={{ width: '1px', background: '#475569', margin: '0 0.25rem', height: '20px' }}></div>
                                    <button
                                        onClick={() => setEditMode(e => !e)}
                                        style={{ background: editMode ? 'rgba(251,191,36,0.25)' : 'rgba(255,255,255,0.08)', color: editMode ? '#fbbf24' : '#94a3b8', border: `1px solid ${editMode ? 'rgba(251,191,36,0.5)' : 'rgba(255,255,255,0.12)'}`, fontSize: '0.75rem', padding: '0.3rem 0.6rem', whiteSpace: 'nowrap', borderRadius: '6px' }}
                                    >
                                        {editMode ? '✏️ 수정중' : '🔒 편집'}
                                    </button>
                                </>
                            )}
                            <button
                                onClick={handleCreateOrder}
                                disabled={isSummaryMode}
                                style={{
                                    background: selectedBms.length > 0 && !isSummaryMode ? '#3b82f6' : '#475569',
                                    cursor: selectedBms.length > 0 && !isSummaryMode ? 'pointer' : 'not-allowed',
                                    opacity: isSummaryMode ? 0.5 : 1,
                                    fontSize: '0.75rem', padding: '0.3rem 0.6rem', whiteSpace: 'nowrap'
                                }}
                            >
                                {isSummaryMode ? '발주 불가 (상세모드)' : `구매요청 (${selectedBms.length})`}
                            </button>
                        </div>
                    </div>

                    <div style={{ overflow: 'auto', flex: 1 }}>
                        <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.9rem' }}>
                            <thead style={{ position: 'sticky', top: 0, background: '#1e293b', zIndex: 10 }}>
                                <tr style={{ borderBottom: '1px solid #475569' }}>
                                    {!isSummaryMode && (() => {
                                        const selectableBms = bms.filter(bm => {
                                            const activePrs = bm.PurchaseRequests
                                                ? bm.PurchaseRequests.filter(pr => pr.status !== 'Cancelled')
                                                : [];
                                            return activePrs.length === 0 && !bm.isNew;
                                        });
                                        const allChecked = selectableBms.length > 0 && selectableBms.every(bm => selectedBms.includes(bm.id));
                                        const someChecked = selectableBms.some(bm => selectedBms.includes(bm.id));
                                        return (
                                            <th style={{ padding: '0.5rem', width: '40px' }}>
                                                <input
                                                    type="checkbox"
                                                    checked={allChecked}
                                                    ref={el => { if (el) el.indeterminate = someChecked && !allChecked; }}
                                                    onChange={() => {
                                                        if (allChecked) {
                                                            setSelectedBms([]);
                                                        } else {
                                                            setSelectedBms(selectableBms.map(bm => bm.id));
                                                        }
                                                    }}
                                                    title={allChecked ? '전체 해제' : '전체 선택'}
                                                />
                                            </th>
                                        );
                                    })()}
                                    <th style={{ padding: '0.5rem', textAlign: 'left' }}>품목 (Item)</th>
                                    <th style={{ padding: '0.5rem', textAlign: 'left' }}>재질</th>
                                    <th style={{ padding: '0.5rem', textAlign: 'left' }}>규격 (Spec)</th>
                                    <th style={{ padding: '0.5rem', textAlign: 'center' }}>단위</th>
                                    <th style={{ padding: '0.5rem', textAlign: 'right' }}>수량 {isSummaryMode && '(합계)'}</th>
                                    {!isSummaryMode && <th style={{ padding: '0.5rem', textAlign: 'center', width: '60px' }}>상태</th>}
                                </tr>
                            </thead>
                            <tbody>
                                {displayBms.map((bm, rowIdx) => {
                                    const activePrs = !isSummaryMode && bm.PurchaseRequests
                                        ? bm.PurchaseRequests.filter(pr => pr.status !== 'Cancelled')
                                        : [];
                                    const isOrdered = activePrs.length > 0;
                                    return (
                                        <tr key={bm.id} style={{ borderBottom: '1px solid rgba(255,255,255,0.05)', background: bm.isNew ? 'rgba(16, 185, 129, 0.08)' : (isOrdered && editMode) ? 'rgba(251,191,36,0.08)' : isOrdered ? 'rgba(59, 130, 246, 0.08)' : isSummaryMode ? 'rgba(255, 255, 0, 0.05)' : 'transparent' }}>
                                            {!isSummaryMode && (
                                                <td style={{ padding: '0.4rem', textAlign: 'center', width: '36px' }}>
                                                    {(isOrdered && !editMode) ? null : (
                                                        <input
                                                            type="checkbox"
                                                            checked={selectedBms.includes(bm.id)}
                                                            onChange={() => toggleBmSelection(bm.id)}
                                                        />
                                                    )}
                                                </td>
                                            )}

                                            {COLS.map((field, colIdx) => {
                                                const isSel = selectedCell?.row === rowIdx && selectedCell?.col === colIdx;
                                                // editMode 켜지면 구매요청 항목도 수정 가능
                                                const editable = !isSummaryMode && (!isOrdered || editMode);
                                                return (
                                                    <td key={field} style={{ padding: '1px' }}>
                                                        <input
                                                            ref={el => { cellRefs.current[`${rowIdx}-${colIdx}`] = el; }}
                                                            type={field === 'quantity' ? 'number' : 'text'}
                                                            value={bm[field] ?? (field === 'quantity' ? 0 : '')}
                                                            readOnly={!editable}
                                                            onChange={e => editable && handleCellChange(bm.id, field, field === 'quantity' ? parseFloat(e.target.value) || 0 : e.target.value)}
                                                            onFocus={() => setSelectedCell({ row: rowIdx, col: colIdx })}
                                                            onKeyDown={e => editable && handleCellKeyDown(e, rowIdx, colIdx)}
                                                            onPaste={e => editable && handleCellPaste(e, rowIdx, colIdx)}
                                                            style={{
                                                                width: '100%',
                                                                background: isSel && editable ? 'rgba(56,189,248,0.08)' : 'transparent',
                                                                border: 'none',
                                                                outline: isSel && editable ? '2px solid #38bdf8' : 'none',
                                                                borderRadius: isSel ? '3px' : 0,
                                                                color: !editable ? '#94a3b8' : 'white',
                                                                padding: '0.45rem 0.5rem',
                                                                textAlign: field === 'quantity' ? 'right' : field === 'unit' ? 'center' : 'left',
                                                                fontWeight: isSummaryMode && field === 'quantity' ? 'bold' : 'normal',
                                                                cursor: editable ? 'text' : 'default',
                                                                minWidth: field === 'unit' ? '52px' : field === 'quantity' ? '70px' : '80px',
                                                                boxSizing: 'border-box',
                                                            }}
                                                            placeholder={editable ? (field === 'quantity' ? '0' : '입력') : ''}
                                                        />
                                                    </td>
                                                );
                                            })}

                                            {!isSummaryMode && (
                                                <td style={{ padding: '0.25rem', textAlign: 'center' }}>
                                                    {isOrdered ? (
                                                        <span style={{ fontSize: '0.7rem', color: editMode ? '#fbbf24' : '#60a5fa', border: `1px solid ${editMode ? '#fbbf24' : '#60a5fa'}`, padding: '1px 4px', borderRadius: '4px' }}>{editMode ? '수정중' : '구매요청'}</span>
                                                    ) : bm.isNew ? (
                                                        <span style={{ fontSize: '0.7rem', color: '#34d399', border: '1px solid #34d399', padding: '1px 4px', borderRadius: '4px' }}>신규</span>
                                                    ) : null}
                                                </td>
                                            )}
                                        </tr>
                                    );
                                })}
                                {selectedDrawing && displayBms.length === 0 && (
                                    <tr><td colSpan={isSummaryMode ? 6 : 8} style={{ padding: '2rem', textAlign: 'center', color: '#94a3b8' }}>데이터가 없습니다.</td></tr>
                                )}
                            </tbody>
                        </table>
                    </div>
                </div>

                {/* 셀 붙여넣기 모달 */}
            {showPasteModal && (
                <div style={PS.overlay} onClick={e => e.target === e.currentTarget && setShowPasteModal(false)}>
                    <div style={PS.modal}>
                        <div style={PS.header}>
                            <h2 style={{ margin: 0, fontSize: '1.1rem' }}>📋 BM 셀 붙여넣기</h2>
                            <button onClick={() => setShowPasteModal(false)} style={PS.closeBtn}>✕</button>
                        </div>
                        <div style={PS.body}>
                            <p style={PS.hint}>
                                엑셀에서 셀 복사(Ctrl+C) 후 붙여넣기(Ctrl+V)<br />
                                컬럼 순서: <code style={PS.code}>품목 | 재질 | 규격 | 단위 | 수량</code>
                            </p>
                            <textarea
                                value={pasteText}
                                onChange={e => handlePasteChange(e.target.value)}
                                onPaste={e => { const t = e.clipboardData.getData('text'); e.preventDefault(); handlePasteChange(t); }}
                                placeholder={`품목\t재질\t규격\t단위\t수량\n배관\tSS400\t50A\tEA\t10`}
                                style={PS.textarea}
                            />
                            {pasteRows.length > 0 && (
                                <div style={{ marginTop: '0.75rem' }}>
                                    <div style={{ fontSize: '0.85rem', color: '#38bdf8', marginBottom: '0.4rem' }}>
                                        📋 미리보기 — <strong>{pasteRows.length}건</strong>
                                    </div>
                                    <div style={PS.previewWrap}>
                                        <table style={PS.previewTable}>
                                            <thead>
                                                <tr>{['품목','재질','규격','단위','수량'].map(h => <th key={h} style={PS.previewTh}>{h}</th>)}</tr>
                                            </thead>
                                            <tbody>
                                                {pasteRows.map((r, i) => (
                                                    <tr key={i} style={{ borderBottom: '1px solid rgba(255,255,255,0.05)' }}>
                                                        <td style={PS.previewTd}>{r.materialName}</td>
                                                        <td style={PS.previewTd}>{r.material || '-'}</td>
                                                        <td style={PS.previewTd}>{r.spec || '-'}</td>
                                                        <td style={{ ...PS.previewTd, textAlign: 'center' }}>{r.unit}</td>
                                                        <td style={{ ...PS.previewTd, textAlign: 'right' }}>{r.quantity}</td>
                                                    </tr>
                                                ))}
                                            </tbody>
                                        </table>
                                    </div>
                                </div>
                            )}
                            <div style={PS.footer}>
                                <button onClick={() => setShowPasteModal(false)} style={PS.cancelBtn}>취소</button>
                                <button
                                    onClick={handlePasteSave}
                                    disabled={pasteSaving || pasteRows.length === 0}
                                    style={{ opacity: pasteRows.length === 0 ? 0.5 : 1 }}
                                >
                                    {pasteSaving ? '저장 중...' : `${pasteRows.length}건 저장`}
                                </button>
                            </div>
                        </div>
                    </div>
                </div>
            )}

            {/* 구매요청 모달 */}
            {showOrderModal && (
                <div style={{ position: 'fixed', inset: 0, zIndex: 1000, background: 'rgba(0,0,0,0.65)', backdropFilter: 'blur(4px)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}
                    onClick={e => e.target === e.currentTarget && !orderSubmitting && setShowOrderModal(false)}>
                    <div style={{ background: '#1e293b', borderRadius: '16px', border: '1px solid rgba(255,255,255,0.1)', boxShadow: '0 25px 60px rgba(0,0,0,0.5)', width: '460px', maxWidth: '95vw', padding: '1.75rem' }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.5rem' }}>
                            <h2 style={{ margin: 0, fontSize: '1.1rem' }}>🛒 구매요청</h2>
                            {!orderSubmitting && <button onClick={() => setShowOrderModal(false)} style={{ background: 'none', border: 'none', color: '#94a3b8', fontSize: '1.2rem', cursor: 'pointer' }}>✕</button>}
                        </div>

                        <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
                            {/* 선택 항목 요약 */}
                            <div style={{ background: 'rgba(99,102,241,0.1)', border: '1px solid rgba(99,102,241,0.2)', borderRadius: '8px', padding: '0.75rem' }}>
                                <div style={{ fontSize: '0.82rem', color: '#a5b4fc' }}>📋 선택 항목: <strong>{selectedBms.length}건</strong> | 도면: {selectedDrawing?.drawingNumber}</div>
                            </div>

                            {/* 납기일 */}
                            <div>
                                <label style={{ display: 'block', fontSize: '0.8rem', color: '#94a3b8', marginBottom: '0.35rem' }}>
                                    📅 납기일 <span style={{ color: '#f87171' }}>*</span>
                                    {!orderIsUrgent && <span style={{ marginLeft: '0.5rem', fontSize: '0.72rem', color: '#64748b' }}>최소 {minDeliveryDate} 이후</span>}
                                </label>
                                <input
                                    type="date"
                                    value={orderDeliveryDate}
                                    min={orderIsUrgent ? undefined : minDeliveryDate}
                                    onChange={e => setOrderDeliveryDate(e.target.value)}
                                    style={{ width: '100%', boxSizing: 'border-box', background: '#0f172a', border: '1px solid rgba(255,255,255,0.15)', borderRadius: '8px', padding: '0.5rem 0.75rem', color: '#f8fafc', fontSize: '0.9rem' }}
                                />
                            </div>

                            {/* 납품장소 */}
                            <div>
                                <label style={{ display: 'block', fontSize: '0.8rem', color: '#94a3b8', marginBottom: '0.35rem' }}>📍 납품장소 <span style={{ color: '#f87171' }}>*</span></label>
                                <input
                                    type="text"
                                    value={orderDeliveryLocation}
                                    onChange={e => setOrderDeliveryLocation(e.target.value)}
                                    placeholder="예: 용인 현장 자재창고 A동"
                                    style={{ width: '100%', boxSizing: 'border-box', background: '#0f172a', border: '1px solid rgba(255,255,255,0.15)', borderRadius: '8px', padding: '0.5rem 0.75rem', color: '#f8fafc', fontSize: '0.9rem' }}
                                />
                            </div>

                            {/* 긴급 체크박스 */}
                            <label style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', cursor: 'pointer', padding: '0.75rem', borderRadius: '10px', border: orderIsUrgent ? '1px solid rgba(248,113,113,0.5)' : '1px solid rgba(255,255,255,0.08)', background: orderIsUrgent ? 'rgba(248,113,113,0.08)' : 'rgba(255,255,255,0.03)' }}>
                                <input type="checkbox" checked={orderIsUrgent} onChange={e => setOrderIsUrgent(e.target.checked)} style={{ accentColor: '#f87171', width: '16px', height: '16px' }} />
                                <div>
                                    <div style={{ fontSize: '0.9rem', color: orderIsUrgent ? '#f87171' : '#e2e8f0', fontWeight: orderIsUrgent ? 700 : 400 }}>⚠️ 긴급 자재 요청</div>
                                    <div style={{ fontSize: '0.75rem', color: '#64748b', marginTop: '0.15rem' }}>3일 미만 납기가 필요한 경우 체크하세요. 구매팀에 즉시 알림이 전달됩니다.</div>
                                </div>
                            </label>
                        </div>

                        <div style={{ display: 'flex', gap: '0.5rem', justifyContent: 'flex-end', marginTop: '1.5rem' }}>
                            <button onClick={() => setShowOrderModal(false)} disabled={orderSubmitting}
                                style={{ background: 'rgba(255,255,255,0.06)', color: '#94a3b8', border: 'none', borderRadius: '8px', padding: '0.55rem 1.1rem', cursor: 'pointer', fontSize: '0.9rem' }}>취소</button>
                            <button onClick={handleSubmitOrder} disabled={orderSubmitting}
                                style={{ background: orderIsUrgent ? 'linear-gradient(135deg,#dc2626,#b91c1c)' : 'linear-gradient(135deg,#2563eb,#1d4ed8)', color: '#fff', border: 'none', borderRadius: '8px', padding: '0.55rem 1.4rem', cursor: orderSubmitting ? 'not-allowed' : 'pointer', fontSize: '0.9rem', fontWeight: 700 }}>
                                {orderSubmitting ? '처리중...' : orderIsUrgent ? '⚠️ 긴급 구매요청' : '구매요청 보내기'}
                            </button>
                        </div>
                    </div>
                </div>
            )}

                </div>
            </div>
        </div>
    );
};


/* ── 붙여넣기 모달 스타일 ── */
const PS = {
    overlay: { position: 'fixed', inset: 0, zIndex: 1000, background: 'rgba(0,0,0,0.6)', backdropFilter: 'blur(4px)', display: 'flex', alignItems: 'center', justifyContent: 'center' },
    modal:   { background: '#1e293b', borderRadius: '16px', border: '1px solid rgba(255,255,255,0.1)', boxShadow: '0 25px 60px rgba(0,0,0,0.5)', width: '620px', maxWidth: '95vw', maxHeight: '90vh', overflow: 'auto', display: 'flex', flexDirection: 'column' },
    header:  { display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '1.25rem 1.5rem', borderBottom: '1px solid rgba(255,255,255,0.08)' },
    closeBtn: { background: 'none', padding: '0.2rem 0.5rem', fontSize: '1.2rem', color: '#94a3b8', cursor: 'pointer', border: 'none' },
    body:    { padding: '1.25rem 1.5rem', display: 'flex', flexDirection: 'column', gap: '0.75rem' },
    hint:    { margin: 0, fontSize: '0.85rem', color: '#94a3b8', lineHeight: 1.7 },
    code:    { background: 'rgba(99,102,241,0.15)', padding: '0.1rem 0.4rem', borderRadius: '4px', fontSize: '0.82rem', color: '#38bdf8' },
    textarea: { background: '#0f172a', border: '1px solid rgba(255,255,255,0.15)', borderRadius: '8px', padding: '0.75rem', color: '#f8fafc', fontSize: '0.85rem', outline: 'none', width: '100%', boxSizing: 'border-box', minHeight: '130px', resize: 'vertical', fontFamily: 'monospace', lineHeight: 1.6 },
    previewWrap:  { maxHeight: '200px', overflowY: 'auto', borderRadius: '8px', border: '1px solid rgba(255,255,255,0.1)' },
    previewTable: { width: '100%', borderCollapse: 'collapse', fontSize: '0.83rem' },
    previewTh:    { padding: '0.4rem 0.6rem', background: 'rgba(99,102,241,0.15)', color: '#94a3b8', textAlign: 'left', fontWeight: 600 },
    previewTd:    { padding: '0.4rem 0.6rem', color: '#f8fafc' },
    footer:    { display: 'flex', justifyContent: 'flex-end', gap: '0.5rem', paddingTop: '0.5rem', marginTop: '0.25rem' },
    cancelBtn: { background: 'rgba(255,255,255,0.08)', color: '#94a3b8', border: 'none', borderRadius: '8px', padding: '0.5rem 1rem', cursor: 'pointer' },
};

export default PublicAffairs;
