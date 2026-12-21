import React from 'react';
import { normalizeClassName } from '../utils/classHelper';

export const DEFAULT_FEE_PARTICULARS = [
  'Registration Charge',
  'Admission Charge',
  'Annual Dev. Fee',
  'Previous Dues',
  'Tuition Fee Monthly',
  'Conveyance Charge Monthly',
  'Exam Fee',
  'I.Card Charge',
  'Electric Charge',
  'Computer Fee',
  'Late Fine Charge',
  'Transport Charge',
  'Any Other'
];

const formatTodayShort = () => {
  const now = new Date();
  const dd = String(now.getDate()).padStart(2, '0');
  const mm = String(now.getMonth() + 1).padStart(2, '0');
  const yy = String(now.getFullYear()).slice(-2);
  return `${dd}/${mm}/${yy}`;
};

const getCurrentMonthName = () => {
  return new Date().toLocaleString('en-US', { month: 'long' });
};

const parseNumeric = (val) => {
  if (val === '' || val === null || val === undefined) return NaN;
  const cleaned = String(val).replace(/\/-$/, '').replace(/[^0-9.-]/g, '');
  if (cleaned === '' || cleaned === '-') return NaN;
  const n = Number(cleaned);
  return isNaN(n) ? NaN : n;
};

const formatRsDisplay = (val) => {
  if (val === '' || val === null || val === undefined) return '';
  const str = String(val).trim();
  if (!str) return '';
  if (/^nil$/i.test(str)) return 'Nil';
  if (str.endsWith('/-')) return str;
  const num = Number(str);
  if (!isNaN(num) && str !== '') {
    return `${str}/-`;
  }
  return str;
};

export const getDefaultFeeReceipt = (student, existingReceipt = null, fallbackReceiptNo = '') => {
  const target = existingReceipt || student?.feeReceipt || null;

  const baseItems = DEFAULT_FEE_PARTICULARS.map((label, idx) => {
    const saved = Array.isArray(target?.items) ? target.items[idx] : null;
    return {
      label: saved?.label || label,
      amount: saved?.amount !== undefined && saved?.amount !== null ? saved.amount : '',
      paise: saved?.paise !== undefined && saved?.paise !== null ? saved.paise : ''
    };
  });

  const autoAdmNo = student?.admissionNo || (student?.rollNumber ? `HNP-${student.rollNumber}` : '');
  const autoClass = student?.class ? normalizeClassName(student.class) : '';

  return {
    _id: target?._id,
    receiptNo: target?.receiptNo || fallbackReceiptNo || '',
    date: target?.date || formatTodayShort(),
    studentName: target?.studentName || student?.name || '',
    admNo: target?.admNo || autoAdmNo,
    className: target?.className || autoClass,
    sec: target?.sec || '',
    rollNo: target?.rollNo || student?.rollNumber || '',
    currentMonth: target?.currentMonth || getCurrentMonthName(),
    headerPaidAmount: target?.headerPaidAmount !== undefined && target?.headerPaidAmount !== null ? target.headerPaidAmount : (target?.paidAmount || ''),
    items: baseItems,
    totalAmount: target?.totalAmount !== undefined && target?.totalAmount !== null ? target.totalAmount : '',
    discountAmount: target?.discountAmount !== undefined && target?.discountAmount !== null ? target.discountAmount : '',
    netTotalAmount: target?.netTotalAmount !== undefined && target?.netTotalAmount !== null ? target.netTotalAmount : '',
    paidAmount: target?.paidAmount !== undefined && target?.paidAmount !== null ? target.paidAmount : '',
    duesAmount: target?.duesAmount !== undefined && target?.duesAmount !== null ? target.duesAmount : '',
    mobile: target?.mobile || student?.phone || '',
    noteText: target?.noteText || 'Note:- Fee Should be Deposited\nUp to 5th day of each Month\nother Wise Late Fine will Charge.'
  };
};

const FeeReceipt = ({
  student,
  receiptData,
  isEditable = false,
  onChange,
  showAuthSignature = false,
  id = 'printable-fee-receipt'
}) => {
  const data = receiptData || getDefaultFeeReceipt(student);

  const recalculateSummary = (nextData, itemsOverride = null) => {
    const items = itemsOverride || nextData.items || [];
    let itemSum = 0;
    let hasItemAmount = false;
    items.forEach((it) => {
      const n = parseNumeric(it.amount);
      if (!isNaN(n)) {
        itemSum += n;
        hasItemAmount = true;
      }
    });

    const totalNum = hasItemAmount ? itemSum : parseNumeric(nextData.totalAmount);
    const totalAmount = hasItemAmount ? String(itemSum) : nextData.totalAmount;

    const discountNum = parseNumeric(nextData.discountAmount);
    const hasDiscount = !isNaN(discountNum) && discountNum > 0;

    let netTotalAmount = nextData.netTotalAmount;
    let netNum = NaN;
    if (!isNaN(totalNum)) {
      netNum = Math.max(0, totalNum - (isNaN(discountNum) ? 0 : discountNum));
      netTotalAmount = hasDiscount ? String(netNum) : (nextData.discountAmount === '' ? '' : String(netNum));
    }

    const paidNum = parseNumeric(nextData.paidAmount);
    let duesAmount = nextData.duesAmount;
    if (!isNaN(paidNum) && !isNaN(totalNum)) {
      const effectiveTotal = !isNaN(netNum) ? netNum : totalNum;
      const diff = effectiveTotal - paidNum;
      duesAmount = diff <= 0 ? 'Nil' : String(diff);
    }

    return {
      ...nextData,
      items,
      totalAmount,
      netTotalAmount,
      duesAmount,
      headerPaidAmount: nextData.paidAmount !== '' ? nextData.paidAmount : nextData.headerPaidAmount
    };
  };

  const handleFieldChange = (field, value) => {
    if (!onChange) return;
    let updated = { ...data, [field]: value };
    if (['discountAmount', 'paidAmount'].includes(field)) {
      updated = recalculateSummary(updated);
    }
    if (field === 'totalAmount') {
      const totalNum = parseNumeric(value);
      const discountNum = parseNumeric(updated.discountAmount);
      const paidNum = parseNumeric(updated.paidAmount);
      if (!isNaN(totalNum)) {
        const net = Math.max(0, totalNum - (isNaN(discountNum) ? 0 : discountNum));
        if (!isNaN(discountNum) && discountNum > 0) updated.netTotalAmount = String(net);
        if (!isNaN(paidNum)) {
          const diff = net - paidNum;
          updated.duesAmount = diff <= 0 ? 'Nil' : String(diff);
        }
      }
    }
    onChange(updated);
  };

  const handleItemChange = (index, field, value) => {
    if (!onChange) return;
    const nextItems = [...(data.items || [])];
    nextItems[index] = { ...nextItems[index], [field]: value };
    if (field === 'amount') {
      onChange(recalculateSummary({ ...data }, nextItems));
    } else {
      onChange({ ...data, items: nextItems });
    }
  };

  return (
    <div
      id={id}
      className="fee-receipt-element bg-white text-slate-900 mx-auto select-text"
      style={{
        width: '148mm',
        maxWidth: '100%',
        minHeight: '206mm',
        boxSizing: 'border-box',
        padding: '3.5mm 4.5mm 3mm 4.5mm',
        backgroundColor: '#ffffff',
        color: '#111827',
        fontFamily: "'Georgia', 'Times New Roman', serif",
        position: 'relative'
      }}
    >
      <style>{`
        #${id} .receipt-frame {
          border: 1.8px solid #1e293b;
          padding: 4px 6px 5px 6px;
          background: #ffffff;
          box-sizing: border-box;
          display: flex;
          flex-direction: column;
        }
        #${id} .receipt-header-top {
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 6px;
          margin-bottom: 2px;
        }
        #${id} .receipt-logo-box {
          width: 44px;
          height: 44px;
          border: 1.5px solid #1e293b;
          background: #0f172a;
          display: flex;
          align-items: center;
          justify-content: center;
          overflow: hidden;
          flex-shrink: 0;
          padding: 1.5px;
        }
        #${id} .receipt-logo-img {
          width: 100%;
          height: 100%;
          object-fit: cover;
          border-radius: 50%;
          display: block;
        }
        #${id} .receipt-school-center {
          flex: 1;
          text-align: center;
          line-height: 1.12;
        }
        #${id} .receipt-school-hnp {
          font-size: 11.5pt;
          font-weight: 900;
          letter-spacing: 0.5px;
          color: #0f172a;
        }
        #${id} .receipt-school-inst {
          font-size: 12pt;
          font-weight: 900;
          letter-spacing: 0.3px;
          color: #0f172a;
          text-transform: uppercase;
        }
        #${id} .receipt-trust {
          font-size: 6.8pt;
          font-weight: 600;
          color: #1e293b;
          margin-top: 1px;
        }
        #${id} .receipt-iso {
          font-size: 6.6pt;
          font-weight: 600;
          color: #1e293b;
        }
        #${id} .receipt-address-bar {
          border-top: 1.2px solid #1e293b;
          border-bottom: 1.2px solid #1e293b;
          text-align: center;
          font-size: 7pt;
          font-weight: 600;
          padding: 1.5px 4px;
          margin-top: 2px;
          color: #0f172a;
        }
        #${id} .receipt-mob-badge-row {
          text-align: center;
          margin-top: 1.5px;
          margin-bottom: 3px;
        }
        #${id} .receipt-school-mob {
          font-size: 7.5pt;
          font-weight: 800;
          color: #0f172a;
          line-height: 1.1;
        }
        #${id} .receipt-title-pill {
          display: inline-block;
          background-color: #1f2937 !important;
          color: #ffffff !important;
          -webkit-print-color-adjust: exact !important;
          print-color-adjust: exact !important;
          font-size: 8.5pt;
          font-weight: 800;
          padding: 1.5px 14px;
          border-radius: 6px;
          margin-top: 1px;
          letter-spacing: 0.3px;
        }
        #${id} .receipt-meta-rows {
          font-size: 7.8pt;
          font-weight: 700;
          color: #0f172a;
          margin-bottom: 4px;
        }
        #${id} .receipt-meta-line {
          display: flex;
          align-items: baseline;
          justify-content: space-between;
          gap: 6px;
          margin-bottom: 2.5px;
        }
        #${id} .receipt-field-group {
          display: flex;
          align-items: baseline;
          gap: 3px;
          min-width: 0;
        }
        #${id} .receipt-field-group > span:first-child {
          white-space: nowrap;
          flex-shrink: 0;
        }
        #${id} .receipt-dotted-val {
          border-bottom: 1px dotted #334155;
          min-height: 14px;
          padding: 0 3px 1px 3px;
          font-weight: 700;
          color: #0f172a;
          flex: 1;
          min-width: 0;
          font-size: 7.5pt;
          white-space: nowrap;
          overflow: hidden;
          text-overflow: ellipsis;
        }
        #${id} .receipt-input {
          width: 100%;
          border: 1px dashed #64748b;
          background: #f8fafc;
          font-family: inherit;
          font-size: inherit;
          font-weight: 700;
          color: #0f172a;
          padding: 0.5px 3px;
          border-radius: 2px;
          outline: none;
        }
        #${id} .receipt-input:focus {
          border-color: #2563eb;
          background: #ffffff;
        }
        #${id} .receipt-table {
          width: 100%;
          border-collapse: collapse;
          table-layout: fixed;
          border: 1.2px solid #1e293b;
        }
        #${id} .receipt-table th {
          background-color: #1f2937 !important;
          color: #ffffff !important;
          -webkit-print-color-adjust: exact !important;
          print-color-adjust: exact !important;
          font-size: 7.8pt;
          font-weight: 800;
          padding: 2.5px 4px;
          border: 1px solid #1e293b;
          text-align: center;
        }
        #${id} .receipt-table td {
          border: 1px solid #1e293b;
          padding: 1.8px 4px;
          font-size: 7.8pt;
          color: #0f172a;
          height: 17px;
          vertical-align: middle;
        }
        #${id} .receipt-table td.sn-col {
          text-align: center;
          font-weight: 700;
        }
        #${id} .receipt-table td.part-col {
          text-align: left;
          font-weight: 600;
          padding-left: 5px;
        }
        #${id} .receipt-table td.amt-col {
          text-align: center;
          font-weight: 700;
        }
        #${id} .receipt-table td.paise-col {
          text-align: center;
          font-weight: 600;
        }
        #${id} .receipt-bottom-row {
          display: flex;
          border-left: 1.2px solid #1e293b;
          border-right: 1.2px solid #1e293b;
          border-bottom: 1.2px solid #1e293b;
        }
        #${id} .receipt-left-panel {
          width: 53%;
          padding: 6px 6px 4px 6px;
          display: flex;
          flex-direction: column;
          justify-content: space-between;
          border-right: 1.2px solid #1e293b;
        }
        #${id} .receipt-note {
          font-size: 7.4pt;
          font-weight: 700;
          line-height: 1.35;
          color: #111827;
          white-space: pre-line;
        }
        #${id} .receipt-mob-line {
          display: flex;
          align-items: baseline;
          gap: 4px;
          font-size: 8pt;
          font-weight: 800;
          margin-top: 8px;
        }
        #${id} .receipt-right-panel {
          width: 47%;
          display: flex;
          flex-direction: column;
          justify-content: space-between;
        }
        #${id} .receipt-summary-table {
          width: 100%;
          border-collapse: collapse;
          table-layout: fixed;
        }
        #${id} .receipt-summary-table td {
          border-bottom: 1px solid #1e293b;
          border-right: 1px solid #1e293b;
          padding: 2px 4px;
          font-size: 7.6pt;
          font-weight: 700;
          height: 18px;
          vertical-align: middle;
        }
        #${id} .receipt-summary-table td:last-child {
          border-right: none;
        }
        #${id} .receipt-auth-sig {
          padding: 6px 8px 3px 8px;
          text-align: right;
          display: flex;
          flex-direction: column;
          align-items: flex-end;
          justify-content: flex-end;
          min-height: 36px;
        }
        #${id} .receipt-auth-label {
          font-size: 7.8pt;
          font-weight: 800;
          font-style: italic;
          color: #0f172a;
          border-top: 1px solid #475569;
          padding-top: 1px;
          min-width: 85px;
          text-align: center;
        }
        #${id} .receipt-footer-credit {
          font-size: 6pt;
          font-style: italic;
          color: #334155;
          margin-top: 2px;
          padding-left: 2px;
        }
      `}</style>

      <div className="receipt-frame">
        {/* Top School Header */}
        <div className="receipt-header-top">
          <div className="receipt-logo-box">
            <img src="/mira-logo.jpg" alt="Mira Trust Logo" className="receipt-logo-img" crossOrigin="anonymous" />
          </div>
          <div className="receipt-school-center">
            <div className="receipt-school-hnp">H.N.P.</div>
            <div className="receipt-school-inst">INSTITUTE OF EDUCATION</div>
            <div className="receipt-trust">Run By:- Mira Educational &amp; Welfare Trust</div>
            <div className="receipt-iso">An ISO 9001:2015 Certified Institution</div>
          </div>
          <div className="receipt-logo-box">
            <img src="/hnp-logo.jpg" alt="H.N.P. Logo" className="receipt-logo-img" crossOrigin="anonymous" />
          </div>
        </div>

        {/* Address Bar */}
        <div className="receipt-address-bar">
          At:- Amar chhatauni ,(Annapurna bakery ) Motihari ,East Champaran-845401
        </div>

        {/* Mobile & Fee Receipt Pill */}
        <div className="receipt-mob-badge-row">
          <div className="receipt-school-mob">Mob.- 9234326276</div>
          <div className="receipt-title-pill">Fee Receipt</div>
        </div>

        {/* Student & Receipt Metadata */}
        <div className="receipt-meta-rows">
          <div className="receipt-meta-line">
            <div className="receipt-field-group" style={{ width: '44%' }}>
              <span>No.</span>
              <span className="receipt-dotted-val">
                {isEditable ? (
                  <input
                    type="text"
                    className="receipt-input"
                    placeholder="e.g. 512"
                    value={data.receiptNo}
                    onChange={(e) => handleFieldChange('receiptNo', e.target.value)}
                  />
                ) : (
                  data.receiptNo || '\u00A0'
                )}
              </span>
            </div>
            <div className="receipt-field-group" style={{ width: '46%' }}>
              <span>Date.</span>
              <span className="receipt-dotted-val">
                {isEditable ? (
                  <input
                    type="text"
                    className="receipt-input"
                    placeholder="DD/MM/YY"
                    value={data.date}
                    onChange={(e) => handleFieldChange('date', e.target.value)}
                  />
                ) : (
                  data.date || '\u00A0'
                )}
              </span>
            </div>
          </div>

          <div className="receipt-meta-line">
            <div className="receipt-field-group" style={{ width: '100%' }}>
              <span>Student Name</span>
              <span className="receipt-dotted-val">
                {isEditable ? (
                  <input
                    type="text"
                    className="receipt-input uppercase"
                    value={data.studentName}
                    onChange={(e) => handleFieldChange('studentName', e.target.value)}
                  />
                ) : (
                  <span style={{ textTransform: 'uppercase' }}>{data.studentName || '\u00A0'}</span>
                )}
              </span>
            </div>
          </div>

          <div className="receipt-meta-line">
            <div className="receipt-field-group" style={{ width: '36%' }}>
              <span>Adm.No.</span>
              <span className="receipt-dotted-val">
                {isEditable ? (
                  <input
                    type="text"
                    className="receipt-input"
                    value={data.admNo}
                    onChange={(e) => handleFieldChange('admNo', e.target.value)}
                  />
                ) : (
                  data.admNo || '\u00A0'
                )}
              </span>
            </div>
            <div className="receipt-field-group" style={{ width: '21%' }}>
              <span>Class.</span>
              <span className="receipt-dotted-val">
                {isEditable ? (
                  <input
                    type="text"
                    className="receipt-input"
                    value={data.className}
                    onChange={(e) => handleFieldChange('className', e.target.value)}
                  />
                ) : (
                  data.className || '\u00A0'
                )}
              </span>
            </div>
            <div className="receipt-field-group" style={{ width: '13%' }}>
              <span>Sec.</span>
              <span className="receipt-dotted-val">
                {isEditable ? (
                  <input
                    type="text"
                    className="receipt-input"
                    value={data.sec}
                    onChange={(e) => handleFieldChange('sec', e.target.value)}
                  />
                ) : (
                  data.sec || '\u00A0'
                )}
              </span>
            </div>
            <div className="receipt-field-group" style={{ width: '30%' }}>
              <span>Roll No.</span>
              <span className="receipt-dotted-val">
                {isEditable ? (
                  <input
                    type="text"
                    className="receipt-input"
                    value={data.rollNo}
                    onChange={(e) => handleFieldChange('rollNo', e.target.value)}
                  />
                ) : (
                  data.rollNo || '\u00A0'
                )}
              </span>
            </div>
          </div>

          <div className="receipt-meta-line">
            <div className="receipt-field-group" style={{ width: '53%' }}>
              <span>Current Month</span>
              <span className="receipt-dotted-val">
                {isEditable ? (
                  <input
                    type="text"
                    className="receipt-input"
                    placeholder="e.g. October"
                    value={data.currentMonth}
                    onChange={(e) => handleFieldChange('currentMonth', e.target.value)}
                  />
                ) : (
                  data.currentMonth || '\u00A0'
                )}
              </span>
            </div>
            <div className="receipt-field-group" style={{ width: '45%' }}>
              <span>Paid Amount</span>
              <span className="receipt-dotted-val">
                {isEditable ? (
                  <input
                    type="text"
                    className="receipt-input"
                    placeholder="Auto / Custom"
                    value={data.headerPaidAmount}
                    onChange={(e) => handleFieldChange('headerPaidAmount', e.target.value)}
                  />
                ) : (
                  formatRsDisplay(data.headerPaidAmount) || '\u00A0'
                )}
              </span>
            </div>
          </div>
        </div>

        {/* Particulars & Amount Table */}
        <table className="receipt-table">
          <colgroup>
            <col style={{ width: '8%' }} />
            <col style={{ width: '45%' }} />
            <col style={{ width: '37%' }} />
            <col style={{ width: '10%' }} />
          </colgroup>
          <thead>
            <tr>
              <th>S.N.</th>
              <th>Particulars</th>
              <th colSpan={2}>Amount</th>
            </tr>
          </thead>
          <tbody>
            {(data.items || []).map((item, idx) => (
              <tr key={idx}>
                <td className="sn-col">{idx + 1}.</td>
                <td className="part-col">
                  {isEditable ? (
                    <input
                      type="text"
                      className="receipt-input"
                      style={{ fontWeight: 600 }}
                      value={item.label}
                      onChange={(e) => handleItemChange(idx, 'label', e.target.value)}
                    />
                  ) : (
                    item.label
                  )}
                </td>
                <td className="amt-col">
                  {isEditable ? (
                    <input
                      type="text"
                      className="receipt-input text-center"
                      placeholder="-"
                      value={item.amount}
                      onChange={(e) => handleItemChange(idx, 'amount', e.target.value)}
                    />
                  ) : (
                    formatRsDisplay(item.amount)
                  )}
                </td>
                <td className="paise-col">
                  {isEditable ? (
                    <input
                      type="text"
                      className="receipt-input text-center"
                      value={item.paise}
                      onChange={(e) => handleItemChange(idx, 'paise', e.target.value)}
                    />
                  ) : (
                    item.paise
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>

        {/* Bottom Split Section */}
        <div className="receipt-bottom-row">
          <div className="receipt-left-panel">
            <div>
              {isEditable ? (
                <textarea
                  rows={3}
                  className="receipt-input"
                  style={{ fontSize: '7pt', resize: 'none', lineHeight: '1.3' }}
                  value={data.noteText}
                  onChange={(e) => handleFieldChange('noteText', e.target.value)}
                />
              ) : (
                <div className="receipt-note">{data.noteText}</div>
              )}
            </div>

            <div className="receipt-mob-line">
              <span>Mob. :</span>
              <span className="receipt-dotted-val">
                {isEditable ? (
                  <input
                    type="text"
                    className="receipt-input"
                    value={data.mobile}
                    onChange={(e) => handleFieldChange('mobile', e.target.value)}
                  />
                ) : (
                  data.mobile || '\u00A0'
                )}
              </span>
            </div>
          </div>

          <div className="receipt-right-panel">
            <table className="receipt-summary-table">
              <colgroup>
                <col style={{ width: '48%' }} />
                <col style={{ width: '41%' }} />
                <col style={{ width: '11%' }} />
              </colgroup>
              <tbody>
                <tr>
                  <td>Total Amount</td>
                  <td style={{ textAlign: 'center' }}>
                    {isEditable ? (
                      <input
                        type="text"
                        className="receipt-input text-center"
                        value={data.totalAmount}
                        onChange={(e) => handleFieldChange('totalAmount', e.target.value)}
                      />
                    ) : (
                      formatRsDisplay(data.totalAmount)
                    )}
                  </td>
                  <td></td>
                </tr>
                <tr>
                  <td>Discount Amount</td>
                  <td style={{ textAlign: 'center' }}>
                    {isEditable ? (
                      <input
                        type="text"
                        className="receipt-input text-center"
                        value={data.discountAmount}
                        onChange={(e) => handleFieldChange('discountAmount', e.target.value)}
                      />
                    ) : (
                      formatRsDisplay(data.discountAmount)
                    )}
                  </td>
                  <td></td>
                </tr>
                <tr>
                  <td>Total Amount</td>
                  <td style={{ textAlign: 'center' }}>
                    {isEditable ? (
                      <input
                        type="text"
                        className="receipt-input text-center"
                        value={data.netTotalAmount}
                        onChange={(e) => handleFieldChange('netTotalAmount', e.target.value)}
                      />
                    ) : (
                      formatRsDisplay(data.netTotalAmount)
                    )}
                  </td>
                  <td></td>
                </tr>
                <tr>
                  <td>Paid Amount</td>
                  <td style={{ textAlign: 'center' }}>
                    {isEditable ? (
                      <input
                        type="text"
                        className="receipt-input text-center"
                        value={data.paidAmount}
                        onChange={(e) => handleFieldChange('paidAmount', e.target.value)}
                      />
                    ) : (
                      formatRsDisplay(data.paidAmount)
                    )}
                  </td>
                  <td></td>
                </tr>
                <tr>
                  <td>Dues Amount</td>
                  <td style={{ textAlign: 'center' }}>
                    {isEditable ? (
                      <input
                        type="text"
                        className="receipt-input text-center"
                        value={data.duesAmount}
                        onChange={(e) => handleFieldChange('duesAmount', e.target.value)}
                      />
                    ) : (
                      formatRsDisplay(data.duesAmount)
                    )}
                  </td>
                  <td></td>
                </tr>
              </tbody>
            </table>

            <div className="receipt-auth-sig">
              {showAuthSignature && (
                <img
                  src="/folder/admit-card/sign-rohit.png?v=2"
                  alt="Auth. Signature"
                  style={{ height: '26px', objectFit: 'contain', marginBottom: '2px' }}
                  crossOrigin="anonymous"
                />
              )}
              <div className="receipt-auth-label">Auth. Signature</div>
            </div>
          </div>
        </div>
      </div>

      <div className="receipt-footer-credit">
        H.N.P. Institute of Education — Official Fee Receipt (Chhatauni Bazar, Motihari)
      </div>
    </div>
  );
};

export default FeeReceipt;
