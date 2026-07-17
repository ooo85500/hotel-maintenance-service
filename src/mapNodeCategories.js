// src/mapNodeCategories.js
export const POINT_CATEGORIES = [
  // ── ไฟฟ้า ──────────────────────────────────────────────────
  { value: 'switch',         label: 'สวิตช์ตัดไฟ',    icon: '⚡', group: 'ไฟฟ้า',  color: '#f97316' }, // ส้ม
  { value: 'plug',           label: 'ปลั๊กไฟ',          icon: '🔌', group: 'ไฟฟ้า',  color: '#60a5fa' }, // ฟ้าอ่อน
  { value: 'electric_panel', label: 'ตู้ควบคุมไฟฟ้า',  icon: '🗄️', group: 'ไฟฟ้า',  color: '#dc2626' }, // แดง
  { value: 'light',          label: 'จุดไฟ/โคมไฟ',      icon: '💡', group: 'ไฟฟ้า',  color: '#fbbf24' }, // เหลืองอ่อน
  // ── ประปา ───────────────────────────────────────────────────
  { value: 'pump',           label: 'เครื่องปั๊มน้ำ',   icon: '⚙️', group: 'ประปา',  color: '#0ea5e9' }, // ฟ้า
  { value: 'water_tank',     label: 'จุดกักเก็บน้ำ',    icon: '🪣', group: 'ประปา',  color: '#06b6d4' }, // ฟ้าเขียว
  { value: 'water_filter',   label: 'จุดกรองน้ำ',       icon: '🔵', group: 'ประปา',  color: '#6366f1' }, // ม่วงอมน้ำเงิน
  { value: 'valve',          label: 'วาล์วน้ำ',          icon: '🔧', group: 'ประปา',  color: '#14b8a6' }, // เขียวน้ำ
  { value: 'meter',          label: 'มิเตอร์น้ำ',        icon: '📊', group: 'ประปา',  color: '#8b5cf6' }, // ม่วง
  // ── ทั่วไป ──────────────────────────────────────────────────
  { value: 'equipment',      label: 'อุปกรณ์ทั่วไป',    icon: '🔧', group: 'ทั่วไป', color: '#6b7280' }, // เทา
];

export const LINE_CATEGORIES = [
  { value: 'electric_wire', label: 'สายไฟ',         color: '#f59e0b', dash: false }, // เหลืองทอง
  { value: 'pipe_water',    label: 'ท่อน้ำประปา',    color: '#3b82f6', dash: false }, // น้ำเงิน
  { value: 'pipe_drain',    label: 'ท่อระบายน้ำ',    color: '#6b7280', dash: true  }, // เทา (ประ)
];

export function getCategoryConfig(category, nodeType = 'point') {
  if (nodeType === 'line') return LINE_CATEGORIES.find(c => c.value === category) || LINE_CATEGORIES[0];
  return POINT_CATEGORIES.find(c => c.value === category) || null;
}

export const STUFF_STATE_COLOR = {
  ok:               { fill: '#22c55e', stroke: '#16a34a', label: 'ปกติ' },
  broken:           { fill: '#ef4444', stroke: '#dc2626', label: 'พัง' },
  wait_for_repair:  { fill: '#f59e0b', stroke: '#d97706', label: 'กำลังซ่อม' },
  need_replacement: { fill: '#8b5cf6', stroke: '#7c3aed', label: 'ต้องซื้อใหม่' },
};
