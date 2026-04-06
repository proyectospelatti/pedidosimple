import { Table, Seat, OrderItem } from './types';

const createSeats = (count: number): Seat[] => 
  Array.from({ length: count }, (_, i) => ({
    id: i + 1,
    order: [],
    isOccupied: false
  }));

export const INITIAL_TABLES: Table[] = [
  { id: '1', number: 1, capacity: 2, type: 'round', status: 'available', position: { x: 10, y: 10 }, rotation: 0, seats: createSeats(2) },
  { id: '2', number: 2, capacity: 2, type: 'round', status: 'available', position: { x: 25, y: 10 }, rotation: 0, seats: createSeats(2) },
  { id: '3', number: 3, capacity: 4, type: 'square', status: 'occupied', occupiedSince: new Date(Date.now() - 1000 * 60 * 45).toISOString(), customerName: 'Familia García', position: { x: 40, y: 10 }, rotation: 0, seats: createSeats(4) },
  { id: '4', number: 4, capacity: 4, type: 'square', status: 'available', position: { x: 60, y: 10 }, rotation: 0, seats: createSeats(4) },
  { id: '5', number: 5, capacity: 6, type: 'long', status: 'reserved', customerName: 'Reserva Pérez - 21:00', position: { x: 80, y: 10 }, rotation: 0, seats: createSeats(6) },
  { id: '6', number: 6, capacity: 4, type: 'square', status: 'dirty', position: { x: 10, y: 35 }, rotation: 0, seats: createSeats(4) },
  { id: '7', number: 7, capacity: 2, type: 'bar', status: 'available', position: { x: 25, y: 35 }, rotation: 0, seats: createSeats(2) },
  { id: '8', number: 8, capacity: 8, type: 'long', status: 'available', position: { x: 45, y: 35 }, rotation: 0, seats: createSeats(8) },
  { id: '9', number: 9, capacity: 4, type: 'square', status: 'occupied', occupiedSince: new Date(Date.now() - 1000 * 60 * 15).toISOString(), position: { x: 70, y: 35 }, rotation: 0, seats: createSeats(4) },
  { id: '10', number: 10, capacity: 4, type: 'square', status: 'available', position: { x: 10, y: 60 }, rotation: 0, seats: createSeats(4) },
  { id: '11', number: 11, capacity: 2, type: 'bar', status: 'available', position: { x: 25, y: 60 }, rotation: 0, seats: createSeats(2) },
  { id: '12', number: 12, capacity: 6, type: 'long', status: 'available', position: { x: 45, y: 60 }, rotation: 0, seats: createSeats(6) },
];

export const MENU_ITEMS: OrderItem[] = [
  { id: 'm1', name: 'Café Espresso', price: 2.50, quantity: 1 },
  { id: 'm2', name: 'Capuccino', price: 3.50, quantity: 1 },
  { id: 'm3', name: 'Croissant', price: 2.00, quantity: 1 },
  { id: 'm4', name: 'Tostada con Tomate', price: 3.00, quantity: 1 },
  { id: 'm5', name: 'Zumo de Naranja', price: 3.50, quantity: 1 },
  { id: 'm6', name: 'Hamburguesa Clásica', price: 12.00, quantity: 1 },
  { id: 'm7', name: 'Papas Fritas', price: 4.50, quantity: 1 },
  { id: 'm8', name: 'Refresco', price: 2.50, quantity: 1 },
  { id: 'm9', name: 'Cerveza', price: 3.00, quantity: 1 },
  { id: 'm10', name: 'Vino Tinto', price: 4.50, quantity: 1 },
];

export const STATUS_COLORS = {
  available: 'bg-emerald-500',
  occupied: 'bg-rose-500',
  reserved: 'bg-amber-500',
  dirty: 'bg-slate-500',
};

export const STATUS_LABELS = {
  available: 'Libre',
  occupied: 'Ocupada',
  reserved: 'Reservada',
  dirty: 'Sucia',
};
