import React, { useState, useEffect } from 'react';
import { Shell } from '../components/layout/Shell';
import { Card } from '../components/common/Card';
import { Button } from '../components/common/Button';
import { Input, Select } from '../components/common/Input';
import { Modal } from '../components/common/Modal';
import { Badge } from '../components/common/Badge';
import { Loading } from '../components/common/Loading';
import { EmptyState } from '../components/common/EmptyState';
import { useAuth } from '../context/AuthContext';
import { useApp } from '../context/AppContext';
import * as api from '../api/mockApi';
import { 
  Receipt, CheckCircle, CreditCard, Banknote, Smartphone, 
  ArrowLeft, Printer, X, AlertCircle, Plus, PawPrint
} from 'lucide-react';

export const CashierPage = () => {
  const { user } = useAuth();
  const { addToast } = useApp();
  
  const [queue, setQueue] = useState([]);
  const [paidList, setPaidList] = useState([]);
  const [selectedAppointment, setSelectedAppointment] = useState(null);
  const [transaction, setTransaction] = useState(null);
  const [payments, setPayments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showPaymentModal, setShowPaymentModal] = useState(false);
  const [showReceiptModal, setShowReceiptModal] = useState(false);
  const [paymentData, setPaymentData] = useState({
    Amount: '',
    Payment_Method: 'Cash',
    Reference_Num: ''
  });
  const [errors, setErrors] = useState({});
  const [processing, setProcessing] = useState(false);

  useEffect(() => {
    loadQueue();
    const refreshQueue = () => loadQueue(false);
    window.addEventListener('pawcare:data-changed', refreshQueue);
    return () => {
      window.removeEventListener('pawcare:data-changed', refreshQueue);
    };
  }, []);

  const loadQueue = async (showLoading = true) => {
    if (showLoading) setLoading(true);
    try {
      const data = await api.getCompletedAppointmentsForCashier();
      setQueue(data);
      try {
        const txs = await api.getTransactions();
        setPaidList(
          txs
            .filter(t => Number(t.Status_ID) === 8 || t.Status_Name === 'Completed' || t.Status_Name === 'Paid')
            .sort((a, b) => Number(b.Transaction_Header_ID) - Number(a.Transaction_Header_ID))
            .slice(0, 10)
        );
      } catch (e) {
        setPaidList([]);
      }
    } catch (error) {
      addToast(error.message, 'error');
    } finally {
      setLoading(false);
    }
  };

  const handleSelectAppointment = async (appointment) => {
    setSelectedAppointment(appointment);
    // Check if already has transaction
    const existingTx = await api.getTransactionByAppointment(appointment.Appointment_ID);
    if (existingTx) {
      setTransaction(existingTx);
      setPayments(await api.getPaymentsByTransaction(existingTx.Transaction_Header_ID));
    } else {
      setTransaction(null);
      setPayments([]);
    }
  };

  const handleSelectPaid = async (tx) => {
    let apt = null;
    try {
      const all = await api.getAppointments();
      apt = all.find(a => a.Appointment_ID === tx.Appointment_ID) || null;
    } catch (e) { /* fall back to transaction data */ }
    const details = tx.Details || [];
    const total = Number(tx.Total_Amount) || details.reduce((sum, d) => sum + Number(d.Unit_Price || 0), 0);
    setSelectedAppointment({
      ...(apt || {}),
      Appointment_ID: tx.Appointment_ID,
      Pet_Name: apt?.Pet_Name || tx.Pet_Name,
      Customer_Name: apt?.Customer_Name || `${tx.First_Name || ''} ${tx.Last_Name || ''}`.trim(),
      Customer_Contact: apt?.Customer_Contact,
      Services: details.length ? details : (apt?.Services || []),
      Total_Price: total
    });
    setTransaction({ ...tx, Total_Amount: total, Paid_Amount: total });
    setPayments(await api.getPaymentsByTransaction(tx.Transaction_Header_ID));
  };

  const handleGenerateInvoice = async () => {
    setProcessing(true);
    try {
      const tx = await api.createTransaction(selectedAppointment.Appointment_ID, user.User_ID, selectedAppointment.Services || []);
      tx.Total_Amount = Number(tx.Total_Amount) || Number(selectedAppointment.Total_Price) || 0;
      tx.Paid_Amount = Number(tx.Paid_Amount) || 0;
      setTransaction(tx);
      setPayments([]);
      addToast('Invoice generated successfully', 'success');
      loadQueue(false);
    } catch (error) {
      addToast(error.message, 'error');
    } finally {
      setProcessing(false);
    }
  };

  const handleProcessPayment = async () => {
    const errors = {};
    
    if (!paymentData.Amount || parseFloat(paymentData.Amount) <= 0) {
      errors.Amount = 'Amount must be greater than 0';
    } else if (parseFloat(paymentData.Amount) < balance - 0.005) {
      errors.Amount = `Payment must cover the full balance (${api.formatCurrency(balance)})`;
    }
    
    if (!paymentData.Payment_Method) {
      errors.Payment_Method = 'Payment method is required';
    }
    
    if (['GCash', 'Maya', 'Bank Transfer', 'Card'].includes(paymentData.Payment_Method) && !paymentData.Reference_Num) {
      errors.Reference_Num = 'Reference number is required for electronic payments';
    }
    
    if (Object.keys(errors).length > 0) {
      setErrors(errors);
      return;
    }

    setProcessing(true);
    setErrors({});

    try {
      const result = await api.createPayment({
        Transaction_Header_ID: transaction.Transaction_Header_ID,
        Amount: parseFloat(paymentData.Amount),
        Payment_Method: paymentData.Payment_Method,
        Reference_Num: paymentData.Reference_Num
      });

      // Update payments list
      const updatedPayments = await api.getPaymentsByTransaction(transaction.Transaction_Header_ID);
      setPayments(updatedPayments);

      // Refresh transaction
      const updatedTx = await api.getTransactionById(transaction.Transaction_Header_ID);
      setTransaction({
        ...updatedTx,
        Total_Amount: Number(updatedTx.Total_Amount) || totalAmount,
        Paid_Amount: result.Balance <= 0
          ? totalAmount
          : Number(updatedTx.Paid_Amount) || paidAmount
      });

      // Check if fully paid
      if (result.Balance <= 0) {
        setShowPaymentModal(false);
        setShowReceiptModal(true);
        addToast('Payment completed!', 'success');
      } else {
        addToast(`Payment recorded. Balance: ${api.formatCurrency(result.Balance)}`, 'info');
      }

      // Reset payment form
      setPaymentData({ Amount: '', Payment_Method: 'Cash', Reference_Num: '' });
      loadQueue(false);
    } catch (error) {
      setErrors({ general: error.message });
    } finally {
      setProcessing(false);
    }
  };

  const handlePrintReceipt = () => {
    window.print();
  };

  const totalAmount = Number(transaction?.Total_Amount) || Number(selectedAppointment?.Total_Price) || 0;
  const paidAmount = Number(transaction?.Paid_Amount) || 0;
  const balance = transaction ? Math.max(0, totalAmount - paidAmount) : 0;
  const isFullyPaid = balance <= 0;
  const processedByName =
    transaction?.Processed_By_Name ||
    [transaction?.Processed_By_First, transaction?.Processed_By_Last].filter(Boolean).join(' ') ||
    [user?.First_Name, user?.Last_Name].filter(Boolean).join(' ') ||
    'N/A';

  if (loading) {
    return (
      <Shell>
        <Loading text="Loading cashier queue..." />
      </Shell>
    );
  }

  return (
    <Shell>
      <div className="mb-6">
        <h1 className="text-2xl font-bold text-slate-800">Cashier Queue</h1>
        <p className="text-slate-500 mt-1">Process payments for completed appointments</p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Queue List */}
        <Card className="p-4">
          <h2 className="text-lg font-semibold text-slate-800 mb-4 flex items-center gap-2">
            <Receipt className="w-5 h-5" /> Completed Appointments
          </h2>

          {queue.length === 0 ? (
            <EmptyState
              title="No appointments ready"
              description="Completed appointments will appear here for payment processing"
              icon={CheckCircle}
            />
          ) : (
            <div className="space-y-3">
              {queue.map(apt => (
                <div 
                  key={apt.Appointment_ID}
                  onClick={() => handleSelectAppointment(apt)}
                  className={`p-4 rounded-xl cursor-pointer transition-all ${
                    selectedAppointment?.Appointment_ID === apt.Appointment_ID
                      ? 'bg-primary-50 border-2 border-primary-300'
                      : 'bg-slate-50 hover:bg-slate-100'
                  }`}
                >
                  <div className="flex items-center justify-between mb-2">
                    <span className="font-semibold text-slate-800">
                      {apt.Pet_Name}
                    </span>
                    <Badge variant="completed">Ready</Badge>
                  </div>
                  <p className="text-sm text-slate-600">{apt.Customer_Name}</p>
                  <div className="flex items-center justify-between mt-2 text-sm">
                    <span className="text-slate-500">{apt.Appointment_Date}</span>
                    <span className="font-medium text-primary-600">
                      {api.formatCurrency(apt.Total_Price)}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          )}

          {paidList.length > 0 && (
            <div className="mt-6">
              <h3 className="text-sm font-semibold text-slate-500 mb-3">Recently Paid</h3>
              <div className="space-y-2">
                {paidList.map(tx => (
                  <div
                    key={tx.Transaction_Header_ID}
                    onClick={() => handleSelectPaid(tx)}
                    className={`p-3 rounded-xl cursor-pointer transition-all ${
                      transaction?.Transaction_Header_ID === tx.Transaction_Header_ID
                        ? 'bg-primary-50 border-2 border-primary-300'
                        : 'bg-slate-50 hover:bg-slate-100'
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-medium text-slate-800">{tx.Pet_Name}</span>
                      <Badge variant="completed">Paid</Badge>
                    </div>
                    <div className="flex items-center justify-between mt-1 text-sm text-slate-500">
                      <span>{tx.Service_Invoice_Number}</span>
                      <span>{api.formatCurrency(tx.Total_Amount)}</span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </Card>

        {/* Transaction Panel */}
        <Card className="p-4">
          {!selectedAppointment ? (
            <div className="flex flex-col items-center justify-center py-16 text-center">
              <Receipt className="w-16 h-16 text-slate-200 mb-4" />
              <p className="text-slate-500">Select an appointment to process payment</p>
            </div>
          ) : (
            <div className="space-y-6">
              {/* Appointment Info */}
              <div>
                <h3 className="text-lg font-semibold text-slate-800 mb-3">
                  {selectedAppointment.Pet_Name}
                </h3>
                <p className="text-slate-600">{selectedAppointment.Customer_Name}</p>
                <p className="text-sm text-slate-500">{api.formatPhone(selectedAppointment.Customer_Contact)}</p>
              </div>

              {/* Invoice */}
              <div className="bg-slate-50 rounded-xl p-4">
                <div className="flex items-center justify-between mb-4">
                  <span className="text-sm text-slate-500">Invoice</span>
                  <span className="font-semibold text-slate-800">
                    {transaction?.Service_Invoice_Number || 'Not generated'}
                  </span>
                </div>

                <div className="space-y-2 mb-4">
                  {selectedAppointment.Services?.map((service, i) => (
                    <div key={i} className="flex items-center justify-between text-sm">
                      <span className="text-slate-600">{service.Service_Name}</span>
                      <span className="font-medium">{api.formatCurrency(service.Unit_Price)}</span>
                    </div>
                  ))}
                </div>

                <div className="border-t border-slate-200 pt-3">
                  <div className="flex items-center justify-between">
                    <span className="font-semibold text-slate-800">Total</span>
                    <span className="text-xl font-bold text-primary-600">
                      {api.formatCurrency(selectedAppointment.Total_Price)}
                    </span>
                  </div>
                </div>
              </div>

              {/* Payment Status */}
              {transaction && (
                <div className="bg-slate-50 rounded-xl p-4">
                  <h4 className="font-semibold text-slate-800 mb-3">Payment Summary</h4>
                  
                  {payments.length > 0 && (
                    <div className="space-y-2 mb-4">
                      {payments.map((payment, i) => (
                        <div key={i} className="flex items-center justify-between text-sm p-2 bg-green-50 rounded-lg">
                          <span className="text-green-700">{payment.Payment_Method}</span>
                          <span className="font-medium text-green-700">{api.formatCurrency(payment.Amount)}</span>
                        </div>
                      ))}
                    </div>
                  )}

                  <div className="flex items-center justify-between">
                    <span className="text-slate-600">Balance</span>
                    <span className={`text-xl font-bold ${isFullyPaid ? 'text-green-600' : 'text-red-600'}`}>
                      {api.formatCurrency(Math.max(0, balance))}
                    </span>
                  </div>

                  {isFullyPaid && (
                    <div className="mt-4 p-3 bg-green-100 rounded-lg flex items-center gap-2">
                      <CheckCircle className="w-5 h-5 text-green-600" />
                      <span className="font-medium text-green-800">Payment Complete</span>
                    </div>
                  )}
                </div>
              )}

              {/* Actions */}
              <div className="flex gap-3">
                {!transaction ? (
                  <Button 
                    onClick={handleGenerateInvoice}
                    loading={processing}
                    className="flex-1"
                  >
                    Generate Invoice
                  </Button>
                ) : !isFullyPaid ? (
                  <Button 
                    onClick={() => setShowPaymentModal(true)}
                    className="flex-1"
                  >
                    Process Payment
                  </Button>
                ) : (
                  <Button 
                    variant="secondary"
                    onClick={() => setShowReceiptModal(true)}
                    className="flex-1"
                  >
                    View Receipt
                  </Button>
                )}
              </div>
            </div>
          )}
        </Card>
      </div>

      {/* Payment Modal */}
      <Modal
        isOpen={showPaymentModal}
        onClose={() => { setShowPaymentModal(false); setErrors({}); }}
        title="Process Payment"
        size="sm"
      >
        <div className="space-y-4">
          {errors.general && (
            <div className="p-3 bg-red-50 border border-red-200 rounded-lg text-sm text-red-600">
              {errors.general}
            </div>
          )}

          <div className="bg-amber-50 border border-amber-200 rounded-lg p-3">
            <p className="text-sm text-amber-800">
              <span className="font-medium">Amount Due:</span> {api.formatCurrency(balance)}
            </p>
          </div>

          <Select
            label="Payment Method"
            value={paymentData.Payment_Method}
            onChange={(e) => setPaymentData(prev => ({ ...prev, Payment_Method: e.target.value }))}
            options={[
              { value: 'Cash', label: 'Cash', icon: Banknote },
              { value: 'GCash', label: 'GCash', icon: Smartphone },
              { value: 'Maya', label: 'Maya', icon: Smartphone },
              { value: 'Bank Transfer', label: 'Bank Transfer', icon: Banknote },
              { value: 'Card', label: 'Card', icon: CreditCard }
            ]}
          />
          {errors.Payment_Method && (
            <p className="text-sm text-red-500 -mt-3">{errors.Payment_Method}</p>
          )}

          <Input
            label="Amount"
            type="number"
            step="0.01"
            min="0"
            value={paymentData.Amount}
            onChange={(e) => setPaymentData(prev => ({ ...prev, Amount: e.target.value }))}
            placeholder="0.00"
          />
          {errors.Amount && (
            <p className="text-sm text-red-500 -mt-3">{errors.Amount}</p>
          )}

          {['GCash', 'Maya', 'Bank Transfer', 'Card'].includes(paymentData.Payment_Method) && (
            <Input
              label="Reference Number"
              value={paymentData.Reference_Num}
              onChange={(e) => setPaymentData(prev => ({ ...prev, Reference_Num: e.target.value }))}
              placeholder="Enter reference number"
            />
          )}
          {errors.Reference_Num && (
            <p className="text-sm text-red-500 -mt-3">{errors.Reference_Num}</p>
          )}

          <div className="flex gap-3 pt-4">
            <Button 
              variant="ghost"
              onClick={() => { setShowPaymentModal(false); setErrors({}); }}
              className="flex-1"
            >
              Cancel
            </Button>
            <Button 
              onClick={handleProcessPayment}
              loading={processing}
              className="flex-1"
            >
              Record Payment
            </Button>
          </div>
        </div>
      </Modal>

      {/* Receipt Modal */}
      <Modal
        isOpen={showReceiptModal}
        onClose={() => setShowReceiptModal(false)}
        title="Payment Receipt"
        size="sm"
      >
        {transaction && selectedAppointment && (
          <div className="space-y-4">
            <div className="text-center border-b border-slate-200 pb-4">
              <div className="w-12 h-12 bg-primary-100 rounded-full flex items-center justify-center mx-auto mb-2">
                <svg viewBox="0 0 100 100" className="w-7 h-7 text-primary-600">
                  <circle cx="50" cy="65" r="20" fill="currentColor"/>
                  <circle cx="30" cy="40" r="10" fill="currentColor"/>
                  <circle cx="70" cy="40" r="10" fill="currentColor"/>
                  <circle cx="20" cy="60" r="8" fill="currentColor"/>
                  <circle cx="80" cy="60" r="8" fill="currentColor"/>
                </svg>
              </div>
              <h3 className="font-bold text-lg text-slate-800">PawCare Pet Grooming</h3>
              <p className="text-sm text-slate-500">Pet Grooming Services</p>
            </div>

            <div className="text-center">
              <Badge variant="completed" className="text-sm px-3 py-1">PAID</Badge>
            </div>

            <div className="text-center">
              <p className="text-sm text-slate-500">Invoice Number</p>
              <p className="font-semibold text-slate-800">{transaction.Service_Invoice_Number}</p>
            </div>

            <div className="bg-slate-50 rounded-lg p-4 space-y-2">
              <div className="flex justify-between text-sm">
                <span className="text-slate-600">Date</span>
                <span className="text-slate-800">{api.formatDateTime(transaction.Invoice_Date)}</span>
              </div>
              <div className="flex justify-between text-sm">
                <span className="text-slate-600">Customer</span>
                <span className="text-slate-800">{selectedAppointment.Customer_Name}</span>
              </div>
              <div className="flex justify-between text-sm">
                <span className="text-slate-600">Pet</span>
                <span className="text-slate-800">{selectedAppointment.Pet_Name}</span>
              </div>
              <div className="flex justify-between text-sm">
                <span className="text-slate-600">Processed By</span>
                <span className="text-slate-800">{processedByName}</span>
              </div>
            </div>

            <div className="border-t border-slate-200 pt-4">
              {payments.map((payment, i) => (
                <div key={i} className="flex justify-between text-sm mb-1">
                  <span className="text-slate-600">{payment.Payment_Method}</span>
                  <span className="text-slate-800">{api.formatCurrency(payment.Amount)}</span>
                </div>
              ))}
              <div className="flex justify-between font-bold text-lg mt-3 pt-3 border-t border-slate-200">
                <span>Total</span>
                <span className="text-primary-600">{api.formatCurrency(transaction.Total_Amount)}</span>
              </div>
            </div>

            <p className="text-center text-xs text-slate-400 mt-4">
              Thank you for choosing PawCare!
            </p>

            <div className="flex gap-3 pt-4">
              <Button 
                variant="secondary"
                onClick={handlePrintReceipt}
                className="flex-1 flex items-center justify-center gap-2"
              >
                <Printer className="w-4 h-4" /> Print
              </Button>
              <Button 
                onClick={() => { setShowReceiptModal(false); loadQueue(false); }}
                className="flex-1"
              >
                Done
              </Button>
            </div>
          </div>
        )}
      </Modal>
    </Shell>
  );
};

export default CashierPage;
