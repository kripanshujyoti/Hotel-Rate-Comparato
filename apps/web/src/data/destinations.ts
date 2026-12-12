export interface Destination {
  city: string;
  note: string;
  gradient: string;
}

/** Quick picks. Each one exercises a different comparison outcome with the mock catalogs. */
export const DESTINATIONS: Destination[] = [
  { city: 'Delhi', note: 'Supplier A is cheaper', gradient: 'from-navy-900 to-teal-900' },
  { city: 'Mumbai', note: 'Supplier B is cheaper', gradient: 'from-slate-900 to-cyan-900' },
  { city: 'Jaipur', note: 'Equal prices', gradient: 'from-navy-950 to-indigo-950' },
  { city: 'Goa', note: 'Only Supplier B has rooms', gradient: 'from-slate-900 to-emerald-900' },
];

export const CITY_SUGGESTIONS = ['Delhi', 'Mumbai', 'Bengaluru', 'Jaipur', 'Goa', 'Shimla'];
