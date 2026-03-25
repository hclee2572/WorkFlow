import React, { useState, useEffect } from 'react';

const API = 'http://localhost:5000/api';

const COMPANY_TYPES = ['거래처', '본사', '성건1공장', '성건2공장', '기타 내부'];

const EMPTY_FORM = {
    companyType: '거래처',
    companyName: '', businessNumber: '', ceoName: '',
    phone: '', fax: '', contactName: '', contactPhone: '',
    email: '', address: '', mainItems: ''
};

const Vendors = () => {
    const [vendors, setVendors] = useState([]);
    const [showModal, setShowModal] = useState(false);
    const [editing, setEditing] = useState(null);
    const [form, setForm] = useState(EMPTY_FORM);
    const [filterType, setFilterType] = useState('전체');

    useEffect(() => { fetchVendors(); }, []);

    const fetchVendors = () =>
        fetch(`${API}/vendors`).then(r => r.json()).then(setVendors).catch(console.error);

    const openNew = () => { setEditing(null); setForm(EMPTY_FORM); setShowModal(true); };
    const openEdit = (v) => { setEditing(v); setForm({ ...v }); setShowModal(true); };

    const handleSave = async () => {
        if (!form.companyName.trim()) { alert('거래처명을 입력해주세요.'); return; }
        const url = editing ? `${API}/vendors/${editing.id}` : `${API}/vendors`;
        const method = editing ? 'PUT' : 'POST';
        const res = await fetch(url, { method, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(form) });
        if (res.ok) { fetchVendors(); setShowModal(false); }
        else { const e = await res.json(); alert('저장 실패: ' + e.error); }
    };

    const handleDelete = async (id) => {
        if (!confirm('이 거래처를 삭제하시겠습니까?')) return;
        const res = await fetch(`${API}/vendors/${id}`, { method: 'DELETE' });
        if (res.ok) fetchVendors(); else alert('삭제 실패');
    };

    const setF = (field, val) => setForm(p => ({ ...p, [field]: val }));

    const allTypes = ['전체', '거래처', '내부'];
    const filtered = vendors.filter(v => {
        if (filterType === '전체') return true;
        if (filterType === '거래처') return v.companyType === '거래처';
        return v.companyType !== '거래처'; // 내부
    });

    const isInternal = form.companyType !== '거래처';

    return (
        <div>
            <div className="page-header" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <h1>🏢 거래처 관리</h1>
                <button onClick={openNew} style={{ background: 'linear-gradient(135deg,#6366f1,#4f46e5)' }}>+ 거래처 등록</button>
            </div>

            {/* 필터 탭 */}
            <div style={{ display: 'flex', gap: '0.5rem', margin: '1rem 0' }}>
                {allTypes.map(t => (
                    <button
                        key={t}
                        onClick={() => setFilterType(t)}
                        style={{
                            padding: '0.35rem 0.9rem', borderRadius: '20px', fontSize: '0.85rem', cursor: 'pointer',
                            background: filterType === t ? 'rgba(99,102,241,0.3)' : 'rgba(255,255,255,0.05)',
                            color: filterType === t ? '#818cf8' : '#94a3b8',
                            border: filterType === t ? '1px solid rgba(99,102,241,0.5)' : '1px solid rgba(255,255,255,0.1)'
                        }}
                    >
                        {t} ({t === '전체' ? vendors.length : t === '거래처' ? vendors.filter(v => v.companyType === '거래처').length : vendors.filter(v => v.companyType !== '거래처').length})
                    </button>
                ))}
            </div>

            <div className="card glass-panel" style={{ overflow: 'auto' }}>
                <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.87rem' }}>
                    <thead>
                        <tr style={{ borderBottom: '1px solid rgba(255,255,255,0.1)', color: '#64748b' }}>
                            {['구분', '거래처명', '사업자번호', '대표자', '전화', '담당자', '이메일', '주소', '주요품목', ''].map(h => (
                                <th key={h} style={{ padding: '0.6rem 0.75rem', textAlign: 'left', whiteSpace: 'nowrap' }}>{h}</th>
                            ))}
                        </tr>
                    </thead>
                    <tbody>
                        {filtered.length === 0 && (
                            <tr><td colSpan={10} style={{ textAlign: 'center', padding: '3rem', color: '#475569' }}>등록된 거래처가 없습니다.</td></tr>
                        )}
                        {filtered.map(v => (
                            <tr key={v.id} style={{ borderBottom: '1px solid rgba(255,255,255,0.05)' }}>
                                <td style={{ padding: '0.5rem 0.75rem' }}>
                                    <span style={{
                                        fontSize: '0.72rem', padding: '0.15rem 0.5rem', borderRadius: '10px',
                                        background: v.companyType === '거래처' ? 'rgba(56,189,248,0.12)' : 'rgba(99,102,241,0.15)',
                                        color: v.companyType === '거래처' ? '#38bdf8' : '#818cf8',
                                        border: v.companyType === '거래처' ? '1px solid rgba(56,189,248,0.3)' : '1px solid rgba(99,102,241,0.3)',
                                        whiteSpace: 'nowrap'
                                    }}>
                                        {v.companyType}
                                    </span>
                                </td>
                                <td style={td}><strong style={{ color: '#f8fafc' }}>{v.companyName}</strong></td>
                                <td style={td}>{v.businessNumber || '-'}</td>
                                <td style={td}>{v.ceoName || '-'}</td>
                                <td style={td}>{v.phone || '-'}</td>
                                <td style={td}>{v.contactName || '-'} {v.contactPhone ? `(${v.contactPhone})` : ''}</td>
                                <td style={td}>{v.email ? <a href={`mailto:${v.email}`} style={{ color: '#38bdf8' }}>{v.email}</a> : '-'}</td>
                                <td style={{ ...td, maxWidth: '140px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }} title={v.address}>{v.address || '-'}</td>
                                <td style={{ ...td, maxWidth: '120px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }} title={v.mainItems}>{v.mainItems || '-'}</td>
                                <td style={{ padding: '0.4rem 0.5rem', whiteSpace: 'nowrap' }}>
                                    <button onClick={() => openEdit(v)} style={{ background: '#475569', padding: '0.2rem 0.5rem', fontSize: '0.78rem', marginRight: '0.3rem' }}>수정</button>
                                    <button onClick={() => handleDelete(v.id)} style={{ background: '#dc2626', padding: '0.2rem 0.5rem', fontSize: '0.78rem' }}>삭제</button>
                                </td>
                            </tr>
                        ))}
                    </tbody>
                </table>
            </div>

            {/* 등록/수정 모달 */}
            {showModal && (
                <div style={overlay} onClick={e => e.target === e.currentTarget && setShowModal(false)}>
                    <div style={modal}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.25rem' }}>
                            <h2 style={{ margin: 0, fontSize: '1.1rem' }}>{editing ? '거래처 수정' : '거래처 등록'}</h2>
                            <button onClick={() => setShowModal(false)} style={{ background: 'none', border: 'none', color: '#94a3b8', fontSize: '1.2rem', cursor: 'pointer' }}>✕</button>
                        </div>

                        {/* 구분 선택 */}
                        <div style={{ marginBottom: '1rem' }}>
                            <label style={lbl}>구분 *</label>
                            <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
                                {COMPANY_TYPES.map(t => (
                                    <button
                                        key={t}
                                        onClick={() => setF('companyType', t)}
                                        style={{
                                            padding: '0.3rem 0.75rem', borderRadius: '16px', fontSize: '0.83rem', cursor: 'pointer',
                                            background: form.companyType === t
                                                ? (t === '거래처' ? 'rgba(56,189,248,0.25)' : 'rgba(99,102,241,0.25)')
                                                : 'rgba(255,255,255,0.06)',
                                            color: form.companyType === t
                                                ? (t === '거래처' ? '#38bdf8' : '#818cf8')
                                                : '#94a3b8',
                                            border: form.companyType === t
                                                ? (t === '거래처' ? '1px solid rgba(56,189,248,0.4)' : '1px solid rgba(99,102,241,0.4)')
                                                : '1px solid rgba(255,255,255,0.1)'
                                        }}
                                    >{t}</button>
                                ))}
                            </div>
                        </div>

                        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.75rem' }}>
                            <Field label="거래처명 *" val={form.companyName} onChange={v => setF('companyName', v)} span />
                            <Field label="주소" val={form.address} onChange={v => setF('address', v)} span />
                            {!isInternal && <Field label="사업자 등록번호" val={form.businessNumber} onChange={v => setF('businessNumber', v)} />}
                            <Field label="대표자명" val={form.ceoName} onChange={v => setF('ceoName', v)} />
                            <Field label="전화번호" val={form.phone} onChange={v => setF('phone', v)} />
                            {!isInternal && <Field label="팩스번호" val={form.fax} onChange={v => setF('fax', v)} />}
                            <Field label="담당자 이름" val={form.contactName} onChange={v => setF('contactName', v)} />
                            <Field label="담당자 전화" val={form.contactPhone} onChange={v => setF('contactPhone', v)} />
                            <Field label="담당자 이메일" val={form.email} onChange={v => setF('email', v)} type="email" span />
                            {!isInternal && <Field label="주요 취급 품목" val={form.mainItems} onChange={v => setF('mainItems', v)} type="textarea" span />}
                        </div>

                        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.5rem', marginTop: '1.25rem' }}>
                            <button onClick={() => setShowModal(false)} style={{ background: 'rgba(255,255,255,0.08)', color: '#94a3b8' }}>취소</button>
                            <button onClick={handleSave} style={{ background: 'linear-gradient(135deg,#6366f1,#4f46e5)' }}>저장</button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
};

const Field = ({ label, val, onChange, type = 'text', span }) => (
    <div style={{ gridColumn: span ? '1 / -1' : undefined }}>
        <label style={lbl}>{label}</label>
        {type === 'textarea' ? (
            <textarea rows={2} value={val || ''} onChange={e => onChange(e.target.value)} style={{ ...inputStyle, resize: 'vertical' }} />
        ) : (
            <input type={type} value={val || ''} onChange={e => onChange(e.target.value)} style={inputStyle} />
        )}
    </div>
);

const lbl = { display: 'block', fontSize: '0.75rem', color: '#94a3b8', marginBottom: '0.22rem' };
const inputStyle = { width: '100%', boxSizing: 'border-box', background: '#0f172a', border: '1px solid rgba(255,255,255,0.12)', borderRadius: '6px', padding: '0.48rem 0.65rem', color: '#f8fafc', fontSize: '0.88rem', outline: 'none' };
const td = { padding: '0.5rem 0.75rem', color: '#94a3b8' };
const overlay = { position: 'fixed', inset: 0, zIndex: 1000, background: 'rgba(0,0,0,0.6)', backdropFilter: 'blur(4px)', display: 'flex', alignItems: 'center', justifyContent: 'center' };
const modal = { background: '#1e293b', borderRadius: '14px', border: '1px solid rgba(255,255,255,0.1)', boxShadow: '0 25px 60px rgba(0,0,0,0.5)', padding: '1.75rem', width: '580px', maxWidth: '95vw', maxHeight: '90vh', overflowY: 'auto' };

export default Vendors;
