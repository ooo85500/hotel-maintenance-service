// src/FloorMap.jsx
import { useState, useEffect, useRef } from 'react';
import { POINT_CATEGORIES, LINE_CATEGORIES, getCategoryConfig, STUFF_STATE_COLOR } from './mapNodeCategories';

const API = 'http://localhost:3001';
const token = () => localStorage.getItem('token');

function authFetch(path, opts = {}) {
  return fetch(`${API}${path}`, {
    ...opts,
    headers: { Authorization: `Bearer ${token()}`, ...opts.headers },
  });
}

// STATE_COLOR สำหรับ legend (ใช้จาก STUFF_STATE_COLOR ที่ import มา)
const STATE_COLOR = {
  ok:               { bg: '#22c55e', border: '#16a34a', label: 'ปกติ' },
  broken:           { bg: '#ef4444', border: '#dc2626', label: 'พัง' },
  wait_for_repair:  { bg: '#f59e0b', border: '#d97706', label: 'กำลังซ่อม' },
  need_replacement: { bg: '#8b5cf6', border: '#7c3aed', label: 'ต้องซื้อใหม่' },
};

// ── Node Component ────────────────────────────────────────────
function MapNode({ node, onClickSingle, expandedGroup, setExpandedGroup }) {
  // Line node — render แบบ SVG (handle แค่จุด start)
  if (node.node_type === 'line') return null; // line nodes render ใน SVG overlay แยก

  const isExpanded = expandedGroup === node.id;
  const stateColor = STUFF_STATE_COLOR[node.is_group ? (node.group_state || 'ok') : (node.stuff_state || 'ok')];
  const catCfg     = node.category ? getCategoryConfig(node.category, 'point') : null;

  // สีวงกลม: ถ้ามี category ใช้สี category, ถ้าไม่มีใช้สีตามสถานะ
  const bgColor = node.is_group
    ? '#1e40af'
    : (catCfg ? catCfg.color : stateColor.fill);
  const borderColor = node.is_group
    ? '#1e3a8a'
    : (catCfg ? catCfg.color : stateColor.stroke);
  const icon = node.is_group ? '📦' : (catCfg ? catCfg.icon : node.label?.slice(0, 2) || '?');
  const size = node.is_group ? 44 : 36;

  const handleClick = (e) => {
    e.stopPropagation();
    if (node.is_group) setExpandedGroup(isExpanded ? null : node.id);
    else onClickSingle(node);
  };

  return (
    <div style={{ position: 'absolute', left: `${node.x}%`, top: `${node.y}%`, transform: 'translate(-50%, -50%)', zIndex: isExpanded ? 20 : 10 }}>
      <div onClick={handleClick} title={node.label}
        style={{
          width: size, height: size, borderRadius: '50%',
          background: bgColor, border: `3px solid ${borderColor}`,
          cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center',
          boxShadow: '0 2px 8px rgba(0,0,0,0.25)', transition: 'transform .15s',
          position: 'relative', fontSize: catCfg ? 18 : (node.is_group ? 16 : 13),
          fontWeight: 700, color: '#fff',
        }}>
        {icon}
        {node.is_group && (
          <span style={{
            position: 'absolute', top: -6, right: -6,
            background: '#1e40af', color: '#fff', fontSize: 10, fontWeight: 700,
            width: 18, height: 18, borderRadius: '50%',
            display: 'flex', alignItems: 'center', justifyContent: 'center',
            border: '2px solid #fff',
          }}>
            {node.children?.length || 0}
          </span>
        )}
        {/* สัญลักษณ์สถานะถ้า node มี stuff ผูกอยู่ */}
        {!node.is_group && node.stuff_id && catCfg && (
          <span style={{
            position: 'absolute', bottom: -3, right: -3,
            width: 14, height: 14, borderRadius: '50%',
            background: stateColor.fill, border: '2px solid #fff',
            display: 'flex', alignItems: 'center', justifyContent: 'center',
            fontSize: 8,
          }} title={stateColor.label} />
        )}
      </div>

      {/* Label */}
      <div style={{
        position: 'absolute', top: '100%', left: '50%',
        transform: 'translateX(-50%)', marginTop: 4,
        background: 'rgba(0,0,0,0.7)', color: '#fff',
        fontSize: 10, padding: '2px 6px', borderRadius: 4,
        whiteSpace: 'nowrap', pointerEvents: 'none',
      }}>
        {node.label || (catCfg ? catCfg.label : '')}
      </div>

      {/* Expanded Group */}
      {node.is_group && isExpanded && (
        <div style={{ position: 'absolute', top: '50%', left: '50%', transform: 'translate(-50%, -50%)', zIndex: 30 }}>
          <div onClick={(e) => { e.stopPropagation(); setExpandedGroup(null); }}
            style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.3)', zIndex: -1 }} />
          <div style={{
            background: '#fff', borderRadius: 16, padding: 16,
            boxShadow: '0 8px 40px rgba(0,0,0,0.2)', minWidth: 200, maxWidth: 280,
            position: 'absolute', top: '50%', left: '50%', transform: 'translate(-50%, -50%)',
          }}>
            <div style={{ fontSize: 13, fontWeight: 700, color: '#1e293b', marginBottom: 10 }}>📦 {node.label}</div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              {node.children?.map(child => {
                const cc      = STUFF_STATE_COLOR[child.stuff_state || 'ok'];
                const childCat = child.category ? getCategoryConfig(child.category, 'point') : null;
                return (
                  <div key={child.id}
                    onClick={(e) => { e.stopPropagation(); setExpandedGroup(null); onClickSingle(child); }}
                    style={{
                      display: 'flex', alignItems: 'center', gap: 10,
                      padding: '8px 12px', borderRadius: 10,
                      border: `1.5px solid ${cc.stroke}`,
                      background: cc.fill + '22', cursor: 'pointer',
                    }}>
                    <div style={{
                      width: 32, height: 32, borderRadius: '50%',
                      background: childCat ? childCat.color : cc.fill,
                      border: `2px solid ${cc.stroke}`,
                      display: 'flex', alignItems: 'center', justifyContent: 'center',
                      fontSize: 16, flexShrink: 0,
                    }}>
                      {childCat ? childCat.icon : ''}
                    </div>
                    <div>
                      <div style={{ fontSize: 12, fontWeight: 700, color: '#1e293b' }}>{child.label || (childCat?.label)}</div>
                      <div style={{ fontSize: 11, color: cc.stroke }}>{cc.label}</div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

// ── Line Node SVG Overlay ─────────────────────────────────────
function LineNodeOverlay({ nodes, onClickLine }) {
  const lineNodes = nodes.filter(n => n.node_type === 'line');
  if (!lineNodes.length) return null;
  return (
    <svg style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', pointerEvents: 'none', overflow: 'visible' }}>
      {lineNodes.map(node => {
        const cfg  = LINE_CATEGORIES.find(c => c.value === node.category) || LINE_CATEGORIES[0];
        const x2   = node.x2 ?? node.x + 10;
        const y2   = node.y2 ?? node.y + 10;
        const mx   = (node.x + x2) / 2;
        const my   = (node.y + y2) / 2;
        const hasBroken = node.stuff_state === 'broken' || node.stuff_state === 'wait_for_repair';
        return (
          <g key={node.id} style={{ pointerEvents: 'auto', cursor: 'pointer' }}
            onClick={(e) => { e.stopPropagation(); onClickLine(node); }}>
            {/* invisible wider hit area */}
            <line x1={`${node.x}%`} y1={`${node.y}%`} x2={`${x2}%`} y2={`${y2}%`}
              stroke="transparent" strokeWidth="16" />
            {/* เส้นจริง */}
            <line
              x1={`${node.x}%`} y1={`${node.y}%`}
              x2={`${x2}%`} y2={`${y2}%`}
              stroke={hasBroken ? '#ef4444' : cfg.color}
              strokeWidth={hasBroken ? 5 : 4}
              strokeDasharray={cfg.dash ? '8 4' : undefined}
              strokeLinecap="round"
            />
            {/* label กลางเส้น */}
            {node.label && (
              <text x={`${mx}%`} y={`${my}%`}
                fill="#fff" stroke={hasBroken ? '#ef4444' : cfg.color} strokeWidth="3" paintOrder="stroke"
                fontSize="11" fontWeight="700" textAnchor="middle" dominantBaseline="middle">
                {node.label}
              </text>
            )}
            {/* แสดง ! ถ้าพัง */}
            {hasBroken && (
              <text x={`${mx}%`} y={`${my - 3}%`}
                fill="#ef4444" fontSize="14" fontWeight="900" textAnchor="middle" dominantBaseline="middle">
                ⚠️
              </text>
            )}
          </g>
        );
      })}
    </svg>
  );
}

// ── Repair Popup ──────────────────────────────────────────────
function RepairPopup({ node, user, onClose, onDone }) {
  const [qty,      setQty]      = useState(1);
  const [damage,   setDamage]   = useState('');
  const [urgency,  setUrgency]  = useState('medium');
  const [deadline, setDeadline] = useState('');
  const [note,     setNote]     = useState('');
  const [loading,  setLoading]  = useState(false);
  const [error,    setError]    = useState('');

  const role  = user.role;
  const state = node.stuff_state; // ok / broken / wait_for_repair / need_replacement

  // หา action ที่ทำได้ตาม role + state ปัจจุบัน (logic เดียวกับ stuff.js)
  // ok        + พนักงาน/แอดมิน → แจ้งซ่อม (broken)
  // broken    + พนักงาน/แอดมิน → แจ้งซ่อมเพิ่ม (broken)
  // broken    + ช่าง/แอดมิน    → รับงาน (wait_for_repair)
  // wait_for_repair + ช่าง/แอดมิน → ซ่อมเสร็จ (ok) หรือ ต้องซื้อใหม่ (need_replacement)
  const actions = [];
  if ((role === 'พนักงาน' || role === 'แอดมิน') && (state === 'ok' || state === 'broken')) {
    actions.push({ key: 'report', nextState: 'broken', label: '🔧 แจ้งซ่อม', color: '#dc2626' });
  }
  if ((role === 'ช่าง' || role === 'แอดมิน') && state === 'broken') {
    actions.push({ key: 'accept', nextState: 'wait_for_repair', label: '✋ รับงานซ่อม', color: '#d97706' });
  }
  if ((role === 'ช่าง' || role === 'แอดมิน') && state === 'wait_for_repair') {
    actions.push({ key: 'done', nextState: 'ok', label: '✅ ซ่อมเสร็จแล้ว', color: '#16a34a' });
    actions.push({ key: 'replace', nextState: 'need_replacement', label: '🛒 ต้องซื้อใหม่', color: '#7c3aed' });
  }

  const [activeAction, setActiveAction] = useState(actions[0]?.key || null);
  const current = actions.find(a => a.key === activeAction) || actions[0];

  const handleSubmit = async () => {
    if (!current) return;
    setLoading(true); setError('');
    try {
      const fd = new FormData();
      fd.append('state', current.nextState);

      if (current.key === 'report') {
        fd.append('qty', qty);
        fd.append('damage', damage);
        fd.append('urgency', urgency);
        if (deadline) fd.append('deadline', deadline);
      } else if (current.key === 'accept') {
        fd.append('qty', 0);
        if (note) fd.append('note', note);
      } else if (current.key === 'done') {
        fd.append('qty', qty);
        if (note) fd.append('repairDetail', note);
      } else if (current.key === 'replace') {
        fd.append('qty', 0);
        if (note) fd.append('note', note);
      }

      const res = await authFetch(`/api/stuff/${node.stuff_id}/state`, {
        method: 'PATCH', body: fd,
      });
      const data = await res.json();
      if (!res.ok) { setError(data.error || 'เกิดข้อผิดพลาด'); setLoading(false); return; }
      onDone();
    } catch { setError('ไม่สามารถเชื่อมต่อ server'); }
    setLoading(false);
  };

  const stateColor = getColor(state);

  return (
    <div style={{
      position: 'fixed', inset: 0,
      background: 'rgba(0,0,0,0.5)',
      display: 'flex', alignItems: 'center', justifyContent: 'center',
      zIndex: 999,
    }} onClick={onClose}>
      <div
        onClick={e => e.stopPropagation()}
        style={{
          background: '#fff', borderRadius: 16,
          padding: 24, width: 340,
          boxShadow: '0 8px 40px rgba(0,0,0,0.2)',
          fontFamily: "'Sarabun','Noto Sans Thai',sans-serif",
        }}
      >
        {/* Header */}
        <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 16 }}>
          <div style={{
            width: 40, height: 40, borderRadius: '50%',
            background: stateColor.bg,
            display: 'flex', alignItems: 'center', justifyContent: 'center',
            fontSize: 18,
          }}>🔧</div>
          <div>
            <div style={{ fontSize: 15, fontWeight: 700, color: '#1e293b' }}>{node.label}</div>
            <div style={{ fontSize: 12, color: '#64748b' }}>{node.stuff_place}</div>
          </div>
          <button onClick={onClose} style={{ marginLeft: 'auto', background: 'none', border: 'none', fontSize: 18, cursor: 'pointer', color: '#94a3b8' }}>✕</button>
        </div>

        {/* Status */}
        <div style={{
          background: stateColor.bg + '22',
          border: `1px solid ${stateColor.border}`,
          borderRadius: 8, padding: '6px 12px',
          fontSize: 12, color: stateColor.border,
          fontWeight: 700, marginBottom: 16,
          display: 'inline-block',
        }}>
          สถานะ: {stateColor.label}
        </div>

        {/* ไม่มี action ที่ทำได้สำหรับ role/state นี้ → แสดงข้อมูลอย่างเดียว */}
        {!actions.length ? (
          <div style={{ fontSize: 13, color: '#64748b' }}>
            <div style={{ marginBottom: 4 }}>ประเภท: {node.Itemtype}</div>
            <div style={{ marginBottom: 4 }}>สถานที่: {node.stuff_place}</div>
            <div style={{
              marginTop: 12, padding: '10px 12px', borderRadius: 8,
              background: '#f8fafc', color: '#94a3b8', fontSize: 12,
            }}>
              ไม่มีงานที่คุณสามารถดำเนินการได้กับรายการนี้ในสถานะปัจจุบัน
            </div>
          </div>
        ) : (
          <>
            {/* ถ้ามีหลาย action ให้เลือก (เช่น ช่างตอน wait_for_repair เลือกได้ว่าเสร็จ หรือต้องซื้อใหม่) */}
            {actions.length > 1 && (
              <div style={{ display: 'flex', gap: 6, marginBottom: 14 }}>
                {actions.map(a => (
                  <button
                    key={a.key}
                    onClick={() => setActiveAction(a.key)}
                    style={{
                      flex: 1, padding: '8px 6px', borderRadius: 8,
                      border: `1.5px solid ${activeAction === a.key ? a.color : '#e2e8f0'}`,
                      background: activeAction === a.key ? a.color + '15' : '#fff',
                      color: activeAction === a.key ? a.color : '#64748b',
                      fontSize: 12, fontWeight: 700, cursor: 'pointer', fontFamily: 'inherit',
                    }}
                  >
                    {a.label}
                  </button>
                ))}
              </div>
            )}

            {/* ฟอร์มของแต่ละ action */}
            {current?.key === 'report' && (
              <>
                <div style={{ marginBottom: 10 }}>
                  <label style={labelStyle}>จำนวนที่เสีย (ชิ้น)</label>
                  <input type="number" min={1} value={qty} onChange={e => setQty(e.target.value)} style={inputStyle} />
                </div>
                <div style={{ marginBottom: 10 }}>
                  <label style={labelStyle}>รายละเอียดความเสียหาย</label>
                  <input value={damage} onChange={e => setDamage(e.target.value)} placeholder="เช่น หลอดไฟขาด" style={inputStyle} />
                </div>
                <div style={{ marginBottom: 10 }}>
                  <label style={labelStyle}>ความเร่งด่วน</label>
                  <select value={urgency} onChange={e => setUrgency(e.target.value)} style={inputStyle}>
                    <option value="low">🟢 ต่ำ</option>
                    <option value="medium">🟡 ปานกลาง</option>
                    <option value="high">🔴 สูง</option>
                  </select>
                </div>
                <div style={{ marginBottom: 16 }}>
                  <label style={labelStyle}>กำหนดเสร็จ (ถ้ามี)</label>
                  <input type="date" value={deadline} onChange={e => setDeadline(e.target.value)} style={inputStyle} />
                </div>
              </>
            )}

            {current?.key === 'accept' && (
              <div style={{ marginBottom: 16 }}>
                <label style={labelStyle}>หมายเหตุ (ถ้ามี)</label>
                <input value={note} onChange={e => setNote(e.target.value)} placeholder="เช่น จะเริ่มซ่อมพรุ่งนี้เช้า" style={inputStyle} />
              </div>
            )}

            {current?.key === 'done' && (
              <>
                <div style={{ marginBottom: 10 }}>
                  <label style={labelStyle}>จำนวนที่ซ่อมเสร็จ (ชิ้น)</label>
                  <input type="number" min={1} value={qty} onChange={e => setQty(e.target.value)} style={inputStyle} />
                </div>
                <div style={{ marginBottom: 16 }}>
                  <label style={labelStyle}>รายละเอียดการซ่อม (ถ้ามี)</label>
                  <input value={note} onChange={e => setNote(e.target.value)} placeholder="เช่น เปลี่ยนหลอดไฟใหม่" style={inputStyle} />
                </div>
              </>
            )}

            {current?.key === 'replace' && (
              <div style={{ marginBottom: 16 }}>
                <label style={labelStyle}>เหตุผล (ถ้ามี)</label>
                <input value={note} onChange={e => setNote(e.target.value)} placeholder="เช่น ซ่อมไม่ได้แล้ว ต้องซื้อใหม่" style={inputStyle} />
              </div>
            )}

            {error && (
              <div style={{ background: '#fee2e2', color: '#dc2626', borderRadius: 8, padding: '8px 12px', fontSize: 13, marginBottom: 12 }}>
                {error}
              </div>
            )}

            <div style={{ display: 'flex', gap: 8 }}>
              <button onClick={onClose} style={{ flex: 1, padding: '10px', borderRadius: 8, border: '1.5px solid #e2e8f0', background: '#f8fafc', cursor: 'pointer', fontSize: 13, fontFamily: 'inherit' }}>
                ยกเลิก
              </button>
              <button
                onClick={handleSubmit}
                disabled={loading || !current}
                style={{
                  flex: 2, padding: '10px', borderRadius: 8, border: 'none',
                  background: loading ? '#93c5fd' : (current?.color || '#dc2626'),
                  color: '#fff', cursor: loading ? 'not-allowed' : 'pointer',
                  fontSize: 13, fontWeight: 700, fontFamily: 'inherit',
                }}
              >
                {loading ? 'กำลังส่ง...' : current?.label}
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}

// ── Main FloorMap Component ───────────────────────────────────
export default function FloorMap({ user, onBack }) {
  const [folders,       setFolders]       = useState([]);
  const [allMaps,       setAllMaps]       = useState([]);
  const [activeMap,     setActiveMap]     = useState(null);
  const [currentFolder, setCurrentFolder] = useState(null); // null = root
  const [breadcrumb,    setBreadcrumb]    = useState([]);   // [{type:'folder'|'root', item}]
  const [expandedGroup, setExpandedGroup] = useState(null);
  const [selectedNode,  setSelectedNode]  = useState(null);
  const [loading,       setLoading]       = useState(true);

  useEffect(() => {
    Promise.all([
      authFetch('/api/maps/folders').then(r => r.json()),
      authFetch('/api/maps').then(r => r.json()),
    ]).then(([fData, mData]) => {
      setFolders(fData);
      setAllMaps(mData);
      setLoading(false);
    });
  }, []);

  const handleDone = () => {
    setSelectedNode(null);
    Promise.all([
      authFetch('/api/maps/folders').then(r => r.json()),
      authFetch('/api/maps').then(r => r.json()),
    ]).then(([fData, mData]) => {
      setFolders(fData);
      setAllMaps(mData);
      if (activeMap) {
        const refreshed = mData.find(m => m.id === activeMap.id);
        if (refreshed) setActiveMap(refreshed);
      }
    });
  };

  // เข้าโฟลเดอร์
  const enterFolder = (folder) => {
    setCurrentFolder(folder);
    setActiveMap(null);
    setBreadcrumb(prev => [...prev, { type: 'folder', item: folder }]);
    setExpandedGroup(null);
  };

  // เลือกดูแผนผัง
  const selectMap = (m) => {
    setActiveMap(m);
    setExpandedGroup(null);
    setSelectedNode(null);
  };

  // กด breadcrumb
  const goTo = (index) => {
    if (index === -1) {
      // root
      setCurrentFolder(null);
      setActiveMap(null);
      setBreadcrumb([]);
    } else {
      const crumb = breadcrumb[index];
      setCurrentFolder(crumb.item);
      setActiveMap(null);
      setBreadcrumb(breadcrumb.slice(0, index + 1));
    }
    setExpandedGroup(null);
    setSelectedNode(null);
  };

  if (loading) return (
    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', minHeight: '100vh', fontFamily: "'Sarabun',sans-serif" }}>
      กำลังโหลดแผนผัง...
    </div>
  );

  // ของที่แสดงใน level ปัจจุบัน
  const currentFolderId = currentFolder?.id || null;
  const childFolders = folders.filter(f =>
    currentFolderId === null ? !f.parent_folder_id : f.parent_folder_id === currentFolderId
  );
  const childMaps = allMaps.filter(m =>
    currentFolderId === null ? !m.folder_id : m.folder_id === currentFolderId
  );

  return (
    <div style={{ minHeight: '100vh', background: '#f8fafc', fontFamily: "'Sarabun','Noto Sans Thai',sans-serif" }}>

      {/* Header */}
      <div style={{ background: '#1e40af', color: '#fff', padding: '14px 20px', display: 'flex', alignItems: 'center', gap: 12 }}>
        <button
          onClick={activeMap ? () => { setActiveMap(null); setSelectedNode(null); } : onBack}
          style={{ background: 'rgba(255,255,255,0.15)', border: 'none', color: '#fff', borderRadius: 8, padding: '6px 12px', cursor: 'pointer', fontSize: 13, fontFamily: 'inherit' }}
        >
          ← {activeMap ? 'กลับ' : 'กลับหลัก'}
        </button>
        <span style={{ fontSize: 16, fontWeight: 700 }}>🗺️ แผนผังโรงแรม</span>
      </div>

      {/* Breadcrumb */}
      <div style={{ display: 'flex', alignItems: 'center', gap: 6, padding: '10px 20px', background: '#fff', borderBottom: '1px solid #e2e8f0', flexWrap: 'wrap' }}>
        <button onClick={() => goTo(-1)}
          style={{ background: 'none', border: 'none', cursor: 'pointer', fontSize: 13, color: breadcrumb.length || activeMap ? '#1e40af' : '#1e293b', fontWeight: !breadcrumb.length && !activeMap ? 700 : 400, fontFamily: 'inherit', padding: '2px 4px' }}>
          🏨 ทั้งหมด
        </button>
        {breadcrumb.map((crumb, i) => (
          <span key={i} style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
            <span style={{ color: '#cbd5e1' }}>›</span>
            <button onClick={() => goTo(i)}
              style={{ background: 'none', border: 'none', cursor: 'pointer', fontSize: 13, fontFamily: 'inherit', padding: '2px 4px', color: i === breadcrumb.length - 1 && !activeMap ? '#1e293b' : '#1e40af', fontWeight: i === breadcrumb.length - 1 && !activeMap ? 700 : 400 }}>
              📁 {crumb.item.name}
            </button>
          </span>
        ))}
        {activeMap && (
          <span style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
            <span style={{ color: '#cbd5e1' }}>›</span>
            <span style={{ fontSize: 13, fontWeight: 700, color: '#1e293b', padding: '2px 4px' }}>
              🗺️ {activeMap.name}
            </span>
          </span>
        )}
      </div>

      {/* Legend (เฉพาะตอนดูแผนผัง) */}
      {activeMap && (
        <div style={{ display: 'flex', gap: 12, padding: '8px 20px', background: '#fff', borderBottom: '1px solid #e2e8f0', flexWrap: 'wrap', alignItems: 'center' }}>
          {Object.entries(STATE_COLOR).map(([key, val]) => (
            <div key={key} style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 12 }}>
              <div style={{ width: 12, height: 12, borderRadius: '50%', background: val.bg, border: `2px solid ${val.border}` }} />
              {val.label}
            </div>
          ))}
          <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 12 }}>
            <span>📦</span> กลุ่มอุปกรณ์
          </div>
          <div style={{ width: 1, height: 16, background: '#e2e8f0' }} />
          {LINE_CATEGORIES.map(c => (
            <div key={c.value} style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 12 }}>
              <div style={{
                width: 24, height: 4, borderRadius: 2, background: c.color,
                borderBottom: c.dash ? `2px dashed ${c.color}` : 'none',
              }} />
              {c.label}
            </div>
          ))}
        </div>
      )}

      {/* Content */}
      <div style={{ padding: 20 }}>

        {/* กรณี: กำลังดูแผนผัง */}
        {activeMap && (
          <div>
            {!activeMap.image_path ? (
              <div style={{ textAlign: 'center', color: '#94a3b8', padding: 60 }}>
                ยังไม่มีรูปแผนผัง กรุณาติดต่อแอดมิน
              </div>
            ) : (
              <div style={{ position: 'relative', display: 'inline-block', maxWidth: '100%' }}
                onClick={() => setExpandedGroup(null)}>
                <img src={`${API}${activeMap.image_path}`} alt={activeMap.name}
                  style={{ maxWidth: '100%', display: 'block', borderRadius: 12, boxShadow: '0 4px 20px rgba(0,0,0,0.1)' }}
                  draggable={false} />
                {/* Line nodes */}
                <LineNodeOverlay
                  nodes={activeMap.nodes || []}
                  onClickLine={setSelectedNode}
                />
                {/* Point nodes */}
                {activeMap.nodes?.filter(n => n.node_type !== 'line').map(node => (
                  <MapNode key={node.id} node={node}
                    onClickSingle={setSelectedNode}
                    expandedGroup={expandedGroup}
                    setExpandedGroup={setExpandedGroup} />
                ))}
              </div>
            )}
          </div>
        )}

        {/* กรณี: กำลัง browse folder/map */}
        {!activeMap && (
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(180px, 1fr))', gap: 14, maxWidth: 960 }}>
            {/* Folders */}
            {childFolders.map(f => (
              <div key={f.id} onClick={() => enterFolder(f)}
                style={{
                  background: '#fff', borderRadius: 14, padding: '20px 16px',
                  border: '1.5px solid #e2e8f0', cursor: 'pointer',
                  boxShadow: '0 2px 8px rgba(0,0,0,0.05)',
                  display: 'flex', flexDirection: 'column', gap: 8,
                  transition: 'box-shadow .15s, border-color .15s',
                }}
                onMouseEnter={e => { e.currentTarget.style.boxShadow = '0 4px 16px rgba(30,64,175,0.12)'; e.currentTarget.style.borderColor = '#93c5fd'; }}
                onMouseLeave={e => { e.currentTarget.style.boxShadow = '0 2px 8px rgba(0,0,0,0.05)'; e.currentTarget.style.borderColor = '#e2e8f0'; }}
              >
                <div style={{ fontSize: 32 }}>📁</div>
                <div style={{ fontWeight: 700, fontSize: 14, color: '#1e293b' }}>{f.name}</div>
                <div style={{ fontSize: 12, color: '#64748b' }}>
                  {folders.filter(x => x.parent_folder_id === f.id).length} โฟลเดอร์ · {allMaps.filter(m => m.folder_id === f.id).length} แผนผัง
                </div>
              </div>
            ))}
            {/* Maps */}
            {childMaps.map(m => (
              <div key={m.id} onClick={() => selectMap(m)}
                style={{
                  background: '#fff', borderRadius: 14, padding: '20px 16px',
                  border: '1.5px solid #e2e8f0', cursor: 'pointer',
                  boxShadow: '0 2px 8px rgba(0,0,0,0.05)',
                  display: 'flex', flexDirection: 'column', gap: 8,
                  transition: 'box-shadow .15s, border-color .15s',
                }}
                onMouseEnter={e => { e.currentTarget.style.boxShadow = '0 4px 16px rgba(22,163,74,0.12)'; e.currentTarget.style.borderColor = '#86efac'; }}
                onMouseLeave={e => { e.currentTarget.style.boxShadow = '0 2px 8px rgba(0,0,0,0.05)'; e.currentTarget.style.borderColor = '#e2e8f0'; }}
              >
                <div style={{ fontSize: 32 }}>🗺️</div>
                <div style={{ fontWeight: 700, fontSize: 14, color: '#1e293b' }}>{m.name}</div>
                <div style={{ fontSize: 12, color: '#64748b' }}>
                  {m.nodes?.length || 0} node · กดเพื่อดูแผนผัง
                </div>
              </div>
            ))}
            {!childFolders.length && !childMaps.length && (
              <div style={{ gridColumn: '1/-1', textAlign: 'center', color: '#94a3b8', padding: 60, fontSize: 14 }}>
                {currentFolder ? 'โฟลเดอร์นี้ยังว่างอยู่' : 'ยังไม่มีแผนผัง กรุณาติดต่อแอดมิน'}
              </div>
            )}
          </div>
        )}
      </div>

      {/* Repair Popup */}
      {selectedNode && (
        <RepairPopup node={selectedNode} user={user}
          onClose={() => setSelectedNode(null)}
          onDone={handleDone} />
      )}
    </div>
  );
}

const labelStyle = { fontSize: 12, fontWeight: 600, color: '#475569', display: 'block', marginBottom: 4 };
const inputStyle = { width: '100%', padding: '8px 10px', borderRadius: 8, border: '1.5px solid #e2e8f0', fontSize: 13, fontFamily: 'inherit', boxSizing: 'border-box', outline: 'none' };
