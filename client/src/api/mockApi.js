// API Proxy Layer - Routes all calls to backend Express API
// This file now acts as a compatibility layer between frontend components and the backend
// All data operations go through HTTP calls to http://same server, /api
const API_BASE_URL = (import.meta.env.VITE_API_URL || '/api').replace(/\/$/, '');

// Helper function for API calls
const apiCall = async (url, options = {}) => {
  const headers = {
    'Content-Type': 'application/json',
    ...options.headers,
  };
  const token = typeof localStorage !== 'undefined' && localStorage.getItem('pawcare_token');
  if (token) headers.Authorization = `Bearer ${token}`;

  try {
    const response = await fetch(url, { ...options, headers });
    
    if (!response.ok) {
      const error = await response.json().catch(() => ({}));
      throw new Error(error.error || error.message || `API Error: ${response.status}`);
    }

    const data = await response.json();
    if (['POST', 'PUT', 'PATCH', 'DELETE'].includes(options.method) && typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent('pawcare:data-changed'));
    }
    return data;
  } catch (error) {
    // TypeError means fetch couldn't reach the server at all
    if (error instanceof TypeError || error.message === 'Failed to fetch') {
      const networkErr = new Error('Unable to reach the server. Please check that the backend is running on port 5000.');
      networkErr.isNetworkError = true;
      console.error('Network Error:', networkErr.message);
      throw networkErr;
    }
    console.error('API Call Error:', error.message);
    throw error;
  }
};


const apiGet = (url) => apiCall(url, { method: 'GET' });
const apiPost = (url, data) => apiCall(url, { method: 'POST', body: JSON.stringify(data) });
const apiPut = (url, data) => apiCall(url, { method: 'PUT', body: JSON.stringify(data) });
const apiPatch = (url, data) => apiCall(url, { method: 'PATCH', body: JSON.stringify(data) });
const apiDelete = (url) => apiCall(url, { method: 'DELETE' });

// ============ STATUS OPERATIONS ============
export const getStatuses = () => apiGet(`${API_BASE_URL}/statuses`);
export const getStatusesByAppliesTo = (appliesTo) => apiGet(`${API_BASE_URL}/statuses/by/${appliesTo}`);
export const getStatusById = (statusId) => apiGet(`${API_BASE_URL}/statuses/${statusId}`);

export const getStatusName = async (statusId) => {
  try {
    const status = await getStatusById(statusId);
    return status?.Status_Name || 'Unknown';
  } catch (e) {
    return 'Unknown';
  }
};

export const isStatusActive = async (statusId) => {
  const statusName = await getStatusName(statusId);
  return statusName === 'Active' || statusName === 'Available';
};

// ============ CUSTOMER OPERATIONS ============
export const getCustomers = () => apiGet(`${API_BASE_URL}/customers`);
export const getCustomerById = (customerId) => apiGet(`${API_BASE_URL}/customers/${customerId}`);
export const searchCustomers = (query) => apiGet(`${API_BASE_URL}/customers?search=${encodeURIComponent(query)}`);
export const createCustomer = (customerData) => apiPost(`${API_BASE_URL}/customers`, {
  ...customerData,
  firstName: customerData.firstName ?? customerData.First_Name,
  lastName: customerData.lastName ?? customerData.Last_Name,
  contactNumber: customerData.contactNumber ?? customerData.Contact_Number,
  email: customerData.email ?? customerData.Email
});
export const updateCustomer = (customerId, customerData) => apiPut(`${API_BASE_URL}/customers/${customerId}`, customerData);
export const toggleCustomerStatus = (customerId) => apiPatch(`${API_BASE_URL}/customers/${customerId}/status`, {});

// ============ PET OPERATIONS ============
export const getPets = () => apiGet(`${API_BASE_URL}/pets`);
export const getPetsByCustomer = (customerId) => apiGet(`${API_BASE_URL}/pets/customer/${customerId}`);
export const getPetById = (petId) => apiGet(`${API_BASE_URL}/pets/${petId}`);
export const createPet = (petData) => apiPost(`${API_BASE_URL}/pets`, {
  ...petData,
  customerId: petData.customerId ?? petData.Customer_ID,
  petName: petData.petName ?? petData.Pet_Name,
  species: petData.species ?? petData.Species,
  breed: petData.breed ?? petData.Breed,
  gender: petData.gender ?? petData.Gender,
  birthDate: petData.birthDate ?? petData.Birth_Date,
  color: petData.color ?? petData.Color,
  weightKg: petData.weightKg ?? petData.Weight_Kg,
  specialNotes: petData.specialNotes ?? petData.Special_Notes
});
export const updatePet = (petId, petData) => apiPut(`${API_BASE_URL}/pets/${petId}`, petData);
export const togglePetStatus = (petId) => apiPatch(`${API_BASE_URL}/pets/${petId}/status`, {});

// ============ GROOMER OPERATIONS ============
export const getGroomers = () => apiGet(`${API_BASE_URL}/groomers`);
export const getActiveGroomers = async () => {
  const groomers = await apiGet(`${API_BASE_URL}/groomers`);
  return groomers.filter(groomer => groomer.Status_ID === 3);
};
export const getGroomerById = (groomerId) => apiGet(`${API_BASE_URL}/groomers/${groomerId}`);
export const createGroomer = (groomerData) => apiPost(`${API_BASE_URL}/groomers`, groomerData);
export const updateGroomer = (groomerId, groomerData) => apiPut(`${API_BASE_URL}/groomers/${groomerId}`, groomerData);
export const toggleGroomerStatus = (groomerId) => apiPatch(`${API_BASE_URL}/groomers/${groomerId}/status`, {});

// ============ SERVICE OPERATIONS ============
export const getServices = () => apiGet(`${API_BASE_URL}/services`);
export const getAvailableServices = async () => {
  const services = await apiGet(`${API_BASE_URL}/services`);
  return services.filter(service => service.Status_ID === 3);
};
export const getServiceById = (serviceId) => apiGet(`${API_BASE_URL}/services/${serviceId}`);
export const createService = (serviceData) => apiPost(`${API_BASE_URL}/services`, serviceData);
export const updateService = (serviceId, serviceData) => apiPut(`${API_BASE_URL}/services/${serviceId}`, serviceData);
export const toggleServiceStatus = (serviceId) => apiPatch(`${API_BASE_URL}/services/${serviceId}/status`, {});
export const canDisableService = (serviceId) => apiGet(`${API_BASE_URL}/services/${serviceId}/can-disable`);

// ============ USER OPERATIONS ============
export const getUsers = () => apiGet(`${API_BASE_URL}/users`);
export const getUserById = (userId) => apiGet(`${API_BASE_URL}/users/${userId}`);
export const getUserByUsername = (username) => apiGet(`${API_BASE_URL}/users/username/${username}`);
export const login = (username, password) => apiPost(`${API_BASE_URL}/users/login`, { username, password });
export const createUser = (userData) => apiPost(`${API_BASE_URL}/users`, userData);
export const updateUser = (userId, userData) => apiPut(`${API_BASE_URL}/users/${userId}`, userData);
export const toggleUserStatus = (userId) => apiPatch(`${API_BASE_URL}/users/${userId}/status`, {});

// ============ APPOINTMENT OPERATIONS ============
export const formatApiDate = (value) => String(value || '').slice(0, 10);

export const formatDateTime = (value) => {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return String(value || '');
  const pad = number => String(number).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())} ${pad(date.getHours())}:${pad(date.getMinutes())}:${pad(date.getSeconds())}`;
};

export const formatApiTime = (value) => {
  const rawValue = String(value || '');
  const timeMatch = rawValue.match(/(?:T|^)(\d{2}):(\d{2})/);
  if (!timeMatch) return rawValue;
  const hours = Number(timeMatch[1]);
  const minutes = timeMatch[2];
  const suffix = hours >= 12 ? 'PM' : 'AM';
  const displayHours = hours % 12 || 12;
  return `${displayHours}:${minutes} ${suffix}`;
};

const parseTimeMinutes = (value) => {
  const match = String(value || '').match(/(?:T|^)(\d{1,2}):(\d{2})\s*(AM|PM)?/i);
  if (!match) return NaN;
  let hours = Number(match[1]);
  const minutes = Number(match[2]);
  const meridiem = match[3]?.toUpperCase();
  if (meridiem === 'PM' && hours < 12) hours += 12;
  if (meridiem === 'AM' && hours === 12) hours = 0;
  return hours * 60 + minutes;
};

const formatMinutesAsTime = minutes => {
  if (!Number.isFinite(minutes)) return '';
  const normalized = minutes % (24 * 60);
  const hours = Math.floor(normalized / 60);
  const displayHours = hours % 12 || 12;
  return `${displayHours}:${String(normalized % 60).padStart(2, '0')} ${hours >= 12 ? 'PM' : 'AM'}`;
};

const enrichAppointments = async (appointments) => {
  const [customers, pets, groomers] = await Promise.all([
    getCustomers(),
    getPets(),
    getGroomers()
  ]);
  return appointments.map(appointment => {
    const customer = customers.find(item => item.Customer_ID === appointment.Customer_ID);
    const pet = pets.find(item => item.Pet_ID === appointment.Pet_ID);
    const groomer = groomers.find(item => item.Groomer_ID === appointment.Groomer_ID);
    const services = appointment.Services || [];
    const totalPrice = Number(appointment.Total_Price || services.reduce((total, service) => total + Number(service.Unit_Price ?? service.Price ?? 0), 0));
    const totalDuration = Number(appointment.Total_Duration || services.reduce((total, service) => total + Number(service.Duration_Minutes || 0), 0));
    const startMinutes = parseTimeMinutes(appointment.Appointment_Time);

    return {
      ...appointment,
      Appointment_Date: formatApiDate(appointment.Appointment_Date),
      Appointment_Time: formatApiTime(appointment.Appointment_Time),
      End_Time: appointment.End_Time ? formatApiTime(appointment.End_Time) : formatMinutesAsTime(startMinutes + totalDuration),
      Customer_Name: appointment.Customer_Name || `${appointment.Customer_First_Name || customer?.First_Name || ''} ${appointment.Customer_Last_Name || customer?.Last_Name || ''}`.trim(),
      Customer_Contact: appointment.Customer_Contact || customer?.Contact_Number || '',
      Pet_Species: appointment.Pet_Species || pet?.Species || '',
      Groomer_Name: appointment.Groomer_Name || `${appointment.Groomer_First_Name || groomer?.First_Name || ''} ${appointment.Groomer_Last_Name || groomer?.Last_Name || ''}`.trim(),
      Total_Price: totalPrice,
      Total_Duration: totalDuration,
      Services: services
    };
  });
};

export const getAppointments = async () => enrichAppointments(await apiGet(`${API_BASE_URL}/appointments`));
export const getAppointmentById = async (appointmentId) => enrichAppointments([await apiGet(`${API_BASE_URL}/appointments/${appointmentId}`)]).then(([appointment]) => appointment);
export const getAppointmentsByDate = (date) => apiGet(`${API_BASE_URL}/appointments/date/${date}`);
export const getAppointmentsByGroomer = (groomerId, date = null) => {
  const url = date 
    ? `${API_BASE_URL}/appointments?groomerid=${groomerId}&date=${date}`
    : `${API_BASE_URL}/appointments?groomerid=${groomerId}`;
  return apiGet(url);
};
export const getAppointmentsByCustomer = (customerId) => apiGet(`${API_BASE_URL}/appointments?customerid=${customerId}`);
export const getCompletedAppointmentsForCashier = async () => {
  try {
    return enrichAppointments(await apiGet(`${API_BASE_URL}/appointments/completed/uninvoiced`));
  } catch (error) {
    if (error.message !== 'API Error: 404') throw error;
    const [appointments, transactions] = await Promise.all([getAppointments(), getTransactions()]);
    const invoicedAppointmentIds = new Set(transactions.map(transaction => transaction.Appointment_ID));
    return appointments.filter(appointment => (appointment.Status_ID === 13 || appointment.Status_Name === 'Completed') && !invoicedAppointmentIds.has(appointment.Appointment_ID));
  }
};
const timeToMinutes = (value) => {
  const rawValue = String(value || '').trim();
  const timeMatch = rawValue.match(/(\d{1,2}):(\d{2})\s*(AM|PM)?/i);
  if (!timeMatch) return NaN;
  let hours = Number(timeMatch[1]);
  const minutes = Number(timeMatch[2]);
  const meridiem = timeMatch[3]?.toUpperCase();
  if (meridiem === 'PM' && hours < 12) hours += 12;
  if (meridiem === 'AM' && hours === 12) hours = 0;
  return hours * 60 + minutes;
};

const minutesToTime = (minutes) => {
  const hours = Math.floor(minutes / 60) % 24;
  const remainingMinutes = String(minutes % 60).padStart(2, '0');
  return formatApiTime(`1970-01-01T${String(hours).padStart(2, '0')}:${remainingMinutes}:00.000Z`);
};

export const checkGroomerAvailability = async (groomerId, date, startTime, totalDuration) => {
  const startMinutes = timeToMinutes(startTime);
  const endMinutes = startMinutes + Number(totalDuration);
  const appointments = await getAppointments();
  const hasConflict = appointments.some(appointment => {
    if (appointment.Groomer_ID !== groomerId || appointment.Appointment_Date !== date || appointment.Status_Name !== 'Confirmed') {
      return false;
    }
    const appointmentStart = timeToMinutes(appointment.Appointment_Time);
    const appointmentEnd = timeToMinutes(appointment.End_Time);
    return startMinutes < appointmentEnd && endMinutes > appointmentStart;
  });

  return {
    available: !hasConflict,
    window: {
      start: minutesToTime(startMinutes),
      end: minutesToTime(endMinutes)
    }
  };
};
export const createAppointment = async (appointmentData, createdByUserId) => {
  try {
    const appointment = await apiPost(`${API_BASE_URL}/appointments`, {
        ...appointmentData,
        customerid: appointmentData.customerId ?? appointmentData.Customer_ID,
        petId: appointmentData.petId ?? appointmentData.Pet_ID,
        groomerId: appointmentData.groomerId ?? appointmentData.Groomer_ID,
        appointmentDate: appointmentData.appointmentDate ?? appointmentData.Appointment_Date,
        appointmentTime: appointmentData.appointmentTime ?? appointmentData.Appointment_Time,
        services: appointmentData.services ?? appointmentData.Services,
        createdBy: createdByUserId,
        createdByUserId
    });

    const appointmentId = appointment.Appointment_ID ?? appointment.appointmentId;
    const serviceIds = appointmentData.Services ?? appointmentData.services ?? [];
    if (appointmentId && typeof window !== 'undefined') {
        localStorage.setItem(`pawcare_appointment_services_${appointmentId}`, JSON.stringify(serviceIds));
    }
    return appointment;
  } catch (error) {
    const errorMsg = error.response?.data?.error || error.message || 'Failed to book appointment.';
    throw new Error(errorMsg);
  }
};
export const updateAppointmentStatus = async (appointmentId, statusId, confirmedBy) => {
  const appointment = await apiGet(`${API_BASE_URL}/appointments/${appointmentId}`);
  const backendStatusId = { 11: 5, 12: 6, 13: 8, 14: 7 }[statusId] || statusId;
  return apiPut(`${API_BASE_URL}/appointments/${appointmentId}`, {
    customerId: appointment.Customer_ID,
    petId: appointment.Pet_ID,
    groomerId: appointment.Groomer_ID,
    appointmentDate: formatApiDate(appointment.Appointment_Date),
    appointmentTime: String(appointment.Appointment_Time || '').match(/T(\d{2}:\d{2})/)?.[1] || appointment.Appointment_Time,
    statusId: backendStatusId,
    confirmedBy
  });
};
export const rescheduleAppointment = (appointmentId, newDate, newTime, newGroomerId) =>
  apiPut(`${API_BASE_URL}/appointments/${appointmentId}`, { 
    Appointment_Date: newDate, 
    Appointment_Time: newTime,
    Groomer_ID: newGroomerId
  });

// ============ TRANSACTION OPERATIONS ============
export const getTransactions = async () => {
  const transactions = await apiGet(`${API_BASE_URL}/transactions`);
  return Promise.all(transactions.map(async transaction => {
    try {
      const detailedTransaction = await getTransactionById(transaction.Transaction_Header_ID);
      return { ...transaction, ...detailedTransaction };
    } catch {
      return transaction;
    }
  }));
};
export const getTransactionById = (transactionId) => apiGet(`${API_BASE_URL}/transactions/${transactionId}`);
export const getTransactionByAppointment = async (appointmentId) => {
  try {
    return await apiGet(`${API_BASE_URL}/transactions/appointment/${appointmentId}`);
  } catch (error) {
    if (error.message === 'API Error: 404') return null;
    throw error;
  }
};
export const getPaymentsByTransaction = async (transactionId) => {
  try {
    return await apiGet(`${API_BASE_URL}/transactions/${transactionId}/payments`);
  } catch (error) {
    if (error.message === 'API Error: 404') return [];
    throw error;
  }
};
export const createTransaction = (appointmentId, processedByUserId, services = []) =>
  apiPost(`${API_BASE_URL}/transactions`, {
    appointmentId,
    services,
    processedByUserId,
    processedBy: processedByUserId,
    appointmentID: appointmentId,
    processedByUserID: processedByUserId,
    appointment_id: appointmentId,
    processed_by: processedByUserId
  }).then(transaction => ({
    ...transaction,
    Total_Amount: Number(transaction.Total_Amount ?? transaction.totalAmount ?? transaction.Total ?? 0),
    Paid_Amount: Number(transaction.Paid_Amount ?? transaction.paidAmount ?? transaction.Paid ?? 0)
  }));
export const createPayment = async (paymentData) => {
  try {
    return await apiPost(`${API_BASE_URL}/payments`, paymentData);
  } catch (error) {
    if (error.message !== 'API Error: 404') throw error;
    const transactionId = paymentData.Transaction_Header_ID;
    const paymentMethodIds = { Cash: 1, GCash: 2, Maya: 3, 'Bank Transfer': 4, Card: 5 };
    await apiPut(`${API_BASE_URL}/transactions/${transactionId}`, {
      statusId: ['GCash', 'Maya', 'Bank Transfer', 'Card'].includes(paymentData.Payment_Method) ? 5 : 8,
      paymentId: paymentMethodIds[paymentData.Payment_Method] || 1,
      paidAmount: Number(paymentData.Amount) || 0
    });
    return { Balance: 0, Amount: Number(paymentData.Amount) || 0 };
  }
};

// ============ NOTIFICATIONS & DASHBOARD ============
export const getNotifications = async () => {
  const appointments = await getAppointments();
  return appointments.map(appointment => ({
    id: `appointment-${appointment.Appointment_ID}-${appointment.Status_ID}`,
    message: `Appointment for ${appointment.Pet_Name || 'pet'} is ${appointment.Status_Name?.toLowerCase() || 'updated'}.`,
    detail: `${appointment.Appointment_Date} at ${appointment.Appointment_Time}`,
    time: appointment.Date_Created,
    href: `/appointments/${appointment.Appointment_ID}`,
    appointmentId: appointment.Appointment_ID,
    groomerId: appointment.Groomer_ID
  }));
};
export const getDashboardData = async (userRole, userId) => {
  const [appointmentsResult, transactionsResult] = await Promise.allSettled([
    getAppointments(),
    getTransactions()
  ]);
  if (appointmentsResult.status === 'rejected') throw appointmentsResult.reason;
  const appointments = appointmentsResult.value;
  const transactions = transactionsResult.status === 'fulfilled' ? transactionsResult.value : [];
  const visibleAppointments = userRole === 'Groomer'
    ? appointments.filter(appointment => appointment.Groomer_ID === userId)
    : appointments;
  const now = new Date();
  const today = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
  const todayAppointments = visibleAppointments.filter(appointment =>
    String(appointment.Appointment_Date).slice(0, 10) === today
  );
  const statusCounts = todayAppointments.reduce((counts, appointment) => {
    const rawStatus = appointment.Status_Name?.toLowerCase();
    const status = rawStatus === 'declined' ? 'cancelled' : rawStatus;
    if (status === 'pending' || status === 'confirmed' || status === 'completed' || status === 'cancelled') {
      counts[status] += 1;
    }
    return counts;
  }, { pending: 0, confirmed: 0, completed: 0, cancelled: 0 });
  const upcomingAppointments = visibleAppointments.filter(appointment =>
    String(appointment.Appointment_Date).slice(0, 10) >= today &&
    !['declined', 'cancelled', 'completed'].includes(String(appointment.Status_Name || '').toLowerCase())
  );
  const byGroomer = upcomingAppointments.reduce((groups, appointment) => {
    const groomerId = String(appointment.Groomer_ID);
    groups[groomerId] = [...(groups[groomerId] || []), appointment];
    return groups;
  }, {});
  const todayTransactions = transactions.filter(transaction =>
    String(transaction.Transaction_Date || transaction.Date_Created || '').slice(0, 10) === today
  );
  const paidAmounts = await Promise.all(todayTransactions.map(async transaction => {
    const directAmount = Number(transaction.Paid_Amount ?? transaction.Paid ?? transaction.Amount);
    if (Number.isFinite(directAmount) && directAmount > 0) return directAmount;
    const payments = await getPaymentsByTransaction(transaction.Transaction_Header_ID);
    return payments.reduce((sum, payment) => sum + Number(payment.Amount || 0), 0);
  }));
  const todayRevenue = paidAmounts.reduce((total, amount) => total + amount, 0);

  return {
    todayAppointments,
    today,
    byGroomer,
    statusCounts,
    todayRevenue,
    appointmentCount: todayAppointments.length
  };
};

// ============ REPORTS ============
const isDateInRange = (value, startDate, endDate) => {
  const date = String(value || '').slice(0, 10);
  return date >= startDate && date <= endDate;
};

const getFallbackReportTransactions = async () => {
  const [transactions, appointments] = await Promise.all([getTransactions(), getAppointments()]);
  const reportTransactions = await Promise.all(transactions.map(async transaction => {
    const appointmentId = transaction.Appointment_ID ?? transaction.appointmentId;
    const appointment = transaction.Appointment || appointments.find(item => item.Appointment_ID === appointmentId);
    const payments = await getPaymentsByTransaction(transaction.Transaction_Header_ID);
    const details = transaction.Details?.length ? transaction.Details : appointment?.Services || [];
    const detailTotal = details.reduce((sum, detail) => sum + Number(detail.Unit_Price ?? detail.Price ?? 0), 0);
    const totalAmount = Number(transaction.Total_Amount) > 0
      ? Number(transaction.Total_Amount)
      : Number(appointment?.Total_Price || detailTotal);
    const paidAmount = Number(transaction.Paid_Amount ?? transaction.Paid ?? payments.reduce((sum, payment) => sum + Number(payment.Amount || 0), 0));

    return {
      ...transaction,
      Appointment_ID: appointmentId,
      Appointment: appointment || null,
      Details: details,
      Total_Amount: totalAmount,
      Paid_Amount: paidAmount,
      Balance: Math.max(0, totalAmount - paidAmount),
      Status_Name: transaction.Status_Name || (paidAmount >= totalAmount ? 'Completed' : 'Pending'),
      Transaction_Date: transaction.Transaction_Date || transaction.Date_Created || appointment?.Appointment_Date,
      Invoice_Date: transaction.Invoice_Date || transaction.Transaction_Date,
      Payments: payments.length > 0
        ? payments
        : transaction.Payment_Method && paidAmount > 0
          ? [{ Payment_Method: transaction.Payment_Method, Amount: paidAmount }]
          : []
    };
  }));

  return reportTransactions;
};

export const getReportDetailed = async (startDate, endDate) => {
  try {
    return await apiGet(`${API_BASE_URL}/reports/detailed?startDate=${startDate}&endDate=${endDate}`);
  } catch (error) {
    if (error.message === 'API Error: 404') {
      const transactions = await getFallbackReportTransactions();
      return transactions.filter(transaction => isDateInRange(transaction.Transaction_Date, startDate, endDate));
    }
    throw error;
  }
};
export const getReportSummary = async (startDate, endDate) => {
  try {
    return await apiGet(`${API_BASE_URL}/reports/summary?startDate=${startDate}&endDate=${endDate}`);
  } catch (error) {
    if (error.message === 'API Error: 404') {
      const transactions = (await getFallbackReportTransactions())
        .filter(transaction => isDateInRange(transaction.Transaction_Date, startDate, endDate));
      const summary = { byDay: {}, byService: {}, byPaymentMethod: {} };
      transactions.forEach(transaction => {
        const date = String(transaction.Transaction_Date || '').slice(0, 10);
        if (transaction.Paid_Amount > 0) summary.byDay[date] = (summary.byDay[date] || 0) + transaction.Paid_Amount;
        if (transaction.Paid_Amount <= 0) return;
        transaction.Details.forEach(detail => {
          const serviceName = detail.Service_Name || detail.name || `Service ${detail.Service_ID || ''}`;
          summary.byService[serviceName] = (summary.byService[serviceName] || 0) + Number(detail.Unit_Price ?? detail.Price ?? 0);
        });
        transaction.Payments.forEach(payment => {
          const method = payment.Payment_Method || 'Other';
          summary.byPaymentMethod[method] = (summary.byPaymentMethod[method] || 0) + Number(payment.Amount || 0);
        });
      });
      return summary;
    }
    throw error;
  }
};
export const getReportStatistical = async () => {
  try {
    return await apiGet(`${API_BASE_URL}/reports/statistical`);
  } catch (error) {
    if (error.message === 'API Error: 404') {
      const [transactions, appointments] = await Promise.all([
        getFallbackReportTransactions(),
        getAppointments()
      ]);
      const serviceTotals = {};
      transactions.filter(transaction => transaction.Paid_Amount > 0).forEach(transaction => transaction.Details.forEach(detail => {
        const name = detail.Service_Name || detail.name || `Service ${detail.Service_ID || ''}`;
        const entry = serviceTotals[name] || { name, count: 0, revenue: 0 };
        entry.count += 1;
        entry.revenue += Number(detail.Unit_Price ?? detail.Price ?? 0);
        serviceTotals[name] = entry;
      }));
      const completedAppointments = appointments.filter(appointment => appointment.Status_ID === 8 || appointment.Status_Name === 'Completed');
      const groomerTotals = completedAppointments.reduce((groups, appointment) => {
        const name = appointment.Groomer_Name || 'Unassigned';
        groups[name] = (groups[name] || 0) + 1;
        return groups;
      }, {});
      const totalRevenue = transactions.reduce((sum, transaction) => sum + transaction.Paid_Amount, 0);
      return {
        topServices: Object.values(serviceTotals).sort((a, b) => b.revenue - a.revenue),
        topGroomers: Object.entries(groomerTotals).map(([name, count]) => ({ name, count })).sort((a, b) => b.count - a.count),
        cancelRate: appointments.length ? (appointments.filter(appointment => appointment.Status_ID === 7 || appointment.Status_Name === 'Declined').length / appointments.length) * 100 : 0,
        avgTicket: transactions.length ? totalRevenue / transactions.length : 0,
        totalRevenue,
        totalAppointments: appointments.length
      };
    }
    throw error;
  }
};

// ============ PRESENTATION HELPERS (Frontend-only utilities) ============
export const formatCurrency = (amount) => {
  const safeAmount = Number(amount);
  return new Intl.NumberFormat('en-PH', {
    style: 'currency',
    currency: 'PHP'
  }).format(Number.isFinite(safeAmount) ? safeAmount : 0);
};

export const formatPhone = (number) => {
  if (!number) return '';
  const digits = number.replace(/\D/g, '');
  if (digits.length === 11) {
    return `${digits.slice(0, 4)}-${digits.slice(4, 7)}-${digits.slice(7)}`;
  }
  return number;
};
