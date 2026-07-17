// src/FloorMapEditor.jsx
import { useState, useEffect, useRef, useCallback } from 'react';

const API = 'http://localhost:3001';
const token = () => localStorage.getItem('token');
function authFetch(path, opts = {}) {
  return fetch(`${API}${path}`, {
    ...opts,
    headers: { Authorization: `Bearer ${token()}`, ...opts.headers },
  });
}

let tempIdCounter = 0;
function newTempId() { return `temp_${++tempIdCounter}`; }

const STATE_COLOR = {
  ok:               '#22c55e',
  broken:           '#ef4444',
  wait_for_repair:  '#f59e0b',
  need_replacement: '#8b5cf6',
};

// ══════════════════════════════════════════════════════════════
// Context Menu Component
// ══════════════════════════════════════════════════════════════
function ContextMenu({ x, y, items, onClose }) {
  const ref = useRef(null);

  useEffect(() => {
    const handle = (e) => {
      if (ref.current && !ref.current.contains(e.target)) onClose();
    };
    document.addEventListener('mousedown', handle);
    return () => document.removeEventListener('mousedown', handle);
  }, [onClose]);

  return (
    <div ref={ref} style={{
      position: 'fixed', left: x, top: y,
      background: '#fff', borderRadius: 10,
      boxShadow: '0 4px 24px rgba(0,0,0,0.18)',
      border: '1px solid #e2e8f0',
      zIndex: 9999, minWidth: 180, overflow: 'hidden',
      fontFamily: "'Sarabun','Noto Sans Thai',sans-serif",
    }}>
      {items.map((item, i) =>
        item === 'divider' ? (
          <div key={i} style={{ height: 1, background: '#f1f5f9', margin: '2px 0' }} />
        ) : (
          <div
            key={i}
            onClick={() => { item.action(); onClose(); }}
            style={{
              padding: '9px 16px', fontSize: 13, cursor: 'pointer',
              color: item.danger ? '#dc2626' : '#1e293b',
              display: 'flex', alignItems: 'center', gap: 8,
            }}
            onMouseEnter={e => e.currentTarget.style.background = item.danger ? '#fff1f2' : '#f8fafc'}
            onMouseLeave={e => e.currentTarget.style.background = 'transparent'}
          >
            <span>{item.icon}</span>
            <span>{item.label}</span>
          </div>
        )
      )}
    </div>
  );
}

// ══════════════════════════════════════════════════════════════
// NodePanel — แก้ไข node ที่เลือก (แสดงเป็น popup กลางจอ)
// ══════════════════════════════════════════════════════════════
function NodePanel({ node, nodes, setNodes, stuffList, onDelete, onClose }) {
  const update = (key, val) => {
    setNodes(prev => prev.map(n => n.tempId === node.tempId ? { ...n, [key]: val } : n));
  };

  const addChildNode = () => {
    const child = {
      tempId: newTempId(), parent_id: node.tempId,
      stuff_id: null, label: '', x: node.x, y: node.y,
      is_group: false, children: [],
    };
    setNodes(prev => [
      ...prev.map(n => n.tempId === node.tempId ? { ...n, is_group: true } : n),
      child,
    ]);
  };

  const children = nodes.filter(n => n.parent_id === node.tempId);

  const getAvailableStuff = (excludeTempId) => {
    const usedIds = new Set(
      nodes.filter(n => n.stuff_id && n.tempId !== excludeTempId).map(n => n.stuff_id)
    );
    return stuffList.filter(s => !usedIds.has(s.ID));
  };

  return (
    <div style={{ padding: 16, fontSize: 13, fontFamily: "'Sarabun','Noto Sans Thai',sans-serif" }}>
      <label style={labelStyle}>ชื่อที่แสดง</label>
      <input value={node.label} onChange={e => update('label', e.target.value)} style={inputStyle} />

      <label style={{ ...labelStyle, marginTop: 10 }}>ผูกกับอุปกรณ์</label>
      <select value={node.stuff_id || ''} onChange={e => update('stuff_id', e.target.value || null)}
        style={inputStyle} disabled={node.is_group}>
        <option value="">-- ไม่ผูก (group เท่านั้น) --</option>
        {getAvailableStuff(node.tempId).map(s => (
          <option key={s.ID} value={s.ID}>[{s.ID}] {s.Desc} — {s.Place}</option>
        ))}
      </select>
      {!node.is_group && stuffList.length > getAvailableStuff(node.tempId).length && (
        <div style={{ fontSize: 11, color: '#94a3b8', marginTop: 2 }}>
          * อุปกรณ์ที่ถูกผูกกับ node อื่นแล้วจะไม่แสดง
        </div>
      )}

      {node.is_group && (
        <div style={{ marginTop: 12 }}>
          <div style={{ fontWeight: 700, color: '#1e293b', marginBottom: 8 }}>
            อุปกรณ์ในกลุ่ม ({children.length})
          </div>
          {children.map(child => (
            <div key={child.tempId} style={{ border: '1px solid #f1f5f9', borderRadius: 8, padding: 8, marginBottom: 8 }}>
              <select value={child.stuff_id || ''}
                onChange={e => {
                  const selected = stuffList.find(s => s.ID === e.target.value);
                  setNodes(prev => prev.map(n =>
                    n.tempId === child.tempId ? {
                      ...n, stuff_id: e.target.value || null,
                      label: !n.label?.trim() ? (selected?.Desc || '') : n.label,
                    } : n
                  ));
                }}
                style={{ ...inputStyle, marginBottom: 6 }}>
                <option value="">-- เลือกอุปกรณ์ --</option>
                {getAvailableStuff(child.tempId).map(s => (
                  <option key={s.ID} value={s.ID}>[{s.ID}] {s.Desc}</option>
                ))}
              </select>
              <div style={{ display: 'flex', gap: 6 }}>
                <input value={child.label}
                  onChange={e => setNodes(prev => prev.map(n =>
                    n.tempId === child.tempId ? { ...n, label: e.target.value } : n
                  ))}
                  placeholder="ชื่อที่แสดง" style={{ ...inputStyle, flex: 1, marginBottom: 0 }} />
                <button onClick={() => setNodes(prev => prev.filter(n => n.tempId !== child.tempId))}
                  style={{ background: '#fee2e2', border: 'none', borderRadius: 6, padding: '7px 9px', cursor: 'pointer', color: '#dc2626', fontSize: 12 }}>✕</button>
              </div>
            </div>
          ))}
          <button onClick={addChildNode} style={{ ...btnStyle, background: '#eff6ff', color: '#1e40af', width: '100%', marginTop: 4 }}>
            + เพิ่มอุปกรณ์ในกลุ่ม
          </button>
        </div>
      )}

      {!node.is_group && (
        <button onClick={addChildNode} style={{ ...btnStyle, background: '#f0fdf4', color: '#16a34a', width: '100%', marginTop: 12 }}>
          📦 เปลี่ยนเป็น Group Node
        </button>
      )}

      <div style={{ display: 'flex', gap: 8, marginTop: 16 }}>
        <button onClick={() => onDelete(node.tempId)} style={{ flex: 1, ...btnStyle, background: '#fee2e2', color: '#dc2626', border: '1.5px solid #fca5a5' }}>
          🗑️ ลบ Node นี้
        </button>
        <button onClick={onClose} style={{ flex: 1, ...btnStyle, background: '#1e40af', color: '#fff', border: 'none' }}>
          ✓ เสร็จ
        </button>
      </div>
    </div>
  );
}

// ══════════════════════════════════════════════════════════════
// MapEditorCanvas
// ══════════════════════════════════════════════════════════════
function MapEditorCanvas({ map, nodes, setNodes, stuffList, onNodeClick }) {
  const imgRef = useRef(null);
  const [drag, setDrag] = useState(null);

  const toPercent = useCallback((px, py) => {
    const rect = imgRef.current?.getBoundingClientRect();
    if (!rect) return { x: 0, y: 0 };
    return {
      x: Math.min(100, Math.max(0, ((px - rect.left) / rect.width) * 100)),
      y: Math.min(100, Math.max(0, ((py - rect.top) / rect.height) * 100)),
    };
  }, []);

  const handleImageDblClick = (e) => {
    e.preventDefault();
    const { x, y } = toPercent(e.clientX, e.clientY);
    setNodes(prev => [...prev, {
      tempId: newTempId(), parent_id: null, stuff_id: null,
      label: '', x, y, is_group: false, children: [],
    }]);
  };

  const handleMouseDown = (e, tempId) => {
    e.stopPropagation();
    setDrag({ tempId, startX: e.clientX, startY: e.clientY, moved: false });
  };

  const handleMouseMove = useCallback((e) => {
    if (!drag) return;
    const dist = Math.hypot(e.clientX - drag.startX, e.clientY - drag.startY);
    if (dist > 4 && !drag.moved) setDrag(d => ({ ...d, moved: true }));
    if (drag.moved) {
      const { x, y } = toPercent(e.clientX, e.clientY);
      setNodes(prev => prev.map(n => n.tempId === drag.tempId ? { ...n, x, y } : n));
    }
  }, [drag, toPercent, setNodes]);

  const handleMouseUp = useCallback(() => {
    if (drag && !drag.moved) onNodeClick?.(drag.tempId);
    setDrag(null);
  }, [drag, onNodeClick]);

  useEffect(() => {
    window.addEventListener('mousemove', handleMouseMove);
    window.addEventListener('mouseup', handleMouseUp);
    return () => {
      window.removeEventListener('mousemove', handleMouseMove);
      window.removeEventListener('mouseup', handleMouseUp);
    };
  }, [handleMouseMove, handleMouseUp]);

  return (
    <div style={{ position: 'relative', display: 'inline-block', maxWidth: '100%', userSelect: 'none' }}>
      <img
        ref={imgRef}
        src={`${API}${map.image_path}?t=${map._ts || map.id}`}
        alt={map.name}
        onDoubleClick={handleImageDblClick}
        style={{ maxWidth: '100%', display: 'block', borderRadius: 12, cursor: 'crosshair' }}
        draggable={false}
      />
      {nodes.filter(n => !n.parent_id).map(node => {
        const stuffItem = stuffList.find(s => s.ID === node.stuff_id);
        const bgColor = node.is_group ? '#1e40af' : (STATE_COLOR[stuffItem?.State || 'ok'] || '#22c55e');
        return (
          <div key={node.tempId} onMouseDown={(e) => handleMouseDown(e, node.tempId)}
            style={{
              position: 'absolute', left: `${node.x}%`, top: `${node.y}%`,
              transform: 'translate(-50%, -50%)', zIndex: 10,
              cursor: drag?.tempId === node.tempId && drag.moved ? 'grabbing' : 'pointer',
            }}>
            <div style={{
              width: node.is_group ? 44 : 36, height: node.is_group ? 44 : 36,
              borderRadius: '50%', background: bgColor,
              border: '3px solid rgba(255,255,255,0.8)',
              display: 'flex', alignItems: 'center', justifyContent: 'center',
              boxShadow: '0 2px 8px rgba(0,0,0,0.3)',
              fontSize: node.is_group ? 16 : 12, color: '#fff', fontWeight: 700,
            }}>
              {node.is_group ? '📦' : (node.label?.slice(0, 2) || '?')}
            </div>
            <div style={{
              position: 'absolute', top: '100%', left: '50%',
              transform: 'translateX(-50%)', marginTop: 3,
              background: 'rgba(0,0,0,0.75)', color: '#fff',
              fontSize: 10, padding: '1px 5px', borderRadius: 4,
              whiteSpace: 'nowrap', pointerEvents: 'none',
            }}>
              {node.label || '(ยังไม่ตั้งชื่อ)'}
            </div>
          </div>
        );
      })}
      <div style={{
        position: 'absolute', bottom: 8, right: 8,
        background: 'rgba(0,0,0,0.6)', color: '#fff',
        fontSize: 11, padding: '4px 8px', borderRadius: 6,
      }}>
        ดับเบิลคลิกเพื่อเพิ่ม node • คลิกเพื่อแก้ไข • ลากเพื่อย้าย
      </div>
    </div>
  );
}

// ══════════════════════════════════════════════════════════════
// Main FloorMapEditor
// ══════════════════════════════════════════════════════════════
export default function FloorMapEditor({ onBack }) {
  const [folders,      setFolders]      = useState([]);
  const [maps,         setMaps]         = useState([]);
  const [activeMap,    setActiveMap]    = useState(null);
  const [nodes,        setNodes]        = useState([]);
  const [stuffList,    setStuffList]    = useState([]);
  const [saving,       setSaving]       = useState(false);
  const [msg,          setMsg]          = useState('');

  // Resize panels
  const [leftWidth,    setLeftWidth]    = useState(220);
  const [rightWidth,   setRightWidth]   = useState(240);
  const [isResizing,   setIsResizing]   = useState(false);
  const resizingRef = useRef(null);

  // Context menu
  const [ctxMenu, setCtxMenu] = useState(null); // { x, y, items }

  // Node popup
  const [selectedTempId, setSelectedTempId] = useState(null);

  // Modal: สร้าง/แก้ไข folder
  const [folderModal, setFolderModal] = useState(null); // { mode:'create'|'edit', folder?, parentId? }
  const [folderName,  setFolderName]  = useState('');
  const [folderError, setFolderError] = useState('');

  // Modal: สร้าง/แก้ไข map
  const [mapModal,    setMapModal]    = useState(null); // { mode:'create'|'edit', map?, folderId? }
  const [mapName,     setMapName]     = useState('');
  const [mapFile,     setMapFile]     = useState(null);
  const [mapFolderId, setMapFolderId] = useState('');
  const [mapError,    setMapError]    = useState('');
  const [mapLoading,  setMapLoading]  = useState(false);

  // Filter: 'all' | 'folder' | 'map'
  const [filterMode,    setFilterMode]   = useState('all');

  // Create dropdown (สร้างหรือเปล่า)
  const [showCreateMenu, setShowCreateMenu] = useState(false);

  // Multi-delete mode
  const [deleteMode,    setDeleteMode]   = useState(false);
  const [deleteSelected, setDeleteSelected] = useState(new Set()); // Set of 'folder-{id}' | 'map-{id}'
  const [currentFolderId, setCurrentFolderId] = useState(null);
  const [breadcrumb,      setBreadcrumb]       = useState([]);

  useEffect(() => {
    fetchAll();
    authFetch('/api/stuff').then(r => r.json()).then(setStuffList);
  }, []);

  const fetchAll = async () => {
    const [fRes, mRes] = await Promise.all([
      authFetch('/api/maps/folders').then(r => r.json()),
      authFetch('/api/maps').then(r => r.json()),
    ]);
    setFolders(fRes);
    setMaps(mRes);
    if (activeMap) {
      const refreshed = mRes.find(m => m.id === activeMap.id);
      if (refreshed) setActiveMap({ ...refreshed, _ts: Date.now() });
    }
  };

  // ── Resize ───────────────────────────────────────────────────
  useEffect(() => {
    const move = (e) => {
      if (!resizingRef.current) return;
      if (resizingRef.current === 'left')  setLeftWidth(Math.min(400, Math.max(160, e.clientX)));
      if (resizingRef.current === 'right') setRightWidth(Math.min(400, Math.max(160, window.innerWidth - e.clientX)));
    };
    const up = () => { resizingRef.current = null; setIsResizing(false); };
    window.addEventListener('mousemove', move);
    window.addEventListener('mouseup', up);
    return () => { window.removeEventListener('mousemove', move); window.removeEventListener('mouseup', up); };
  }, []);

  const startResize = (side) => (e) => { e.preventDefault(); resizingRef.current = side; setIsResizing(true); };

  // ── Context menu helpers ──────────────────────────────────────
  const closeCtx = () => setCtxMenu(null);

  const onAreaRightClick = (e, folderId) => {
    e.preventDefault();
    setCtxMenu({
      x: e.clientX, y: e.clientY,
      items: [
        { icon: '📁', label: 'สร้างโฟลเดอร์ใหม่', action: () => openFolderModal('create', null, folderId) },
        { icon: '🗺️', label: 'สร้างแผนผังใหม่',   action: () => openMapModal('create', null, folderId) },
      ],
    });
  };

  const onFolderRightClick = (e, folder) => {
    e.preventDefault();
    e.stopPropagation();
    setCtxMenu({
      x: e.clientX, y: e.clientY,
      items: [
        { icon: '📁', label: 'สร้างโฟลเดอร์ย่อย', action: () => openFolderModal('create', null, folder.id) },
        { icon: '🗺️', label: 'สร้างแผนผังในโฟลเดอร์นี้', action: () => openMapModal('create', null, folder.id) },
        'divider',
        { icon: '✏️', label: 'เปลี่ยนชื่อโฟลเดอร์', action: () => openFolderModal('edit', folder) },
        { icon: '🗑️', label: 'ลบโฟลเดอร์นี้', danger: true, action: () => handleDeleteFolder(folder.id) },
      ],
    });
  };

  const onMapRightClick = (e, map) => {
    e.preventDefault();
    e.stopPropagation();
    setCtxMenu({
      x: e.clientX, y: e.clientY,
      items: [
        { icon: '✏️', label: 'แก้ไขแผนผัง', action: () => openMapModal('edit', map) },
        { icon: '🗑️', label: 'ลบแผนผังนี้', danger: true, action: () => handleDeleteMap(map.id) },
      ],
    });
  };

  // ── Folder modal ──────────────────────────────────────────────
  const openFolderModal = (mode, folder = null, parentId = null) => {
    setFolderModal({ mode, folder, parentId });
    setFolderName(folder?.name || '');
    setFolderError('');
  };

  const handleSaveFolder = async () => {
    if (!folderName.trim()) { setFolderError('กรุณาใส่ชื่อโฟลเดอร์'); return; }
    const body = { name: folderName.trim() };
    if (folderModal.mode === 'create' && folderModal.parentId) {
      body.parent_folder_id = folderModal.parentId;
    }
    const url    = folderModal.mode === 'edit' ? `/api/maps/folders/${folderModal.folder.id}` : '/api/maps/folders';
    const method = folderModal.mode === 'edit' ? 'PUT' : 'POST';
    const res = await authFetch(url, {
      method,
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    });
    const data = await res.json();
    if (!res.ok) { setFolderError(data.error || 'เกิดข้อผิดพลาด'); return; }
    setFolderModal(null);
    fetchAll();
  };

  const handleDeleteFolder = async (id) => {
    const res = await authFetch(`/api/maps/folders/${id}`, { method: 'DELETE' });
    const data = await res.json();
    if (!res.ok) { alert(data.error); return; }
    fetchAll();
  };

  // ── Map modal ─────────────────────────────────────────────────
  const openMapModal = (mode, map = null, folderId = null) => {
    setMapModal({ mode, map, folderId });
    setMapName(map?.name || '');
    setMapFolderId(map?.folder_id ? String(map.folder_id) : (folderId ? String(folderId) : ''));
    setMapFile(null);
    setMapError('');
  };

  const handleSaveMap = async () => {
    if (!mapName.trim()) { setMapError('กรุณาใส่ชื่อแผนผัง'); return; }
    setMapLoading(true);
    const fd = new FormData();
    fd.append('name', mapName.trim());
    if (mapFolderId) fd.append('folder_id', mapFolderId);
    if (mapFile) fd.append('image', mapFile);
    if (mapModal.mode === 'edit' && !mapFile && mapModal.map?.image_path) {
      fd.append('image_path', mapModal.map.image_path);
    }

    const url    = mapModal.mode === 'edit' ? `/api/maps/${mapModal.map.id}` : '/api/maps';
    const method = mapModal.mode === 'edit' ? 'PUT' : 'POST';
    const res = await authFetch(url, { method, body: fd });
    const data = await res.json();
    if (!res.ok) { setMapError(data.error || 'เกิดข้อผิดพลาด'); setMapLoading(false); return; }

    setMapModal(null);
    setMapLoading(false);
    await fetchAll();

    // ถ้าแก้ไขแผนผังที่กำลัง active อยู่ ให้ reload ทันที
    if (mapModal.mode === 'edit' && mapModal.map?.id === activeMap?.id) {
      const allMaps = await authFetch('/api/maps').then(r => r.json());
      const refreshed = allMaps.find(m => m.id === activeMap.id);
      if (refreshed) loadMap({ ...refreshed, _ts: Date.now() });
    }
  };

  const handleDeleteMap = async (id) => {
    if (!confirm('ลบแผนผังนี้?')) return;
    await authFetch(`/api/maps/${id}`, { method: 'DELETE' });
    if (activeMap?.id === id) { setActiveMap(null); setNodes([]); }
    fetchAll();
  };

  // ── Toggle item selection ─────────────────────────────────────
  const toggleSelect = (key) => {
    setDeleteSelected(prev => {
      const next = new Set(prev);
      next.has(key) ? next.delete(key) : next.add(key);
      return next;
    });
  };

  // ── Bulk delete ───────────────────────────────────────────────
  const handleBulkDelete = async () => {
    if (!deleteSelected.size) return;
    if (!confirm(`ลบ ${deleteSelected.size} รายการที่เลือกทั้งหมด?`)) return;

    const folderIds = [...deleteSelected].filter(k => k.startsWith('folder-')).map(k => parseInt(k.split('-')[1]));
    const mapIds    = [...deleteSelected].filter(k => k.startsWith('map-')).map(k => parseInt(k.split('-')[1]));

    // ลบ map ก่อน (เพื่อ folder จะได้ว่าง)
    await Promise.all(mapIds.map(id => authFetch(`/api/maps/${id}`, { method: 'DELETE' })));

    // ลบ folder ทีละอัน (เรียงจากลึกสุดก่อน เผื่อมีลำดับชั้น)
    for (const id of folderIds) {
      const res = await authFetch(`/api/maps/folders/${id}`, { method: 'DELETE' });
      if (!res.ok) {
        const d = await res.json();
        alert(`โฟลเดอร์: ${d.error}`);
      }
    }

    if (mapIds.includes(activeMap?.id)) { setActiveMap(null); setNodes([]); }
    setDeleteSelected(new Set());
    setDeleteMode(false);
    fetchAll();
  };

  // ── Load map into editor ──────────────────────────────────────
  const loadMap = (map) => {
    setActiveMap({ ...map, _ts: Date.now() });
    setSelectedTempId(null);
    const allNodes = [];
    const parentNodes = (map.nodes || []).map(n => ({ ...n, tempId: newTempId(), _realId: n.id }));
    parentNodes.forEach(p => {
      allNodes.push(p);
      (p.children || []).forEach(c => {
        allNodes.push({ ...c, tempId: newTempId(), _realId: c.id, parent_id: p.tempId });
      });
    });
    setNodes(allNodes);
  };

  // ── Save nodes ────────────────────────────────────────────────
  const handleSaveNodes = async () => {
    if (!activeMap) return;
    setSaving(true); setMsg('');
    try {
      const payload = nodes.map(n => ({
        tempId: n.tempId, parent_id: n.parent_id || null,
        stuff_id: n.stuff_id || null, label: n.label || '',
        x: parseFloat(n.x) || 0, y: parseFloat(n.y) || 0,
        is_group: n.is_group ? 1 : 0,
      }));
      const res = await authFetch(`/api/maps/${activeMap.id}/nodes`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ nodes: payload }),
      });
      setMsg(res.ok ? '✅ บันทึกสำเร็จ' : '❌ เกิดข้อผิดพลาด');
    } catch { setMsg('❌ ไม่สามารถเชื่อมต่อ server'); }
    setSaving(false);
    setTimeout(() => setMsg(''), 3000);
  };

  const handleDeleteNode = (tempId) => {
    setNodes(prev => prev.filter(n => n.tempId !== tempId && n.parent_id !== tempId));
    setSelectedTempId(null);
  };

  // ── Render folder tree (รองรับ filter + delete mode) ─────────
  const renderTree = (parentFolderId, depth = 0) => {
    const childFolders = (filterMode !== 'map')
      ? folders.filter(f =>
          parentFolderId === null ? !f.parent_folder_id : f.parent_folder_id === parentFolderId
        )
      : [];
    const childMaps = (filterMode !== 'folder')
      ? maps.filter(m =>
          parentFolderId === null ? !m.folder_id : m.folder_id === parentFolderId
        )
      : [];

    return (
      <>
        {childFolders.map(f => {
          const key = `folder-${f.id}`;
          const checked = deleteSelected.has(key);
          return (
            <div key={key}>
              <div
                onClick={() => deleteMode ? toggleSelect(key) : setCurrentFolderId(f.id)}
                onContextMenu={(e) => !deleteMode && onFolderRightClick(e, f)}
                style={{
                  paddingLeft: deleteMode ? 8 : 12 + depth * 14,
                  paddingRight: 8, paddingTop: 8, paddingBottom: 8,
                  cursor: 'pointer', fontSize: 13, borderBottom: '1px solid #f1f5f9',
                  display: 'flex', alignItems: 'center', gap: 6,
                  background: checked ? '#fff1f2' : currentFolderId === f.id ? '#eff6ff' : 'transparent',
                  color: checked ? '#dc2626' : currentFolderId === f.id ? '#1e40af' : '#475569',
                }}
              >
                {deleteMode && (
                  <input type="checkbox" checked={checked} onChange={() => toggleSelect(key)}
                    onClick={e => e.stopPropagation()}
                    style={{ width: 14, height: 14, flexShrink: 0, accentColor: '#dc2626' }} />
                )}
                {!deleteMode && depth > 0 && <span style={{ color: '#cbd5e1', fontSize: 10 }}>└</span>}
                <span>📁</span>
                <span style={{ flex: 1, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{f.name}</span>
              </div>
              {filterMode !== 'map' && renderTree(f.id, depth + 1)}
            </div>
          );
        })}
        {childMaps.map(m => {
          const key = `map-${m.id}`;
          const checked = deleteSelected.has(key);
          return (
            <div key={key}
              onClick={() => deleteMode ? toggleSelect(key) : loadMap(m)}
              onContextMenu={(e) => !deleteMode && onMapRightClick(e, m)}
              style={{
                paddingLeft: deleteMode ? 8 : 12 + depth * 14,
                paddingRight: 8, paddingTop: 8, paddingBottom: 8,
                cursor: 'pointer', fontSize: 13, borderBottom: '1px solid #f1f5f9',
                display: 'flex', alignItems: 'center', gap: 6,
                background: checked ? '#fff1f2' : activeMap?.id === m.id ? '#f0fdf4' : 'transparent',
                color: checked ? '#dc2626' : activeMap?.id === m.id ? '#16a34a' : '#475569',
              }}
            >
              {deleteMode && (
                <input type="checkbox" checked={checked} onChange={() => toggleSelect(key)}
                  onClick={e => e.stopPropagation()}
                  style={{ width: 14, height: 14, flexShrink: 0, accentColor: '#dc2626' }} />
              )}
              {!deleteMode && depth > 0 && <span style={{ color: '#cbd5e1', fontSize: 10 }}>└</span>}
              <span>🗺️</span>
              <span style={{ flex: 1, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{m.name}</span>
            </div>
          );
        })}
      </>
    );
  };

  const selectedNode = nodes.find(n => n.tempId === selectedTempId) || null;

  return (
    <div style={{
      minHeight: '100vh', background: '#f8fafc',
      fontFamily: "'Sarabun','Noto Sans Thai',sans-serif",
      userSelect: isResizing ? 'none' : 'auto',
      cursor: isResizing ? 'col-resize' : 'default',
    }} onClick={() => { closeCtx(); setShowCreateMenu(false); }}>

      {/* Header */}
      <div style={{ background: '#1e40af', color: '#fff', padding: '14px 20px', display: 'flex', alignItems: 'center', gap: 12 }}>
        <button onClick={onBack} style={{ background: 'rgba(255,255,255,0.15)', border: 'none', color: '#fff', borderRadius: 8, padding: '6px 12px', cursor: 'pointer', fontSize: 13, fontFamily: 'inherit' }}>
          ← กลับ
        </button>
        <span style={{ fontSize: 16, fontWeight: 700 }}>🗺️ แก้ไขแผนผัง (Admin)</span>
      </div>

      <div style={{ display: 'flex', height: 'calc(100vh - 54px)' }}>

        {/* Left: Tree */}
        <div style={{ width: leftWidth, minWidth: 160, background: '#fff', borderRight: '1px solid #e2e8f0', display: 'flex', flexDirection: 'column', position: 'relative', flexShrink: 0 }}>
          <div
            onMouseDown={startResize('left')}
            style={{ position: 'absolute', top: 0, right: -3, bottom: 0, width: 6, cursor: 'col-resize', zIndex: 50, background: 'transparent', transition: 'background .15s' }}
            onMouseEnter={e => e.currentTarget.style.background = '#93c5fd55'}
            onMouseLeave={e => e.currentTarget.style.background = 'transparent'}
          />

          {/* Toolbar: filter + create + delete */}
          <div style={{ padding: '8px 10px', borderBottom: '1px solid #f1f5f9', display: 'flex', flexDirection: 'column', gap: 6 }}>

            {/* Filter tabs */}
            <div style={{ display: 'flex', gap: 4 }}>
              {[['all', '🔍 ทั้งหมด'], ['folder', '📁 โฟลเดอร์'], ['map', '🗺️ แผนผัง']].map(([mode, label]) => (
                <button key={mode} onClick={() => setFilterMode(mode)}
                  style={{
                    flex: 1, padding: '5px 4px', borderRadius: 6, fontSize: 11, fontWeight: 600,
                    border: `1.5px solid ${filterMode === mode ? '#1e40af' : '#e2e8f0'}`,
                    background: filterMode === mode ? '#eff6ff' : '#fff',
                    color: filterMode === mode ? '#1e40af' : '#94a3b8',
                    cursor: 'pointer', fontFamily: 'inherit',
                  }}>
                  {label}
                </button>
              ))}
            </div>

            {/* Create + Delete buttons */}
            {!deleteMode ? (
              <div style={{ display: 'flex', gap: 4, position: 'relative' }}>
                <button
                  onClick={(e) => { e.stopPropagation(); setShowCreateMenu(v => !v); }}
                  style={{ ...btnStyle, flex: 1, background: '#1e40af', color: '#fff', border: 'none', fontSize: 12, padding: '6px 8px' }}>
                  ＋ สร้าง
                </button>
                <button
                  onClick={() => { setDeleteMode(true); setDeleteSelected(new Set()); }}
                  style={{ ...btnStyle, fontSize: 12, padding: '6px 10px', color: '#dc2626', borderColor: '#fca5a5' }}>
                  🗑️
                </button>
                {/* Create dropdown */}
                {showCreateMenu && (
                  <div style={{
                    position: 'absolute', top: '110%', left: 0, zIndex: 200,
                    background: '#fff', borderRadius: 10, border: '1px solid #e2e8f0',
                    boxShadow: '0 4px 20px rgba(0,0,0,0.14)', minWidth: 160, overflow: 'hidden',
                  }}>
                    {[
                      { icon: '📁', label: 'สร้างโฟลเดอร์', action: () => openFolderModal('create', null, null) },
                      { icon: '🗺️', label: 'สร้างแผนผัง',  action: () => openMapModal('create', null, null) },
                    ].map(item => (
                      <div key={item.label}
                        onClick={(e) => { e.stopPropagation(); item.action(); setShowCreateMenu(false); }}
                        style={{ padding: '10px 14px', fontSize: 13, cursor: 'pointer', display: 'flex', alignItems: 'center', gap: 8, color: '#1e293b' }}
                        onMouseEnter={e => e.currentTarget.style.background = '#f8fafc'}
                        onMouseLeave={e => e.currentTarget.style.background = 'transparent'}
                      >
                        <span>{item.icon}</span><span>{item.label}</span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            ) : (
              /* Delete mode toolbar */
              <div style={{ display: 'flex', gap: 4 }}>
                <button onClick={handleBulkDelete} disabled={!deleteSelected.size}
                  style={{ ...btnStyle, flex: 1, fontSize: 11, padding: '5px 6px', background: deleteSelected.size ? '#dc2626' : '#f8fafc', color: deleteSelected.size ? '#fff' : '#94a3b8', border: 'none' }}>
                  🗑️ ลบ {deleteSelected.size > 0 ? `(${deleteSelected.size})` : ''}
                </button>
                <button onClick={() => { setDeleteSelected(prev => {
                  const allKeys = new Set([
                    ...folders.map(f => `folder-${f.id}`),
                    ...maps.map(m => `map-${m.id}`),
                  ]);
                  return prev.size === allKeys.size ? new Set() : allKeys;
                }); }}
                  style={{ ...btnStyle, fontSize: 11, padding: '5px 8px' }}>
                  เลือกทั้งหมด
                </button>
                <button onClick={() => { setDeleteMode(false); setDeleteSelected(new Set()); }}
                  style={{ ...btnStyle, fontSize: 11, padding: '5px 8px' }}>
                  ยกเลิก
                </button>
              </div>
            )}
          </div>

          <div
            style={{ flex: 1, overflowY: 'auto' }}
            onContextMenu={(e) => !deleteMode && onAreaRightClick(e, null)}
          >
            {renderTree(null)}
            {!folders.length && !maps.length && (
              <div style={{ padding: 16, fontSize: 12, color: '#94a3b8', textAlign: 'center' }}>
                คลิกขวาเพื่อสร้างโฟลเดอร์<br/>หรือแผนผัง
              </div>
            )}
          </div>
        </div>

        {/* Center: Canvas */}
        <div style={{ flex: 1, overflow: 'auto', display: 'flex', flexDirection: 'column' }}>
          {activeMap && (
            <div style={{ padding: '10px 20px', borderBottom: '1px solid #f1f5f9', background: '#fff', fontSize: 14, fontWeight: 700, color: '#1e293b' }}>
              🗺️ {activeMap.name}
            </div>
          )}
          <div
            style={{ flex: 1, overflow: 'auto', padding: 20 }}
            onContextMenu={(e) => { if (activeMap) return; onAreaRightClick(e, null); }}
          >
            {activeMap?.image_path ? (
              <MapEditorCanvas
                map={activeMap}
                nodes={nodes.filter(n => !n.parent_id)}
                setNodes={setNodes}
                stuffList={stuffList}
                onNodeClick={setSelectedTempId}
              />
            ) : (
              <div style={{ textAlign: 'center', color: '#94a3b8', padding: 60 }}>
                {activeMap ? 'ยังไม่มีรูปแผนผัง กรุณาคลิกขวาที่แผนผังแล้วเลือกแก้ไข' : 'เลือกแผนผังจากแถบซ้าย\nหรือคลิกขวาเพื่อสร้างใหม่'}
              </div>
            )}
          </div>
        </div>

        {/* Right: Node list */}
        <div style={{ width: rightWidth, minWidth: 160, background: '#fff', borderLeft: '1px solid #e2e8f0', display: 'flex', flexDirection: 'column', position: 'relative', flexShrink: 0 }}>
          <div
            onMouseDown={startResize('right')}
            style={{ position: 'absolute', top: 0, left: -3, bottom: 0, width: 6, cursor: 'col-resize', zIndex: 50, background: 'transparent', transition: 'background .15s' }}
            onMouseEnter={e => e.currentTarget.style.background = '#93c5fd55'}
            onMouseLeave={e => e.currentTarget.style.background = 'transparent'}
          />
          <div style={{ padding: '12px 16px', borderBottom: '1px solid #f1f5f9', fontWeight: 700, fontSize: 13, color: '#1e293b' }}>
            Node ในแผนผังนี้ ({nodes.filter(n => !n.parent_id).length})
          </div>
          <div style={{ flex: 1, overflowY: 'auto', padding: 8 }}>
            {nodes.filter(n => !n.parent_id).map(n => (
              <div key={n.tempId} onClick={() => setSelectedTempId(n.tempId)}
                style={{
                  padding: '8px 10px', borderRadius: 8, cursor: 'pointer',
                  background: '#f8fafc', color: '#475569',
                  fontSize: 13, marginBottom: 6,
                  display: 'flex', alignItems: 'center', gap: 8,
                  border: '1px solid #f1f5f9',
                }}>
                <span>{n.is_group ? '📦' : '🔵'}</span>
                <span style={{ flex: 1 }}>{n.label || <span style={{ color: '#cbd5e1' }}>(ยังไม่ตั้งชื่อ)</span>}</span>
                <span style={{ fontSize: 11, color: '#cbd5e1' }}>✏️</span>
              </div>
            ))}
            {!nodes.filter(n => !n.parent_id).length && activeMap && (
              <div style={{ fontSize: 12, color: '#94a3b8', padding: '10px 6px', textAlign: 'center' }}>
                ดับเบิลคลิกบนแผนผัง<br/>เพื่อเพิ่ม node
              </div>
            )}
          </div>
          <div style={{ padding: 12, borderTop: '1px solid #f1f5f9' }}>
            {msg && <div style={{ fontSize: 12, textAlign: 'center', marginBottom: 8, color: msg.startsWith('✅') ? '#16a34a' : '#dc2626' }}>{msg}</div>}
            <button onClick={handleSaveNodes} disabled={saving || !activeMap}
              style={{ ...btnStyle, width: '100%', background: saving ? '#93c5fd' : '#1e40af', color: '#fff', border: 'none' }}>
              {saving ? 'กำลังบันทึก...' : '💾 บันทึก Node'}
            </button>
          </div>
        </div>
      </div>

      {/* Context Menu */}
      {ctxMenu && (
        <ContextMenu x={ctxMenu.x} y={ctxMenu.y} items={ctxMenu.items} onClose={closeCtx} />
      )}

      {/* Popup: แก้ไข Node */}
      {selectedTempId && selectedNode && (
        <div style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.5)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 998 }}
          onClick={() => setSelectedTempId(null)}>
          <div onClick={e => e.stopPropagation()}
            style={{ background: '#fff', borderRadius: 16, width: 380, maxHeight: '85vh', overflowY: 'auto', boxShadow: '0 8px 40px rgba(0,0,0,0.25)' }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '14px 18px', borderBottom: '1px solid #f1f5f9', position: 'sticky', top: 0, background: '#fff', borderRadius: '16px 16px 0 0' }}>
              <span style={{ fontWeight: 700, fontSize: 15, color: '#1e293b' }}>แก้ไข Node</span>
              <button onClick={() => setSelectedTempId(null)} style={{ background: 'none', border: 'none', fontSize: 18, cursor: 'pointer', color: '#94a3b8' }}>✕</button>
            </div>
            <NodePanel
              key={selectedNode.tempId}
              node={selectedNode}
              nodes={nodes}
              setNodes={setNodes}
              stuffList={stuffList}
              onDelete={handleDeleteNode}
              onClose={() => setSelectedTempId(null)}
            />
          </div>
        </div>
      )}

      {/* Modal: Folder */}
      {folderModal && (
        <div style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.5)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 999 }}>
          <div style={{ background: '#fff', borderRadius: 16, padding: 24, width: 320, fontFamily: 'inherit' }}>
            <div style={{ fontWeight: 700, fontSize: 15, marginBottom: 16 }}>
              {folderModal.mode === 'edit' ? '✏️ เปลี่ยนชื่อโฟลเดอร์' : '📁 สร้างโฟลเดอร์ใหม่'}
            </div>
            {folderModal.parentId && folderModal.mode === 'create' && (
              <div style={{ background: '#eff6ff', borderRadius: 8, padding: '6px 10px', fontSize: 12, color: '#1e40af', marginBottom: 12 }}>
                📁 ใน: {folders.find(f => f.id === folderModal.parentId)?.name || 'root'}
              </div>
            )}
            <label style={labelStyle}>ชื่อโฟลเดอร์ <span style={{ color: '#dc2626' }}>*</span></label>
            <input
              autoFocus
              value={folderName}
              onChange={e => { setFolderName(e.target.value); setFolderError(''); }}
              onKeyDown={e => e.key === 'Enter' && handleSaveFolder()}
              placeholder="เช่น กระท่อมพักผ่อน, อาคาร A"
              style={{ ...inputStyle, borderColor: folderError ? '#fca5a5' : '#e2e8f0' }}
            />
            {folderError && <div style={{ color: '#dc2626', fontSize: 12, marginTop: 4 }}>{folderError}</div>}
            <div style={{ display: 'flex', gap: 8, marginTop: 16 }}>
              <button onClick={() => setFolderModal(null)} style={{ flex: 1, ...btnStyle }}>ยกเลิก</button>
              <button onClick={handleSaveFolder} style={{ flex: 2, ...btnStyle, background: '#1e40af', color: '#fff', border: 'none' }}>บันทึก</button>
            </div>
          </div>
        </div>
      )}

      {/* Modal: Map */}
      {mapModal && (
        <div style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.5)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 999 }}>
          <div style={{ background: '#fff', borderRadius: 16, padding: 24, width: 360, fontFamily: 'inherit' }}>
            <div style={{ fontWeight: 700, fontSize: 15, marginBottom: 16 }}>
              {mapModal.mode === 'edit' ? '✏️ แก้ไขแผนผัง' : '🗺️ สร้างแผนผังใหม่'}
            </div>
            <label style={labelStyle}>ชื่อแผนผัง <span style={{ color: '#dc2626' }}>*</span></label>
            <input
              autoFocus
              value={mapName}
              onChange={e => { setMapName(e.target.value); setMapError(''); }}
              placeholder="เช่น ชั้น 1, กระท่อม 2"
              style={{ ...inputStyle, borderColor: mapError ? '#fca5a5' : '#e2e8f0' }}
            />
            {mapError && <div style={{ color: '#dc2626', fontSize: 12, marginTop: 4 }}>{mapError}</div>}

            <label style={{ ...labelStyle, marginTop: 10 }}>อยู่ในโฟลเดอร์</label>
            <select value={mapFolderId} onChange={e => setMapFolderId(e.target.value)} style={inputStyle}>
              <option value="">— root (ไม่อยู่ในโฟลเดอร์) —</option>
              {renderFolderOptions(folders, null, 0)}
            </select>

            <label style={{ ...labelStyle, marginTop: 10 }}>รูปแผนผัง {mapModal.mode === 'edit' && '(เว้นว่างถ้าไม่เปลี่ยน)'}</label>
            <input type="file" accept="image/*" onChange={e => setMapFile(e.target.files[0])} style={{ fontSize: 13 }} />

            <div style={{ display: 'flex', gap: 8, marginTop: 16 }}>
              <button onClick={() => setMapModal(null)} style={{ flex: 1, ...btnStyle }}>ยกเลิก</button>
              <button onClick={handleSaveMap} disabled={mapLoading}
                style={{ flex: 2, ...btnStyle, background: mapLoading ? '#93c5fd' : '#1e40af', color: '#fff', border: 'none' }}>
                {mapLoading ? 'กำลังบันทึก...' : 'บันทึก'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );

  // helper: render <option> แบบ nested สำหรับ folder dropdown
  function renderFolderOptions(allFolders, parentId, depth) {
    const children = allFolders.filter(f =>
      parentId === null ? !f.parent_folder_id : f.parent_folder_id === parentId
    );
    return children.flatMap(f => [
      <option key={f.id} value={f.id}>{'　'.repeat(depth)}{f.name}</option>,
      ...renderFolderOptions(allFolders, f.id, depth + 1),
    ]);
  }
}

const labelStyle = { fontSize: 12, fontWeight: 600, color: '#475569', display: 'block', marginBottom: 4 };
const inputStyle = { width: '100%', padding: '8px 10px', borderRadius: 8, border: '1.5px solid #e2e8f0', fontSize: 13, fontFamily: 'inherit', boxSizing: 'border-box', outline: 'none', marginBottom: 2 };
const btnStyle   = { padding: '8px 14px', borderRadius: 8, border: '1.5px solid #e2e8f0', background: '#f8fafc', cursor: 'pointer', fontSize: 13, fontWeight: 600, fontFamily: 'inherit' };
