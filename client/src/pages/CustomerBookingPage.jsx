import React, { useState, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import * as api from '../api/mockApi';
import { isValidEmail } from '../api/validation';
import { apiConfig, apiPost } from '../api/apiConfig';
import { Card } from '../components/common/Card';
import { Button } from '../components/common/Button';
import { Input, Select, Textarea } from '../components/common/Input';
import { Badge } from '../components/common/Badge';
import { Loading } from '../components/common/Loading';
import { useApp } from '../context/AppContext';
import { 
  ArrowRight, ArrowLeft, Check, Clock, Scissors, PawPrint, 
  User, Calendar, Phone, Mail, MapPin, AlertTriangle, CheckCircle,
  Dog, Cat, Bird, Rabbit
} from 'lucide-react';

const SERVICE_ICONS = {
  'Flea Treatment': 'flea-treatment.svg',
  'Ear Cleaning': 'ear-cleaning.svg',
  'Nail Trim': 'nail-trim.svg',
  'Deshedding Treatment': 'deshedding-treatment.svg',
  'Teeth Brushing': 'teeth-brushing.svg',
  'Full Grooming': 'full-grooming.svg',
  'Bath & Blow Dry': 'bath-blow-dry.svg',
};

const localDateString = (d = new Date()) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

const blockInvalidNumberKeys = (e) => {
  if (['-', '+', 'e', 'E'].includes(e.key)) e.preventDefault();
};

export const CustomerBookingPage = () => {
  const { addToast } = useApp();
  const navigate = useNavigate();
  
  const [step, setStep] = useState(1);
  const [loading, setLoading] = useState(false);
  
  // Step 1: Selected services
  const [selectedServices, setSelectedServices] = useState([]);
  const [availableServices, setAvailableServices] = useState([]);
  
  // Step 2: Customer & Pet info
  const [customer, setCustomer] = useState({
    First_Name: '',
    Last_Name: '',
    Contact_Number: '',
    Email: ''
  });
  const [pet, setPet] = useState({
    Pet_Name: '',
    Species: '',
    Breed: '',
    Gender: '',
    Weight_Kg: '',
    Special_Notes: ''
  });
  
  // Step 3: Schedule
  const [selectedDate, setSelectedDate] = useState('');
  const [selectedTime, setSelectedTime] = useState('');
  const [selectedGroomerId, setSelectedGroomerId] = useState('');
  const [groomers, setGroomers] = useState([]);
  const [availability, setAvailability] = useState(null);
  const [checkingAvailability, setCheckingAvailability] = useState(false);
  
  // Step 4: Confirmation
  const [bookingRef, setBookingRef] = useState('');
  
  // Errors
  const [errors, setErrors] = useState({});
  const [submitting, setSubmitting] = useState(false);

  // Set minimum date to tomorrow
  const getMinDate = () => {
    const tomorrow = new Date();
    tomorrow.setDate(tomorrow.getDate() + 1);
    return `${tomorrow.getFullYear()}-${String(tomorrow.getMonth() + 1).padStart(2, '0')}-${String(tomorrow.getDate()).padStart(2, '0')}`;
  };

  useEffect(() => {
    loadInitialData();
  }, []);

  const loadInitialData = async () => {
    setLoading(true);
    try {
      const [services, activeGroomers] = await Promise.all([
        api.getAvailableServices(),
        api.getActiveGroomers()
      ]);
      setAvailableServices(services);
      setGroomers(activeGroomers);
      
      // Set default date to tomorrow
      setSelectedDate(getMinDate());
      setSelectedTime('09:00');
    } catch (error) {
      console.error('Error loading data:', error);
    } finally {
      setLoading(false);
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

  // Step 2: Validation
  const validateStep2 = () => {
    const newErrors = {};
    
    if (!customer.First_Name.trim()) newErrors.First_Name = 'First name is required';
    if (!customer.Last_Name.trim()) newErrors.Last_Name = 'Last name is required';
    if (!customer.Contact_Number.trim()) {
      newErrors.Contact_Number = 'Contact number is required';
    } else {
      const digits = customer.Contact_Number.replace(/\D/g, '');
      if (digits.length < 10 || digits.length > 11) {
        newErrors.Contact_Number = 'Invalid phone number (10-11 digits)';
      }
    }
    const emailValue = customer.Email.trim();
    if (emailValue && !isValidEmail(emailValue)) {
      newErrors.Email = 'Please enter a valid email address';
    }
    if (!pet.Pet_Name.trim()) newErrors.Pet_Name = 'Pet name is required';
    if (!pet.Species) newErrors.Species = 'Please select species';
    if (pet.Weight_Kg !== '' && !(Number(pet.Weight_Kg) > 0 && Number(pet.Weight_Kg) <= 999.99)) {
      newErrors.Weight_Kg = 'Weight must be greater than 0 and not more than 999.99 kg';
    }
    
    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  // Step 3: Check availability
  const checkAvailability = async () => {
    if (!selectedGroomerId || !selectedDate || !selectedTime) {
      setErrors({ availability: 'Please select groomer, date, and time' });
      return;
    }

    if (selectedDate < getMinDate()) {
      setErrors({ availability: 'Bookings can only be made for tomorrow or a later date.' });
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
        Groomer_ID: parseInt(selectedGroomerId),
        Appointment_Date: selectedDate,
        Appointment_Time: selectedTime,
        Total_Minutes: totalDuration || 60
      });

      const [h, m] = selectedTime.split(':').map(Number);
      const start = new Date();
      start.setHours(h, m, 0);
      const end = new Date(start.getTime() + (totalDuration || 60) * 60000);
      const fmt = (d) => d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });

      setAvailability({
        available: data.available,
        conflicts: (data.conflicts || []).map(c => ({
          Start_Time: c.Confirmed_Start || selectedTime,
          End_Time: c.Confirmed_End || '',
          Customer_Name: 'Existing customer',
          Pet_Name: 'Active appointment'
        })),
        window: { start: fmt(start), end: fmt(end) }
      });
    } catch (error) {
      setErrors({ availability: error.message });
    } finally {
      setCheckingAvailability(false);
    }
  };

  // Step 4: Submit booking
  const handleSubmit = async () => {
    if (selectedServices.length === 0) {
      setErrors({ general: 'Please select at least one service before confirming your booking.' });
      return;
    }
    if (customer.Email.trim() && !isValidEmail(customer.Email)) {
      setErrors({ general: 'Please enter a valid email address.' });
      return;
    }
    if (selectedDate < getMinDate() ||
        (selectedDate === localDateString() && !getAvailableTimeSlots().includes(selectedTime))) {
      setErrors({ general: 'The selected date or time is no longer available. Please choose another slot.' });
      return;
    }
    setSubmitting(true);
    setErrors({});

    try {
      // Create or find customer
      let customerData;
      try {
        // Try to create new customer
        customerData = await api.createCustomer({
          ...customer,
          Contact_Number: String(customer.Contact_Number).replace(/\D/g, '')
        });
      } catch (e) {
        // Only reuse an existing customer if the phone number matches exactly
        const all = await api.searchCustomers(customer.Contact_Number);
        const digits = (v) => String(v || '').replace(/\D/g, '');
        const existing = (Array.isArray(all) ? all : []).find(
          c => digits(c.Contact_Number) === digits(customer.Contact_Number)
        );
        if (existing) {
          customerData = existing;
        } else {
          throw e;
        }
      }
      const customerId = customerData.Customer_ID ?? customerData.customerId;

      // Create pet
      const petData = await api.createPet({
        Customer_ID: customerId,
        ...pet
      });
      const petId = petData.Pet_ID ?? petData.petId;

      // Create appointment
      const appointment = await api.createAppointment(
        {
          Customer_ID: customerId,
          Pet_ID: petId,
          Groomer_ID: parseInt(selectedGroomerId),
          Appointment_Date: selectedDate,
          Appointment_Time: selectedTime,
          Services: selectedServices.map(s => s.Service_ID)
        }
      );

      const appointmentId = appointment.Appointment_ID ?? appointment.appointmentId;
      setBookingRef(`PAW-${appointmentId.toString().padStart(6, '0')}`);
      window.dispatchEvent(new CustomEvent('pawcare:data-changed'));
      setStep(4);
      addToast('Booking submitted successfully!', 'success');
    } catch (error) {
      setErrors({ general: error.message });
      addToast(error.message, 'error');
    } finally {
      setSubmitting(false);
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

  // Hide time slots that have already passed when the chosen date is today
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
    if (!selectedDate) return;
    const slots = getAvailableTimeSlots();
    if (slots.length === 0) {
      if (selectedTime !== '') setSelectedTime('');
    } else if (!slots.includes(selectedTime)) {
      setSelectedTime(slots[0]);
    }
  }, [selectedDate]);

  const getSpeciesIcon = (species) => {
    const icons = {
      dog: Dog,
      cat: Cat,
      bird: Bird,
      rabbit: Rabbit
    };
    const Icon = icons[species?.toLowerCase()] || PawPrint;
    return <Icon className="w-5 h-5" />;
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-primary-50 via-white to-sky-50 flex items-center justify-center">
        <Loading text="Loading..." />
      </div>
    );
  }

  // ============ STEP 1: Services ============
  if (step === 1) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-primary-50 via-white to-sky-50">
        {/* Header */}
        <header className="bg-white shadow-sm">
          <div className="max-w-4xl mx-auto px-4 py-4 flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 bg-primary-100 rounded-xl flex items-center justify-center">
                <img src="/paw.svg" alt="PawCare" className="w-6 h-6" />
              </div>
              <div>
                <h1 className="text-lg font-bold text-primary-700">PawCare</h1>
                <p className="text-xs text-slate-500">Online Booking</p>
              </div>
            </div>
            <Link to="/login" className="text-sm text-primary-600 hover:text-primary-700">
              Staff Login
            </Link>
          </div>
        </header>

        <main className="max-w-4xl mx-auto px-4 py-8">
          <div className="text-center mb-8">
            <h2 className="text-3xl font-bold text-slate-800 mb-2">Book Your Pet's Grooming</h2>
            <p className="text-slate-500">Select one or more services for your furry friend</p>
          </div>

          {/* Services Grid */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-24">
            {availableServices.map(service => {
              const isSelected = selectedServices.find(s => s.Service_ID === service.Service_ID);
              return (
                <Card
                  key={service.Service_ID}
                  className={`p-5 cursor-pointer transition-all ${
                    isSelected 
                      ? 'ring-2 ring-primary-500 bg-primary-50' 
                      : 'hover:shadow-lg'
                  }`}
                  onClick={() => toggleService(service)}
                >
                  <div className="flex items-start justify-between mb-3">
                    <div className="w-12 h-12 bg-primary-100 rounded-xl flex items-center justify-center">
                        {SERVICE_ICONS[service.Service_Name]
                        ? <img src={`/service-icons/${SERVICE_ICONS[service.Service_Name]}`} alt="" className="w-6 h-6" />
                        : <Scissors className="w-6 h-6 text-primary-600" />}
                    </div>
                    {isSelected && (
                      <div className="w-8 h-8 bg-primary-600 rounded-full flex items-center justify-center">
                        <Check className="w-5 h-5 text-white" />
                      </div>
                    )}
                  </div>
                  <h3 className="text-lg font-semibold text-slate-800">{service.Service_Name}</h3>
                  <p className="text-sm text-slate-500 mb-3 line-clamp-2">{service.Description}</p>
                  <div className="flex items-center justify-between">
                    <span className="text-sm text-slate-500 flex items-center gap-1">
                      <Clock className="w-4 h-4" /> {service.Duration_Minutes} min
                    </span>
                    <span className="text-xl font-bold text-primary-600">{api.formatCurrency(service.Price)}</span>
                  </div>
                </Card>
              );
            })}
          </div>

          {/* Fixed Bottom Bar */}
          <div className="fixed bottom-0 left-0 right-0 bg-white border-t border-slate-200 shadow-lg p-4 z-40">
            <div className="max-w-4xl mx-auto flex items-center justify-between">
              <div className="flex items-center gap-6">
                <span className="text-slate-600">
                  <span className="font-semibold">{selectedServices.length}</span> service{selectedServices.length !== 1 ? 's' : ''}
                </span>
                <span className="text-slate-300">|</span>
                <span className="text-slate-600">
                  Total: <span className="font-semibold">{totalDuration} min</span>
                </span>
                <span className="text-slate-300">|</span>
                <span className="text-xl font-bold text-primary-600">
                  {api.formatCurrency(totalPrice)}
                </span>
              </div>
              <Button 
                onClick={() => setStep(2)}
                disabled={selectedServices.length === 0}
                className="flex items-center gap-2"
              >
                Continue <ArrowRight className="w-4 h-4" />
              </Button>
            </div>
          </div>
        </main>
      </div>
    );
  }

  // ============ STEP 2: Customer & Pet Info ============
  if (step === 2) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-primary-50 via-white to-sky-50">
        <header className="bg-white shadow-sm">
          <div className="max-w-4xl mx-auto px-4 py-4 flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 bg-primary-100 rounded-xl flex items-center justify-center">
                <img src="/paw.svg" alt="PawCare" className="w-6 h-6" />
              </div>
              <div>
                <h1 className="text-lg font-bold text-primary-700">PawCare</h1>
                <p className="text-xs text-slate-500">Online Booking</p>
              </div>
            </div>
          </div>
        </header>

        <main className="max-w-4xl mx-auto px-4 py-8">
          <div className="mb-6">
            <button 
              onClick={() => setStep(1)}
              className="flex items-center gap-2 text-slate-500 hover:text-slate-700 mb-4"
            >
              <ArrowLeft className="w-4 h-4" /> Back to Services
            </button>
            <h2 className="text-3xl font-bold text-slate-800 mb-2">Your Information</h2>
            <p className="text-slate-500">Tell us about yourself and your pet</p>
          </div>

          {/* Selected Services Summary */}
          <Card className="p-4 mb-6 bg-primary-50 border-primary-200">
            <div className="flex items-center justify-between">
              <span className="text-primary-700 font-medium">
                {selectedServices.length} service{selectedServices.length !== 1 ? 's' : ''} selected
              </span>
              <span className="text-primary-700 font-bold">{api.formatCurrency(totalPrice)}</span>
            </div>
          </Card>

          {errors.general && (
            <div className="mb-6 p-4 bg-red-50 border border-red-200 rounded-xl text-red-700">
              {errors.general}
            </div>
          )}

          {/* Owner Info */}
          <Card className="p-6 mb-6">
            <h3 className="text-lg font-semibold text-slate-800 mb-4 flex items-center gap-2">
              <User className="w-5 h-5 text-primary-600" /> Your Information
            </h3>
            
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <Input
                label="First Name"
                required
                value={customer.First_Name}
                onChange={(e) => setCustomer(prev => ({ ...prev, First_Name: e.target.value }))}
                error={errors.First_Name}
                placeholder="Juan"
              />
              <Input
                label="Last Name"
                required
                value={customer.Last_Name}
                onChange={(e) => setCustomer(prev => ({ ...prev, Last_Name: e.target.value }))}
                error={errors.Last_Name}
                placeholder="Dela Cruz"
              />
              <Input
                label="Phone Number"
                required
                value={customer.Contact_Number}
                onChange={(e) => setCustomer(prev => ({ ...prev, Contact_Number: e.target.value }))}
                error={errors.Contact_Number}
                placeholder="0912-345-6789"
              />
              <Input
                label="Email"
                type="email"
                error={errors.Email}
                value={customer.Email}
                onChange={(e) => setCustomer(prev => ({ ...prev, Email: e.target.value }))}
                placeholder="juan@email.com"
              />
            </div>
          </Card>

          {/* Pet Info */}
          <Card className="p-6">
            <h3 className="text-lg font-semibold text-slate-800 mb-4 flex items-center gap-2">
              <PawPrint className="w-5 h-5 text-primary-600" /> Pet Information
            </h3>
            
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <Input
                label="Pet's Name"
                required
                value={pet.Pet_Name}
                onChange={(e) => setPet(prev => ({ ...prev, Pet_Name: e.target.value }))}
                error={errors.Pet_Name}
                placeholder="Buster"
              />
              <Select
                label="Species"
                required
                value={pet.Species}
                onChange={(e) => setPet(prev => ({ ...prev, Species: e.target.value }))}
                error={errors.Species}
                options={[
                  { value: 'dog', label: '🐕 Dog' },
                  { value: 'cat', label: '🐈 Cat' },
                  { value: 'bird', label: '🐦 Bird' },
                  { value: 'rabbit', label: '🐰 Rabbit' },
                  { value: 'other', label: '🐾 Other' }
                ]}
              />
              <Input
                label="Breed"
                value={pet.Breed}
                onChange={(e) => setPet(prev => ({ ...prev, Breed: e.target.value }))}
                placeholder="Shih Tzu"
              />
              <Select
                label="Gender"
                value={pet.Gender}
                onChange={(e) => setPet(prev => ({ ...prev, Gender: e.target.value }))}
                options={[
                  { value: 'Male', label: 'Male' },
                  { value: 'Female', label: 'Female' }
                ]}
              />
              <Input
                label="Weight (kg)"
                type="number"
                step="0.1"
                min="0.1"
                max="999.99"
                onKeyDown={blockInvalidNumberKeys}
                error={errors.Weight_Kg}
                value={pet.Weight_Kg}
                onChange={(e) => setPet(prev => ({ ...prev, Weight_Kg: e.target.value }))}
                placeholder="5.5"
              />
            </div>
            
            <Textarea
              label="Special Notes"
              rows={3}
              value={pet.Special_Notes}
              onChange={(e) => setPet(prev => ({ ...prev, Special_Notes: e.target.value }))}
              placeholder="Any allergies, sensitivities, or special handling instructions..."
              className="mt-4"
            />
          </Card>

          {/* Navigation */}
          <div className="flex justify-end mt-8">
            <Button onClick={() => validateStep2() && setStep(3)} className="flex items-center gap-2">
              Continue to Schedule <ArrowRight className="w-4 h-4" />
            </Button>
          </div>
        </main>
      </div>
    );
  }

  // ============ STEP 3: Schedule ============
  if (step === 3) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-primary-50 via-white to-sky-50">
        <header className="bg-white shadow-sm">
          <div className="max-w-4xl mx-auto px-4 py-4 flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 bg-primary-100 rounded-xl flex items-center justify-center">
                <img src="/paw.svg" alt="PawCare" className="w-6 h-6" />
              </div>
              <div>
                <h1 className="text-lg font-bold text-primary-700">PawCare</h1>
                <p className="text-xs text-slate-500">Online Booking</p>
              </div>
            </div>
          </div>
        </header>

        <main className="max-w-4xl mx-auto px-4 py-8">
          <div className="mb-6">
            <button 
              onClick={() => setStep(2)}
              className="flex items-center gap-2 text-slate-500 hover:text-slate-700 mb-4"
            >
              <ArrowLeft className="w-4 h-4" /> Back to Information
            </button>
            <h2 className="text-3xl font-bold text-slate-800 mb-2">Choose Date & Time</h2>
            <p className="text-slate-500">Select your preferred appointment slot</p>
          </div>

          {/* Summary */}
          <Card className="p-4 mb-6 bg-slate-50">
            <div className="flex items-center justify-between text-sm">
              <div>
                <span className="text-slate-600">{customer.First_Name}'s {pet.Pet_Name}</span>
                <span className="text-slate-400 mx-2">•</span>
                <span className="text-slate-600">{selectedServices.map(s => s.Service_Name).join(', ')}</span>
              </div>
              <span className="font-bold text-primary-600">{api.formatCurrency(totalPrice)}</span>
            </div>
          </Card>

          {errors.general && (
            <div className="mb-6 p-4 bg-red-50 border border-red-200 rounded-xl text-red-700">
              {errors.general}
            </div>
          )}

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
            {/* Groomer Selection */}
            <Card className="p-6">
              <h3 className="font-semibold text-slate-800 mb-4">Select Groomer</h3>
              <div className="space-y-3">
                {groomers.map(groomer => (
                  <div
                    key={groomer.Groomer_ID}
                    onClick={() => { setSelectedGroomerId(groomer.Groomer_ID.toString()); setAvailability(null); }}
                    className={`p-4 rounded-xl cursor-pointer transition-all ${
                      selectedGroomerId === groomer.Groomer_ID.toString()
                        ? 'ring-2 ring-primary-500 bg-primary-50'
                        : 'bg-slate-50 hover:bg-slate-100'
                    }`}
                  >
                    <div className="flex items-center gap-3">
                      <div className="w-12 h-12 bg-primary-100 rounded-full flex items-center justify-center text-primary-700 font-bold">
                        {groomer.First_Name[0]}{groomer.Last_Name[0]}
                      </div>
                      <div>
                        <p className="font-semibold text-slate-800">
                          {groomer.First_Name} {groomer.Last_Name}
                        </p>
                        <p className="text-sm text-slate-500">{groomer.Specialization}</p>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </Card>

            {/* Date & Time */}
            <Card className="p-6">
              <h3 className="font-semibold text-slate-800 mb-4">Select Date & Time</h3>
              <div className="space-y-4">
                <Input
                  label="Date"
                  type="date"
                  value={selectedDate}
                  onChange={(e) => {
                    const value = e.target.value;
                    setAvailability(null);
                    if (value && value < getMinDate()) {
                      setSelectedDate(getMinDate());
                      setErrors({ availability: 'Bookings can only be made for tomorrow or a later date.' });
                    } else {
                      setSelectedDate(value);
                      setErrors({});
                    }
                  }}
                  min={getMinDate()}
                />
                
                <Select
                  label="Preferred Time"
                  placeholder="Select time"
                  value={selectedTime}
                  onChange={(e) => { setSelectedTime(e.target.value); setAvailability(null); }}
                  options={getAvailableTimeSlots().map(t => ({ value: t, label: t }))}
                />
                {getAvailableTimeSlots().length === 0 && (
                  <p className="text-sm text-amber-600 -mt-2">No more time slots available today. Please choose another date.</p>
                )}

                {/* Duration Info */}
                <div className="bg-primary-50 rounded-lg p-3">
                  <p className="text-sm text-primary-700">
                    <Clock className="w-4 h-4 inline mr-1" />
                    Total service time: <strong>{totalDuration} minutes</strong>
                  </p>
                </div>

                {errors.availability && (
                  <div className="p-3 bg-red-50 border border-red-200 rounded-lg text-sm text-red-700">
                    {errors.availability}
                  </div>
                )}

                <Button 
                  onClick={checkAvailability}
                  disabled={!selectedGroomerId || checkingAvailability}
                  loading={checkingAvailability}
                  variant="secondary"
                  className="w-full"
                >
                  {checkingAvailability ? 'Checking...' : 'Check Availability'}
                </Button>

                {/* Availability Result */}
                {availability && (
                  <div className={`p-4 rounded-xl ${
                    availability.available 
                      ? 'bg-green-50 border-2 border-green-200' 
                      : 'bg-red-50 border-2 border-red-200'
                  }`}>
                    {availability.available ? (
                      <>
                        <div className="flex items-center gap-2 mb-2">
                          <CheckCircle className="w-5 h-5 text-green-600" />
                          <span className="font-semibold text-green-800">Available!</span>
                        </div>
                        <p className="text-sm text-green-700">
                          Your appointment: {selectedDate} from {availability.window.start} to {availability.window.end}
                        </p>
                      </>
                    ) : (
                      <>
                        <div className="flex items-center gap-2 mb-2">
                          <AlertTriangle className="w-5 h-5 text-red-600" />
                          <span className="font-semibold text-red-800">Slot Taken</span>
                        </div>
                        <p className="text-sm text-red-700 mb-2">
                          This time slot overlaps with another booking. Please try a different time or groomer.
                        </p>
                      </>
                    )}
                  </div>
                )}
              </div>
            </Card>
          </div>

          {/* Navigation */}
          <div className="flex justify-between mt-8">
            <Button variant="ghost" onClick={() => setStep(2)} className="flex items-center gap-2">
              <ArrowLeft className="w-4 h-4" /> Back
            </Button>
            <Button 
              onClick={handleSubmit}
              disabled={!availability?.available || submitting}
              loading={submitting}
              className="flex items-center gap-2"
            >
              Confirm Booking <Check className="w-4 h-4" />
            </Button>
          </div>
        </main>
      </div>
    );
  }

  // ============ STEP 4: Success ============
  if (step === 4) {
    const selectedGroomer = groomers.find(g => g.Groomer_ID === parseInt(selectedGroomerId));
    
    return (
      <div className="min-h-screen bg-gradient-to-br from-primary-50 via-white to-sky-50 flex items-center justify-center p-4">
        <Card className="max-w-lg w-full p-8 text-center">
          <div className="w-20 h-20 bg-green-100 rounded-full flex items-center justify-center mx-auto mb-6">
            <CheckCircle className="w-10 h-10 text-green-600" />
          </div>
          
          <h2 className="text-3xl font-bold text-slate-800 mb-2">Booking Confirmed!</h2>
          <p className="text-slate-500 mb-6">Thank you for choosing PawCare</p>

          <div className="bg-slate-50 rounded-xl p-6 mb-6 text-left">
            <div className="text-center mb-4">
              <p className="text-sm text-slate-500">Booking Reference</p>
              <p className="text-3xl font-bold text-primary-600">{bookingRef}</p>
            </div>

            <div className="space-y-3 text-sm">
              <div className="flex justify-between">
                <span className="text-slate-500">Date</span>
                <span className="font-medium text-slate-800">{selectedDate}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Time</span>
                <span className="font-medium text-slate-800">{availability?.window.start} - {availability?.window.end}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Pet</span>
                <span className="font-medium text-slate-800">{pet.Pet_Name} ({customer.First_Name}'s pet)</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Groomer</span>
                <span className="font-medium text-slate-800">{selectedGroomer?.First_Name} {selectedGroomer?.Last_Name}</span>
              </div>
              <div className="pt-3 border-t border-slate-200">
                <p className="text-slate-500 mb-2">Services:</p>
                {selectedServices.map((s, i) => (
                  <div key={i} className="flex justify-between">
                    <span className="text-slate-600">{s.Service_Name}</span>
                    <span className="font-medium">{api.formatCurrency(s.Price)}</span>
                  </div>
                ))}
                <div className="flex justify-between pt-2 mt-2 border-t border-slate-200">
                  <span className="font-semibold text-slate-800">Total</span>
                  <span className="font-bold text-primary-600">{api.formatCurrency(totalPrice)}</span>
                </div>
              </div>
            </div>
          </div>

          <p className="text-sm text-slate-500 mb-6">
            Please arrive 5-10 minutes before your appointment. Payment will be collected at the shop.
          </p>

          <Button onClick={() => window.location.reload()} className="w-full">
            Book Another Appointment
          </Button>
        </Card>
      </div>
    );
  }

  return null;
};

export default CustomerBookingPage;
