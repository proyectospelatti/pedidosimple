/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useMemo, useRef } from 'react';
import { 
  Users, 
  Clock, 
  Plus, 
  Trash2, 
  CheckCircle2, 
  AlertCircle, 
  Calendar, 
  Coffee,
  LayoutDashboard,
  Settings,
  ChevronRight,
  X,
  Move,
  Save,
  ShoppingCart,
  UserPlus,
  RotateCcw,
  RotateCw,
  Square,
  Circle,
  Columns2,
  RectangleHorizontal
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { Table, TableStatus, RestaurantStats, Seat, OrderItem, TableType } from './types';
import { INITIAL_TABLES, STATUS_COLORS, STATUS_LABELS, MENU_ITEMS } from './constants';

const GRID_SIZE = 40;

export default function App() {
  const [tables, setTables] = useState<Table[]>(() => {
    const saved = localStorage.getItem('restoflow_tables');
    if (saved) {
      try {
        const parsed: Table[] = JSON.parse(saved);
        // Ensure every table has a position and seats (legacy data fix)
        return parsed.map((table, index) => ({
          ...table,
          type: table.type || (table.capacity > 4 ? 'long' : 'round'),
          position: table.position || { x: (index % 5) * 20, y: Math.floor(index / 5) * 25 },
          rotation: table.rotation || 0,
          seats: table.seats || Array.from({ length: table.capacity }, (_, i) => ({
            id: i + 1,
            order: [],
            isOccupied: false
          }))
        }));
      } catch (e) {
        return INITIAL_TABLES;
      }
    }
    return INITIAL_TABLES;
  });
  
  const [selectedTable, setSelectedTable] = useState<Table | null>(null);
  const [activeSeatId, setActiveSeatId] = useState<number | null>(null);
  const [isAddingTable, setIsAddingTable] = useState(false);
  const [isLayoutMode, setIsLayoutMode] = useState(false);
  const [newTableCapacity, setNewTableCapacity] = useState(4);
  const [newTableType, setNewTableType] = useState<TableType>('square');
  const floorPlanRef = useRef<HTMLDivElement>(null);

  // Persist state
  useEffect(() => {
    localStorage.setItem('restoflow_tables', JSON.stringify(tables));
  }, [tables]);

  // Stats calculation
  const stats = useMemo<RestaurantStats>(() => {
    return tables.reduce((acc, table) => {
      acc.totalTables++;
      acc.totalCapacity += table.capacity;
      if (table.status === 'available') acc.availableTables++;
      if (table.status === 'occupied') {
        acc.occupiedTables++;
        acc.currentGuests += table.seats.filter(s => s.isOccupied).length || table.capacity; 
      }
      if (table.status === 'reserved') acc.reservedTables++;
      if (table.status === 'dirty') acc.dirtyTables++;
      return acc;
    }, {
      totalTables: 0,
      occupiedTables: 0,
      availableTables: 0,
      reservedTables: 0,
      dirtyTables: 0,
      totalCapacity: 0,
      currentGuests: 0
    });
  }, [tables]);

  const updateTableStatus = (id: string, status: TableStatus) => {
    setTables(prev => prev.map(t => {
      if (t.id === id) {
        const updates: Partial<Table> = { status };
        if (status === 'occupied') {
          updates.occupiedSince = new Date().toISOString();
        } else if (status === 'available' || status === 'dirty') {
          updates.occupiedSince = undefined;
          updates.customerName = undefined;
          // Reset seats on clear
          updates.seats = t.seats.map(s => ({ ...s, isOccupied: false, order: [] }));
        }
        return { ...t, ...updates };
      }
      return t;
    }));
    if (selectedTable?.id === id) {
      setSelectedTable(prev => prev ? { ...prev, status } : null);
    }
  };

  const addTable = () => {
    const newTable: Table = {
      id: Math.random().toString(36).substr(2, 9),
      number: tables.length > 0 ? Math.max(...tables.map(t => t.number)) + 1 : 1,
      capacity: newTableCapacity,
      type: newTableType,
      status: 'available',
      position: { x: 50, y: 50 },
      rotation: 0,
      seats: Array.from({ length: newTableCapacity }, (_, i) => ({
        id: i + 1,
        order: [],
        isOccupied: false
      }))
    };
    setTables([...tables, newTable]);
    setIsAddingTable(false);
  };

  const deleteTable = (id: string) => {
    setTables(tables.filter(t => t.id !== id));
    setSelectedTable(null);
  };

  const rotateTable = (id: string) => {
    setTables(prev => prev.map(t => 
      t.id === id ? { ...t, rotation: (t.rotation + 90) % 360 } : t
    ));
  };

  const handleResize = (id: string, width: number, height: number) => {
    setTables(prev => prev.map(t => 
      t.id === id ? { ...t, width, height } : t
    ));
  };

  const resetTables = () => {
    if (confirm('¿Estás seguro de que quieres restablecer todas las mesas al estado inicial?')) {
      setTables(INITIAL_TABLES);
      localStorage.removeItem('restoflow_tables');
    }
  };

  const handleDragEnd = (id: string, info: any) => {
    if (!floorPlanRef.current) return;
    
    const rect = floorPlanRef.current.getBoundingClientRect();
    const tableElement = document.getElementById(`table-${id}`);
    if (!tableElement) return;

    const tableRect = tableElement.getBoundingClientRect();
    
    // Calculate relative position in pixels
    const relativeX = tableRect.left - rect.left;
    const relativeY = tableRect.top - rect.top;

    // Snap to grid
    let snappedX = Math.round(relativeX / GRID_SIZE) * GRID_SIZE;
    let snappedY = Math.round(relativeY / GRID_SIZE) * GRID_SIZE;

    // Clamp to floor plan bounds (0 to parent width/height minus table width/height)
    const maxX = rect.width - tableRect.width;
    const maxY = rect.height - tableRect.height;
    
    snappedX = Math.max(0, Math.min(snappedX, maxX));
    snappedY = Math.max(0, Math.min(snappedY, maxY));

    // Convert back to percentages for responsiveness
    const newX = (snappedX / rect.width) * 100;
    const newY = (snappedY / rect.height) * 100;

    setTables(prev => prev.map(t => 
      t.id === id ? { ...t, position: { x: newX, y: newY } } : t
    ));
  };

  const addToOrder = (tableId: string, seatId: number, item: OrderItem) => {
    setTables(prev => prev.map(t => {
      if (t.id === tableId) {
        const newSeats = t.seats.map(s => {
          if (s.id === seatId) {
            const existingItem = s.order.find(oi => oi.id === item.id);
            if (existingItem) {
              return {
                ...s,
                isOccupied: true,
                order: s.order.map(oi => oi.id === item.id ? { ...oi, quantity: oi.quantity + 1 } : oi)
              };
            }
            return {
              ...s,
              isOccupied: true,
              order: [...s.order, { ...item, quantity: 1 }]
            };
          }
          return s;
        });
        return { ...t, seats: newSeats, status: t.status === 'available' ? 'occupied' : t.status };
      }
      return t;
    }));
  };

  const removeFromOrder = (tableId: string, seatId: number, itemId: string) => {
    setTables(prev => prev.map(t => {
      if (t.id === tableId) {
        const newSeats = t.seats.map(s => {
          if (s.id === seatId) {
            return {
              ...s,
              order: s.order.filter(oi => oi.id !== itemId)
            };
          }
          return s;
        });
        return { ...t, seats: newSeats };
      }
      return t;
    }));
  };

  const toggleSeatOccupancy = (tableId: string, seatId: number) => {
    setTables(prev => prev.map(t => {
      if (t.id === tableId) {
        const newSeats = t.seats.map(s => s.id === seatId ? { ...s, isOccupied: !s.isOccupied } : s);
        const anyOccupied = newSeats.some(s => s.isOccupied);
        return { 
          ...t, 
          seats: newSeats, 
          status: anyOccupied ? 'occupied' : (t.status === 'occupied' ? 'dirty' : t.status)
        };
      }
      return t;
    }));
  };

  const activeSeat = selectedTable?.seats.find(s => s.id === activeSeatId);

  return (
    <div className="min-h-screen bg-slate-50 font-sans text-slate-900">
      {/* Sidebar / Navigation */}
      <nav className="fixed left-0 top-0 h-full w-20 bg-white border-r border-slate-200 flex flex-col items-center py-8 gap-8 z-20">
        <div className="w-12 h-12 bg-indigo-600 rounded-xl flex items-center justify-center text-white shadow-lg shadow-indigo-200">
          <Coffee size={24} />
        </div>
        <div className="flex flex-col gap-6">
          <button className="p-3 bg-slate-100 text-indigo-600 rounded-xl transition-all">
            <LayoutDashboard size={24} />
          </button>
          <button className="p-3 text-slate-400 hover:bg-slate-50 hover:text-slate-600 rounded-xl transition-all">
            <Calendar size={24} />
          </button>
          <button className="p-3 text-slate-400 hover:bg-slate-50 hover:text-slate-600 rounded-xl transition-all">
            <Users size={24} />
          </button>
          <button 
            onClick={resetTables}
            className="p-3 text-slate-400 hover:bg-rose-50 hover:text-rose-600 rounded-xl transition-all"
            title="Restablecer Mesas"
          >
            <Trash2 size={24} />
          </button>
          <button className="p-3 text-slate-400 hover:bg-slate-50 hover:text-slate-600 rounded-xl transition-all">
            <Settings size={24} />
          </button>
        </div>
      </nav>

      {/* Main Content */}
      <main className="pl-20 min-h-screen flex flex-col">
        <header className="bg-white border-b border-slate-200 px-8 py-6 sticky top-0 z-10">
          <div className="max-w-7xl mx-auto flex justify-between items-center">
            <div>
              <h1 className="text-2xl font-bold tracking-tight">RestoFlow</h1>
              <p className="text-slate-500 text-sm">Gestión de Mesas • Salón Principal</p>
            </div>
            <div className="flex items-center gap-4">
              {isLayoutMode && (
                <button 
                  onClick={resetTables}
                  className="px-4 py-2 bg-rose-50 text-rose-600 border border-rose-100 rounded-lg font-medium flex items-center gap-2 hover:bg-rose-100 transition-all"
                >
                  <RotateCcw size={18} />
                  Restablecer
                </button>
              )}
              <button 
                onClick={() => setIsLayoutMode(!isLayoutMode)}
                className={`px-4 py-2 rounded-lg font-medium flex items-center gap-2 transition-all ${
                  isLayoutMode 
                    ? 'bg-amber-100 text-amber-700 border border-amber-200' 
                    : 'bg-white text-slate-600 border border-slate-200 hover:bg-slate-50'
                }`}
              >
                {isLayoutMode ? <Save size={20} /> : <LayoutDashboard size={20} />}
                {isLayoutMode ? 'Guardar Diseño' : 'Acomodar Mesas'}
              </button>
              <button 
                onClick={() => setIsAddingTable(true)}
                className="bg-indigo-600 hover:bg-indigo-700 text-white px-4 py-2 rounded-lg font-medium flex items-center gap-2 transition-colors shadow-sm"
              >
                <Plus size={20} />
                Nueva Mesa
              </button>
            </div>
          </div>
        </header>

        <div className="flex-1 p-8 overflow-hidden flex flex-col">
          {/* Stats Overview */}
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 mb-8 shrink-0">
            <StatCard 
              label="Ocupación" 
              value={`${Math.round((stats.occupiedTables / stats.totalTables) * 100) || 0}%`}
              subtext={`${stats.occupiedTables} de ${stats.totalTables} mesas`}
              icon={<Users className="text-indigo-600" />}
            />
            <StatCard 
              label="Comensales" 
              value={stats.currentGuests.toString()}
              subtext={`Capacidad: ${stats.totalCapacity}`}
              icon={<Users className="text-emerald-600" />}
            />
            <StatCard 
              label="Mesas Libres" 
              value={stats.availableTables.toString()}
              subtext="Listas para recibir"
              icon={<CheckCircle2 className="text-emerald-500" />}
            />
            <StatCard 
              label="Por Limpiar" 
              value={stats.dirtyTables.toString()}
              subtext="Requieren atención"
              icon={<AlertCircle className="text-slate-400" />}
            />
          </div>

          {/* Floor Plan Area */}
          <div className="flex-1 min-h-[500px] relative bg-white rounded-3xl border border-slate-200 shadow-inner overflow-hidden">
            <div 
              ref={floorPlanRef}
              className="absolute inset-8"
            >
              {isLayoutMode && (
                <>
                  <div className="absolute inset-0 opacity-[0.12] pointer-events-none" 
                    style={{ 
                      backgroundImage: `
                        linear-gradient(to right, #000 1px, transparent 1px),
                        linear-gradient(to bottom, #000 1px, transparent 1px)
                      `, 
                      backgroundSize: `${GRID_SIZE}px ${GRID_SIZE}px` 
                    }} 
                  />
                  <div className="absolute -top-6 left-0 text-[10px] font-bold text-slate-400 uppercase tracking-widest">
                    Grilla de {GRID_SIZE}px
                  </div>
                </>
              )}
              {tables.length > 0 ? (
                tables.map((table) => (
                  <TableItem 
                    key={table.id} 
                    table={table} 
                    isLayoutMode={isLayoutMode}
                    onClick={() => !isLayoutMode && setSelectedTable(table)}
                    onDragEnd={(info) => handleDragEnd(table.id, info)}
                    onRotate={() => rotateTable(table.id)}
                    onDelete={() => deleteTable(table.id)}
                    onResize={(width, height) => handleResize(table.id, width, height)}
                    dragConstraints={floorPlanRef}
                  />
                ))
              ) : (
                <div className="absolute inset-0 flex flex-col items-center justify-center">
                  <div className="w-16 h-16 bg-slate-50 rounded-full flex items-center justify-center text-slate-300 mb-4">
                    <Coffee size={32} />
                  </div>
                  <h3 className="text-lg font-bold text-slate-900">No hay mesas configuradas</h3>
                  <p className="text-slate-500 mb-6">Comienza añadiendo tu primera mesa al salón.</p>
                  <button 
                    onClick={() => setIsAddingTable(true)}
                    className="bg-indigo-600 text-white px-6 py-3 rounded-xl font-bold hover:bg-indigo-700 transition-all"
                  >
                    Añadir Mesa
                  </button>
                </div>
              )}
            </div>

            {isLayoutMode && (
              <div className="absolute bottom-6 left-1/2 -translate-x-1/2 bg-amber-600 text-white px-6 py-3 rounded-full shadow-xl flex items-center gap-3 animate-bounce">
                <Move size={20} />
                <span className="font-bold text-sm">Modo Diseño: Arrastra las mesas para ubicarlas</span>
              </div>
            )}
          </div>
        </div>
      </main>

      {/* Table Detail Modal */}
      <AnimatePresence>
        {selectedTable && (
          <div className="fixed inset-0 bg-slate-900/40 backdrop-blur-sm z-50 flex items-center justify-center p-4 overflow-y-auto">
            <motion.div 
              initial={{ opacity: 0, scale: 0.95, y: 20 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 20 }}
              className="bg-white rounded-2xl shadow-2xl w-full max-w-4xl overflow-hidden flex flex-col max-h-[90vh]"
            >
              <div className="p-6 border-b border-slate-100 flex justify-between items-center shrink-0">
                <div className="flex items-center gap-3">
                  <div className={`w-10 h-10 rounded-xl flex items-center justify-center text-white font-bold relative ${STATUS_COLORS[selectedTable.status]}`}>
                    {selectedTable.number}
                    <div className="absolute -bottom-1 -right-1 bg-white p-0.5 rounded-md shadow-sm border border-slate-100 text-slate-400">
                      {selectedTable.type === 'round' && <Circle size={10} />}
                      {selectedTable.type === 'square' && <Square size={10} />}
                      {selectedTable.type === 'long' && <RectangleHorizontal size={10} />}
                      {selectedTable.type === 'bar' && <Columns2 size={10} />}
                    </div>
                  </div>
                  <div>
                    <h3 className="font-bold text-lg">Mesa {selectedTable.number}</h3>
                    <p className="text-slate-500 text-sm">Gestionar consumo por silla</p>
                  </div>
                </div>
                <button onClick={() => { setSelectedTable(null); setActiveSeatId(null); }} className="p-2 hover:bg-slate-100 rounded-full transition-colors">
                  <X size={20} />
                </button>
              </div>

              <div className="flex-1 overflow-hidden flex flex-col md:flex-row">
                {/* Left: Seats Grid */}
                <div className="w-full md:w-1/2 p-6 border-r border-slate-100 overflow-y-auto">
                  <label className="text-xs font-bold text-slate-400 uppercase tracking-wider mb-4 block">Sillas / Comensales</label>
                  <div className="grid grid-cols-2 gap-4">
                    {selectedTable.seats.map(seat => (
                      <button
                        key={seat.id}
                        onClick={() => setActiveSeatId(seat.id)}
                        className={`p-4 rounded-2xl border-2 text-left transition-all relative ${
                          activeSeatId === seat.id 
                            ? 'border-indigo-600 bg-indigo-50 ring-4 ring-indigo-100' 
                            : 'border-slate-100 hover:border-slate-200'
                        }`}
                      >
                        <div className="flex justify-between items-start mb-2">
                          <div className={`w-8 h-8 rounded-lg flex items-center justify-center font-bold text-sm ${
                            seat.isOccupied ? 'bg-indigo-600 text-white' : 'bg-slate-100 text-slate-400'
                          }`}>
                            {seat.id}
                          </div>
                          {seat.order.length > 0 && (
                            <div className="bg-emerald-500 text-white text-[10px] font-bold px-1.5 py-0.5 rounded-full">
                              {seat.order.reduce((acc, i) => acc + i.quantity, 0)} items
                            </div>
                          )}
                        </div>
                        <div className="text-sm font-bold text-slate-700">Silla {seat.id}</div>
                        <div className="text-xs text-slate-400">
                          {seat.order.length > 0 
                            ? `$${seat.order.reduce((acc, i) => acc + (i.price * i.quantity), 0).toFixed(2)}`
                            : seat.isOccupied ? 'Ocupada' : 'Libre'}
                        </div>
                        
                        <div 
                          onClick={(e) => {
                            e.stopPropagation();
                            toggleSeatOccupancy(selectedTable.id, seat.id);
                          }}
                          className={`absolute top-2 right-2 p-1 rounded-md transition-colors ${
                            seat.isOccupied ? 'text-rose-500 hover:bg-rose-50' : 'text-slate-300 hover:bg-slate-50'
                          }`}
                        >
                          <Users size={16} />
                        </div>
                      </button>
                    ))}
                  </div>

                  <div className="mt-8 pt-6 border-t border-slate-100">
                    <div className="flex justify-between items-center mb-4">
                      <span className="text-slate-500 font-medium">Total Mesa</span>
                      <span className="text-2xl font-black text-slate-900">
                        ${selectedTable.seats.reduce((acc, s) => acc + s.order.reduce((a, i) => a + (i.price * i.quantity), 0), 0).toFixed(2)}
                      </span>
                    </div>
                    <div className="grid grid-cols-2 gap-3">
                      <button 
                        onClick={() => updateTableStatus(selectedTable.id, 'available')}
                        className="py-3 px-4 border border-slate-200 text-slate-600 rounded-xl font-bold hover:bg-slate-50 transition-all"
                      >
                        Limpiar Mesa
                      </button>
                      <button 
                        className="py-3 px-4 bg-indigo-600 text-white rounded-xl font-bold hover:bg-indigo-700 transition-all shadow-lg shadow-indigo-100"
                      >
                        Cobrar Todo
                      </button>
                    </div>
                  </div>
                </div>

                {/* Right: Seat Order / Menu */}
                <div className="w-full md:w-1/2 bg-slate-50 p-6 flex flex-col overflow-hidden">
                  {activeSeat ? (
                    <>
                      <div className="flex justify-between items-center mb-6">
                        <h4 className="font-bold text-slate-900 flex items-center gap-2">
                          <ShoppingCart size={18} className="text-indigo-600" />
                          Pedido Silla {activeSeat.id}
                        </h4>
                        <button 
                          onClick={() => toggleSeatOccupancy(selectedTable.id, activeSeat.id)}
                          className={`text-xs font-bold px-3 py-1.5 rounded-full transition-all ${
                            activeSeat.isOccupied 
                              ? 'bg-rose-100 text-rose-600' 
                              : 'bg-indigo-100 text-indigo-600'
                          }`}
                        >
                          {activeSeat.isOccupied ? 'Marcar Libre' : 'Marcar Ocupada'}
                        </button>
                      </div>

                      <div className="flex-1 overflow-y-auto space-y-3 mb-6 pr-2">
                        {activeSeat.order.length > 0 ? (
                          activeSeat.order.map(item => (
                            <div key={item.id} className="bg-white p-3 rounded-xl border border-slate-200 flex justify-between items-center group">
                              <div className="flex items-center gap-3">
                                <div className="w-8 h-8 bg-slate-50 rounded-lg flex items-center justify-center text-xs font-bold text-slate-500">
                                  {item.quantity}x
                                </div>
                                <div>
                                  <div className="text-sm font-bold text-slate-800">{item.name}</div>
                                  <div className="text-[10px] text-slate-400">${item.price.toFixed(2)} c/u</div>
                                </div>
                              </div>
                              <div className="flex items-center gap-2">
                                <div className="text-sm font-bold text-slate-900">${(item.price * item.quantity).toFixed(2)}</div>
                                <button 
                                  onClick={() => removeFromOrder(selectedTable.id, activeSeat.id, item.id)}
                                  className="p-1.5 text-slate-300 hover:text-rose-500 opacity-0 group-hover:opacity-100 transition-all"
                                >
                                  <Trash2 size={14} />
                                </button>
                              </div>
                            </div>
                          ))
                        ) : (
                          <div className="h-full flex flex-col items-center justify-center text-slate-400 text-sm italic py-10">
                            <ShoppingCart size={32} className="mb-2 opacity-20" />
                            No hay consumos registrados
                          </div>
                        )}
                      </div>

                      <div className="shrink-0">
                        <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-3 block">Añadir al pedido</label>
                        <div className="grid grid-cols-2 gap-2 max-h-48 overflow-y-auto pr-1">
                          {MENU_ITEMS.map(item => (
                            <button
                              key={item.id}
                              onClick={() => addToOrder(selectedTable.id, activeSeat.id, item)}
                              className="p-2 bg-white border border-slate-200 rounded-lg text-left hover:border-indigo-300 hover:bg-indigo-50 transition-all flex justify-between items-center group"
                            >
                              <span className="text-xs font-medium text-slate-700 truncate">{item.name}</span>
                              <Plus size={14} className="text-slate-300 group-hover:text-indigo-500" />
                            </button>
                          ))}
                        </div>
                      </div>
                    </>
                  ) : (
                    <div className="h-full flex flex-col items-center justify-center text-slate-400 text-center px-10">
                      <UserPlus size={48} className="mb-4 opacity-10" />
                      <p className="font-medium">Selecciona una silla para gestionar su consumo individual</p>
                    </div>
                  )}
                </div>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Add Table Modal */}
      <AnimatePresence>
        {isAddingTable && (
          <div className="fixed inset-0 bg-slate-900/40 backdrop-blur-sm z-50 flex items-center justify-center p-4">
            <motion.div 
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              className="bg-white rounded-2xl shadow-2xl w-full max-w-sm overflow-hidden"
            >
              <div className="p-6 border-b border-slate-100 flex justify-between items-center">
                <h3 className="font-bold text-lg">Nueva Mesa</h3>
                <button onClick={() => setIsAddingTable(false)} className="p-2 hover:bg-slate-100 rounded-full transition-colors">
                  <X size={20} />
                </button>
              </div>
              <div className="p-6 space-y-6">
                <div>
                  <label className="text-sm font-medium text-slate-700 mb-2 block">Tipo de Mesa</label>
                  <div className="grid grid-cols-4 gap-2">
                    {[
                      { id: 'round', icon: <Circle size={18} />, label: 'Redonda' },
                      { id: 'square', icon: <Square size={18} />, label: 'Cuadrada' },
                      { id: 'long', icon: <RectangleHorizontal size={18} />, label: 'Larga' },
                      { id: 'bar', icon: <Columns2 size={18} />, label: 'Barra' },
                    ].map(type => (
                      <button
                        key={type.id}
                        onClick={() => {
                          setNewTableType(type.id as TableType);
                          if (type.id === 'bar') setNewTableCapacity(2);
                          if (type.id === 'long') setNewTableCapacity(6);
                        }}
                        className={`flex flex-col items-center gap-1.5 p-3 rounded-xl border-2 transition-all ${
                          newTableType === type.id 
                            ? 'border-indigo-600 bg-indigo-50 text-indigo-700' 
                            : 'border-slate-100 text-slate-400 hover:border-slate-200'
                        }`}
                      >
                        {type.icon}
                        <span className="text-[10px] font-bold">{type.label}</span>
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <label className="text-sm font-medium text-slate-700 mb-2 block">Capacidad (Personas)</label>
                  <div className="flex items-center gap-4">
                    {[2, 4, 6, 8, 10].map(cap => (
                      <button
                        key={cap}
                        onClick={() => setNewTableCapacity(cap)}
                        className={`flex-1 py-3 rounded-xl border-2 transition-all font-bold ${
                          newTableCapacity === cap 
                            ? 'border-indigo-600 bg-indigo-50 text-indigo-700' 
                            : 'border-slate-100 text-slate-400'
                        }`}
                      >
                        {cap}
                      </button>
                    ))}
                  </div>
                </div>
                <button 
                  onClick={addTable}
                  className="w-full py-4 bg-indigo-600 text-white rounded-xl font-bold hover:bg-indigo-700 transition-all shadow-lg shadow-indigo-100"
                >
                  Crear Mesa {tables.length + 1}
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}

function StatCard({ label, value, subtext, icon }: { label: string, value: string, subtext: string, icon: React.ReactNode }) {
  return (
    <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm hover:shadow-md transition-shadow">
      <div className="flex justify-between items-start mb-4">
        <div className="p-2 bg-slate-50 rounded-lg">{icon}</div>
      </div>
      <h3 className="text-slate-500 text-sm font-medium mb-1">{label}</h3>
      <div className="text-3xl font-bold mb-1 tracking-tight">{value}</div>
      <p className="text-slate-400 text-xs">{subtext}</p>
    </div>
  );
}

interface TableItemProps {
  table: Table;
  onClick: () => void;
  isLayoutMode: boolean;
  onDragEnd: (info: any) => void;
  onRotate: () => void;
  onDelete: () => void;
  onResize: (width: number, height: number) => void;
  dragConstraints: React.RefObject<HTMLDivElement | null>;
}

const TableItem: React.FC<TableItemProps> = ({ 
  table, 
  onClick, 
  isLayoutMode, 
  onDragEnd,
  onRotate,
  onDelete,
  onResize,
  dragConstraints 
}) => {
  const tableSize = useMemo(() => {
    const defaultSize = (() => {
      switch (table.type) {
        case 'bar': return { w: 120, h: 120, r: 'full' };
        case 'long': return { w: 200, h: 120, r: '2xl' };
        case 'square': return { w: 160, h: 160, r: '2xl' };
        default: return { w: 160, h: 160, r: 'full' };
      }
    })();
    return {
      w: table.width || defaultSize.w,
      h: table.height || defaultSize.h,
      r: defaultSize.r
    };
  }, [table.type, table.width, table.height]);

  // Calculate chairs positions based on table type
  const chairs = useMemo(() => {
    const count = table.capacity;
    const positions: { x: number, y: number, isOccupied: boolean }[] = [];
    
    if (table.type === 'round' || table.type === 'bar') {
      const radiusX = (tableSize.w / 2) - 15;
      const radiusY = (tableSize.h / 2) - 15;
      const centerX = tableSize.w / 2;
      const centerY = tableSize.h / 2;
      
      for (let i = 0; i < count; i++) {
        const angle = (i / count) * 2 * Math.PI - Math.PI / 2;
        positions.push({
          x: centerX + radiusX * Math.cos(angle),
          y: centerY + radiusY * Math.sin(angle),
          isOccupied: table.seats[i]?.isOccupied || false
        });
      }
    } else if (table.type === 'square') {
      const offsetX = (tableSize.w / 2) - 15;
      const offsetY = (tableSize.h / 2) - 15;
      const centerX = tableSize.w / 2;
      const centerY = tableSize.h / 2;
      
      // Distribute chairs on 4 sides
      for (let i = 0; i < count; i++) {
        const side = i % 4;
        const posInSide = Math.floor(i / 4);
        const sideCount = Math.ceil(count / 4);
        
        let x = centerX;
        let y = centerY;
        
        const spreadX = sideCount > 1 ? (posInSide - (sideCount - 1) / 2) * ((tableSize.w - 80) / (sideCount - 1 || 1)) : 0;
        const spreadY = sideCount > 1 ? (posInSide - (sideCount - 1) / 2) * ((tableSize.h - 80) / (sideCount - 1 || 1)) : 0;

        if (side === 0) { y = centerY - offsetY; x = centerX + spreadX; } // Top
        if (side === 1) { x = centerX + offsetX; y = centerY + spreadY; } // Right
        if (side === 2) { y = centerY + offsetY; x = centerX + spreadX; } // Bottom
        if (side === 3) { x = centerX - offsetX; y = centerY + spreadY; } // Left
        
        positions.push({ x, y, isOccupied: table.seats[i]?.isOccupied || false });
      }
    } else if (table.type === 'long') {
      const centerX = tableSize.w / 2;
      const centerY = tableSize.h / 2;
      const offsetY = (tableSize.h / 2) - 15;
      
      // Chairs on long sides (top and bottom)
      const sideCount = Math.ceil(count / 2);
      for (let i = 0; i < count; i++) {
        const side = i % 2;
        const posInSide = Math.floor(i / 2);
        const spreadX = sideCount > 1 ? (posInSide - (sideCount - 1) / 2) * ((tableSize.w - 80) / (sideCount - 1)) : 0;
        
        let x = centerX + spreadX;
        let y = side === 0 ? centerY - offsetY : centerY + offsetY;
        
        positions.push({ x, y, isOccupied: table.seats[i]?.isOccupied || false });
      }
    }
    
    return positions;
  }, [table.capacity, table.seats, table.type, tableSize.w, tableSize.h]);

  const handleResizePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    e.stopPropagation();
    const target = e.currentTarget;
    target.setPointerCapture(e.pointerId);
    
    const startX = e.clientX;
    const startY = e.clientY;
    const startWidth = tableSize.w;
    const startHeight = tableSize.h;

    const onPointerMove = (moveEvent: PointerEvent) => {
      const deltaX = moveEvent.clientX - startX;
      const deltaY = moveEvent.clientY - startY;
      
      // Calculate local delta based on rotation
      const angle = (table.rotation * Math.PI) / 180;
      const localDeltaX = deltaX * Math.cos(angle) + deltaY * Math.sin(angle);
      
      // Only allow resizing width for now to keep it simple, or both if needed
      const finalWidth = Math.max(100, startWidth + localDeltaX);
      onResize(finalWidth, startHeight);
    };

    const onPointerUp = (upEvent: PointerEvent) => {
      target.releasePointerCapture(upEvent.pointerId);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
    };

    window.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerup', onPointerUp);
  };

  return (
    <motion.div
      id={`table-${table.id}`}
      drag={isLayoutMode}
      dragMomentum={false}
      dragElastic={0}
      dragConstraints={dragConstraints}
      onDragEnd={(_, info) => onDragEnd(info)}
      initial={false}
      animate={{ 
        left: `${table.position?.x ?? 0}%`, 
        top: `${table.position?.y ?? 0}%`,
        x: 0,
        y: 0,
        rotate: table.rotation,
        scale: isLayoutMode ? 1.05 : 1,
        zIndex: isLayoutMode ? 10 : 1
      }}
      transition={{ type: 'spring', stiffness: 400, damping: 30 }}
      whileDrag={{ scale: 1.1, cursor: 'grabbing' }}
      className="absolute"
      style={{ width: `${tableSize.w}px`, height: `${tableSize.h}px` }}
    >
      {/* Chairs around the table */}
      {chairs.map((chair, i) => (
        <div
          key={i}
          className={`absolute w-5 h-5 rounded-full border-2 transition-all duration-500 ${
            chair.isOccupied 
              ? 'bg-indigo-600 border-indigo-200 scale-110 shadow-lg' 
              : 'bg-white border-slate-200'
          }`}
          style={{ 
            left: `${chair.x - 10}px`, 
            top: `${chair.y - 10}px`,
            zIndex: 0
          }}
        />
      ))}

      <motion.button
        whileHover={!isLayoutMode ? { scale: 1.05 } : {}}
        whileTap={!isLayoutMode ? { scale: 0.95 } : {}}
        onClick={onClick}
        className={`absolute bg-white border flex flex-col items-center justify-center text-center transition-all group overflow-hidden z-10 ${
          tableSize.r === 'full' ? 'rounded-full' : `rounded-${tableSize.r}`
        } ${
          isLayoutMode 
            ? 'border-amber-400 shadow-xl cursor-move ring-4 ring-amber-100' 
            : 'border-slate-200 shadow-sm hover:shadow-lg'
        }`}
        style={{
          inset: '20px'
        }}
      >
        {/* Status indicator ring */}
        <div className={`absolute inset-0 border-4 opacity-20 ${
          table.status === 'available' ? 'border-emerald-500' :
          table.status === 'occupied' ? 'border-rose-500' :
          table.status === 'reserved' ? 'border-amber-500' :
          'border-slate-500'
        }`} />
        
        <div className="relative">
          <div className={`text-xl font-black transition-colors ${
            table.status === 'available' ? 'text-emerald-600' :
            table.status === 'occupied' ? 'text-rose-600' :
            table.status === 'reserved' ? 'text-amber-600' :
            'text-slate-400'
          }`}>
            {table.number}
          </div>
        </div>

        {table.status === 'occupied' && table.occupiedSince && !isLayoutMode && (
          <div className="mt-0.5">
            <Timer startTime={table.occupiedSince} className="text-rose-600 font-mono text-[8px] font-bold" />
          </div>
        )}

        {isLayoutMode && (
          <div className="absolute inset-0 bg-amber-500/5 flex items-center justify-center">
            <Move size={20} className="text-amber-500/20" />
          </div>
        )}
      </motion.button>

      {/* Resize Handle */}
      {isLayoutMode && (
        <div
          className="absolute right-3 top-1/2 -translate-y-1/2 w-6 h-10 bg-amber-500 rounded-full cursor-ew-resize z-50 flex items-center justify-center shadow-md hover:bg-amber-400 transition-colors"
          onPointerDown={handleResizePointerDown}
        >
          <div className="flex gap-0.5">
            <div className="w-0.5 h-4 bg-white/50 rounded-full" />
            <div className="w-0.5 h-4 bg-white/50 rounded-full" />
          </div>
        </div>
      )}

      {/* Layout Controls */}
      {isLayoutMode && (
        <div className="absolute -top-12 left-1/2 -translate-x-1/2 flex items-center gap-2 bg-white p-1.5 rounded-xl shadow-xl border border-slate-100 z-50">
          <button 
            onClick={(e) => { e.stopPropagation(); onRotate(); }}
            className="p-2 hover:bg-slate-100 rounded-lg text-indigo-600 transition-colors"
            title="Rotar 90°"
          >
            <RotateCw size={16} />
          </button>
          <div className="w-px h-4 bg-slate-100" />
          <button 
            onClick={(e) => { e.stopPropagation(); onDelete(); }}
            className="p-2 hover:bg-rose-50 rounded-lg text-rose-500 transition-colors"
            title="Eliminar Mesa"
          >
            <Trash2 size={16} />
          </button>
        </div>
      )}
    </motion.div>
  );
}

function Timer({ startTime, className = "" }: { startTime?: string, className?: string }) {
  const [elapsed, setElapsed] = useState('');

  useEffect(() => {
    if (!startTime) return;

    const update = () => {
      const start = new Date(startTime).getTime();
      const now = Date.now();
      const diff = now - start;
      
      const hours = Math.floor(diff / (1000 * 60 * 60));
      const minutes = Math.floor((diff % (1000 * 60 * 60)) / (1000 * 60));
      const seconds = Math.floor((diff % (1000 * 60)) / 1000);
      
      setElapsed(`${hours > 0 ? `${hours}:` : ''}${minutes.toString().padStart(2, '0')}:${seconds.toString().padStart(2, '0')}`);
    };

    update();
    const interval = setInterval(update, 1000);
    return () => clearInterval(interval);
  }, [startTime]);

  return <span className={className}>{elapsed}</span>;
}
