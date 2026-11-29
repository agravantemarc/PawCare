// Validation functions for PawCare

// Phone number validation (Philippine format)
export const validatePhone = (phone) => {
  if (!phone) return 'Phone number is required';
  const digits = phone.replace(/\D/g, '');
  if (digits.length < 10 || digits.length > 11) {
    return 'Phone number must be 10-11 digits';
  }
  if (digits.length === 11 && !digits.startsWith('09')) {
    return 'Phone number must start with 09';
  }
  return null;
};

// Email validation
export const isValidEmail = (email) => {
  const value = String(email || '').trim();
  return value.length <= 254 && /^(?!.*\.\.)[A-Za-z0-9](?:[A-Za-z0-9._%+-]*[A-Za-z0-9])?@(?:[A-Za-z0-9](?:[A-Za-z0-9-]*[A-Za-z0-9])?\.)+[A-Za-z]{2,}$/.test(value);
};

export const validateEmail = (email) => {
  if (!email) return null; // Email is optional in most cases
  if (!isValidEmail(email)) {
    return 'Invalid email format';
  }
  return null;
};

// Customer validation
export const validateCustomer = (data) => {
  const errors = [];
  
  if (!data.First_Name || data.First_Name.trim().length === 0) {
    errors.push('First name is required');
  } else if (data.First_Name.length > 50) {
    errors.push('First name must be 50 characters or less');
  }
  
  if (!data.Last_Name || data.Last_Name.trim().length === 0) {
    errors.push('Last name is required');
  } else if (data.Last_Name.length > 50) {
    errors.push('Last name must be 50 characters or less');
  }
  
  const phoneError = validatePhone(data.Contact_Number);
  if (phoneError) errors.push(phoneError);
  
  const emailError = validateEmail(data.Email);
  if (emailError) errors.push(emailError);
  
  return errors;
};

// Pet validation
export const validatePet = (data) => {
  const errors = [];
  
  if (!data.Customer_ID) {
    errors.push('Customer is required');
  }
  
  if (!data.Pet_Name || data.Pet_Name.trim().length === 0) {
    errors.push('Pet name is required');
  } else if (data.Pet_Name.length > 20) {
    errors.push('Pet name must be 20 characters or less');
  }
  
  if (!data.Species || data.Species.trim().length === 0) {
    errors.push('Species is required');
  } else if (data.Species.length > 30) {
    errors.push('Species must be 30 characters or less');
  }
  
  if (data.Breed && data.Breed.length > 20) {
    errors.push('Breed must be 20 characters or less');
  }
  
  if (data.Gender && data.Gender.length > 10) {
    errors.push('Gender must be 10 characters or less');
  }
  
  if (data.Weight_Kg !== undefined && data.Weight_Kg !== null && data.Weight_Kg !== '') {
    const weight = parseFloat(data.Weight_Kg);
    if (isNaN(weight) || weight < 0 || weight > 999.99) {
      errors.push('Weight must be between 0.00 and 999.99');
    }
  }
  
  if (data.Special_Notes && data.Special_Notes.length > 255) {
    errors.push('Special notes must be 255 characters or less');
  }
  
  return errors;
};

// Groomer validation
export const validateGroomer = (data) => {
  const errors = [];
  
  if (!data.First_Name || data.First_Name.trim().length === 0) {
    errors.push('First name is required');
  }
  
  if (!data.Last_Name || data.Last_Name.trim().length === 0) {
    errors.push('Last name is required');
  }
  
  const phoneError = validatePhone(data.Contact_Number);
  if (phoneError) errors.push(phoneError);
  
  const emailError = validateEmail(data.Email);
  if (emailError) errors.push(emailError);
  
  if (data.Specialization && data.Specialization.length > 100) {
    errors.push('Specialization must be 100 characters or less');
  }
  
  return errors;
};

// Service validation
export const validateService = (data) => {
  const errors = [];
  
  if (!data.Service_Name || data.Service_Name.trim().length === 0) {
    errors.push('Service name is required');
  } else if (data.Service_Name.length > 30) {
    errors.push('Service name must be 30 characters or less');
  }
  
  if (data.Description && data.Description.length > 100) {
    errors.push('Description must be 100 characters or less');
  }
  
  if (data.Price === undefined || data.Price === null || data.Price === '') {
    errors.push('Price is required');
  } else {
    const price = parseFloat(data.Price);
    if (isNaN(price) || price < 0 || price > 9999999.99) {
      errors.push('Price must be between 0.00 and 9,999,999.99');
    }
  }
  
  if (data.Duration_Minutes === undefined || data.Duration_Minutes === null || data.Duration_Minutes === '') {
    errors.push('Duration is required');
  } else {
    const duration = parseInt(data.Duration_Minutes);
    if (isNaN(duration) || duration < 1) {
      errors.push('Duration must be at least 1 minute');
    }
  }
  
  return errors;
};

// User validation
export const validateUser = (data) => {
  const errors = [];
  
  if (!data.Username || data.Username.trim().length === 0) {
    errors.push('Username is required');
  } else if (data.Username.length > 30) {
    errors.push('Username must be 30 characters or less');
  }
  
  if (!data.Password || data.Password.length === 0) {
    errors.push('Password is required');
  } else if (data.Password.length < 8) {
    errors.push('Password must be at least 8 characters');
  }
  
  if (!data.First_Name || data.First_Name.trim().length === 0) {
    errors.push('First name is required');
  }
  
  if (!data.Last_Name || data.Last_Name.trim().length === 0) {
    errors.push('Last name is required');
  }
  
  if (!data.Role || !['Groomer', 'Cashier', 'Admin'].includes(data.Role)) {
    errors.push('Valid role is required (Groomer, Cashier, or Admin)');
  }
  
  return errors;
};

// Appointment validation
export const validateAppointment = (data) => {
  const errors = [];
  
  if (!data.Customer_ID) {
    errors.push('Customer is required');
  }
  
  if (!data.Pet_ID) {
    errors.push('Pet is required');
  }
  
  if (!data.Groomer_ID) {
    errors.push('Groomer is required');
  }
  
  if (!data.Appointment_Date) {
    errors.push('Appointment date is required');
  } else {
    const date = new Date(data.Appointment_Date);
    if (isNaN(date.getTime())) {
      errors.push('Invalid appointment date');
    }
  }
  
  if (!data.Appointment_Time) {
    errors.push('Appointment time is required');
  } else {
    const timeRegex = /^([01]\d|2[0-3]):([0-5]\d)$/;
    if (!timeRegex.test(data.Appointment_Time)) {
      errors.push('Invalid time format (use HH:MM)');
    }
  }
  
  return errors;
};

// Payment validation
export const validatePayment = (data) => {
  const errors = [];
  
  if (!data.Transaction_Header_ID) {
    errors.push('Transaction is required');
  }
  
  if (data.Amount === undefined || data.Amount === null || data.Amount === '') {
    errors.push('Amount is required');
  } else {
    const amount = parseFloat(data.Amount);
    if (isNaN(amount) || amount <= 0) {
      errors.push('Amount must be greater than 0');
    }
  }
  
  if (!data.Payment_Method) {
    errors.push('Payment method is required');
  } else if (!['Cash', 'GCash', 'Maya', 'Bank Transfer', 'Card'].includes(data.Payment_Method)) {
    errors.push('Invalid payment method');
  }
  
  return errors;
};

// Status validation (for FK integrity)
export const canChangeStatus = (statusId, newStatusId, appliesTo) => {
  // In a real app, this would check FK references
  // For mock, we allow all changes but warn if referenced
  return { canChange: true, warning: null };
};
