import React, { useState, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { Shell } from '../components/layout/Shell';
import { Card } from '../components/common/Card';
import { ServiceIcon } from '../components/common/ServiceIcon';
import { Button } from '../components/common/Button';
import { Input, Select, Textarea } from '../components/common/Input';
import { Badge } from '../components/common/Badge';
import { Loading } from '../components/common/Loading';
import { useAuth } from '../context/AuthContext';
import { useApp } from '../context/AppContext';
import * as api from '../api/mockApi';
import { isValidEmail } from '../api/validation';
import { apiConfig, apiPost } from '../api/apiConfig';
import { 
  ArrowLeft, ArrowRight, Check, Clock, Scissors, User, Calendar,
  AlertTriangle, CheckCircle, XCircle, Plus, Search, PawPrint
} from 'lucide-react';

const pad2 = (n) => String(n).padStart(2, '0');
const localDateString = (d = new Date()) => `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
const blockInvalidNumberKeys = (e) => {
  if (['-', '+', 'e', 'E'].includes(e.key)) e.preventDefault();
};

export const BookingPage = () => {
  const { user } = useAuth();
  const { addToast } = useApp();
  const navigate = useNavigate();
  
  const [step, setStep] = useState(1);
  const [loading, setLoading] = useState(false);
  
  // Step 1: Selected services
  const [selectedServices, setSelectedServices] = useState([]);
  const [availableServices, setAvailableServices] = useState([]);
  const [groomers, setGroomers] = useState([]);
  
  // Step 2: Customer & Pet
  const [customerSearch, setCustomerSearch] = useState('');
  const [searchResults, setSearchResults] = useState([]);
  const [allCustomers, setAllCustomers] = useState([]);
  const [showCustomerList, setShowCustomerList] = useState(false);
  const customerPickerRef = useRef(null);
  const [clockTick, setClockTick] = useState(0);
  const [showNewCustomer, setShowNewCustomer] = useState(false);
  const [newCustomer, setNewCustomer] = useState({ First_Name: '', Last_Name: '', Contact_Number: '', Email: '', Address: '' });
  const [selectedCustomer, setSelectedCustomer] = useState(null);
  const [customerPets, setCustomerPets] = useState([]);
  const [showNewPet, setShowNewPet] = useState(false);
  const [newPet, setNewPet] = useState({ Pet_Name: '', Species: '', Breed: '', Gender: '', Weight_Kg: '', Special_Notes: '' });
  const [selectedPet, setSelectedPet] = useState(null);
  
  // Step 3: Groomer & Schedule
  const [selectedDate, setSelectedDate] = useState(localDateString());
  const [selectedTime, setSelectedTime] = useState('09:00');
  const [selectedGroomer, setSelectedGroomer] = useState(null);
  const [availability, setAvailability] = useState(null);
  const [checkingAvailability, setCheckingAvailability] = useState(false);
  
  // Step 4: Confirmation & Success
  const [confirmedAppointment, setConfirmedAppointment] = useState(null);

  // Form errors
  const [errors, setErrors] = useState({});
    useEffect(() => {
    loadServices();
    loadGroomers();
  }, []);

  useEffect(() => {
    let cancelled = false;
    api.getCustomers()
      .then(data => {
        if (!cancelled) setAllCustomers((Array.isArray(data) ? data : []).filter(c => c.Status_ID === 1));
      })
      .catch(() => { if (!cancelled) setAllCustomers([]); });
    return () => { cancelled = true; };
  }, []);

  useEffect(() => {
    const onClickOutside = (e) => {
      if (customerPickerRef.current && !customerPickerRef.current.contains(e.target)) {
        setShowCustomerList(false);
      }
    };
    document.addEventListener('mousedown', onClickOutside);
    return () => document.removeEventListener('mousedown', onClickOutside);
  }, []);

  // Re-evaluate which time slots have already passed
  useEffect(() => {
    const timer = window.setInterval(() => setClockTick(tick => tick + 1), 60000);
    return () => window.clearInterval(timer);
  }, []);

  const customerMatches = allCustomers.filter(c => {
    const q = customerSearch.trim().toLowerCase();
    if (!q) return true;
    const digits = q.replace(/\D/g, '');
    return `${c.First_Name} ${c.Last_Name}`.toLowerCase().includes(q) ||
      (digits.length > 0 && String(c.Contact_Number || '').includes(digits));
  });

  const loadServices = async () => {
    try {
      const services = await api.getAvailableServices();
      setAvailableServices(Array.isArray(services) ? services : []);
    } catch (error) {
      addToast(error.message, 'error');
    }
  };

  const loadGroomers = async () => {
    try {
      const data = await api.getActiveGroomers();
      setGroomers(Array.isArray(data) ? data : []);
    } catch (error) {
      addToast(error.message, 'error');
    }
  };

  // Calculate totals
  const totalDuration = selectedServices.reduce((sum, s) => sum + s.Duration_Minutes, 0);
  const totalPrice = selectedServices.reduce((sum, s) => sum + s.Price, 0);

  // Step 1: Service selection
  const toggleService = (service) => {
    if (selectedServices.find(s => s.Service_ID === service.Service_ID)) {
      setSelectedServices(prev => prev.filter(s => s.Service_ID !== service.Service_ID));
    } else {
      setSelectedServices(prev => [...prev, service]);
    }
  };

  // Step 2: Customer selection
  const handleSelectCustomer = async (customer) => {
    setSelectedCustomer(customer);
    setCustomerPets(await api.getPetsByCustomer(customer.Customer_ID));
    setSelectedPet(null);
    setShowNewCustomer(false);
    setCustomerSearch('');
  };

  const handleCreateCustomer = async () => {
    const first = newCustomer.First_Name.trim();
    const last = newCustomer.Last_Name.trim();
    const digits = newCustomer.Contact_Number.replace(/\D/g, '');
    const email = newCustomer.Email.trim();
    if (!first || !last) {
      setErrors({ customer: 'First name and last name are required.' });
      return;
    }
    if (digits.length < 10 || digits.length > 11) {
      setErrors({ customer: 'Contact number must be 10 to 11 digits (numbers only).' });
      return;
    }
    if (email && !isValidEmail(email)) {
      setErrors({ customer: 'Please enter a valid email address.' });
      return;
    }
    setErrors({});
    try {
      const customer = await api.createCustomer({
        ...newCustomer,
        First_Name: first,
        Last_Name: last,
        Contact_Number: digits,
        Email: email
      });
      setAllCustomers(prev => [customer, ...prev]);
      setSelectedCustomer(customer);
      setCustomerPets([]);
      setShowNewCustomer(false);
      setNewCustomer({ First_Name: '', Last_Name: '', Contact_Number: '', Email: '', Address: '' });
      addToast('Customer created successfully', 'success');
    } catch (error) {
      setErrors({ customer: error.message });
    }
  };

  // Step 2: Pet selection
  const handleSelectPet = (pet) => {
    setSelectedPet(pet);
    setShowNewPet(false);
  };

  const handleCreatePet = async () => {
    const weight = newPet.Weight_Kg;
    if (weight !== '' && !(Number(weight) > 0 && Number(weight) <= 999.99)) {
      setErrors({ pet: 'Weight must be greater than 0 and not more than 999.99 kg.' });
      return;
    }
    try {
      const pet = await api.createPet({
        Customer_ID: selectedCustomer.Customer_ID,
        ...newPet
      });
      setCustomerPets(prev => [...prev, pet]);
      setSelectedPet(pet);
      setShowNewPet(false);
      setNewPet({ Pet_Name: '', Species: '', Breed: '', Gender: '', Weight_Kg: '', Special_Notes: '' });
      addToast('Pet added successfully', 'success');
    } catch (error) {
      setErrors({ pet: error.message });
    }
  };

  // Step 3: Check availability via backend API
  const checkAvailability = async () => {
    if (!selectedGroomer || !selectedDate || !selectedTime) {
      setErrors({ availability: 'Please select groomer, date, and time' });
      return;
    }

    if (selectedDate === localDateString() && !getAvailableTimeSlots().includes(selectedTime)) {
      setErrors({ availability: 'The selected time has already passed. Please choose a later time.' });
      return;
    }

    setCheckingAvailability(true);
    setErrors({});

    try {
      const data = await apiPost(`${apiConfig.endpoints.appointments}/check-availability`, {
        Groomer_ID: selectedGroomer.Groomer_ID,
        Appointment_Date: selectedDate,
        Appointment_Time: selectedTime,
        Total_Minutes: totalDuration || 60
      });

      // Calculate window times for display
      const [startHour, startMin] = selectedTime.split(':').map(Number);
      const startDate = new Date();
      startDate.setHours(startHour, startMin, 0);
      const endDate = new Date(startDate.getTime() + (totalDuration || 60) * 60000);
      const formatTime = (d) => d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });

      setAvailability({
        available: data.available,
        conflicts: (data.conflicts || []).map(c => ({
          Start_Time: c.Confirmed_Start || selectedTime,
          End_Time: c.Confirmed_End || '12:00',
          Customer_Name: 'Existing Customer',
          Pet_Name: 'Active Appointment'
        })),
        window: {
          start: formatTime(startDate),
          end: formatTime(endDate)
        }
      });

    } catch (error) {
      setErrors({ availability: error.message });
    } finally {
      setCheckingAvailability(false);
    }
  };

  // Step 4: Confirm appointment
  const handleConfirmAppointment = async () => {
    if (!selectedCustomer || !selectedPet || selectedServices.length === 0 || !selectedGroomer) {
      addToast('Please complete all required fields', 'error');
      return;
    }
    if (selectedDate === localDateString() && !getAvailableTimeSlots().includes(selectedTime)) {
      addToast('The selected time has already passed. Please go back and choose a later time.', 'error');
      return;
    }

    setLoading(true);
    setErrors({});

    try {
      const appointment = await api.createAppointment(
        {
          Customer_ID: selectedCustomer.Customer_ID,
          Pet_ID: selectedPet.Pet_ID,
          Groomer_ID: selectedGroomer.Groomer_ID,
          Appointment_Date: selectedDate,
          Appointment_Time: selectedTime,
          Services: selectedServices.map(s => s.Service_ID)
        },
        user.User_ID
      );

      setConfirmedAppointment(appointment);
      setStep(4);
      addToast('Appointment booked successfully!', 'success');
    } catch (error) {
      let rawError = error.response?.data?.error || error.response?.data?.message || error.message || error;
      let errorMsg = typeof rawError === 'string' ? rawError : (rawError.error || JSON.stringify(rawError));
      
      // If the error is about a double booking, override it with your exact clean message
      if (errorMsg.toLowerCase().includes('already booked') || errorMsg.toLowerCase().includes('double booking')) {
        errorMsg = 'This groomer is already booked at this time slot.';
      } else if (errorMsg.includes('[SQL Server]')) {
        errorMsg = errorMsg.split('[SQL Server]').pop().trim();
        errorMsg = errorMsg.replace(/^Double booking error:\s*/i, '');
      }
      
      setErrors({ general: errorMsg });
      addToast(errorMsg, 'error');
    } finally {
      setLoading(false);
    }
  };

  // Generate time slots
  const generateTimeSlots = () => {
    const slots = [];
    for (let h = 8; h <= 17; h++) {
      for (let m = 0; m < 60; m += 30) {
        if (h === 17 && m > 0) break;
        slots.push(`${h.toString().padStart(2, '0')}:${m.toString().padStart(2, '0')}`);
      }
    }
    return slots;
  };

  // Only offer time slots that have not passed yet when booking for today
  const getAvailableTimeSlots = () => {
    const all = generateTimeSlots();
    if (selectedDate !== localDateString()) return all;
    const now = new Date();
    const nowMinutes = now.getHours() * 60 + now.getMinutes();
    return all.filter(slot => {
      const [h, m] = slot.split(':').map(Number);
      return h * 60 + m >= nowMinutes;
    });
  };

  useEffect(() => {
    const slots = getAvailableTimeSlots();
    if (slots.length === 0) {
      if (selectedTime !== '') setSelectedTime('');
    } else if (!slots.includes(selectedTime)) {
      setSelectedTime(slots[0]);
    }
  }, [selectedDate, clockTick]);

  const renderStep1 = () => (
    <div>
      <h2 className="text-xl font-semibold text-slate-800 mb-2">Select Services</h2>
      <p className="text-slate-500 mb-6">Choose one or more grooming services for this appointment</p>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 mb-8">
        {availableServices.map(service => {
          const isSelected = selectedServices.find(s => s.Service_ID === service.Service_ID);
          return (
            <Card
              key={service.Service_ID}
              className={`p-4 cursor-pointer transition-all ${
                isSelected 
                  ? 'ring-2 ring-primary-500 bg-primary-50' 
                  : 'hover:shadow-md'
              }`}
              onClick={() => toggleService(service)}
            >
              <div className="flex items-start justify-between mb-2">
                <div className="w-10 h-10 bg-primary-100 rounded-lg flex items-center justify-center">
                  <ServiceIcon name={service.Service_Name} className="w-5 h-5" />
                </div>
                {isSelected && (
                  <div className="w-6 h-6 bg-primary-600 rounded-full flex items-center justify-center">
                    <Check className="w-4 h-4 text-white" />
                  </div>
                )}
              </div>
              <h3 className="font-semibold text-slate-800">{service.Service_Name}</h3>
              <p className="text-sm text-slate-500 mb-3 line-clamp-2">{service.Description}</p>
              <div className="flex items-center justify-between">
                <span className="text-sm text-slate-500 flex items-center gap-1">
                  <Clock className="w-4 h-4" /> {service.Duration_Minutes} min
                </span>
                <span className="font-bold text-primary-600">{api.formatCurrency(service.Price)}</span>
              </div>
            </Card>
          );
        })}
      </div>

      {/* Summary Bar */}
      <div className="fixed bottom-0 left-0 right-0 bg-white border-t border-slate-200 shadow-lg p-4 z-40">
        <div className="max-w-6xl mx-auto flex items-center justify-between">
          <div className="flex items-center gap-6">
            <span className="text-slate-600">
              <span className="font-semibold">{selectedServices.length}</span> service{selectedServices.length !== 1 ? 's' : ''} selected
            </span>
            <span className="text-slate-300">|</span>
            <span className="text-slate-600">
              Total: <span className="font-semibold">{totalDuration} min</span>
            </span>
            <span className="text-slate-300">|</span>
            <span className="text-lg font-bold text-primary-600">
              {api.formatCurrency(totalPrice)}
            </span>
          </div>
          <Button 
            onClick={() => setStep(2)}
            disabled={selectedServices.length === 0}
            className="flex items-center gap-2"
          >
            Next: Customer & Pet <ArrowRight className="w-4 h-4" />
          </Button>
        </div>
      </div>
    </div>
  );

  const renderStep2 = () => (
    <div>
      <h2 className="text-xl font-semibold text-slate-800 mb-2">Customer & Pet</h2>
      <p className="text-slate-500 mb-6">Select an existing customer or add a new one, then choose or add their pet</p>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
        {/* Customer Section */}
        <div>
          <h3 className="font-semibold text-slate-800 mb-4 flex items-center gap-2">
            <User className="w-5 h-5" /> Customer
          </h3>

          {selectedCustomer ? (
            <Card className="p-4 mb-4 bg-green-50 border-green-200">
              <div className="flex items-center justify-between">
                <div>
                  <p className="font-semibold text-slate-800">
                    {selectedCustomer.First_Name} {selectedCustomer.Last_Name}
                  </p>
                  <p className="text-sm text-slate-600">{api.formatPhone(selectedCustomer.Contact_Number)}</p>
                </div>
                <Button 
                  variant="ghost" 
                  size="sm"
                  onClick={() => { setSelectedCustomer(null); setSelectedPet(null); setCustomerPets([]); }}
                >
                  Change
                </Button>
              </div>
            </Card>
          ) : (
            <>
              <div ref={customerPickerRef} className="relative mb-4">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-slate-400" />
                <input
                  type="text"
                  placeholder="Search customer by name or contact..."
                  value={customerSearch}
                  onFocus={() => setShowCustomerList(true)}
                  onClick={() => setShowCustomerList(true)}
                  onChange={(e) => { setCustomerSearch(e.target.value); setShowCustomerList(true); }}
                  className="input pl-10"
                />
                {showCustomerList && (
                  <div className="absolute z-20 left-0 right-0 mt-1 bg-white border border-slate-200 rounded-lg shadow-lg max-h-64 overflow-y-auto">
                    {customerMatches.length === 0 ? (
                      <p className="px-4 py-3 text-sm text-slate-500">No customers found</p>
                    ) : (
                      customerMatches.map(customer => (
                        <button
                          type="button"
                          key={customer.Customer_ID}
                          className="w-full text-left px-4 py-2.5 hover:bg-slate-50 border-b border-slate-100 last:border-b-0"
                          onClick={() => { handleSelectCustomer(customer); setShowCustomerList(false); }}
                        >
                          <p className="font-medium text-slate-800">{customer.First_Name} {customer.Last_Name}</p>
                          <p className="text-sm text-slate-500">{api.formatPhone(customer.Contact_Number)}</p>
                        </button>
                      ))
                    )}
                  </div>
                )}
              </div>

              <button
                onClick={() => setShowNewCustomer(true)}
                className="flex items-center gap-2 text-primary-600 hover:text-primary-700"
              >
                <Plus className="w-4 h-4" /> Add New Customer
              </button>

              {showNewCustomer && (
                <Card className="p-4 mt-4">
                  <h4 className="font-medium text-slate-800 mb-3">New Customer</h4>
                  {errors.customer && (
                    <div className="mb-3 p-2 bg-red-50 border border-red-200 rounded text-sm text-red-600">
                      {errors.customer}
                    </div>
                  )}
                  <div className="grid grid-cols-2 gap-3">
                    <Input
                      placeholder="First Name"
                      value={newCustomer.First_Name}
                      onChange={(e) => setNewCustomer(prev => ({ ...prev, First_Name: e.target.value }))}
                      required
                    />
                    <Input
                      placeholder="Last Name"
                      value={newCustomer.Last_Name}
                      onChange={(e) => setNewCustomer(prev => ({ ...prev, Last_Name: e.target.value }))}
                      required
                    />
                  </div>
                  <Input
                    placeholder="Contact (09XXXXXXXXX)"
                    inputMode="numeric"
                    maxLength={11}
                    value={newCustomer.Contact_Number}
                    onChange={(e) => setNewCustomer(prev => ({ ...prev, Contact_Number: e.target.value.replace(/\D/g, '').slice(0, 11) }))}
                    required
                  />
                  <Input
                    placeholder="Email"
                    type="email"
                    value={newCustomer.Email}
                    onChange={(e) => setNewCustomer(prev => ({ ...prev, Email: e.target.value }))}
                  />
                  <Textarea
                    placeholder="Address"
                    rows={2}
                    value={newCustomer.Address}
                    onChange={(e) => setNewCustomer(prev => ({ ...prev, Address: e.target.value }))}
                  />
                  <Button onClick={handleCreateCustomer} className="mt-2">Add Customer</Button>
                </Card>
              )}
            </>
          )}
        </div>

        {/* Pet Section */}
        <div>
          <h3 className="font-semibold text-slate-800 mb-4 flex items-center gap-2">
            <PawPrint className="w-5 h-5" /> Pet
          </h3>

          {!selectedCustomer ? (
            <p className="text-slate-400 text-center py-8">Select a customer first</p>
          ) : selectedPet ? (
            <Card className="p-4 mb-4 bg-green-50 border-green-200">
              <div className="flex items-center justify-between">
                <div>
                  <p className="font-semibold text-slate-800">{selectedPet.Pet_Name}</p>
                  <p className="text-sm text-slate-600">
                    {selectedPet.Species} • {selectedPet.Breed} • {selectedPet.Weight_Kg} kg
                  </p>
                  {selectedPet.Special_Notes && (
                    <p className="text-xs text-amber-600 mt-1">Note: {selectedPet.Special_Notes}</p>
                  )}
                </div>
                <Button 
                  variant="ghost" 
                  size="sm"
                  onClick={() => setSelectedPet(null)}
                >
                  Change
                </Button>
              </div>
            </Card>
          ) : (
            <>
              {customerPets.length > 0 && (
                <div className="mb-4 space-y-2">
                  <p className="text-sm text-slate-500 font-medium">Existing Pets:</p>
                  {customerPets.filter(p => p.Status_ID === 1).map(pet => (
                    <Card 
                      key={pet.Pet_ID}
                      className="p-3 cursor-pointer hover:bg-slate-50"
                      onClick={() => handleSelectPet(pet)}
                    >
                      <div className="flex items-center gap-3">
                        <PawPrint className="w-5 h-5 text-primary-400" />
                        <div>
                          <p className="font-medium text-slate-800">{pet.Pet_Name}</p>
                          <p className="text-sm text-slate-500">
                            {pet.Species} • {pet.Breed || 'No breed'}
                          </p>
                        </div>
                      </div>
                    </Card>
                  ))}
                </div>
              )}

              <button
                onClick={() => setShowNewPet(true)}
                className="flex items-center gap-2 text-primary-600 hover:text-primary-700"
              >
                <Plus className="w-4 h-4" /> Add New Pet
              </button>

              {showNewPet && (
                <Card className="p-4 mt-4">
                  <h4 className="font-medium text-slate-800 mb-3">New Pet</h4>
                  {errors.pet && (
                    <div className="mb-3 p-2 bg-red-50 border border-red-200 rounded text-sm text-red-600">
                      {errors.pet}
                    </div>
                  )}
                  <div className="grid grid-cols-2 gap-3">
                    <Input
                      placeholder="Pet Name"
                      value={newPet.Pet_Name}
                      onChange={(e) => setNewPet(prev => ({ ...prev, Pet_Name: e.target.value }))}
                      required
                    />
                    <Select
                      placeholder="Species"
                      value={newPet.Species}
                      onChange={(e) => setNewPet(prev => ({ ...prev, Species: e.target.value }))}
                      options={[
                        { value: 'dog', label: 'Dog' },
                        { value: 'cat', label: 'Cat' },
                        { value: 'bird', label: 'Bird' },
                        { value: 'rabbit', label: 'Rabbit' },
                        { value: 'other', label: 'Other' }
                      ]}
                      className="m-0"
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <Input
                      placeholder="Breed"
                      value={newPet.Breed}
                      onChange={(e) => setNewPet(prev => ({ ...prev, Breed: e.target.value }))}
                    />
                    <Select
                      placeholder="Gender"
                      value={newPet.Gender}
                      onChange={(e) => setNewPet(prev => ({ ...prev, Gender: e.target.value }))}
                      options={[
                        { value: 'Male', label: 'Male' },
                        { value: 'Female', label: 'Female' }
                      ]}
                      className="m-0"
                    />
                  </div>
                  <Input
                    placeholder="Weight (kg)"
                    type="number"
                    step="0.01"
                    min="0.01"
                    max="999.99"
                    onKeyDown={blockInvalidNumberKeys}
                    value={newPet.Weight_Kg}
                    onChange={(e) => setNewPet(prev => ({ ...prev, Weight_Kg: e.target.value }))}
                  />
                  <Textarea
                    placeholder="Special notes (allergies, sensitivities, etc.)"
                    rows={2}
                    value={newPet.Special_Notes}
                    onChange={(e) => setNewPet(prev => ({ ...prev, Special_Notes: e.target.value }))}
                  />
                  <Button onClick={handleCreatePet} className="mt-2">Add Pet</Button>
                </Card>
              )}
            </>
          )}
        </div>
      </div>

      {/* Navigation */}
      <div className="flex justify-between mt-8 pt-6 border-t border-slate-200">
        <Button variant="ghost" onClick={() => setStep(1)} className="flex items-center gap-2">
          <ArrowLeft className="w-4 h-4" /> Back
        </Button>
        <Button 
          onClick={() => setStep(3)}
          disabled={!selectedCustomer || !selectedPet}
          className="flex items-center gap-2"
        >
          Next: Schedule <ArrowRight className="w-4 h-4" />
        </Button>
      </div>
    </div>
  );

  const renderStep3 = () => (
    <div>
      <h2 className="text-xl font-semibold text-slate-800 mb-2">Groomer & Schedule</h2>
      <p className="text-slate-500 mb-6">Select a groomer and appointment time</p>

      {/* Duration Summary */}
      <Card className="p-4 mb-6 bg-primary-50 border-primary-200">
        <div className="flex items-center gap-4">
          <Clock className="w-6 h-6 text-primary-600" />
          <div>
            <p className="font-semibold text-primary-800">
              Total Duration: {totalDuration} minutes
            </p>
            <p className="text-sm text-primary-600">
              {selectedServices.map(s => s.Service_Name).join(' + ')}
            </p>
          </div>
        </div>
      </Card>

      {errors.general && (
        <div className="mb-6 p-4 bg-red-50 border border-red-200 rounded-xl flex items-start gap-3">
          <AlertTriangle className="w-5 h-5 text-red-500 flex-shrink-0 mt-0.5" />
          <p className="text-sm text-red-700">{errors.general}</p>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
        {/* Groomer Selection */}
        <div>
          <h3 className="font-semibold text-slate-800 mb-4">Select Groomer</h3>
          <div className="space-y-3">
            {groomers.map(groomer => (
              <Card
                key={groomer.Groomer_ID}
                className={`p-4 cursor-pointer transition-all ${
                  selectedGroomer?.Groomer_ID === groomer.Groomer_ID
                    ? 'ring-2 ring-primary-500 bg-primary-50'
                    : 'hover:shadow-md'
                }`}
                onClick={() => { setSelectedGroomer(groomer); setAvailability(null); }}
              >
                <div className="flex items-center gap-3">
                  <div className="w-12 h-12 bg-primary-100 rounded-full flex items-center justify-center text-primary-700 font-bold">
                    {groomer.First_Name[0]}{groomer.Last_Name[0]}
                  </div>
                  <div className="flex-1">
                    <p className="font-semibold text-slate-800">
                      {groomer.First_Name} {groomer.Last_Name}
                    </p>
                    <p className="text-sm text-slate-500">{groomer.Specialization}</p>
                  </div>
                  {selectedGroomer?.Groomer_ID === groomer.Groomer_ID && (
                    <CheckCircle className="w-5 h-5 text-primary-600" />
                  )}
                </div>
              </Card>
            ))}
          </div>
        </div>

        {/* Date & Time */}
        <div>
          <h3 className="font-semibold text-slate-800 mb-4">Select Date & Time</h3>
          <div className="space-y-4">
            <Input
              label="Date"
              type="date"
              value={selectedDate}
              onChange={(e) => { setSelectedDate(e.target.value); setAvailability(null); }}
              min={localDateString()}
            />
            
            <Select
              label="Start Time"
              placeholder="Select time"
              value={selectedTime}
              onChange={(e) => { setSelectedTime(e.target.value); setAvailability(null); }}
              options={getAvailableTimeSlots().map(t => ({ value: t, label: t }))}
            />
            {getAvailableTimeSlots().length === 0 && (
              <p className="text-sm text-amber-600 -mt-2">No more time slots available today. Please choose another date.</p>
            )}

            <Button 
              onClick={checkAvailability}
              disabled={!selectedGroomer || checkingAvailability}
              loading={checkingAvailability}
              variant="secondary"
              className="w-full"
            >
              {checkingAvailability ? 'Checking...' : 'Check Availability'}
            </Button>
          </div>

          {/* Availability Result */}
          {availability && (
            <div className={`mt-6 p-4 rounded-xl ${
              availability.available 
                ? 'bg-green-50 border-2 border-green-200' 
                : 'bg-red-50 border-2 border-red-200'
            }`}>
              {availability.available ? (
                <>
                  <div className="flex items-center gap-2 mb-3">
                    <CheckCircle className="w-5 h-5 text-green-600" />
                    <span className="font-semibold text-green-800">Available!</span>
                  </div>
                  <p className="text-sm text-green-700 mb-3">
                    {selectedGroomer.First_Name} {selectedGroomer.Last_Name} is available for a {totalDuration}-minute session.
                  </p>
                  <p className="text-sm font-medium text-green-800">
                    Window: {availability.window.start} - {availability.window.end}
                  </p>
                </>
              ) : (
                <>
                  <div className="flex items-center gap-2 mb-3">
                    <XCircle className="w-5 h-5 text-red-600" />
                    <span className="font-semibold text-red-800">Conflict Detected!</span>
                  </div>
                  <p className="text-sm text-red-700 mb-3">
                    The requested time overlaps with existing appointments:
                  </p>
                  <div className="space-y-2">
                    {availability.conflicts.map((conflict, i) => (
                      <div key={i} className="p-2 bg-white rounded-lg text-sm">
                        <p className="font-medium text-red-700">
                          {conflict.Start_Time} - {conflict.End_Time}
                        </p>
                        <p className="text-slate-600">
                          {conflict.Customer_Name}'s {conflict.Pet_Name}
                        </p>
                      </div>
                    ))}
                  </div>
                </>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Navigation */}
      <div className="flex justify-between mt-8 pt-6 border-t border-slate-200">
        <Button variant="ghost" onClick={() => setStep(2)} className="flex items-center gap-2">
          <ArrowLeft className="w-4 h-4" /> Back
        </Button>
        <Button 
          onClick={handleConfirmAppointment}
          disabled={!availability?.available || loading}
          loading={loading}
          className="flex items-center gap-2"
        >
          <Check className="w-4 h-4" /> Confirm Appointment
        </Button>
      </div>
    </div>
  );

  const renderStep4 = () => (
    <div className="max-w-2xl mx-auto">
      <div className="text-center mb-8">
        <div className="w-20 h-20 bg-green-100 rounded-full flex items-center justify-center mx-auto mb-4">
          <CheckCircle className="w-10 h-10 text-green-600" />
        </div>
        <h2 className="text-2xl font-bold text-slate-800 mb-2">Booking Confirmed!</h2>
        <p className="text-slate-500">Your appointment has been successfully scheduled</p>
      </div>

      {confirmedAppointment && (
        <Card className="p-6">
          <div className="flex items-center justify-between mb-6 pb-4 border-b border-slate-100">
            <div>
              <p className="text-sm text-slate-500">Booking Reference</p>
              <p className="text-2xl font-bold text-primary-600">APT-{confirmedAppointment.Appointment_ID.toString().padStart(4, '0')}</p>
            </div>
            <Badge variant="pending">Pending</Badge>
          </div>

          <div className="space-y-4 mb-6">
            <div className="flex items-center gap-3">
              <Calendar className="w-5 h-5 text-slate-400" />
              <div>
                <p className="text-sm text-slate-500">Date & Time</p>
                <p className="font-medium text-slate-800">
                  {confirmedAppointment.Appointment_Date} at {confirmedAppointment.Appointment_Time} - {confirmedAppointment.End_Time}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-3">
              <User className="w-5 h-5 text-slate-400" />
              <div>
                <p className="text-sm text-slate-500">Customer</p>
                <p className="font-medium text-slate-800">{confirmedAppointment.Customer_Name}</p>
              </div>
            </div>

            <div className="flex items-center gap-3">
              <PawPrint className="w-5 h-5 text-slate-400" />
              <div>
                <p className="text-sm text-slate-500">Pet</p>
                <p className="font-medium text-slate-800">{confirmedAppointment.Pet_Name}</p>
              </div>
            </div>

            <div className="flex items-center gap-3">
              <User className="w-5 h-5 text-slate-400" />
              <div>
                <p className="text-sm text-slate-500">Groomer</p>
                <p className="font-medium text-slate-800">{confirmedAppointment.Groomer_Name}</p>
              </div>
            </div>
          </div>

          <div className="bg-slate-50 rounded-xl p-4 mb-6">
            <p className="font-semibold text-slate-800 mb-3">Services</p>
            <div className="space-y-2">
              {confirmedAppointment.Services?.map((service, i) => (
                <div key={i} className="flex items-center justify-between text-sm">
                  <span className="text-slate-600">{service.Service_Name}</span>
                  <span className="font-medium text-slate-800">{api.formatCurrency(service.Unit_Price)}</span>
                </div>
              ))}
            </div>
            <div className="flex items-center justify-between pt-3 mt-3 border-t border-slate-200">
              <div className="flex items-center gap-2 text-slate-500">
                <Clock className="w-4 h-4" />
                <span>{confirmedAppointment.Total_Duration} min total</span>
              </div>
              <div className="flex items-center gap-2 font-bold text-primary-600">
                <span>Total:</span>
                <span>{api.formatCurrency(confirmedAppointment.Total_Price)}</span>
              </div>
            </div>
          </div>

          <div className="flex gap-3">
            <Button 
              variant="secondary"
              onClick={() => navigate('/appointments')}
              className="flex-1"
            >
              View All Appointments
            </Button>
            <Button 
              onClick={() => {
                // Reset and start new booking
                setStep(1);
                setSelectedServices([]);
                setSelectedCustomer(null);
                setSelectedPet(null);
                setSelectedGroomer(null);
                setAvailability(null);
                setConfirmedAppointment(null);
              }}
              className="flex-1"
            >
              New Booking
            </Button>
          </div>
        </Card>
      )}
    </div>
  );

  return (
    <Shell>
      <div className="mb-6">
        <h1 className="text-2xl font-bold text-slate-800">New Booking</h1>
        <p className="text-slate-500 mt-1">Schedule a new grooming appointment</p>
      </div>

      {/* Progress Steps */}
      {step < 4 && (
        <div className="mb-8">
          <div className="flex items-center justify-center gap-4">
            {[1, 2, 3].map((s) => (
              <React.Fragment key={s}>
                <div className={`flex items-center justify-center w-10 h-10 rounded-full font-semibold transition-all ${
                  step >= s 
                    ? 'bg-primary-600 text-white' 
                    : 'bg-slate-200 text-slate-500'
                }`}>
                  {step > s ? <Check className="w-5 h-5" /> : s}
                </div>
                {s < 3 && (
                  <div className={`w-20 h-1 rounded ${step > s ? 'bg-primary-600' : 'bg-slate-200'}`} />
                )}
              </React.Fragment>
            ))}
          </div>
          <div className="flex justify-center gap-16 mt-2 text-sm">
            <span className={step >= 1 ? 'text-primary-600' : 'text-slate-400'}>Services</span>
            <span className={step >= 2 ? 'text-primary-600' : 'text-slate-400'}>Customer & Pet</span>
            <span className={step >= 3 ? 'text-primary-600' : 'text-slate-400'}>Schedule</span>
          </div>
        </div>
      )}

      <Card className="p-6">
        {step === 1 && renderStep1()}
        {step === 2 && renderStep2()}
        {step === 3 && renderStep3()}
        {step === 4 && renderStep4()}
      </Card>

      {/* Spacer for fixed summary bar */}
      {step === 1 && <div className="h-24" />}
    </Shell>
  );
};

export default BookingPage;
