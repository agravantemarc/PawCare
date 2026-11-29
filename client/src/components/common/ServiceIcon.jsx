import React from 'react';
import { Scissors } from 'lucide-react';

const SERVICE_ICONS = {
  'Flea Treatment': 'flea-treatment.svg',
  'Ear Cleaning': 'ear-cleaning.svg',
  'Nail Trim': 'nail-trim.svg',
  'Deshedding Treatment': 'deshedding-treatment.svg',
  'Teeth Brushing': 'teeth-brushing.svg',
  'Full Grooming': 'full-grooming.svg',
  'Bath & Blow Dry': 'bath-blow-dry.svg',
};

export const ServiceIcon = ({ name, className = 'w-6 h-6' }) => {
  const file = SERVICE_ICONS[name];
  if (!file) return <Scissors className={`${className} text-primary-600`} />;
  return <img src={`/service-icons/${file}`} alt="" className={className} />;
};

export default ServiceIcon;