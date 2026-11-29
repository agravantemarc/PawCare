import React, { useState, useEffect } from 'react';
import { Shell } from '../components/layout/Shell';
import { Card } from '../components/common/Card';
import { Button } from '../components/common/Button';
import { Input } from '../components/common/Input';
import { Modal } from '../components/common/Modal';
import { Badge } from '../components/common/Badge';
import { Loading } from '../components/common/Loading';
import { EmptyState } from '../components/common/EmptyState';
import { useAuth } from '../context/AuthContext';
import { useApp } from '../context/AppContext';
import * as api from '../api/mockApi';
import { 
  BarChart3, Table2, Calendar, TrendingUp, Download,
  Scissors, UserCog, Percent
} from 'lucide-react';
import { format, startOfMonth, endOfMonth, subMonths } from 'date-fns';

export const ReportsPage = () => {
  const { user } = useAuth();
  const { addToast } = useApp();
  const [activeTab, setActiveTab] = useState('detailed');
  const [loading, setLoading] = useState(true);
  
  // Date range
  const [startDate, setStartDate] = useState(format(startOfMonth(new Date()), 'yyyy-MM-dd'));
  const [endDate, setEndDate] = useState(format(endOfMonth(new Date()), 'yyyy-MM-dd'));
  
  // Report data
  const [detailedData, setDetailedData] = useState([]);
  const [summaryData, setSummaryData] = useState(null);
  const [statisticalData, setStatisticalData] = useState(null);
  const [invoiceSearch, setInvoiceSearch] = useState('');
  const [selectedInvoice, setSelectedInvoice] = useState(null);

  const canViewInvoices = user?.Role === 'Admin' || user?.Role === 'Cashier';

  useEffect(() => {
    loadReports();
    const refreshReports = () => loadReports();
    window.addEventListener('pawcare:data-changed', refreshReports);
    return () => {
      window.removeEventListener('pawcare:data-changed', refreshReports);
    };
  }, [activeTab, startDate, endDate]);

  const loadReports = async () => {
    setLoading(true);
    try {
      if (activeTab === 'detailed') {
        setDetailedData(await api.getReportDetailed(startDate, endDate));
      } else if (activeTab === 'summary') {
        setSummaryData(await api.getReportSummary(startDate, endDate));
      } else {
        setStatisticalData(await api.getReportStatistical());
      }
    } catch (error) {
      addToast(error.message, 'error');
    } finally {
      setLoading(false);
    }
  };

  const handleExportCSV = () => {
    let csv = '';
    
    if (activeTab === 'detailed') {
      csv = 'Invoice,Date,Customer,Pet,Services,Total,Paid,Balance,Status\n';
      detailedData.forEach(t => {
        csv += `${t.Service_Invoice_Number},${api.formatDateTime(t.Transaction_Date)},${t.Appointment?.Customer_Name || ''},${t.Appointment?.Pet_Name || ''},"${t.Details?.map(d => d.Service_Name).join('; ') || ''}",${t.Total_Amount},${t.Paid_Amount},${t.Balance},${t.Status_Name}\n`;
      });
    } else if (activeTab === 'summary') {
      // Revenue by day
      csv = 'REVENUE BY DAY\nDate,Revenue\n';
      Object.entries(summaryData?.byDay || {}).forEach(([date, amount]) => {
        csv += `${date},${amount}\n`;
      });
      
      csv += '\nREVENUE BY SERVICE\nService,Revenue\n';
      Object.entries(summaryData?.byService || {}).forEach(([service, amount]) => {
        csv += `${service},${amount}\n`;
      });
      
      csv += '\nREVENUE BY PAYMENT METHOD\nMethod,Revenue\n';
      Object.entries(summaryData?.byPaymentMethod || {}).forEach(([method, amount]) => {
        csv += `${method},${amount}\n`;
      });
    } else {
      csv = 'STATISTICAL REPORT\n\n';
      csv += 'Top Services\nService,Count,Revenue\n';
      (statisticalData?.topServices || []).forEach(s => {
        csv += `${s.name},${s.count},${s.revenue}\n`;
      });
      
      csv += '\nTop Groomers\nGroomer,Completed Appointments\n';
      (statisticalData?.topGroomers || []).forEach(g => {
        csv += `${g.name},${g.count}\n`;
      });
      
      csv += `\nDecline Rate,${statisticalData?.cancelRate || 0}%\n`;
      csv += `Average Ticket,${api.formatCurrency(statisticalData?.avgTicket || 0)}\n`;
    }

    const blob = new Blob([csv], { type: 'text/csv' });
    const url = window.URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `pawcare_report_${activeTab}_${format(new Date(), 'yyyy-MM-dd')}.csv`;
    a.click();
    window.URL.revokeObjectURL(url);
    addToast('Report exported successfully', 'success');
  };

  const tabs = [
    { id: 'detailed', label: 'Detailed', icon: Table2 },
    { id: 'summary', label: 'Summary', icon: BarChart3 },
    { id: 'statistical', label: 'Statistical', icon: TrendingUp }
  ];

  const totalRevenue = Object.values(summaryData?.byDay || {}).reduce((sum, v) => sum + v, 0);
  const filteredTransactions = detailedData.filter(transaction => {
    const query = invoiceSearch.trim().toLowerCase();
    if (!query) return true;
    return [
      transaction.Service_Invoice_Number,
      transaction.Appointment?.Customer_Name,
      transaction.Appointment?.Pet_Name
    ].some(value => value?.toLowerCase().includes(query));
  });

  return (
    <Shell>
      <div className="mb-6">
        <h1 className="text-2xl font-bold text-slate-800">Reports</h1>
        <p className="text-slate-500 mt-1">Analytics and financial reports</p>
      </div>

      {/* Tabs */}
      <Card className="p-1 mb-6 inline-flex">
        {tabs.map(tab => (
          <button
            key={tab.id}
            onClick={() => setActiveTab(tab.id)}
            className={`flex items-center gap-2 px-4 py-2 rounded-lg transition-colors ${
              activeTab === tab.id 
                ? 'bg-primary-600 text-white' 
                : 'text-slate-600 hover:bg-slate-100'
            }`}
          >
            <tab.icon className="w-4 h-4" />
            {tab.label}
          </button>
        ))}
      </Card>

      {/* Date Range (for detailed and summary) */}
      {activeTab !== 'statistical' && (
        <Card className="p-4 mb-6">
          <div className="flex flex-wrap items-end gap-4">
            <Input
              type="date"
              label="Start Date"
              value={startDate}
              onChange={(e) => setStartDate(e.target.value)}
              className="w-40"
            />
            <Input
              type="date"
              label="End Date"
              value={endDate}
              onChange={(e) => setEndDate(e.target.value)}
              className="w-40"
            />
            <div className="flex gap-2">
              <Button 
                variant="ghost"
                size="sm"
                onClick={() => {
                  setStartDate(format(startOfMonth(new Date()), 'yyyy-MM-dd'));
                  setEndDate(format(endOfMonth(new Date()), 'yyyy-MM-dd'));
                }}
              >
                This Month
              </Button>
              <Button 
                variant="ghost"
                size="sm"
                onClick={() => {
                  const lastMonth = subMonths(new Date(), 1);
                  setStartDate(format(startOfMonth(lastMonth), 'yyyy-MM-dd'));
                  setEndDate(format(endOfMonth(lastMonth), 'yyyy-MM-dd'));
                }}
              >
                Last Month
              </Button>
            </div>
          </div>
        </Card>
      )}

      {/* Export Button */}
      <div className="flex justify-end mb-4">
        <Button 
          variant="secondary"
          onClick={handleExportCSV}
          className="flex items-center gap-2"
        >
          <Download className="w-4 h-4" />
          Export CSV
        </Button>
      </div>

      {loading ? (
        <Loading text="Generating report..." />
      ) : (
        <>
          {/* Detailed Report */}
          {activeTab === 'detailed' && (
            <Card className="overflow-hidden">
              <div className="p-4 border-b border-slate-100">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h3 className="font-semibold text-slate-800">Detailed Transactions</h3>
                    <p className="text-sm text-slate-500">{filteredTransactions.length} of {detailedData.length} invoices</p>
                  </div>
                  {canViewInvoices && detailedData.length > 0 && (
                    <Input
                      aria-label="Search invoices"
                      placeholder="Search invoice, customer, or pet"
                      value={invoiceSearch}
                      onChange={(e) => setInvoiceSearch(e.target.value)}
                      className="w-full sm:w-72"
                    />
                  )}
                </div>
              </div>
              
              {filteredTransactions.length === 0 ? (
                <EmptyState
                  title={detailedData.length === 0 ? 'No transactions found' : 'No matching invoices'}
                  description={detailedData.length === 0 ? 'Try adjusting the date range' : 'Try another invoice, customer, or pet'}
                />
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full">
                    <thead>
                      <tr className="bg-slate-50">
                        <th className="px-4 py-3 text-left text-sm font-semibold text-slate-700">Invoice</th>
                        <th className="px-4 py-3 text-left text-sm font-semibold text-slate-700">Date</th>
                        <th className="px-4 py-3 text-left text-sm font-semibold text-slate-700">Customer</th>
                        <th className="px-4 py-3 text-left text-sm font-semibold text-slate-700">Pet</th>
                        <th className="px-4 py-3 text-left text-sm font-semibold text-slate-700">Services</th>
                        <th className="px-4 py-3 text-right text-sm font-semibold text-slate-700">Total</th>
                        <th className="px-4 py-3 text-right text-sm font-semibold text-slate-700">Paid</th>
                        <th className="px-4 py-3 text-center text-sm font-semibold text-slate-700">Status</th>
                      </tr>
                    </thead>
                    <tbody>
                      {filteredTransactions.map((tx, i) => (
                        <tr key={i} className="border-b border-slate-100 hover:bg-slate-50">
                          <td className="px-4 py-3 text-sm font-medium text-primary-600">
                            {canViewInvoices ? (
                              <button
                                type="button"
                                onClick={() => setSelectedInvoice(tx)}
                                className="hover:underline"
                              >
                                {tx.Service_Invoice_Number}
                              </button>
                            ) : tx.Service_Invoice_Number}
                          </td>
                          <td className="px-4 py-3 text-sm text-slate-600">
                            {api.formatDateTime(tx.Transaction_Date)}
                          </td>
                          <td className="px-4 py-3 text-sm text-slate-800">
                            {tx.Appointment?.Customer_Name || '-'}
                          </td>
                          <td className="px-4 py-3 text-sm text-slate-800">
                            {tx.Appointment?.Pet_Name || '-'}
                          </td>
                          <td className="px-4 py-3 text-sm text-slate-600">
                            {tx.Details?.map(d => d.Service_Name).join(', ') || '-'}
                          </td>
                          <td className="px-4 py-3 text-sm text-right font-medium text-slate-800">
                            {api.formatCurrency(tx.Total_Amount)}
                          </td>
                          <td className="px-4 py-3 text-sm text-right text-green-600">
                            {api.formatCurrency(tx.Paid_Amount)}
                          </td>
                          <td className="px-4 py-3 text-center">
                            <Badge variant={tx.Status_Name === 'Completed' || tx.Status_ID === 16 || tx.Status_ID === 8 ? 'completed' : 'pending'}>
                              {tx.Status_Name}
                            </Badge>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </Card>
          )}

          <Modal
            isOpen={Boolean(selectedInvoice)}
            onClose={() => setSelectedInvoice(null)}
            title="Invoice Details"
            size="md"
          >
            {selectedInvoice && (
              <div className="space-y-5">
                <div className="flex items-start justify-between gap-4">
                  <div>
                    <p className="text-sm text-slate-500">Invoice Number</p>
                    <p className="text-lg font-semibold text-primary-600">{selectedInvoice.Service_Invoice_Number}</p>
                  </div>
                  <Badge variant={selectedInvoice.Status_Name === 'Completed' || selectedInvoice.Status_ID === 16 || selectedInvoice.Status_ID === 8 ? 'completed' : 'pending'}>
                    {selectedInvoice.Status_Name}
                  </Badge>
                </div>
                <div className="grid grid-cols-2 gap-4 text-sm">
                  <div><p className="text-slate-500">Invoice date</p><p className="font-medium text-slate-800">{api.formatDateTime(selectedInvoice.Invoice_Date)}</p></div>
                  <div><p className="text-slate-500">Transaction date</p><p className="font-medium text-slate-800">{api.formatDateTime(selectedInvoice.Transaction_Date)}</p></div>
                  <div><p className="text-slate-500">Customer</p><p className="font-medium text-slate-800">{selectedInvoice.Appointment?.Customer_Name || '-'}</p></div>
                  <div><p className="text-slate-500">Pet</p><p className="font-medium text-slate-800">{selectedInvoice.Appointment?.Pet_Name || '-'}</p></div>
                </div>
                <div className="border-t border-slate-200 pt-4 space-y-2">
                  {selectedInvoice.Details?.map(detail => (
                    <div key={detail.Transaction_Detail_ID} className="flex justify-between text-sm">
                      <span className="text-slate-600">{detail.Service_Name}</span>
                      <span className="font-medium text-slate-800">{api.formatCurrency(detail.Unit_Price)}</span>
                    </div>
                  ))}
                </div>
                <div className="border-t border-slate-200 pt-4 space-y-2 text-sm">
                  <div className="flex justify-between"><span className="text-slate-500">Total</span><span className="font-semibold">{api.formatCurrency(selectedInvoice.Total_Amount)}</span></div>
                  <div className="flex justify-between text-green-600"><span>Paid</span><span>{api.formatCurrency(selectedInvoice.Paid_Amount)}</span></div>
                  <div className="flex justify-between text-red-600"><span>Balance</span><span>{api.formatCurrency(selectedInvoice.Balance)}</span></div>
                </div>
              </div>
            )}
          </Modal>

          {/* Summary Report */}
          {activeTab === 'summary' && summaryData && (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              {/* Revenue by Day */}
              <Card className="p-6">
                <h3 className="font-semibold text-slate-800 mb-4 flex items-center gap-2">
                  <Calendar className="w-5 h-5 text-primary-600" /> Revenue by Day
                </h3>
                
                {Object.keys(summaryData.byDay).length === 0 ? (
                  <p className="text-slate-500 text-center py-8">No data available</p>
                ) : (
                  <div className="space-y-3">
                    {Object.entries(summaryData.byDay)
                      .sort(([a], [b]) => b.localeCompare(a))
                      .map(([date, amount]) => {
                        const maxAmount = Math.max(...Object.values(summaryData.byDay));
                        const percentage = (amount / maxAmount) * 100;
                        return (
                          <div key={date}>
                            <div className="flex justify-between text-sm mb-1">
                              <span className="text-slate-600">{date}</span>
                              <span className="font-medium text-slate-800">{api.formatCurrency(amount)}</span>
                            </div>
                            <div className="h-2 bg-slate-100 rounded-full overflow-hidden">
                              <div 
                                className="h-full bg-primary-500 rounded-full transition-all"
                                style={{ width: `${percentage}%` }}
                              />
                            </div>
                          </div>
                        );
                      })}
                  </div>
                )}
              </Card>

              {/* Revenue by Service */}
              <Card className="p-6">
                <h3 className="font-semibold text-slate-800 mb-4 flex items-center gap-2">
                  <Scissors className="w-5 h-5 text-primary-600" /> Revenue by Service
                </h3>
                
                {Object.keys(summaryData.byService).length === 0 ? (
                  <p className="text-slate-500 text-center py-8">No data available</p>
                ) : (
                  <div className="space-y-3">
                    {Object.entries(summaryData.byService)
                      .sort(([,a], [,b]) => b - a)
                      .map(([service, amount]) => {
                        const maxAmount = Math.max(...Object.values(summaryData.byService));
                        const percentage = (amount / maxAmount) * 100;
                        return (
                          <div key={service}>
                            <div className="flex justify-between text-sm mb-1">
                              <span className="text-slate-600">{service}</span>
                              <span className="font-medium text-slate-800">{api.formatCurrency(amount)}</span>
                            </div>
                            <div className="h-2 bg-slate-100 rounded-full overflow-hidden">
                              <div 
                                className="h-full bg-teal-500 rounded-full transition-all"
                                style={{ width: `${percentage}%` }}
                              />
                            </div>
                          </div>
                        );
                      })}
                  </div>
                )}
              </Card>

              {/* Revenue by Payment Method */}
              <Card className="p-6 lg:col-span-2">
                <h3 className="font-semibold text-slate-800 mb-4 flex items-center gap-2">
                  <TrendingUp className="w-5 h-5 text-primary-600" /> Revenue by Payment Method
                </h3>
                
                {Object.keys(summaryData.byPaymentMethod).length === 0 ? (
                  <p className="text-slate-500 text-center py-8">No data available</p>
                ) : (
                  <div className="grid grid-cols-2 md:grid-cols-5 gap-4">
                    {Object.entries(summaryData.byPaymentMethod)
                      .sort(([,a], [,b]) => b - a)
                      .map(([method, amount]) => (
                        <div key={method} className="bg-slate-50 rounded-xl p-4 text-center">
                          <p className="text-sm text-slate-500 mb-1">{method}</p>
                          <p className="text-xl font-bold text-primary-600">{api.formatCurrency(amount)}</p>
                        </div>
                      ))}
                  </div>
                )}

                <div className="mt-6 pt-6 border-t border-slate-200">
                  <div className="flex justify-between items-center">
                    <span className="text-lg font-semibold text-slate-800">Total Revenue</span>
                    <span className="text-2xl font-bold text-primary-600">{api.formatCurrency(totalRevenue)}</span>
                  </div>
                </div>
              </Card>
            </div>
          )}

          {/* Statistical Report */}
          {activeTab === 'statistical' && statisticalData && (
            <div className="space-y-6">
              {/* Key Metrics */}
              <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
                <Card className="p-6 text-center">
                  <p className="text-3xl font-bold text-primary-600">{api.formatCurrency(statisticalData.totalRevenue)}</p>
                  <p className="text-sm text-slate-500 mt-1">Total Revenue</p>
                </Card>
                <Card className="p-6 text-center">
                  <p className="text-3xl font-bold text-green-600">{api.formatCurrency(statisticalData.avgTicket)}</p>
                  <p className="text-sm text-slate-500 mt-1">Average Ticket</p>
                </Card>
                <Card className="p-6 text-center">
                  <p className="text-3xl font-bold text-amber-600">{statisticalData.cancelRate}%</p>
                  <p className="text-sm text-slate-500 mt-1">Decline Rate</p>
                </Card>
                <Card className="p-6 text-center">
                  <p className="text-3xl font-bold text-slate-600">{statisticalData.totalAppointments}</p>
                  <p className="text-sm text-slate-500 mt-1">Total Appointments</p>
                </Card>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                {/* Top Services */}
                <Card className="p-6">
                  <h3 className="font-semibold text-slate-800 mb-4 flex items-center gap-2">
                    <Scissors className="w-5 h-5 text-primary-600" /> Top Services
                  </h3>
                  
                  {statisticalData.topServices.length === 0 ? (
                    <p className="text-slate-500 text-center py-8">No data available</p>
                  ) : (
                    <div className="space-y-4">
                      {statisticalData.topServices.map((service, i) => (
                        <div key={service.name} className="flex items-center gap-4">
                          <div className={`w-8 h-8 rounded-full flex items-center justify-center font-bold text-sm ${
                            i === 0 ? 'bg-amber-100 text-amber-700' :
                            i === 1 ? 'bg-slate-200 text-slate-600' :
                            i === 2 ? 'bg-orange-100 text-orange-700' :
                            'bg-slate-100 text-slate-500'
                          }`}>
                            {i + 1}
                          </div>
                          <div className="flex-1">
                            <p className="font-medium text-slate-800">{service.name}</p>
                            <p className="text-sm text-slate-500">{service.count} transactions</p>
                          </div>
                          <p className="font-bold text-primary-600">{api.formatCurrency(service.revenue)}</p>
                        </div>
                      ))}
                    </div>
                  )}
                </Card>

                {/* Top Groomers */}
                <Card className="p-6">
                  <h3 className="font-semibold text-slate-800 mb-4 flex items-center gap-2">
                    <UserCog className="w-5 h-5 text-primary-600" /> Top Groomers
                  </h3>
                  
                  {statisticalData.topGroomers.length === 0 ? (
                    <p className="text-slate-500 text-center py-8">No data available</p>
                  ) : (
                    <div className="space-y-4">
                      {statisticalData.topGroomers.map((groomer, i) => (
                        <div key={groomer.name} className="flex items-center gap-4">
                          <div className={`w-8 h-8 rounded-full flex items-center justify-center font-bold text-sm ${
                            i === 0 ? 'bg-amber-100 text-amber-700' :
                            i === 1 ? 'bg-slate-200 text-slate-600' :
                            i === 2 ? 'bg-orange-100 text-orange-700' :
                            'bg-slate-100 text-slate-500'
                          }`}>
                            {i + 1}
                          </div>
                          <div className="flex-1">
                            <p className="font-medium text-slate-800">{groomer.name}</p>
                            <p className="text-sm text-slate-500">{groomer.count} appointments</p>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </Card>
              </div>
            </div>
          )}
        </>
      )}
    </Shell>
  );
};

export default ReportsPage;
