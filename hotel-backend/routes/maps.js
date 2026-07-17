// routes/maps.js
const router = require('express').Router();
const db     = require('../db');
const multer = require('multer');
const path   = require('path');
const { verifyToken, requireRole } = require('../middleware/auth');

const storage = multer.diskStorage({
  destination: 'uploads/maps/',
  filename: (req, file, cb) => {
    const ext = path.extname(file.originalname);
    cb(null, `map_${Date.now()}${ext}`);
  },
});
const upload = multer({ storage, limits: { fileSize: 10 * 1024 * 1024 } });

router.use(verifyToken);

// ══════════════════════════════════════════════════════════════
// FOLDER ROUTES
// ══════════════════════════════════════════════════════════════

// GET /api/maps/folders — ดึง folder ทั้งหมด (tree)
router.get('/folders', async (req, res) => {
  const [folders] = await db.query(
    'SELECT * FROM map_folders ORDER BY order_num ASC, id ASC'
  );
  res.json(folders);
});

// POST /api/maps/folders — สร้าง folder ใหม่
router.post('/folders', requireRole('แอดมิน'), async (req, res) => {
  const { name, parent_folder_id } = req.body;
  if (!name?.trim()) return res.status(400).json({ error: 'กรุณาใส่ชื่อโฟลเดอร์' });

  const safe_parent = parent_folder_id ? parseInt(parent_folder_id) : null;
  if (safe_parent) {
    const [[exist]] = await db.query('SELECT id FROM map_folders WHERE id = ?', [safe_parent]);
    if (!exist) return res.status(400).json({ error: 'ไม่พบโฟลเดอร์หลักที่เลือก' });
  }

  const [result] = await db.query(
    'INSERT INTO map_folders (name, parent_folder_id) VALUES (?, ?)',
    [name.trim(), safe_parent]
  );
  res.status(201).json({ ok: true, id: result.insertId });
});

// PUT /api/maps/folders/:id — แก้ไข folder
router.put('/folders/:id', requireRole('แอดมิน'), async (req, res) => {
  const folderId = parseInt(req.params.id);
  const { name, parent_folder_id } = req.body;
  if (!name?.trim()) return res.status(400).json({ error: 'กรุณาใส่ชื่อโฟลเดอร์' });

  const safe_parent = parent_folder_id ? parseInt(parent_folder_id) : null;

  // กัน cycle: ห้ามตั้งตัวเองหรือลูกหลานเป็น parent
  if (safe_parent === folderId) {
    return res.status(400).json({ error: 'ไม่สามารถย้ายโฟลเดอร์เข้าตัวเองได้' });
  }
  if (safe_parent) {
    let checkId = safe_parent; let guard = 0;
    while (checkId && guard < 50) {
      if (checkId === folderId) return res.status(400).json({ error: 'ไม่สามารถย้ายโฟลเดอร์เข้าโฟลเดอร์ย่อยของตัวเองได้' });
      const [[row]] = await db.query('SELECT parent_folder_id FROM map_folders WHERE id = ?', [checkId]);
      checkId = row?.parent_folder_id || null; guard++;
    }
  }

  await db.query(
    'UPDATE map_folders SET name=?, parent_folder_id=? WHERE id=?',
    [name.trim(), safe_parent, folderId]
  );
  res.json({ ok: true });
});

// DELETE /api/maps/folders/:id — ลบ folder (ต้องว่างก่อน)
router.delete('/folders/:id', requireRole('แอดมิน'), async (req, res) => {
  const folderId = req.params.id;
  const [[childFolder]] = await db.query(
    'SELECT id FROM map_folders WHERE parent_folder_id = ? LIMIT 1', [folderId]
  );
  if (childFolder) return res.status(400).json({ error: 'กรุณาลบโฟลเดอร์ย่อยข้างในก่อน' });

  const [[childMap]] = await db.query(
    'SELECT id FROM floor_maps WHERE folder_id = ? LIMIT 1', [folderId]
  );
  if (childMap) return res.status(400).json({ error: 'กรุณาย้ายหรือลบแผนผังข้างในก่อน' });

  await db.query('DELETE FROM map_folders WHERE id = ?', [folderId]);
  res.json({ ok: true });
});

// ══════════════════════════════════════════════════════════════
// MAP ROUTES
// ══════════════════════════════════════════════════════════════

// GET /api/maps — ดึงแผนผังทั้งหมด พร้อม node และ stuff state
router.get('/', async (req, res) => {
  const [maps] = await db.query(
    'SELECT * FROM floor_maps ORDER BY order_num ASC, id ASC'
  );
  const [nodes] = await db.query(
    `SELECT n.*,
            s.Desc AS stuff_desc, s.State AS stuff_state,
            s.Place AS stuff_place, s.Itemtype,
            s.qty_new, s.qty_used, s.qty_damaged,
            s.urgency, s.deadline
     FROM map_nodes n
     LEFT JOIN stuff_to_maintenance s ON n.stuff_id = s.ID
     ORDER BY n.map_id, n.parent_id, n.id`
  );

  const result = maps.map(m => {
    const mapNodes = nodes.filter(n => n.map_id === m.id);
    const parents  = mapNodes.filter(n => n.parent_id === null);
    const children = mapNodes.filter(n => n.parent_id !== null);
    const nodesWithChildren = parents.map(p => {
      if (p.is_group) {
        const kids = children.filter(c => c.parent_id === p.id);
        return { ...p, children: kids, group_state: getWorstState(kids.map(k => k.stuff_state)) };
      }
      return { ...p, children: [] };
    });
    return { ...m, nodes: nodesWithChildren };
  });

  res.json(result);
});

// GET /api/maps/:id
router.get('/:id', async (req, res) => {
  const [[map]] = await db.query('SELECT * FROM floor_maps WHERE id = ?', [req.params.id]);
  if (!map) return res.status(404).json({ error: 'ไม่พบแผนผัง' });

  const [nodes] = await db.query(
    `SELECT n.*,
            s.Desc AS stuff_desc, s.State AS stuff_state,
            s.Place AS stuff_place, s.Itemtype,
            s.qty_new, s.qty_used, s.qty_damaged,
            s.urgency, s.deadline
     FROM map_nodes n
     LEFT JOIN stuff_to_maintenance s ON n.stuff_id = s.ID
     WHERE n.map_id = ?
     ORDER BY n.parent_id, n.id`,
    [req.params.id]
  );
  const parents  = nodes.filter(n => n.parent_id === null);
  const children = nodes.filter(n => n.parent_id !== null);
  const nodesWithChildren = parents.map(p => {
    if (p.is_group) {
      const kids = children.filter(c => c.parent_id === p.id);
      return { ...p, children: kids, group_state: getWorstState(kids.map(k => k.stuff_state)) };
    }
    return { ...p, children: [] };
  });
  res.json({ ...map, nodes: nodesWithChildren });
});

// POST /api/maps
router.post('/', requireRole('แอดมิน'), upload.single('image'), async (req, res) => {
  const { name, order_num, folder_id } = req.body;
  if (!name?.trim()) return res.status(400).json({ error: 'กรุณาใส่ชื่อแผนผัง' });

  const image_path = req.file ? `/uploads/maps/${req.file.filename}` : '';
  const safe_order  = Math.max(0, parseInt(order_num) || 0);
  const safe_folder = folder_id ? parseInt(folder_id) : null;

  const [result] = await db.query(
    'INSERT INTO floor_maps (name, image_path, order_num, folder_id) VALUES (?, ?, ?, ?)',
    [name.trim(), image_path, safe_order, safe_folder]
  );
  res.status(201).json({ ok: true, id: result.insertId });
});

// PUT /api/maps/:id
router.put('/:id', requireRole('แอดมิน'), upload.single('image'), async (req, res) => {
  const { name, order_num, folder_id } = req.body;
  const image_path = req.file ? `/uploads/maps/${req.file.filename}` : req.body.image_path;
  const safe_order  = Math.max(0, parseInt(order_num) || 0);
  const safe_folder = folder_id ? parseInt(folder_id) : null;

  await db.query(
    'UPDATE floor_maps SET name=?, image_path=?, order_num=?, folder_id=? WHERE id=?',
    [name?.trim() || '', image_path, safe_order, safe_folder, req.params.id]
  );
  res.json({ ok: true });
});

// DELETE /api/maps/:id
router.delete('/:id', requireRole('แอดมิน'), async (req, res) => {
  await db.query('DELETE FROM map_nodes WHERE map_id = ?', [req.params.id]);
  await db.query('DELETE FROM floor_maps WHERE id = ?', [req.params.id]);
  res.json({ ok: true });
});

// POST /api/maps/:id/nodes
router.post('/:id/nodes', requireRole('แอดมิน'), async (req, res) => {
  const mapId = req.params.id;
  const { nodes } = req.body;
  await db.query('DELETE FROM map_nodes WHERE map_id = ?', [mapId]);
  if (!nodes?.length) return res.json({ ok: true });

  const parents  = nodes.filter(n => !n.parent_id);
  const children = nodes.filter(n => n.parent_id);
  const idMap = {};

  for (const p of parents) {
    const [result] = await db.query(
      'INSERT INTO map_nodes (map_id, stuff_id, parent_id, label, x, y, x2, y2, is_group, node_type, category) VALUES (?, ?, NULL, ?, ?, ?, ?, ?, ?, ?, ?)',
      [mapId, p.stuff_id || null, p.label || '', p.x, p.y, p.x2 || null, p.y2 || null, p.is_group ? 1 : 0, p.node_type || 'point', p.category || null]
    );
    idMap[p.tempId] = result.insertId;
  }
  for (const c of children) {
    const realParentId = idMap[c.parent_id];
    if (!realParentId) continue;
    await db.query(
      'INSERT INTO map_nodes (map_id, stuff_id, parent_id, label, x, y, is_group, node_type, category) VALUES (?, ?, ?, ?, ?, ?, 0, ?, ?)',
      [mapId, c.stuff_id || null, realParentId, c.label || '', c.x, c.y, c.node_type || 'point', c.category || null]
    );
  }
  res.json({ ok: true });
});

function getWorstState(states) {
  if (states.includes('broken'))           return 'broken';
  if (states.includes('wait_for_repair'))  return 'wait_for_repair';
  if (states.includes('need_replacement')) return 'need_replacement';
  return 'ok';
}

module.exports = router;
