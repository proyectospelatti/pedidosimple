export type TableStatus = 'available' | 'occupied' | 'reserved' | 'dirty';

export interface OrderItem {
  id: string;
  name: string;
  price: number;
  quantity: number;
}

export interface Seat {
  id: number;
  order: OrderItem[];
  isOccupied: boolean;
}

export type TableType = 'round' | 'square' | 'bar' | 'long';

export interface Table {
  id: string;
  number: number;
  capacity: number;
  type: TableType;
  status: TableStatus;
  occupiedSince?: string; // ISO string
  notes?: string;
  customerName?: string;
  position: { x: number; y: number };
  rotation: number;
  width?: number;
  height?: number;
  seats: Seat[];
}

export interface RestaurantStats {
  totalTables: number;
  occupiedTables: number;
  availableTables: number;
  reservedTables: number;
  dirtyTables: number;
  totalCapacity: number;
  currentGuests: number;
}
