import { useState, useEffect } from 'react';
import axios from '../../api/axios';
import { assetUrl } from '../../config/api';
import { motion } from 'framer-motion';
import { User, Book, ClipboardList, LogOut, X, FileText, Download, Printer, Award, Receipt } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { printElement } from '../../utils/printHelper';
import { downloadSingleCardPdf } from '../../utils/admitCardPdf';
import ReportCard, { getAllStudentReportCards, getDefaultReportCard } from '../../components/ReportCard';
import FeeReceipt, { getDefaultFeeReceipt } from '../../components/FeeReceipt';

const StudentDashboard = () => {
  const [profile, setProfile] = useState(null);
  const [loading, setLoading] = useState(true);
  const [resultModalOpen, setResultModalOpen] = useState(false);
  const [topperModalOpen, setTopperModalOpen] = useState(false);
  const [admitCardModalOpen, setAdmitCardModalOpen] = useState(false);
  const [reportCardModalOpen, setReportCardModalOpen] = useState(false);
  const [selectedReportCard, setSelectedReportCard] = useState(null);
  const [feeReceiptModalOpen, setFeeReceiptModalOpen] = useState(false);
  const [selectedFeeReceipt, setSelectedFeeReceipt] = useState(null);
  const [examRoutine, setExamRoutine] = useState(null);
  const navigate = useNavigate();

  useEffect(() => {
    const fetchProfile = async () => {
      try {
        const res = await axios.get('/students/dashboard/me');
        setProfile(res.data);
      } catch (error) {
        console.error('Error fetching profile', error);
        if (error.response?.status === 401) {
            navigate('/login');
        }
      } finally {
        setLoading(false);
      }
    };
    fetchProfile();
  }, [navigate]);

  useEffect(() => {
    const fetchExamRoutine = async () => {
      if (!profile?.class) return;
      try {
        const res = await axios.get(`/exams/class/${profile.class}`);
        setExamRoutine(res.data);
      } catch (error) {
        console.error('Error fetching exam routine', error);
      }
    };
    fetchExamRoutine();
  }, [profile?.class]);

  const handlePrint = () => {
    const cardEl = document.getElementById('printable-admit-card');
    if (cardEl) {
      const safeName = (profile?.name || 'Student').replace(/\s+/g, '_');
      printElement(cardEl, `Admit_Card_${profile?.rollNumber || ''}_${safeName}`);
    } else {
      window.print();
    }
  };

  const handleDownloadAdmitCardPdf = async () => {
    const cardEl = document.getElementById('printable-admit-card');
    if (!cardEl) return;
    const safeName = (profile?.name || 'Student').replace(/\s+/g, '_');
    try {
      await downloadSingleCardPdf({
        cardElement: cardEl,
        filename: `Admit_Card_${profile?.rollNumber || ''}_${safeName}.pdf`
      });
    } catch (err) {
      console.error('Admit card PDF download error:', err);
      alert('Could not download PDF directly. Trying print dialog...');
      handlePrint();
    }
  };

  const handlePrintReportCard = async (targetRc) => {
    const cardEl = document.getElementById('student-view-report-card') || document.getElementById('printable-report-card');
    if (!cardEl) return;
    const currentRc = targetRc || selectedReportCard;
    const safeName = (profile?.name || 'Student').replace(/\s+/g, '_');
    const safeRoll = profile?.rollNumber || 'Roll';
    const safeExam = (currentRc?.examType || currentRc?.examName || 'Report_Card').replace(/\s+/g, '_');
    await printElement(cardEl, `Report_Card_${safeExam}_${safeRoll}_${safeName}`);
  };

  const handleDownloadReportCardPdf = async (targetRc) => {
    const cardEl = document.getElementById('student-view-report-card') || document.getElementById('printable-report-card');
    if (!cardEl) return;
    const currentRc = targetRc || selectedReportCard;
    const safeName = (profile?.name || 'Student').replace(/\s+/g, '_');
    const safeRoll = profile?.rollNumber || 'Roll';
    const safeExam = (currentRc?.examType || currentRc?.examName || 'Report_Card').replace(/\s+/g, '_');
    try {
      await downloadSingleCardPdf({
        cardElement: cardEl,
        filename: `Report_Card_${safeExam}_${safeRoll}_${safeName}.pdf`
      });
    } catch (err) {
      console.error('Report card PDF download error:', err);
      alert('Could not download PDF directly. Trying print dialog...');
      handlePrintReportCard(targetRc);
    }
  };

  const handleOpenReportCard = (rc) => {
    setSelectedReportCard(rc);
    setReportCardModalOpen(true);
  };

  const handlePrintSpecificReportCard = (rc) => {
    setSelectedReportCard(rc);
    setReportCardModalOpen(true);
    setTimeout(() => {
      handleDownloadReportCardPdf(rc);
    }, 600);
  };

  const handleDownloadFeeReceiptPdf = async (targetFr) => {
    const cardEl = document.getElementById('student-view-fee-receipt');
    if (!cardEl) return;
    const currentFr = targetFr || selectedFeeReceipt;
    const safeName = (profile?.name || 'Student').replace(/\s+/g, '_');
    const safeMonth = (currentFr?.currentMonth || 'Receipt').replace(/\s+/g, '_');
    try {
      await downloadSingleCardPdf({
        cardElement: cardEl,
        filename: `Fee_Receipt_${safeMonth}_${profile?.rollNumber || ''}_${safeName}.pdf`,
        format: 'a5'
      });
    } catch (err) {
      console.error('Fee receipt PDF error:', err);
      printElement(cardEl, `Fee_Receipt_${safeMonth}_${safeName}`);
    }
  };

  const handlePrintFeeReceipt = async (targetFr) => {
    const cardEl = document.getElementById('student-view-fee-receipt');
    if (!cardEl) return;
    const currentFr = targetFr || selectedFeeReceipt;
    const safeName = (profile?.name || 'Student').replace(/\s+/g, '_');
    const safeMonth = (currentFr?.currentMonth || 'Receipt').replace(/\s+/g, '_');
    await printElement(cardEl, `Fee_Receipt_${safeMonth}_${safeName}`);
  };

  const handleLogout = () => {
      localStorage.removeItem('token');
      localStorage.removeItem('role');
      navigate('/login');
  }

  if (loading) {
      return (
          <div className="min-h-screen flex items-center justify-center bg-slate-50">
              <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600"></div>
          </div>
      );
  }

  if (!profile) {
      return (
        <div className="min-h-screen flex flex-col items-center justify-center bg-slate-50">
            <h2 className="text-2xl font-bold mb-4">Student record not found.</h2>
            <button onClick={handleLogout} className="text-blue-600 underline">Back to Login</button>
        </div>
      );
  }

  return (
    <div className="min-h-screen bg-slate-50 p-4 sm:p-8">
      <div className="max-w-6xl mx-auto">
        <div className="flex justify-between items-center mb-8">
            <h1 className="text-3xl font-bold text-slate-900">Student Dashboard</h1>
            <button id="student-logout-btn" onClick={handleLogout} className="flex items-center text-red-600 hover:text-red-800 font-medium cursor-pointer">
                <LogOut className="w-5 h-5 mr-2" /> Logout
            </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
          <motion.div 
            initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} 
            className="md:col-span-1 bg-white p-6 rounded-2xl shadow-sm border border-slate-200"
          >
            <div className="text-center mb-6">
                {profile.photo ? (
                    <img src={assetUrl(profile.photo)} alt={profile.name} className="w-24 h-24 rounded-full object-cover mx-auto mb-4 shadow-md" />
                ) : (
                    <div className="w-24 h-24 bg-blue-100 rounded-full flex items-center justify-center mx-auto mb-4">
                        <User className="w-12 h-12 text-blue-600" />
                    </div>
                )}
                <h2 className="text-xl font-bold text-slate-800">{profile.name}</h2>
                <p className="text-slate-500">{profile.class} | Roll: {profile.rollNumber}</p>
            </div>
            <div className="space-y-4">
                <div className="flex justify-between border-b pb-2">
                    <span className="text-slate-500">Parent</span>
                    <span className="font-medium">{profile.parentName}</span>
                </div>
                <div className="flex justify-between border-b pb-2">
                    <span className="text-slate-500">Phone</span>
                    <span className="font-medium">{profile.phone}</span>
                </div>
                <div className="flex justify-between border-b pb-2">
                    <span className="text-slate-500">Email</span>
                    <span className="font-medium truncate ml-2">{profile.email}</span>
                </div>
            </div>
          </motion.div>

          <div className="md:col-span-2 space-y-8">
             <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
                 <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.1 }} className="bg-white p-6 rounded-2xl shadow-sm border border-slate-200 flex items-center">
                     <div className="bg-green-100 p-4 rounded-full mr-4">
                         <ClipboardList className="w-8 h-8 text-green-600" />
                     </div>
                     <div>
                         <p className="text-slate-500 text-sm">Attendance</p>
                         <h3 className="text-3xl font-bold text-slate-800">{profile.attendance}%</h3>
                     </div>
                 </motion.div>
                 <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.2 }} 
                     onClick={() => setResultModalOpen(true)}
                     className="bg-white p-6 rounded-2xl shadow-sm border border-slate-200 flex items-center cursor-pointer hover:bg-slate-50 transition-colors">
                     <div className="bg-purple-100 p-4 rounded-full mr-4">
                         <Book className="w-8 h-8 text-purple-600" />
                     </div>
                     <div className="flex-1">
                        <p className="text-slate-500 text-sm">Class Rank</p>
                        <h3 className="text-2xl font-bold text-slate-800">#{profile.classRank} <span className="text-sm font-normal text-slate-500">/ {profile.classTotalStudents}</span></h3>
                        <button onClick={(e) => { e.stopPropagation(); setResultModalOpen(true); }} className="text-purple-600 text-xs font-medium hover:underline mt-1">View Details &rarr;</button>
                     </div>
                 </motion.div>
                 
                 <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.25 }} 
                     onClick={() => examRoutine && setAdmitCardModalOpen(true)}
                     className={`sm:col-span-2 p-6 rounded-2xl shadow-sm border flex items-center transition-all ${examRoutine ? 'bg-white border-blue-200 cursor-pointer hover:bg-blue-50' : 'bg-slate-50 border-slate-200 opacity-75'}`}>
                     <div className={`p-4 rounded-full mr-4 ${examRoutine ? 'bg-blue-100' : 'bg-slate-200'}`}>
                         <FileText className={`w-8 h-8 ${examRoutine ? 'text-blue-600' : 'text-slate-400'}`} />
                     </div>
                     <div className="flex-1">
                        <p className="text-slate-500 text-sm font-medium">Examination Admit Card</p>
                        <h3 className={`text-lg font-bold ${examRoutine ? 'text-slate-800' : 'text-slate-400'}`}>
                          {examRoutine ? examRoutine.examName : 'Not Available Yet'}
                        </h3>
                        {examRoutine ? (
                          <div className="flex gap-3 mt-2">
                            <button onClick={(e) => { e.stopPropagation(); setAdmitCardModalOpen(true); }} className="text-blue-600 text-xs font-bold hover:underline">View Preview</button>
                            <button onClick={(e) => { e.stopPropagation(); setAdmitCardModalOpen(true); setTimeout(handleDownloadAdmitCardPdf, 600); }} className="text-emerald-600 text-xs font-bold hover:underline flex items-center cursor-pointer">
                              <Download className="w-3 h-3 mr-1" /> Download PDF
                            </button>
                          </div>
                        ) : (
                          <p className="text-[10px] text-slate-400 mt-1 italic">Will appear here once released by school.</p>
                        )}
                     </div>
                 </motion.div>
             </div>

             {/* Official Examination Report Cards Section */}
             <motion.div 
               initial={{ opacity: 0, y: 20 }} 
               animate={{ opacity: 1, y: 0 }} 
               transition={{ delay: 0.28 }}
               className="bg-white p-6 rounded-2xl shadow-sm border border-slate-200"
             >
               <div className="flex flex-col sm:flex-row sm:items-center justify-between pb-4 border-b border-slate-100 gap-2 mb-4">
                 <div>
                   <div className="flex items-center gap-2">
                     <Award className="w-5 h-5 text-amber-600" />
                     <h3 className="text-lg font-bold text-slate-800">Official Examination Report Cards</h3>
                   </div>
                   <p className="text-xs text-slate-500 mt-0.5">
                     Download or print your authentic term-wise report cards with official school seal &amp; teacher remarks.
                   </p>
                 </div>
                 <span className="bg-amber-50 text-amber-800 text-xs font-bold px-3 py-1 rounded-full border border-amber-200 self-start sm:self-auto">
                   Academic Session: 2026-2027
                 </span>
               </div>

               <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                 {getAllStudentReportCards(profile).map((rc, idx) => {
                   const examName = rc.examType || rc.examName || 'Examination';
                   const hasMarks = rc.totalObtained !== '' && rc.totalObtained !== null && rc.totalObtained !== undefined;
                   const scorePct = rc.percentage || '';
                   const grade = rc.overallGrade || '-';

                   return (
                     <div
                       key={idx}
                       onClick={() => handleOpenReportCard(rc)}
                       className="border border-slate-200 hover:border-amber-400 rounded-xl p-4 transition-all hover:shadow-md cursor-pointer bg-gradient-to-br from-slate-50/50 to-amber-50/20 group relative overflow-hidden flex flex-col justify-between"
                     >
                       <div className="flex items-start justify-between gap-3">
                         <div>
                           <span className="inline-block bg-blue-100 text-blue-800 text-[10px] font-bold px-2 py-0.5 rounded-full uppercase tracking-wider mb-1">
                             {rc.session || '2026-2027'} Term
                           </span>
                           <h4 className="font-extrabold text-slate-800 text-base group-hover:text-amber-800 transition-colors">
                             {examName}
                           </h4>
                         </div>
                         <div className="h-10 w-10 rounded-full bg-amber-100 text-amber-700 flex items-center justify-center shrink-0 group-hover:scale-110 transition-transform">
                           <Award className="w-5 h-5" />
                         </div>
                       </div>

                       <div className="mt-4 pt-3 border-t border-slate-200/60 flex items-center justify-between text-xs">
                         <div>
                           {hasMarks ? (
                             <div>
                               <span className="font-bold text-slate-900">{rc.totalObtained} / {rc.totalMaxMarks}</span>
                               <span className="text-emerald-700 font-extrabold ml-1.5">({scorePct})</span>
                               <div className="text-[11px] font-semibold text-blue-700 mt-0.5">
                                 Grade: {grade} • {rc.finalResult || 'PASS'}
                               </div>
                             </div>
                           ) : (
                             <span className="inline-flex items-center text-[11px] font-medium text-slate-500 italic">
                               Evaluation in progress
                             </span>
                           )}
                         </div>

                         <div className="flex items-center gap-2">
                           <button
                             onClick={(e) => {
                               e.stopPropagation();
                               handleOpenReportCard(rc);
                             }}
                             className="px-2.5 py-1.5 text-xs font-bold text-blue-600 hover:text-blue-800 hover:underline cursor-pointer"
                           >
                             View Card &rarr;
                           </button>
                           <button
                             onClick={(e) => {
                               e.stopPropagation();
                               handlePrintSpecificReportCard(rc);
                             }}
                             className="inline-flex items-center px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold shadow-xs transition-colors cursor-pointer"
                             title="Download PDF"
                           >
                             <Download className="w-3.5 h-3.5 mr-1" /> Download PDF
                           </button>
                         </div>
                       </div>
                     </div>
                   );
                 })}
               </div>
             </motion.div>

             {/* Official Fee Receipts Section */}
             {((Array.isArray(profile.feeReceipts) && profile.feeReceipts.length > 0) || profile.feeReceipt) && (
               <motion.div
                 initial={{ opacity: 0, y: 20 }}
                 animate={{ opacity: 1, y: 0 }}
                 transition={{ delay: 0.29 }}
                 className="bg-white p-6 rounded-2xl shadow-sm border border-slate-200"
               >
                 <div className="flex items-center justify-between pb-4 border-b border-slate-100 mb-4">
                   <div className="flex items-center gap-2">
                     <Receipt className="w-5 h-5 text-teal-600" />
                     <div>
                       <h3 className="text-lg font-bold text-slate-800">Official Fee Receipts</h3>
                       <p className="text-xs text-slate-500">View or download your A5 fee receipts issued by school office.</p>
                     </div>
                   </div>
                 </div>
                 <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                   {(Array.isArray(profile.feeReceipts) && profile.feeReceipts.length > 0 ? [...profile.feeReceipts].reverse() : [profile.feeReceipt]).map((fr, idx) => (
                     <div
                       key={fr._id || idx}
                       onClick={() => {
                         setSelectedFeeReceipt(getDefaultFeeReceipt(profile, fr));
                         setFeeReceiptModalOpen(true);
                       }}
                       className="border border-slate-200 hover:border-teal-400 rounded-xl p-4 cursor-pointer bg-slate-50/50 hover:shadow-md transition-all flex items-center justify-between"
                     >
                       <div>
                         <div className="text-xs font-bold text-teal-700 uppercase">
                           No: {fr.receiptNo || '--'} • {fr.date || '--'}
                         </div>
                         <div className="font-extrabold text-slate-800 text-base">
                           {fr.currentMonth || 'Monthly Fee'} Receipt
                         </div>
                         <div className="text-xs text-slate-600 mt-0.5">
                           Paid: <span className="font-bold text-emerald-700">{fr.paidAmount || fr.totalAmount || '0'}/-</span> • Dues: {fr.duesAmount || 'Nil'}
                         </div>
                       </div>
                       <button
                         onClick={(e) => {
                           e.stopPropagation();
                           const normalizedFr = getDefaultFeeReceipt(profile, fr);
                           setSelectedFeeReceipt(normalizedFr);
                           setFeeReceiptModalOpen(true);
                           setTimeout(() => handleDownloadFeeReceiptPdf(normalizedFr), 600);
                         }}
                         className="inline-flex items-center px-3 py-1.5 rounded-lg bg-teal-600 hover:bg-teal-700 text-white text-xs font-bold cursor-pointer"
                       >
                         <Download className="w-3.5 h-3.5 mr-1" /> PDF
                       </button>
                     </div>
                   ))}
                 </div>
               </motion.div>
             )}

             <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.3 }} className="bg-white p-6 rounded-2xl shadow-sm border border-slate-200">
                <h3 className="text-xl font-bold text-slate-800 mb-4">Recent Notices</h3>
                <p className="text-slate-500 mb-4">Check the notice board for recent announcements.</p>
                <a href="/notices" className="text-blue-600 hover:underline font-medium">View Notice Board &rarr;</a>
             </motion.div>
          </div>
        </div>
      </div>

      {/* Result Details Modal */}
      {resultModalOpen && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-xl shadow-2xl max-w-2xl w-full overflow-hidden flex flex-col max-h-[90vh]">
            <div className="flex justify-between items-center p-6 border-b border-gray-100">
              <div>
                <h3 className="text-xl font-bold text-gray-800">Result Details</h3>
                <p className="text-sm text-gray-500">Class {profile.class}</p>
              </div>
              <button onClick={() => setResultModalOpen(false)} className="text-gray-400 hover:text-gray-600">
                <X className="w-6 h-6" />
              </button>
            </div>
            
            <div className="p-6 overflow-y-auto flex-1">
              {/* Show all exam results from examResults array */}
              {profile.examResults && profile.examResults.length > 0 ? (
                <div className="space-y-6">
                  {[...profile.examResults].reverse().map((exam, examIdx) => {
                    const examTotal = exam.marks.reduce((sum, m) => sum + Number(m.score), 0);
                    const examMax = exam.marks.reduce((sum, m) => sum + Number(m.maxScore), 0);
                    const examPct = examMax > 0 ? ((examTotal / examMax) * 100).toFixed(1) : null;
                    return (
                      <div key={examIdx} className="rounded-lg border border-gray-200 overflow-hidden">
                        <div className="bg-blue-50 px-5 py-3 flex items-center justify-between border-b border-gray-200">
                          <div>
                            <p className="text-sm font-bold text-blue-800">📝 {exam.examName}</p>
                            <p className="text-xs text-slate-500">{new Date(exam.date).toLocaleDateString()}</p>
                          </div>
                          <div className="flex items-center gap-3">
                            <span className={`text-xs font-bold px-2 py-1 rounded-full ${
                              exam.result === 'Distinction' ? 'bg-green-100 text-green-700' :
                              exam.result === 'First Class' ? 'bg-blue-100 text-blue-700' :
                              exam.result === 'Fail' ? 'bg-red-100 text-red-700' :
                              'bg-slate-100 text-slate-700'
                            }`}>{exam.result}</span>
                            {examPct && <span className="text-sm font-bold text-blue-700">{examPct}%</span>}
                          </div>
                        </div>
                        <table className="min-w-full divide-y divide-gray-200">
                          <thead className="bg-gray-50">
                            <tr>
                              <th className="px-5 py-3 text-left text-xs font-bold text-gray-500 uppercase tracking-wider">Subject</th>
                              <th className="px-5 py-3 text-right text-xs font-bold text-gray-500 uppercase tracking-wider">Marks Obtained</th>
                              <th className="px-5 py-3 text-right text-xs font-bold text-gray-500 uppercase tracking-wider">Maximum Marks</th>
                            </tr>
                          </thead>
                          <tbody className="bg-white divide-y divide-gray-200">
                            {exam.marks.map((mark, mIdx) => (
                              <tr key={mIdx}>
                                <td className="px-5 py-3 text-sm font-medium text-gray-900">{mark.subject}</td>
                                <td className="px-5 py-3 text-sm text-gray-500 text-right font-bold">{mark.score}</td>
                                <td className="px-5 py-3 text-sm text-gray-500 text-right">{mark.maxScore}</td>
                              </tr>
                            ))}
                            <tr className="bg-slate-50 font-bold">
                              <td className="px-5 py-3 text-sm text-gray-900">Total</td>
                              <td className="px-5 py-3 text-sm text-blue-600 text-right">{examTotal}</td>
                              <td className="px-5 py-3 text-sm text-gray-900 text-right">{examMax}</td>
                            </tr>
                          </tbody>
                        </table>
                      </div>
                    );
                  })}
                </div>
              ) : profile.marks && profile.marks.length > 0 ? (
                /* Fallback: show legacy marks if no examResults */
                <div>
                  {profile.examName && (
                    <p className="text-sm font-semibold text-blue-600 mb-4">📝 {profile.examName}</p>
                  )}
                  <table className="min-w-full divide-y divide-gray-200 border border-gray-200 rounded-lg overflow-hidden">
                    <thead className="bg-gray-50">
                      <tr>
                        <th className="px-6 py-3 text-left text-xs font-bold text-gray-500 uppercase tracking-wider">Subject</th>
                        <th className="px-6 py-3 text-right text-xs font-bold text-gray-500 uppercase tracking-wider">Marks Obtained</th>
                        <th className="px-6 py-3 text-right text-xs font-bold text-gray-500 uppercase tracking-wider">Maximum Marks</th>
                      </tr>
                    </thead>
                    <tbody className="bg-white divide-y divide-gray-200">
                      {profile.marks.map((mark, index) => (
                        <tr key={index}>
                          <td className="px-6 py-4 whitespace-nowrap text-sm font-medium text-gray-900">{mark.subject}</td>
                          <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500 text-right font-bold">{mark.score}</td>
                          <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500 text-right">{mark.maxScore}</td>
                        </tr>
                      ))}
                      <tr className="bg-slate-50 font-bold">
                        <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">Total</td>
                        <td className="px-6 py-4 whitespace-nowrap text-sm text-blue-600 text-right">
                          {profile.marks.reduce((sum, m) => sum + Number(m.score), 0)}
                        </td>
                        <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900 text-right">
                          {profile.marks.reduce((sum, m) => sum + Number(m.maxScore), 0)}
                        </td>
                      </tr>
                    </tbody>
                  </table>
                  <div className="mt-6 text-center">
                    <div className="inline-block bg-blue-50 border border-blue-100 rounded-xl p-4">
                      <p className="text-slate-500 text-sm font-medium mb-1">Overall Percentage</p>
                      <p className="text-3xl font-black text-blue-700">
                        {((profile.marks.reduce((sum, m) => sum + Number(m.score), 0) / 
                           profile.marks.reduce((sum, m) => sum + Number(m.maxScore), 0)) * 100).toFixed(1)}%
                      </p>
                    </div>
                  </div>
                </div>
              ) : (
                <div className="text-center py-8 text-sm text-gray-500">No marks have been updated yet.</div>
              )}
            </div>

            <div className="bg-gray-50 p-4 border-t border-gray-100 flex justify-end">
              <button onClick={() => setResultModalOpen(false)} className="bg-blue-600 text-white px-6 py-2 rounded-lg hover:bg-blue-700 font-medium">Close</button>
            </div>
          </div>
        </div>
      )}

      {/* Compare Topper Modal */}
      {topperModalOpen && profile.classTopper && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-xl shadow-2xl max-w-3xl w-full overflow-hidden flex flex-col max-h-[90vh]">
            <div className="flex justify-between items-center p-6 border-b border-gray-100">
              <div>
                <h3 className="text-xl font-bold text-gray-800">Compare with Class Topper</h3>
                <p className="text-sm text-gray-500">Topper: <span className="font-medium text-blue-600">{profile.classTopper.name}</span> | Score: {profile.classTopper.percentage?.toFixed(1)}%</p>
              </div>
              <button onClick={() => setTopperModalOpen(false)} className="text-gray-400 hover:text-gray-600">
                <X className="w-6 h-6" />
              </button>
            </div>
            
            <div className="p-6 overflow-y-auto flex-1">
              <table className="min-w-full divide-y divide-gray-200 border border-gray-200 rounded-lg overflow-hidden">
                <thead className="bg-gray-50">
                  <tr>
                    <th className="px-6 py-3 text-left text-xs font-bold text-gray-500 uppercase tracking-wider">Subject</th>
                    <th className="px-6 py-3 text-center text-xs font-bold text-gray-500 uppercase tracking-wider">Your Marks</th>
                    <th className="px-6 py-3 text-center text-xs font-bold text-blue-600 uppercase tracking-wider">Topper Marks</th>
                    <th className="px-6 py-3 text-right text-xs font-bold text-gray-500 uppercase tracking-wider">Max</th>
                  </tr>
                </thead>
                <tbody className="bg-white divide-y divide-gray-200">
                  {profile.classTopper.marks && profile.classTopper.marks.length > 0 ? (
                    profile.classTopper.marks.map((topperMark, index) => {
                      const myMark = profile.marks?.find(m => m.subject.toLowerCase() === topperMark.subject.toLowerCase());
                      return (
                        <tr key={index}>
                          <td className="px-6 py-4 whitespace-nowrap text-sm font-medium text-gray-900">{topperMark.subject}</td>
                          <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500 text-center font-bold">{myMark ? myMark.score : '-'}</td>
                          <td className="px-6 py-4 whitespace-nowrap text-sm text-blue-600 text-center font-bold">{topperMark.score}</td>
                          <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500 text-right">{topperMark.maxScore}</td>
                        </tr>
                      );
                    })
                  ) : (
                    <tr>
                      <td colSpan="4" className="px-6 py-8 text-center text-sm text-gray-500">No marks data available for comparison.</td>
                    </tr>
                  )}
                  {profile.classTopper.marks && profile.classTopper.marks.length > 0 && (
                    <tr className="bg-slate-50 font-bold border-t-2 border-gray-200">
                      <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">Total</td>
                      <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-600 text-center">
                        {profile.marks?.reduce((sum, m) => sum + Number(m.score), 0) || '-'}
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap text-sm text-blue-600 text-center">
                        {profile.classTopper.marks.reduce((sum, m) => sum + Number(m.score), 0)}
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900 text-right">
                        {profile.classTopper.marks.reduce((sum, m) => sum + Number(m.maxScore), 0)}
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
              <div className="mt-6 flex justify-center gap-8">
                <div className="text-center bg-gray-50 border rounded-xl p-4 min-w-[150px]">
                  <p className="text-slate-500 text-xs font-medium mb-1">Your Percentage</p>
                  <p className="text-2xl font-black text-gray-700">
                    {profile.marks?.length > 0 ? 
                      ((profile.marks.reduce((sum, m) => sum + Number(m.score), 0) / 
                       profile.marks.reduce((sum, m) => sum + Number(m.maxScore), 0)) * 100).toFixed(1) + '%' 
                    : '-'}
                  </p>
                </div>
                <div className="text-center bg-blue-50 border border-blue-100 rounded-xl p-4 min-w-[150px]">
                  <p className="text-blue-500 text-xs font-medium mb-1">Topper Percentage</p>
                  <p className="text-2xl font-black text-blue-700">
                    {profile.classTopper.percentage?.toFixed(1)}%
                  </p>
                </div>
              </div>
            </div>

            <div className="bg-gray-50 p-4 border-t border-gray-100 flex justify-end">
              <button onClick={() => setTopperModalOpen(false)} className="bg-blue-600 text-white px-6 py-2 rounded-lg hover:bg-blue-700 font-medium">Close</button>
            </div>
          </div>
        </div>
      )}


      {/* Admit Card Modal */}
      {admitCardModalOpen && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-xl shadow-2xl max-w-4xl w-full overflow-hidden flex flex-col max-h-[90vh]">
            <div className="flex justify-between items-center p-6 border-b border-gray-100">
              <div>
                <h3 className="text-xl font-bold text-gray-800">Admit Card Preview</h3>
                <p className="text-sm text-gray-500">Print or save your examination admit card as PDF</p>
              </div>
              <button onClick={() => setAdmitCardModalOpen(false)} className="text-gray-400 hover:text-gray-600">
                <X className="w-6 h-6" />
              </button>
            </div>
            
            <div className="p-6 overflow-y-auto flex-1 bg-slate-50" id="printable-admit-card-container">
              {examRoutine ? (
                <div id="printable-admit-card" className="bg-white border-2 border-slate-800 p-8 mx-auto max-w-[800px] shadow-sm relative overflow-hidden text-slate-900">
                  {/* Header */}
                  <div className="mb-4">
                    <img src="/folder/admit-card/header.jpg" alt="School Header" className="w-full max-h-24 object-contain" />
                  </div>

                  <div className="flex justify-between items-start mb-4 relative">
                    <div className="flex-1 text-center">
                      <div className="inline-block mt-4">
                        <h2 className="text-xl font-black uppercase tracking-widest border-2 border-black px-6 py-1.5 bg-slate-50 leading-none">Admit Card</h2>
                        <p className="text-base font-bold mt-2 text-slate-900 underline decoration-2 underline-offset-4">{examRoutine.examName}</p>
                      </div>
                    </div>
                    
                    {/* Passport Size Photo */}
                    <div className="w-24 h-28 border-2 border-slate-800 bg-slate-50 flex-shrink-0 flex items-center justify-center overflow-hidden">
                      {profile.photo ? (
                        <img src={assetUrl(profile.photo)} alt="Student" className="w-full h-full object-cover" />
                      ) : (
                        <div className="text-[8px] text-slate-400 text-center px-1 font-bold">PASTE PHOTO HERE</div>
                      )}
                    </div>
                  </div>

                  {/* Student Info */}
                  <div className="grid grid-cols-2 gap-4 mb-4 border-y-2 border-slate-200 py-3 text-left">
                    <div className="space-y-1">
                      <p className="text-sm"><span className="font-bold w-24 inline-block">Name:</span> <span className="font-medium text-blue-900 uppercase">{profile.name}</span></p>
                      <p className="text-sm"><span className="font-bold w-24 inline-block">Father's Name:</span> <span className="font-medium">{profile.parentName}</span></p>
                    </div>
                    <div className="space-y-1">
                      <p className="text-sm"><span className="font-bold w-24 inline-block">Class:</span> <span className="font-medium">{profile.class}</span></p>
                      <p className="text-sm"><span className="font-bold w-24 inline-block">Roll No:</span> <span className="font-medium">{profile.rollNumber}</span></p>
                    </div>
                  </div>

                  {/* Routine */}
                  <div className="mb-4 text-left">
                    <h4 className="font-bold text-xs mb-2 uppercase tracking-wide bg-slate-900 text-white px-3 py-0.5 inline-block">Examination Schedule</h4>
                    <table className="w-full border-collapse border-2 border-slate-800">
                      <thead>
                        <tr className="bg-slate-100">
                          <th className="border-2 border-slate-800 p-2 text-left text-xs font-black uppercase">Subject</th>
                          <th className="border-2 border-slate-800 p-2 text-center text-xs font-black uppercase">Date</th>
                          <th className="border-2 border-slate-800 p-2 text-center text-xs font-black uppercase">Time</th>
                        </tr>
                      </thead>
                      <tbody>
                        {examRoutine.routine.map((row, rIdx) => (
                          <tr key={rIdx}>
                            <td className="border-2 border-slate-800 p-2 font-bold text-xs text-slate-800 uppercase">{row.subject}</td>
                            <td className="border-2 border-slate-800 p-2 text-center text-xs font-medium">{row.date}</td>
                            <td className="border-2 border-slate-800 p-2 text-center text-xs font-medium">{row.time}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>

                  {/* Instructions */}
                  <div className="mb-6 text-[9px] leading-tight text-slate-700 text-left border-t border-slate-200 pt-4">
                    <h5 className="font-bold uppercase mb-2 text-slate-900">Important Instructions for Candidates:</h5>
                    <div className="grid grid-cols-2 gap-x-6 gap-y-1">
                      <p>1. Please confirm the correctness of all details and subject(s) mentioned in the Admit Card.</p>

<p>2. Examination will start at 8:30 AM (IST). Entry is not permitted after 8:00 AM (IST). You must report to the exam centre latest by 8:00 AM (IST).</p>

<p>3. The time of commencement of the examination is 8:30 AM (IST). To confirm the time and date(s) of the examination, please check the date sheet.</p>

<p>4. No candidate shall be allowed thereafter. Also, no candidate shall be allowed to leave the examination centre before the exam is over.</p>

<p>5. Kindly follow the instructions given by invigilators, especially for writing the Roll Number in your Answer Book. Mention the correct Question Paper Set in the Answer Book and Attendance Sheet.</p>

<p>6. MOBILE, ChatGPT and other communication devices are not allowed inside the examination centre. You should not indulge in any unfair practice. If found, you will be booked under unfair means (UFM) activity and action will be taken as per the rules of the Board.</p>

<p>7. Do not believe in fake videos and messages uploaded on social media. Do not spread rumours too. You could be booked under unfair means for spreading and promoting rumours.</p>

<p>8. You should carry only Blue/Royal Blue ballpoint/Gel/Fountain Pen, Pencil, Eraser, Scale, Sharpener, Geometry Instruments, Colours, Brushes, Admit Card & Identity-Card of the School etc. in a transparent pouch.</p>

<p>9. If you are a regular candidate, you should wear a school uniform to appear in the examinations. If you are a private candidate, you can wear light clothes only.</p>

<p>10. In case of any ambiguity found in the question paper, the same will be addressed by the school as per its policy.</p>

<p>13. The English version of the question paper will prevail over the other version.</p>
                    </div>
                  </div>
                  {/* Signatures */}
                  <div className="flex justify-between items-end mt-4 pt-4 border-t-2 border-dashed border-slate-300">
                    <div className="text-center">
                      <img
                        src="/folder/admit-card/sign-rituraj.png?v=2"
                        alt="Exam Controller Sign"
                        className="h-12 mx-auto mb-1 object-contain mix-blend-multiply"
                      />
                      <div className="border-t border-black w-36 pt-0.5">
                        <p className="text-[9px] font-bold text-slate-700 uppercase">Exam Controller</p>
                      </div>
                    </div>

                    <div className="text-center">
                      <img
                        src="/folder/admit-card/sign-rohit.png?v=2"
                        alt="Principal Sign"
                        className="h-12 mx-auto mb-1 object-contain mix-blend-multiply"
                      />
                      <div className="border-t border-black w-36 pt-0.5">
                        <p className="text-[9px] font-bold text-slate-700 uppercase">Principal</p>
                      </div>
                    </div>
                  </div>

                  {/* Diagonal Watermark */}
                  <div className="absolute inset-0 flex items-center justify-center pointer-events-none select-none overflow-hidden z-0">
                    <div className="opacity-[0.08] font-black text-3xl sm:text-4xl lg:text-5xl rotate-[-40deg] whitespace-nowrap uppercase tracking-[0.15em] text-slate-900">
                      HNP INSTITUTE OF EDUCATION
                    </div>
                  </div>
                </div>
              ) : (
                <div className="text-center py-12 bg-white rounded-lg border border-slate-200">
                  <p className="text-slate-500">Exam routine not available for your class yet.</p>
                </div>
              )}
            </div>

            <div className="bg-gray-50 p-4 border-t border-gray-100 flex flex-wrap justify-end gap-3 no-print">
              <button onClick={() => setAdmitCardModalOpen(false)} className="px-6 py-2 rounded-lg border border-gray-300 font-medium hover:bg-gray-100 transition-colors">Close</button>
              {examRoutine && (
                <>
                  <button 
                    onClick={handleDownloadAdmitCardPdf}
                    className="bg-emerald-600 text-white px-5 py-2 rounded-lg hover:bg-emerald-700 font-bold flex items-center transition-colors shadow-sm cursor-pointer"
                  >
                    <Download className="w-4 h-4 mr-2" /> Download PDF
                  </button>
                  <button 
                    onClick={handlePrint}
                    className="bg-blue-600 text-white px-5 py-2 rounded-lg hover:bg-blue-700 font-medium flex items-center transition-colors shadow-sm cursor-pointer"
                  >
                    <Printer className="w-4 h-4 mr-2" /> Print
                  </button>
                </>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Official Report Card Modal */}
      {reportCardModalOpen && profile && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-xs flex items-center justify-center z-50 p-2 sm:p-4 overflow-y-auto">
          <div className="bg-white rounded-2xl shadow-2xl max-w-5xl w-full overflow-hidden flex flex-col max-h-[96vh] my-auto">
            <div className="flex justify-between items-center px-6 py-4 border-b border-slate-200 bg-slate-50">
              <div>
                <h3 className="text-xl font-bold text-slate-800 flex items-center gap-2">
                  <Award className="w-5 h-5 text-amber-600" />
                  {selectedReportCard?.examType || selectedReportCard?.examTitle || 'Official Examination'} Report Card
                </h3>
                <p className="text-xs text-slate-500">
                  {profile.name} • Class: {profile.class} • Roll: {profile.rollNumber} • Academic Session: {selectedReportCard?.session || '2026-2027'}
                </p>
              </div>
              <button 
                onClick={() => setReportCardModalOpen(false)} 
                className="text-slate-400 hover:text-slate-600 p-1.5 rounded-lg hover:bg-slate-200 transition-colors cursor-pointer"
              >
                <X className="w-6 h-6" />
              </button>
            </div>

            <div className="p-4 sm:p-6 overflow-y-auto flex-1 bg-slate-100 flex justify-center">
              <ReportCard
                student={profile}
                reportCardData={selectedReportCard || getDefaultReportCard(profile)}
                isEditable={false}
                id="student-view-report-card"
              />
            </div>

            <div className="bg-slate-50 px-6 py-4 border-t border-slate-200 flex flex-wrap justify-between items-center gap-3 no-print">
              <button
                onClick={() => setReportCardModalOpen(false)}
                className="px-5 py-2.5 rounded-lg border border-slate-300 font-bold text-slate-700 hover:bg-slate-100 transition-colors text-sm cursor-pointer"
              >
                Close
              </button>
              <div className="flex items-center gap-2">
                <button 
                  onClick={() => handleDownloadReportCardPdf(selectedReportCard)}
                  className="bg-emerald-600 text-white px-5 py-2.5 rounded-lg hover:bg-emerald-700 font-bold flex items-center transition-colors shadow-md text-sm cursor-pointer"
                >
                  <Download className="w-4 h-4 mr-2" /> Download PDF
                </button>
                <button 
                  onClick={() => handlePrintReportCard(selectedReportCard)}
                  className="bg-slate-800 text-white px-5 py-2.5 rounded-lg hover:bg-slate-900 font-bold flex items-center transition-colors shadow-sm text-sm cursor-pointer"
                >
                  <Printer className="w-4 h-4 mr-2" /> Print
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Official Fee Receipt Modal */}
      {feeReceiptModalOpen && profile && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-xs flex items-center justify-center z-50 p-2 sm:p-4 overflow-y-auto">
          <div className="bg-white rounded-2xl shadow-2xl max-w-3xl w-full overflow-hidden flex flex-col max-h-[96vh] my-auto">
            <div className="flex justify-between items-center px-6 py-4 border-b border-slate-200 bg-slate-50">
              <div>
                <h3 className="text-xl font-bold text-slate-800 flex items-center gap-2">
                  <Receipt className="w-5 h-5 text-teal-600" />
                  Official Fee Receipt (A5)
                </h3>
                <p className="text-xs text-slate-500">
                  {profile.name} • Class: {profile.class} • Roll: {profile.rollNumber}
                </p>
              </div>
              <button
                onClick={() => setFeeReceiptModalOpen(false)}
                className="text-slate-400 hover:text-slate-600 p-1.5 rounded-lg hover:bg-slate-200 transition-colors cursor-pointer"
              >
                <X className="w-6 h-6" />
              </button>
            </div>

            <div className="p-4 sm:p-6 overflow-y-auto flex-1 bg-slate-100 flex justify-center">
              <FeeReceipt
                student={profile}
                receiptData={selectedFeeReceipt || getDefaultFeeReceipt(profile)}
                isEditable={false}
                id="student-view-fee-receipt"
              />
            </div>

            <div className="bg-slate-50 px-6 py-4 border-t border-slate-200 flex flex-wrap justify-between items-center gap-3 no-print">
              <button
                onClick={() => setFeeReceiptModalOpen(false)}
                className="px-5 py-2.5 rounded-lg border border-slate-300 font-bold text-slate-700 hover:bg-slate-100 transition-colors text-sm cursor-pointer"
              >
                Close
              </button>
              <div className="flex items-center gap-2">
                <button
                  onClick={() => handleDownloadFeeReceiptPdf(selectedFeeReceipt)}
                  className="bg-emerald-600 text-white px-5 py-2.5 rounded-lg hover:bg-emerald-700 font-bold flex items-center transition-colors shadow-md text-sm cursor-pointer"
                >
                  <Download className="w-4 h-4 mr-2" /> Download PDF (A5)
                </button>
                <button
                  onClick={() => handlePrintFeeReceipt(selectedFeeReceipt)}
                  className="bg-slate-800 text-white px-5 py-2.5 rounded-lg hover:bg-slate-900 font-bold flex items-center transition-colors shadow-sm text-sm cursor-pointer"
                >
                  <Printer className="w-4 h-4 mr-2" /> Print (A5)
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default StudentDashboard;
