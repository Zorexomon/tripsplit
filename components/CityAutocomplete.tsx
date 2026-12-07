'use client';

import React, { useEffect, useRef, useState } from 'react';
import { MapPin } from 'lucide-react';

interface CityOption {
  name: string;
  subtitle: string;
}

const POPULAR_GLOBAL_CITIES: CityOption[] = [
  // India (Comprehensive across all states & UTs)
  { name: 'Delhi', subtitle: 'Delhi, India' },
  { name: 'New Delhi', subtitle: 'Delhi, India' },
  { name: 'Gurugram', subtitle: 'Haryana, India' },
  { name: 'Faridabad', subtitle: 'Haryana, India' },
  { name: 'Panipat', subtitle: 'Haryana, India' },
  { name: 'Kurukshetra', subtitle: 'Haryana, India' },
  { name: 'Rohtak', subtitle: 'Haryana, India' },
  { name: 'Noida', subtitle: 'Uttar Pradesh, India' },
  { name: 'Ghaziabad', subtitle: 'Uttar Pradesh, India' },
  { name: 'Agra', subtitle: 'Uttar Pradesh, India' },
  { name: 'Lucknow', subtitle: 'Uttar Pradesh, India' },
  { name: 'Varanasi', subtitle: 'Uttar Pradesh, India' },
  { name: 'Prayagraj', subtitle: 'Uttar Pradesh, India' },
  { name: 'Kanpur', subtitle: 'Uttar Pradesh, India' },
  { name: 'Ayodhya', subtitle: 'Uttar Pradesh, India' },
  { name: 'Mathura', subtitle: 'Uttar Pradesh, India' },
  { name: 'Vrindavan', subtitle: 'Uttar Pradesh, India' },
  { name: 'Gorakhpur', subtitle: 'Uttar Pradesh, India' },
  { name: 'Jhansi', subtitle: 'Uttar Pradesh, India' },
  { name: 'Meerut', subtitle: 'Uttar Pradesh, India' },
  { name: 'Jaipur', subtitle: 'Rajasthan, India' },
  { name: 'Udaipur', subtitle: 'Rajasthan, India' },
  { name: 'Pushkar', subtitle: 'Rajasthan, India' },
  { name: 'Ajmer', subtitle: 'Rajasthan, India' },
  { name: 'Jodhpur', subtitle: 'Rajasthan, India' },
  { name: 'Jaisalmer', subtitle: 'Rajasthan, India' },
  { name: 'Mount Abu', subtitle: 'Rajasthan, India' },
  { name: 'Bikaner', subtitle: 'Rajasthan, India' },
  { name: 'Kota', subtitle: 'Rajasthan, India' },
  { name: 'Alwar', subtitle: 'Rajasthan, India' },
  { name: 'Chittorgarh', subtitle: 'Rajasthan, India' },
  { name: 'Bundi', subtitle: 'Rajasthan, India' },
  { name: 'Bharatpur', subtitle: 'Rajasthan, India' },
  { name: 'Mumbai', subtitle: 'Maharashtra, India' },
  { name: 'Pune', subtitle: 'Maharashtra, India' },
  { name: 'Nagpur', subtitle: 'Maharashtra, India' },
  { name: 'Nashik', subtitle: 'Maharashtra, India' },
  { name: 'Aurangabad', subtitle: 'Maharashtra, India' },
  { name: 'Lonavala', subtitle: 'Maharashtra, India' },
  { name: 'Mahabaleshwar', subtitle: 'Maharashtra, India' },
  { name: 'Alibaug', subtitle: 'Maharashtra, India' },
  { name: 'Kolhapur', subtitle: 'Maharashtra, India' },
  { name: 'Shirdi', subtitle: 'Maharashtra, India' },
  { name: 'Thane', subtitle: 'Maharashtra, India' },
  { name: 'Goa', subtitle: 'Goa, India' },
  { name: 'Panaji', subtitle: 'Goa, India' },
  { name: 'Margao', subtitle: 'Goa, India' },
  { name: 'Vasco da Gama', subtitle: 'Goa, India' },
  { name: 'Bengaluru', subtitle: 'Karnataka, India' },
  { name: 'Mysuru', subtitle: 'Karnataka, India' },
  { name: 'Mangalore', subtitle: 'Karnataka, India' },
  { name: 'Mangaluru', subtitle: 'Karnataka, India' },
  { name: 'Udupi', subtitle: 'Karnataka, India' },
  { name: 'Manipal', subtitle: 'Karnataka, India' },
  { name: 'Coorg', subtitle: 'Karnataka, India' },
  { name: 'Madikeri', subtitle: 'Karnataka, India' },
  { name: 'Hampi', subtitle: 'Karnataka, India' },
  { name: 'Gokarna', subtitle: 'Karnataka, India' },
  { name: 'Chikmagalur', subtitle: 'Karnataka, India' },
  { name: 'Hubballi', subtitle: 'Karnataka, India' },
  { name: 'Belagavi', subtitle: 'Karnataka, India' },
  { name: 'Shivamogga', subtitle: 'Karnataka, India' },
  { name: 'Hyderabad', subtitle: 'Telangana, India' },
  { name: 'Warangal', subtitle: 'Telangana, India' },
  { name: 'Visakhapatnam', subtitle: 'Andhra Pradesh, India' },
  { name: 'Vijayawada', subtitle: 'Andhra Pradesh, India' },
  { name: 'Tirupati', subtitle: 'Andhra Pradesh, India' },
  { name: 'Araku Valley', subtitle: 'Andhra Pradesh, India' },
  { name: 'Chennai', subtitle: 'Tamil Nadu, India' },
  { name: 'Coimbatore', subtitle: 'Tamil Nadu, India' },
  { name: 'Madurai', subtitle: 'Tamil Nadu, India' },
  { name: 'Ooty', subtitle: 'Tamil Nadu, India' },
  { name: 'Kodaikanal', subtitle: 'Tamil Nadu, India' },
  { name: 'Tiruchirappalli', subtitle: 'Tamil Nadu, India' },
  { name: 'Salem', subtitle: 'Tamil Nadu, India' },
  { name: 'Thanjavur', subtitle: 'Tamil Nadu, India' },
  { name: 'Rameswaram', subtitle: 'Tamil Nadu, India' },
  { name: 'Kanyakumari', subtitle: 'Tamil Nadu, India' },
  { name: 'Vellore', subtitle: 'Tamil Nadu, India' },
  { name: 'Pondicherry', subtitle: 'Puducherry, India' },
  { name: 'Kochi', subtitle: 'Kerala, India' },
  { name: 'Munnar', subtitle: 'Kerala, India' },
  { name: 'Alleppey', subtitle: 'Kerala, India' },
  { name: 'Thiruvananthapuram', subtitle: 'Kerala, India' },
  { name: 'Varkala', subtitle: 'Kerala, India' },
  { name: 'Wayanad', subtitle: 'Kerala, India' },
  { name: 'Kozhikode', subtitle: 'Kerala, India' },
  { name: 'Thrissur', subtitle: 'Kerala, India' },
  { name: 'Kollam', subtitle: 'Kerala, India' },
  { name: 'Kannur', subtitle: 'Kerala, India' },
  { name: 'Thekkady', subtitle: 'Kerala, India' },
  { name: 'Kolkata', subtitle: 'West Bengal, India' },
  { name: 'Darjeeling', subtitle: 'West Bengal, India' },
  { name: 'Siliguri', subtitle: 'West Bengal, India' },
  { name: 'Kalimpong', subtitle: 'West Bengal, India' },
  { name: 'Digha', subtitle: 'West Bengal, India' },
  { name: 'Rishikesh', subtitle: 'Uttarakhand, India' },
  { name: 'Haridwar', subtitle: 'Uttarakhand, India' },
  { name: 'Nainital', subtitle: 'Uttarakhand, India' },
  { name: 'Mussoorie', subtitle: 'Uttarakhand, India' },
  { name: 'Dehradun', subtitle: 'Uttarakhand, India' },
  { name: 'Auli', subtitle: 'Uttarakhand, India' },
  { name: 'Almora', subtitle: 'Uttarakhand, India' },
  { name: 'Ranikhet', subtitle: 'Uttarakhand, India' },
  { name: 'Haldwani', subtitle: 'Uttarakhand, India' },
  { name: 'Kedarnath', subtitle: 'Uttarakhand, India' },
  { name: 'Badrinath', subtitle: 'Uttarakhand, India' },
  { name: 'Manali', subtitle: 'Himachal Pradesh, India' },
  { name: 'Shimla', subtitle: 'Himachal Pradesh, India' },
  { name: 'Mandi', subtitle: 'Himachal Pradesh, India' },
  { name: 'Kullu', subtitle: 'Himachal Pradesh, India' },
  { name: 'Kasol', subtitle: 'Himachal Pradesh, India' },
  { name: 'Dharamshala', subtitle: 'Himachal Pradesh, India' },
  { name: 'McLeod Ganj', subtitle: 'Himachal Pradesh, India' },
  { name: 'Spiti Valley', subtitle: 'Himachal Pradesh, India' },
  { name: 'Dalhousie', subtitle: 'Himachal Pradesh, India' },
  { name: 'Solan', subtitle: 'Himachal Pradesh, India' },
  { name: 'Palampur', subtitle: 'Himachal Pradesh, India' },
  { name: 'Bir Billing', subtitle: 'Himachal Pradesh, India' },
  { name: 'Chamba', subtitle: 'Himachal Pradesh, India' },
  { name: 'Leh', subtitle: 'Ladakh, India' },
  { name: 'Kargil', subtitle: 'Ladakh, India' },
  { name: 'Srinagar', subtitle: 'Jammu & Kashmir, India' },
  { name: 'Jammu', subtitle: 'Jammu & Kashmir, India' },
  { name: 'Gulmarg', subtitle: 'Jammu & Kashmir, India' },
  { name: 'Pahalgam', subtitle: 'Jammu & Kashmir, India' },
  { name: 'Katra', subtitle: 'Jammu & Kashmir, India' },
  { name: 'Amritsar', subtitle: 'Punjab, India' },
  { name: 'Chandigarh', subtitle: 'Chandigarh, India' },
  { name: 'Ludhiana', subtitle: 'Punjab, India' },
  { name: 'Jalandhar', subtitle: 'Punjab, India' },
  { name: 'Patiala', subtitle: 'Punjab, India' },
  { name: 'Bathinda', subtitle: 'Punjab, India' },
  { name: 'Gangtok', subtitle: 'Sikkim, India' },
  { name: 'Pelling', subtitle: 'Sikkim, India' },
  { name: 'Lachung', subtitle: 'Sikkim, India' },
  { name: 'Shillong', subtitle: 'Meghalaya, India' },
  { name: 'Cherrapunji', subtitle: 'Meghalaya, India' },
  { name: 'Dawki', subtitle: 'Meghalaya, India' },
  { name: 'Guwahati', subtitle: 'Assam, India' },
  { name: 'Dibrugarh', subtitle: 'Assam, India' },
  { name: 'Jorhat', subtitle: 'Assam, India' },
  { name: 'Silchar', subtitle: 'Assam, India' },
  { name: 'Tezpur', subtitle: 'Assam, India' },
  { name: 'Kaziranga', subtitle: 'Assam, India' },
  { name: 'Agartala', subtitle: 'Tripura, India' },
  { name: 'Imphal', subtitle: 'Manipur, India' },
  { name: 'Kohima', subtitle: 'Nagaland, India' },
  { name: 'Dimapur', subtitle: 'Nagaland, India' },
  { name: 'Aizawl', subtitle: 'Mizoram, India' },
  { name: 'Itanagar', subtitle: 'Arunachal Pradesh, India' },
  { name: 'Tawang', subtitle: 'Arunachal Pradesh, India' },
  { name: 'Ziro', subtitle: 'Arunachal Pradesh, India' },
  { name: 'Ahmedabad', subtitle: 'Gujarat, India' },
  { name: 'Surat', subtitle: 'Gujarat, India' },
  { name: 'Vadodara', subtitle: 'Gujarat, India' },
  { name: 'Rajkot', subtitle: 'Gujarat, India' },
  { name: 'Bhuj', subtitle: 'Gujarat, India' },
  { name: 'Dwarka', subtitle: 'Gujarat, India' },
  { name: 'Somnath', subtitle: 'Gujarat, India' },
  { name: 'Rann of Kutch', subtitle: 'Gujarat, India' },
  { name: 'Diu', subtitle: 'Daman & Diu, India' },
  { name: 'Bhopal', subtitle: 'Madhya Pradesh, India' },
  { name: 'Indore', subtitle: 'Madhya Pradesh, India' },
  { name: 'Gwalior', subtitle: 'Madhya Pradesh, India' },
  { name: 'Jabalpur', subtitle: 'Madhya Pradesh, India' },
  { name: 'Ujjain', subtitle: 'Madhya Pradesh, India' },
  { name: 'Khajuraho', subtitle: 'Madhya Pradesh, India' },
  { name: 'Pachmarhi', subtitle: 'Madhya Pradesh, India' },
  { name: 'Patna', subtitle: 'Bihar, India' },
  { name: 'Gaya', subtitle: 'Bihar, India' },
  { name: 'Bodh Gaya', subtitle: 'Bihar, India' },
  { name: 'Ranchi', subtitle: 'Jharkhand, India' },
  { name: 'Jamshedpur', subtitle: 'Jharkhand, India' },
  { name: 'Deoghar', subtitle: 'Jharkhand, India' },
  { name: 'Raipur', subtitle: 'Chhattisgarh, India' },
  { name: 'Bilaspur', subtitle: 'Chhattisgarh, India' },
  { name: 'Bhubaneswar', subtitle: 'Odisha, India' },
  { name: 'Puri', subtitle: 'Odisha, India' },
  { name: 'Cuttack', subtitle: 'Odisha, India' },
  { name: 'Konark', subtitle: 'Odisha, India' },
  { name: 'Port Blair', subtitle: 'Andaman & Nicobar, India' },
  { name: 'Havelock Island', subtitle: 'Andaman & Nicobar, India' },
  { name: 'Kavaratti', subtitle: 'Lakshadweep, India' },

  // Asia & Middle East
  { name: 'Kathmandu', subtitle: 'Nepal' },
  { name: 'Pokhara', subtitle: 'Nepal' },
  { name: 'Thimphu', subtitle: 'Bhutan' },
  { name: 'Paro', subtitle: 'Bhutan' },
  { name: 'Colombo', subtitle: 'Sri Lanka' },
  { name: 'Kandy', subtitle: 'Sri Lanka' },
  { name: 'Galle', subtitle: 'Sri Lanka' },
  { name: 'Male', subtitle: 'Maldives' },
  { name: 'Dubai', subtitle: 'United Arab Emirates' },
  { name: 'Abu Dhabi', subtitle: 'United Arab Emirates' },
  { name: 'Doha', subtitle: 'Qatar' },
  { name: 'Muscat', subtitle: 'Oman' },
  { name: 'Riyadh', subtitle: 'Saudi Arabia' },
  { name: 'Jeddah', subtitle: 'Saudi Arabia' },
  { name: 'Amman', subtitle: 'Jordan' },
  { name: 'Petra', subtitle: 'Jordan' },
  { name: 'Singapore', subtitle: 'Singapore' },
  { name: 'Bangkok', subtitle: 'Thailand' },
  { name: 'Phuket', subtitle: 'Thailand' },
  { name: 'Krabi', subtitle: 'Thailand' },
  { name: 'Chiang Mai', subtitle: 'Thailand' },
  { name: 'Pattaya', subtitle: 'Thailand' },
  { name: 'Koh Samui', subtitle: 'Thailand' },
  { name: 'Kuala Lumpur', subtitle: 'Malaysia' },
  { name: 'Penang', subtitle: 'Malaysia' },
  { name: 'Langkawi', subtitle: 'Malaysia' },
  { name: 'Bali', subtitle: 'Indonesia' },
  { name: 'Ubud', subtitle: 'Bali, Indonesia' },
  { name: 'Jakarta', subtitle: 'Indonesia' },
  { name: 'Yogyakarta', subtitle: 'Indonesia' },
  { name: 'Hanoi', subtitle: 'Vietnam' },
  { name: 'Ho Chi Minh City', subtitle: 'Vietnam' },
  { name: 'Da Nang', subtitle: 'Vietnam' },
  { name: 'Hoi An', subtitle: 'Vietnam' },
  { name: 'Ha Long Bay', subtitle: 'Vietnam' },
  { name: 'Phnom Penh', subtitle: 'Cambodia' },
  { name: 'Siem Reap', subtitle: 'Cambodia' },
  { name: 'Manila', subtitle: 'Philippines' },
  { name: 'Palawan', subtitle: 'Philippines' },
  { name: 'Tokyo', subtitle: 'Japan' },
  { name: 'Kyoto', subtitle: 'Japan' },
  { name: 'Osaka', subtitle: 'Japan' },
  { name: 'Sapporo', subtitle: 'Japan' },
  { name: 'Hiroshima', subtitle: 'Japan' },
  { name: 'Seoul', subtitle: 'South Korea' },
  { name: 'Busan', subtitle: 'South Korea' },
  { name: 'Jeju', subtitle: 'South Korea' },
  { name: 'Hong Kong', subtitle: 'China' },
  { name: 'Beijing', subtitle: 'China' },
  { name: 'Shanghai', subtitle: 'China' },
  { name: 'Taipei', subtitle: 'Taiwan' },
  { name: 'Almaty', subtitle: 'Kazakhstan' },
  { name: 'Tashkent', subtitle: 'Uzbekistan' },
  { name: 'Baku', subtitle: 'Azerbaijan' },
  { name: 'Tbilisi', subtitle: 'Georgia' },

  // Europe
  { name: 'London', subtitle: 'United Kingdom' },
  { name: 'Edinburgh', subtitle: 'Scotland, United Kingdom' },
  { name: 'Manchester', subtitle: 'United Kingdom' },
  { name: 'Dublin', subtitle: 'Ireland' },
  { name: 'Paris', subtitle: 'France' },
  { name: 'Nice', subtitle: 'France' },
  { name: 'Lyon', subtitle: 'France' },
  { name: 'Marseille', subtitle: 'France' },
  { name: 'Rome', subtitle: 'Italy' },
  { name: 'Venice', subtitle: 'Italy' },
  { name: 'Milan', subtitle: 'Italy' },
  { name: 'Florence', subtitle: 'Italy' },
  { name: 'Naples', subtitle: 'Italy' },
  { name: 'Amalfi', subtitle: 'Italy' },
  { name: 'Barcelona', subtitle: 'Spain' },
  { name: 'Madrid', subtitle: 'Spain' },
  { name: 'Seville', subtitle: 'Spain' },
  { name: 'Ibiza', subtitle: 'Spain' },
  { name: 'Lisbon', subtitle: 'Portugal' },
  { name: 'Porto', subtitle: 'Portugal' },
  { name: 'Amsterdam', subtitle: 'Netherlands' },
  { name: 'Brussels', subtitle: 'Belgium' },
  { name: 'Bruges', subtitle: 'Belgium' },
  { name: 'Berlin', subtitle: 'Germany' },
  { name: 'Munich', subtitle: 'Germany' },
  { name: 'Frankfurt', subtitle: 'Germany' },
  { name: 'Hamburg', subtitle: 'Germany' },
  { name: 'Zurich', subtitle: 'Switzerland' },
  { name: 'Geneva', subtitle: 'Switzerland' },
  { name: 'Interlaken', subtitle: 'Switzerland' },
  { name: 'Lucerne', subtitle: 'Switzerland' },
  { name: 'Zermatt', subtitle: 'Switzerland' },
  { name: 'Vienna', subtitle: 'Austria' },
  { name: 'Salzburg', subtitle: 'Austria' },
  { name: 'Innsbruck', subtitle: 'Austria' },
  { name: 'Prague', subtitle: 'Czechia' },
  { name: 'Budapest', subtitle: 'Hungary' },
  { name: 'Krakow', subtitle: 'Poland' },
  { name: 'Warsaw', subtitle: 'Poland' },
  { name: 'Athens', subtitle: 'Greece' },
  { name: 'Santorini', subtitle: 'Greece' },
  { name: 'Mykonos', subtitle: 'Greece' },
  { name: 'Dubrovnik', subtitle: 'Croatia' },
  { name: 'Split', subtitle: 'Croatia' },
  { name: 'Stockholm', subtitle: 'Sweden' },
  { name: 'Oslo', subtitle: 'Norway' },
  { name: 'Bergen', subtitle: 'Norway' },
  { name: 'Copenhagen', subtitle: 'Denmark' },
  { name: 'Helsinki', subtitle: 'Finland' },
  { name: 'Reykjavik', subtitle: 'Iceland' },
  { name: 'Istanbul', subtitle: 'Turkey' },
  { name: 'Cappadocia', subtitle: 'Turkey' },
  { name: 'Antalya', subtitle: 'Turkey' },

  // Americas
  { name: 'New York', subtitle: 'New York, United States' },
  { name: 'Los Angeles', subtitle: 'California, United States' },
  { name: 'San Francisco', subtitle: 'California, United States' },
  { name: 'San Diego', subtitle: 'California, United States' },
  { name: 'Chicago', subtitle: 'Illinois, United States' },
  { name: 'Miami', subtitle: 'Florida, United States' },
  { name: 'Orlando', subtitle: 'Florida, United States' },
  { name: 'Las Vegas', subtitle: 'Nevada, United States' },
  { name: 'Seattle', subtitle: 'Washington, United States' },
  { name: 'Boston', subtitle: 'Massachusetts, United States' },
  { name: 'Austin', subtitle: 'Texas, United States' },
  { name: 'New Orleans', subtitle: 'Louisiana, United States' },
  { name: 'Honolulu', subtitle: 'Hawaii, United States' },
  { name: 'Toronto', subtitle: 'Ontario, Canada' },
  { name: 'Vancouver', subtitle: 'British Columbia, Canada' },
  { name: 'Banff', subtitle: 'Alberta, Canada' },
  { name: 'Montreal', subtitle: 'Quebec, Canada' },
  { name: 'Mexico City', subtitle: 'Mexico' },
  { name: 'Cancun', subtitle: 'Mexico' },
  { name: 'Tulum', subtitle: 'Mexico' },
  { name: 'San Jose', subtitle: 'Costa Rica' },
  { name: 'Bogota', subtitle: 'Colombia' },
  { name: 'Medellin', subtitle: 'Colombia' },
  { name: 'Lima', subtitle: 'Peru' },
  { name: 'Cusco', subtitle: 'Peru' },
  { name: 'Rio de Janeiro', subtitle: 'Brazil' },
  { name: 'Sao Paulo', subtitle: 'Brazil' },
  { name: 'Buenos Aires', subtitle: 'Argentina' },
  { name: 'Santiago', subtitle: 'Chile' },

  // Africa & Oceania
  { name: 'Cairo', subtitle: 'Egypt' },
  { name: 'Luxor', subtitle: 'Egypt' },
  { name: 'Marrakech', subtitle: 'Morocco' },
  { name: 'Casablanca', subtitle: 'Morocco' },
  { name: 'Cape Town', subtitle: 'South Africa' },
  { name: 'Johannesburg', subtitle: 'South Africa' },
  { name: 'Nairobi', subtitle: 'Kenya' },
  { name: 'Zanzibar', subtitle: 'Tanzania' },
  { name: 'Port Louis', subtitle: 'Mauritius' },
  { name: 'Victoria', subtitle: 'Seychelles' },
  { name: 'Sydney', subtitle: 'Australia' },
  { name: 'Melbourne', subtitle: 'Australia' },
  { name: 'Brisbane', subtitle: 'Australia' },
  { name: 'Gold Coast', subtitle: 'Australia' },
  { name: 'Perth', subtitle: 'Australia' },
  { name: 'Auckland', subtitle: 'New Zealand' },
  { name: 'Queenstown', subtitle: 'New Zealand' },
  { name: 'Wellington', subtitle: 'New Zealand' },
];

interface CityAutocompleteProps {
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  required?: boolean;
  className?: string;
}

function mergeDedupe(lists: CityOption[][], limit = 8): CityOption[] {
  const seen = new Set<string>();
  const merged: CityOption[] = [];
  for (const list of lists) {
    for (const item of list) {
      const key = `${item.name.toLowerCase()}|${item.subtitle.toLowerCase()}`;
      if (!seen.has(key)) {
        seen.add(key);
        merged.push(item);
        if (merged.length >= limit) return merged;
      }
    }
  }
  return merged;
}

export default function CityAutocomplete({
  value,
  onChange,
  placeholder,
  required,
  className = '',
}: CityAutocompleteProps) {
  const [open, setOpen] = useState(false);
  const [options, setOptions] = useState<CityOption[]>([]);
  const [activeIndex, setActiveIndex] = useState(-1);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    function handleClickOutside(e: MouseEvent) {
      if (
        containerRef.current &&
        !containerRef.current.contains(e.target as Node)
      ) {
        setOpen(false);
      }
    }
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  useEffect(() => {
    const query = value.trim();
    if (query.length < 1) {
      return;
    }

    const qLower = query.toLowerCase();
    const localMatches = POPULAR_GLOBAL_CITIES.filter(
      (c) =>
        c.name.toLowerCase().includes(qLower) ||
        c.subtitle.toLowerCase().includes(qLower)
    )
      .sort((a, b) => {
        const aStarts = a.name.toLowerCase().startsWith(qLower) ? 0 : 1;
        const bStarts = b.name.toLowerCase().startsWith(qLower) ? 0 : 1;
        return aStarts - bStarts;
      })
      .slice(0, 8);

    const controller = new AbortController();
    const timer = setTimeout(async () => {
      if (!controller.signal.aborted) {
        setOptions(localMatches);
        setActiveIndex(-1);
      }
      if (query.length < 2) return;
      let remoteMeteo: CityOption[] = [];
      let remotePhoton: CityOption[] = [];

      try {
        const meteoUrl = `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(
          query
        )}&count=10&language=en&format=json`;
        const res = await fetch(meteoUrl, { signal: controller.signal });
        if (res.ok) {
          const data = (await res.json()) as {
            results?: Array<{
              name: string;
              admin1?: string;
              country?: string;
            }>;
          };
          if (data.results) {
            remoteMeteo = data.results.map((r) => ({
              name: r.name,
              subtitle: [r.admin1, r.country].filter(Boolean).join(', '),
            }));
          }
        }
      } catch {
        // Ignore network/abort errors
      }

      // If Open-Meteo returned fewer than 4 matches, also query Photon (OSM) for broader place/town/landmark coverage
      if (remoteMeteo.length < 4 && !controller.signal.aborted) {
        try {
          const photonUrl = `https://photon.komoot.io/api/?q=${encodeURIComponent(
            query
          )}&limit=8&lang=en`;
          const res = await fetch(photonUrl, { signal: controller.signal });
          if (res.ok) {
            const data = (await res.json()) as {
              features?: Array<{
                properties?: {
                  name?: string;
                  city?: string;
                  state?: string;
                  country?: string;
                };
              }>;
            };
            if (data.features) {
              remotePhoton = data.features
                .map((f) => {
                  const p = f.properties ?? {};
                  const placeName = p.name || p.city || '';
                  if (!placeName) return null;
                  return {
                    name: placeName,
                    subtitle: [p.city !== placeName ? p.city : '', p.state, p.country]
                      .filter(Boolean)
                      .join(', '),
                  };
                })
                .filter((x): x is CityOption => x !== null);
            }
          }
        } catch {
          // Ignore network/abort errors
        }
      }

      if (!controller.signal.aborted) {
        setOptions(mergeDedupe([remoteMeteo, remotePhoton, localMatches], 8));
      }
    }, 120);

    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [value]);

  const visibleOptions = value.trim().length < 1 ? [] : options;

  function selectOption(opt: CityOption) {
    onChange(opt.name);
    setOpen(false);
    setActiveIndex(-1);
  }

  function handleKeyDown(e: React.KeyboardEvent<HTMLInputElement>) {
    if (!open || visibleOptions.length === 0) return;

    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setActiveIndex((prev) => (prev + 1) % visibleOptions.length);
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setActiveIndex((prev) =>
        prev <= 0 ? visibleOptions.length - 1 : prev - 1
      );
    } else if (e.key === 'Enter' && activeIndex >= 0) {
      e.preventDefault();
      selectOption(visibleOptions[activeIndex]);
    } else if (e.key === 'Escape') {
      setOpen(false);
    }
  }

  return (
    <div ref={containerRef} className="relative">
      <input
        type="text"
        required={required}
        value={value}
        onFocus={() => {
          if (value.trim().length >= 1) setOpen(true);
        }}
        onChange={(e) => {
          onChange(e.target.value);
          setOpen(true);
        }}
        onKeyDown={handleKeyDown}
        placeholder={placeholder}
        autoComplete="off"
        className={className}
      />

      {open && visibleOptions.length > 0 && (
        <ul className="absolute left-0 right-0 z-50 mt-1 max-h-56 overflow-y-auto rounded-xl border border-slate-200 bg-white py-1 shadow-lg">
          {visibleOptions.map((opt, idx) => (
            <li key={`${opt.name}-${opt.subtitle}-${idx}`}>
              <button
                type="button"
                onMouseDown={(e) => {
                  e.preventDefault();
                  selectOption(opt);
                }}
                className={`flex w-full items-center gap-2.5 px-3 py-2 text-left text-xs transition ${
                  idx === activeIndex
                    ? 'bg-indigo-50 text-indigo-700'
                    : 'text-slate-700 hover:bg-slate-50'
                }`}
              >
                <MapPin className="h-3.5 w-3.5 shrink-0 text-indigo-500" />
                <div className="min-w-0">
                  <span className="block truncate font-semibold text-slate-900">
                    {opt.name}
                  </span>
                  {opt.subtitle && (
                    <span className="block truncate text-[11px] text-slate-500">
                      {opt.subtitle}
                    </span>
                  )}
                </div>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
