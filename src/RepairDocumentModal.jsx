// src/RepairDocumentModal.jsx
import { useRef } from "react";

const TYPE_LABEL = {
  "electrical wiring": "ไฟฟ้า",
  "waterworks":        "ประปา",
  "appliances":        "เครื่องใช้ไฟฟ้า",
  "air_wiring":        "แอร์",
  "":                  "—",
};

function idToDate(id) {
  if (!id || id.length < 6) return id;
  const y = "25" + id.slice(0, 2);
  const m = id.slice(2, 4);
  const d = id.slice(4, 6);
  return `${d}/${m}/${y}`;
}

function CB({ checked }) {
  return (
    <span style={{
      display: 'inline-block', width: 12, height: 12,
      border: '1px solid #333', borderRadius: 2,
      background: checked ? '#1e293b' : '#fff',
      verticalAlign: 'middle', marginRight: 3, flexShrink: 0,
      textAlign: 'center', lineHeight: '12px', fontSize: 9, color: '#fff',
    }}>
      {checked ? '✓' : ''}
    </span>
  );
}

export default function RepairDocumentModal({ records, onClose }) {
  const today = new Date().toLocaleDateString('th-TH', {
    year: 'numeric', month: 'long', day: 'numeric'
  });

  const handlePrint = () => {
    window.print();
  };

  return (
    <>
      {/* ── Print CSS ── */}
      <style>{`
        @media print {
          /* ซ่อนทุกอย่างยกเว้น doc-print */
          body > * { display: none !important; }
          #doc-print { display: block !important; }

          /* ตั้งค่าหน้ากระดาษ A4 */
          @page {
            size: A4 portrait;
            margin: 10mm 12mm;
          }
          #doc-print {
            position: fixed;
            top: 0; left: 0;
            width: 100%;
            font-size: 10pt;
            color: #000;
          }
          /* ไม่ให้ตารางขาดหน้า */
          tr { page-break-inside: avoid; }
        }
        @media screen {
          #doc-print { display: none; }
        }
      `}</style>

      {/* ── Modal (screen only) ── */}
      <div style={{
        position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.6)',
        display: 'flex', flexDirection: 'column', alignItems: 'center',
        zIndex: 9000, overflowY: 'auto', padding: '20px 0 40px',
        fontFamily: "'Sarabun','Noto Sans Thai',sans-serif",
      }}>

        {/* Toolbar */}
        <div style={{
          position: 'sticky', top: 0, zIndex: 10,
          display: 'flex', gap: 10, padding: '10px 20px',
          background: 'rgba(30,64,175,0.97)', borderRadius: 12,
          marginBottom: 16, boxShadow: '0 4px 20px rgba(0,0,0,0.3)',
          alignItems: 'center', flexWrap: 'wrap',
        }}>
          <span style={{ color: '#fff', fontWeight: 700, fontSize: 14, marginRight: 8 }}>
            📄 ใบขอใช้บริการซ่อม
          </span>
          <button onClick={handlePrint} style={{
            padding: '7px 18px', borderRadius: 8, border: 'none',
            background: '#22c55e', color: '#fff',
            fontWeight: 700, fontSize: 13, cursor: 'pointer', fontFamily: 'inherit',
          }}>
            🖨️ พิมพ์ / บันทึก PDF
          </button>
          <button onClick={onClose} style={{
            padding: '7px 16px', borderRadius: 8, border: 'none',
            background: 'rgba(255,255,255,0.2)', color: '#fff',
            fontSize: 13, cursor: 'pointer', fontFamily: 'inherit',
          }}>
            ✕ ปิด
          </button>
          <span style={{ color: '#bfdbfe', fontSize: 12 }}>
            💡 เลือก "Save as PDF" ใน dialog printer
          </span>
        </div>

        {/* Preview (screen) */}
        <DocContent records={records} today={today} isPreview />
      </div>

      {/* ── Print version (hidden on screen, visible when print) ── */}
      <div id="doc-print">
        <DocContent records={records} today={today} />
      </div>
    </>
  );
}

// ── Document Content (ใช้ทั้ง preview และ print) ──────────────
function DocContent({ records, today, isPreview }) {
  const wrapStyle = isPreview ? {
    width: 794, background: '#fff', padding: '24px 28px',
    boxShadow: '0 4px 32px rgba(0,0,0,0.2)', fontSize: 11,
    fontFamily: "'Sarabun','Noto Sans Thai',sans-serif",
    color: '#1e293b', lineHeight: 1.4,
  } : {
    fontSize: 10, fontFamily: "'Sarabun','Noto Sans Thai',sans-serif",
    color: '#000', lineHeight: 1.4, padding: 0,
  };

  return (
    <div style={wrapStyle}>

      {/* Header 3 คอลัมน์ */}
      <table style={{ width: '100%', borderCollapse: 'collapse', marginBottom: 0 }}>
        <tbody>
          <tr>
            <td style={{ ...cell, width: '25%', verticalAlign: 'top' }}>
              <div style={{ fontWeight: 700, fontSize: isPreview ? 11 : 9 }}>ฝ่ายบริหารการขนส่ง (อหข.)</div>
              <div style={{ fontSize: isPreview ? 10 : 8 }}>การไฟฟ้าฝ่ายผลิตแห่งประเทศไทย</div>
            </td>
            <td style={{ ...cell, width: '40%', textAlign: 'center', verticalAlign: 'middle' }}>
              <div style={{ fontWeight: 700, fontSize: isPreview ? 13 : 11 }}>ใบขอใช้บริการ</div>
              <div style={{ fontSize: isPreview ? 10 : 8 }}>งานซ่อมบำรุงรักษาเครื่องจักรกล/ยานพาหนะ</div>
              <div style={{ fontSize: isPreview ? 10 : 8 }}>และงานโรงงาน</div>
            </td>
            <td style={{ ...cell, width: '35%', verticalAlign: 'top', fontSize: isPreview ? 10 : 8 }}>
              <div style={{ fontWeight: 700, marginBottom: 2 }}>สำหรับเจ้าหน้าที่</div>
              <div>Order No. : <UL w={80} /></div>
              <div>Noti No. : <UL w={86} /></div>
              <div>วัน/เดือน/ปี : <UL w={60} /></div>
            </td>
          </tr>
        </tbody>
      </table>

      {/* เรียน */}
      <table style={{ width: '100%', borderCollapse: 'collapse' }}>
        <tbody>
          <tr>
            <td style={{ ...cell, borderTop: 'none' }}>
              <span>เรียน &nbsp;</span>
              <CB checked={true} /> หจร.ห. &nbsp;&nbsp;
              <CB checked={false} /> หจร.น.
            </td>
            <td style={{ ...cell, borderTop: 'none', textAlign: 'right' }}>
              วันที่สั่งซ่อม <UL w={90} />
            </td>
          </tr>
        </tbody>
      </table>

      {/* ผู้ขอใช้บริการ */}
      <table style={{ width: '100%', borderCollapse: 'collapse' }}>
        <tbody>
          <tr>
            <td style={{ ...cell, borderTop: 'none' }}>
              <b>ผู้ขอใช้บริการ</b> &nbsp; Cost Center <Boxes count={8} /> &nbsp;
              ชื่อหน่วยงาน <UL w={120} /> &nbsp; โทร. <UL w={70} />
            </td>
          </tr>
        </tbody>
      </table>

      {/* Work Order */}
      <table style={{ width: '100%', borderCollapse: 'collapse' }}>
        <tbody>
          <tr>
            <td style={{ ...cell, borderTop: 'none' }}>
              <b>Work Order</b> (โปรดระบุอย่างน้อย 1 รายการ)<br/>
              {[
                { label: 'WBS',            count: 18 },
                { label: 'Subnetwork',     count: 13 },
                { label: 'PM Order',       count: 13 },
                { label: 'Internal Order', count: 13 },
              ].map(row => (
                <div key={row.label} style={{ display: 'flex', alignItems: 'center', gap: 6, marginTop: 3 }}>
                  <span style={{ display: 'inline-block', width: 10, height: 10, borderRadius: '50%', border: '1px solid #555', flexShrink: 0 }} />
                  <span style={{ width: 90, flexShrink: 0 }}>{row.label}</span>
                  <Boxes count={row.count} small />
                </div>
              ))}
            </td>
          </tr>
        </tbody>
      </table>

      {/* ประเภทงาน */}
      <table style={{ width: '100%', borderCollapse: 'collapse' }}>
        <tbody>
          <tr>
            <td style={{ ...cell, borderTop: 'none', fontSize: isPreview ? 10 : 8 }}>
              มีความประสงค์ขอใช้บริการ งานซ่อมบำรุงรักษาเครื่องจักรกล/ยานพาหนะ และงานโรงงาน จากฝ่ายบริหารการขนส่ง ดังนี้<br/>
              <div style={{ display: 'flex', gap: 16, marginTop: 4, flexWrap: 'wrap' }}>
                <span><CB checked={false} /> งานซ่อมเครื่องจักรกล/ยานพาหนะ</span>
                <span><CB checked={false} /> งานโรงงาน (สร้าง/ซ่อม/ดัดแปลง)</span>
                <span><CB checked={false} /> งานขอช่างสนับสนุนงานขนส่ง</span>
                <span><CB checked={false} /> งานอื่นๆ</span>
              </div>
              <div style={{ display: 'flex', gap: 10, marginTop: 4, alignItems: 'center', flexWrap: 'wrap' }}>
                <span>เลข กฟภ. <Boxes count={3} small />-<Boxes count={5} small /></span>
                <span>เลขทะเบียน <UL w={80} /></span>
                <span>ยี่ห้อ/รุ่น <UL w={80} /></span>
                <span>เลข กม./ชม. <UL w={60} /></span>
              </div>
            </td>
          </tr>
        </tbody>
      </table>

      {/* ตารางรายการ */}
      <table style={{ width: '100%', borderCollapse: 'collapse' }}>
        <thead>
          <tr>
            <th style={{ ...cell, width: 36, textAlign: 'center', background: '#f1f5f9' }}>ลำดับ</th>
            <th style={{ ...cell, textAlign: 'left', background: '#f1f5f9' }}>รายการขอใช้บริการ</th>
            <th style={{ ...cell, width: 60, textAlign: 'center', background: '#f1f5f9' }}>จำนวน<br/>(EA/SET)</th>
            <th style={{ ...cell, width: 130, textAlign: 'center', background: '#f1f5f9' }}>หมายเหตุ</th>
          </tr>
        </thead>
        <tbody>
          {records.map((r, i) => (
            <tr key={r.ID}>
              <td style={{ ...cell, textAlign: 'center', color: '#64748b' }}>{i + 1}</td>
              <td style={cell}>
                <div style={{ fontWeight: 600 }}>{r.Desc}</div>
                <div style={{ fontSize: isPreview ? 10 : 8, color: '#64748b' }}>
                  {r.Place && `📍 ${r.Place}`}
                  {r.Type && ` · ${TYPE_LABEL[r.Type] || r.Type}`}
                  {r.Report && ` · ${r.Report}`}
                </div>
              </td>
              <td style={{ ...cell, textAlign: 'center' }}>1</td>
              <td style={{ ...cell, fontSize: isPreview ? 10 : 8, color: '#475569' }}>
                {idToDate(r.ID)}<br/>{r.ETC}
              </td>
            </tr>
          ))}
          {/* แถวว่าง */}
          {Array.from({ length: Math.max(0, 8 - records.length) }).map((_, i) => (
            <tr key={`e-${i}`} style={{ height: 22 }}>
              <td style={{ ...cell, color: '#94a3b8', textAlign: 'center' }}>{records.length + i + 1}</td>
              <td style={cell} />
              <td style={cell} />
              <td style={cell} />
            </tr>
          ))}
        </tbody>
      </table>

      {/* ลายเซ็น */}
      <table style={{ width: '100%', borderCollapse: 'collapse' }}>
        <tbody>
          <tr>
            <td style={{ ...cell, borderTop: 'none', width: '33%', verticalAlign: 'top' }}>
              <div style={{ fontWeight: 700, marginBottom: 6 }}>ผู้ประสานงาน</div>
              <div style={{ marginBottom: 4 }}>ลงชื่อ <UL w={90} /></div>
              <div style={{ marginBottom: 4 }}>(<UL w={100} />)</div>
              <div style={{ marginBottom: 4 }}>เลขประจำตัว <UL w={80} /></div>
              <div>โทร. <UL w={90} /></div>
            </td>
            <td style={{ ...cell, borderTop: 'none', width: '34%', verticalAlign: 'top' }}>
              <div style={{ fontWeight: 700, marginBottom: 2 }}>ผู้ขอใช้บริการ</div>
              <div style={{ fontSize: isPreview ? 10 : 8, color: '#64748b', marginBottom: 6 }}>(ระดับ 8, หัวหน้าแผนกหรือเทียบเท่าขึ้นไป)</div>
              <div style={{ marginBottom: 4 }}>ลงชื่อ <UL w={90} /></div>
              <div style={{ marginBottom: 4 }}>(<UL w={100} />)</div>
              <div style={{ marginBottom: 4 }}>เลขประจำตัว <UL w={80} /></div>
              <div>ตำแหน่ง <UL w={90} /></div>
            </td>
            <td style={{ ...cell, borderTop: 'none', width: '33%', verticalAlign: 'top' }}>
              <div style={{ fontWeight: 700, marginBottom: 6 }}>หัวหน้าแผนกจัดการระบบงานซ่อม</div>
              <div style={{ marginBottom: 4 }}>
                เรียน <CB checked={true} /> หจร.ห. <CB checked={false} /> หจร.น. <CB checked={false} /> หร ห
              </div>
              <div style={{ fontSize: isPreview ? 10 : 8, marginBottom: 6 }}>เพื่อโปรดดำเนินการต่อไป</div>
              <div style={{ marginBottom: 4 }}>ลงชื่อ <UL w={80} /></div>
              <div>(<UL w={100} />)</div>
            </td>
          </tr>
        </tbody>
      </table>

      {/* Footer */}
      <div style={{ marginTop: 6, fontSize: isPreview ? 10 : 8, color: '#475569', borderTop: '1px dashed #e2e8f0', paddingTop: 4 }}>
        <b>ส่งใบขอใช้บริการที่ :</b> แผนกจัดการระบบงานซ่อม กองซ่อมบำรุงรักษาเครื่องจักรกลและยานพาหนะ ฝ่ายบริหารการขนส่ง
      </div>
      <div style={{ marginTop: 4, fontSize: 8, color: '#94a3b8', textAlign: 'right' }}>
        สร้างโดยระบบ Hotel Maintenance · {today} · {records.length} รายการ
      </div>
    </div>
  );
}

// ── Helpers ───────────────────────────────────────────────────
function UL({ w = 80 }) {
  return (
    <span style={{
      display: 'inline-block', width: w,
      borderBottom: '1px solid #333',
      verticalAlign: 'bottom', marginLeft: 2,
    }}>&nbsp;</span>
  );
}

function Boxes({ count = 8, small }) {
  return (
    <span style={{ display: 'inline-flex', gap: 1, verticalAlign: 'middle' }}>
      {Array.from({ length: count }).map((_, i) => (
        <span key={i} style={{
          display: 'inline-block',
          width: small ? 13 : 15, height: small ? 13 : 15,
          border: '1px solid #555', fontSize: 9,
        }} />
      ))}
    </span>
  );
}

const cell = {
  padding: '5px 8px',
  border: '1px solid #555',
  fontSize: 'inherit',
  verticalAlign: 'middle',
};
