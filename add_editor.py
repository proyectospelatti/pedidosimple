import re

file_path = "C:/Users/Lucas Pelatti/Desktop/Gestor-de-pedidos-gh/src/views/VistaMesas.jsx"

with open(file_path, 'r', encoding='utf-8') as f:
    content = f.read()

# Pattern para encontrar la vista editar actual
old_editar = '''  // VISTA EDITAR LAYOUT
  if (vista === "editar" && canEditLayout) return <>{overlays}<div style={{ maxWidth: 600, margin: "0 auto", padding: "16px" }}>
    <div style={{ display: "flex", alignItems: "center", gap: 12, marginBottom: 20 }}>
      <Btn small onClick={() => setVista("mapa")}>Volver</Btn>
      <div style={{ flex: 1, fontWeight: 600, fontSize: 18 }}>Editar layout</div>
      <Btn small primary onClick={agregarMesa}>+ Mesa</Btn>
    </div>
    {mesas.length === 0 && <div style={{ ...S.card, padding: "40px 20px", textAlign: "center", color: "var(--color-text-secondary)" }}>
      <div style={{ fontSize: 32, marginBottom: 8 }}>Mesa</div>
      <div style={{ fontSize: 14, fontWeight: 500 }}>Sin mesas</div>
      <div style={{ fontSize: 12, marginTop: 4 }}>Agrega tu primera mesa para empezar.</div>
    </div>}
    <div style={{ display: "grid", gap: 10 }}>
      {mesas.map(m => <div key={m.id} style={{ ...S.card, padding: "14px 16px" }}>
        <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
          <div style={{ width: 44, height: 44, borderRadius: m.forma === "redonda" ? "50%" : m.forma === "rectangular" ? 6 : 8, background: ESTADOS_MESA.libre.bg, border: `2px solid ${ESTADOS_MESA.libre.color}`, display: "flex", alignItems: "center", justifyContent: "center", fontWeight: 700, fontSize: 16, color: ESTADOS_MESA.libre.color, flexShrink: 0 }}>{m.numero}</div>
          <div style={{ flex: 1, display: "grid", gap: 8 }}>
            <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
              <input value={m.numero} onChange={e => updateMesaLayout(m.id, { numero: e.target.value })} placeholder="N" style={{ width: 48, textAlign: "center", fontWeight: 600 }} />
              <select value={m.sillas} onChange={e => updateMesaLayout(m.id, { sillas: Number(e.target.value) })} style={{ fontSize: 13 }}>
                {[1,2,3,4,5,6,7,8,10,12].map(n => <option key={n} value={n}>{n} sillas</option>)}
              </select>

              <select value={m.forma} onChange={e => updateMesaLayout(m.id, { forma: e.target.value })} style={{ fontSize: 13 }}>
                {FORMAS.map(f => <option key={f.id} value={f.id}>{f.label}</option>)}
              </select>

            </div>

          </div>

          <Btn small danger onClick={() => eliminarMesa(m.id)}>x</Btn>
        </div>

      </div>)}
    </div>

  </div}</>;'''

new_editar = '''  // VISTA EDITAR LAYOUT
  if (vista === "editar" && canEditLayout) {
    const handleCanvasMouseDown = (e) => {
      if (e.target === e.currentTarget || e.target.classList.contains('plano-canvas')) {
        setMesaEditando(null);
        setObjetoEditando(null);
      }
      handleEditorPanStart(e);
    };
    const resetZoom = () => {
      setEditorZoom(1);
      editorPanRef.current = { x: 0, y: 0 };
    };
    return <>{overlays}
      <div style={{ display: "flex", flexDirection: "column", height: "100vh", overflow: "hidden" }}>
        {/* Toolbar */}
        <div style={{ display: "flex", alignItems: "center", gap: 8, padding: "8px 16px", borderBottom: "1px solid var(--color-border-tertiary)", background: "var(--color-background-secondary)", flexShrink: 0 }}>
          <Btn small onClick={() => setVista("mapa")}>Volver</Btn>
          <div style={{ flex: 1, fontWeight: 600, fontSize: 16 }}>Editar Layout</div>
          <Btn small onClick={resetZoom} title="Resetear zoom">⟲ Reset</Btn>
          <span style={{ fontSize: 12, color: "var(--color-text-secondary)", minWidth: 45 }}>{Math.round(editorZoom * 100)}%</span>
          <Btn small onClick={() => setEditorZoom(z => Math.min(z + 0.25, 3))} title="Acercar">+</Btn>
          <Btn small onClick={() => setEditorZoom(z => Math.max(z - 0.25, 0.25))} title="Alejar">-</Btn>
          <div style={{ width: 1, height: 20, background: "var(--color-border-tertiary)" }} />
          <Btn small primary onClick={agregarMesa}>+ Mesa</Btn>
        </div>
        {/* Canvas */}
        <div
          className="plano-canvas"
          onMouseDown={handleCanvasMouseDown}
          style={{
            flex: 1,
            overflow: "hidden",
            position: "relative",
            cursor: isPanning ? "grabbing" : "default",
            background: "linear-gradient(135deg, #f8fafc 0%, #e2e8f0 100%)",
          }}
        >
          <div style={{
            position: "absolute",
            width: PLANO_WIDTH,
            height: PLANO_HEIGHT,
            left: "50%",
            top: "50%",
            transform: `translate(-50%, -50%) translate(${editorPanRef.current.x}px, ${editorPanRef.current.y}px) scale(${editorZoom})`,
            transformOrigin: "center center",
            background: "#fff",
            border: "2px solid #cbd5e1",
            borderRadius: 8,
            boxShadow: "0 4px 24px rgba(0,0,0,0.08)",
          }}>
            {/* Grid */}
            {Array.from({ length: Math.ceil(PLANO_WIDTH / SNAP_SIZE) }).map((_, i) => (
              <div key={"v" + i} style={{ position: "absolute", left: i * SNAP_SIZE, top: 0, width: 1, height: "100%", background: "#e2e8f0" }} />
            ))}
            {Array.from({ length: Math.ceil(PLANO_HEIGHT / SNAP_SIZE) }).map((_, i) => (
              <div key={"h" + i} style={{ position: "absolute", left: 0, top: i * SNAP_SIZE, width: "100%", height: 1, background: "#e2e8f0" }} />
            ))}
            {/* Objetos del plano */}
            {objetosPlano.map((obj) => {
              const isObjEditing = objetoEditando === obj.id;
              return (
                <div key={obj.id} style={{
                  position: "absolute",
                  left: obj.x,
                  top: obj.y,
                  width: obj.width || 60,
                  height: obj.height || 60,
                  background: "linear-gradient(135deg, #94a3b8 0%, #64748b 100%)",
                  borderRadius: 8,
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  color: "#fff",
                  fontSize: 11,
                  fontWeight: 600,
                  cursor: "move",
                  border: isObjEditing ? "2px solid #3b82f6" : "1px solid #64748b",
                  boxShadow: isObjEditing ? "0 0 0 3px rgba(59,130,246,0.3)" : "none",
                }}
                  onMouseDown={(e) => {
                    if (!canEditLayout) return;
                    e.stopPropagation();
                    const rect = e.currentTarget.getBoundingClientRect();
                    setDragObjeto({
                      id: obj.id,
                      offsetX: e.clientX - rect.left,
                      offsetY: e.clientY - rect.top,
                    });
                    setObjetoEditando(obj.id);
                  }}
                >
                  {obj.label || obj.tipo}
                  <div style={{ position: "absolute", right: -6, bottom: -6, fontSize: 10, cursor: "pointer" }}
                    onClick={(e) => { e.stopPropagation(); setObjetosPlano(prev => prev.filter(o => o.id !== obj.id)); }}>
                    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#ef4444" strokeWidth="2"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>
                  </div>
                </div>
              );
            })}
            {/* Mesas */}
            {mesas.map((mesa) => {
              const pos = getMesaPlanoPosition(mesa);
              const size = getMesaVisualSize(mesa);
              const isEditing = mesaEditando === mesa.id;
              const isDragging = dragMesaRef.current?.id === mesa.id;
              return (
                <div key={mesa.id} style={{
                  position: "absolute",
                  left: pos.x,
                  top: pos.y,
                  width: size.width,
                  height: size.height,
                  background: isEditing ? "#DBEAFE" : "#E8F5E9",
                  border: `2px solid ${isEditing ? "#3B82F6" : ESTADOS_MESA.libre.color}`,
                  borderRadius: size.borderRadius,
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  cursor: "move",
                  boxShadow: isEditing ? "0 0 0 3px rgba(59,130,246,0.3)" : isDragging ? "0 4px 12px rgba(0,0,0,0.15)" : "0 2px 4px rgba(0,0,0,0.08)",
                  fontWeight: 700,
                  fontSize: size.width > 90 ? 18 : 14,
                  color: isEditing ? "#1D4ED8" : ESTADOS_MESA.libre.color,
                  userSelect: "none",
                  zIndex: isEditing ? 10 : 1,
                }}
                  onMouseDown={(e) => {
                    if (!canEditLayout) return;
                    e.stopPropagation();
                    startMesaDrag(mesa, e);
                  }}
                  onClick={(e) => {
                    e.stopPropagation();
                    setMesaEditando(mesa.id);
                    setObjetoEditando(null);
                  }}
                >
                  {mesa.numero}
                </div>
              );
            })}
          </div>
          {/* Instrucciones */}
          <div style={{ position: "absolute", bottom: 12, left: 12, fontSize: 11, color: "#64748b", background: "rgba(255,255,255,0.9)", padding: "6px 10px", borderRadius: 6 }}>
            Scroll para zoom • Ctrl+drag para mover • Click en mesa para editar
          </div>
        </div>
        {/* Panel de edicion de mesa */}
        {mesaEditando && (() => {
          const mesaObj = mesas.find(m => m.id === mesaEditando);
          if (!mesaObj) return null;
          return (
            <div style={{
              position: "absolute",
              right: 12,
              top: 70,
              width: 240,
              background: "#fff",
              borderRadius: 12,
              boxShadow: "0 4px 24px rgba(0,0,0,0.15)",
              padding: 16,
              zIndex: 100,
            }}>
              <div style={{ fontWeight: 600, marginBottom: 12 }}>Editar Mesa {mesaObj.numero}</div>
              <div style={{ display: "grid", gap: 10 }}>
                <div>
                  <label style={{ fontSize: 11, color: "#64748b" }}>Número</label>
                  <input value={mesaObj.numero} onChange={e => updateMesaLayout(mesaObj.id, { numero: e.target.value })} style={{ width: "100%", padding: "6px 8px", border: "1px solid #e2e8f0", borderRadius: 6 }} />
                </div>
                <div>
                  <label style={{ fontSize: 11, color: "#64748b" }}>Sillas</label>
                  <select value={mesaObj.sillas} onChange={e => updateMesaLayout(mesaObj.id, { sillas: Number(e.target.value) })} style={{ width: "100%", padding: "6px 8px", border: "1px solid #e2e8f0", borderRadius: 6 }}>
                    {[1,2,3,4,5,6,7,8,10,12].map(n => <option key={n} value={n}>{n} sillas</option>)}
                  </select>
                </div>
                <div>
                  <label style={{ fontSize: 11, color: "#64748b" }}>Forma</label>
                  <select value={mesaObj.forma} onChange={e => updateMesaLayout(mesaObj.id, { forma: e.target.value })} style={{ width: "100%", padding: "6px 8px", border: "1px solid #e2e8f0", borderRadius: 6 }}>
                    {FORMAS.map(f => <option key={f.id} value={f.id}>{f.label}</option>)}
                  </select>
                </div>
                {mesaObj.forma === "rectangular" && (
                  <div>
                    <label style={{ fontSize: 11, color: "#64748b" }}>Largo ({Math.round(getMesaLargoFactor(mesaObj) * 100)}%)</label>
                    <input type="range" min="1" max="24" value={Math.round(getMesaLargoFactor(mesaObj) * 10)} onChange={e => updateMesaLayout(mesaObj.id, { largoFactor: Number(e.target.value) / 10 })} style={{ width: "100%" }} />
                  </div>
                )}
                <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8 }}>
                  <div>
                    <label style={{ fontSize: 11, color: "#64748b" }}>X</label>
                    <input type="number" value={Math.round(getMesaPlanoPosition(mesaObj).x)} onChange={e => moveMesa(mesaObj.id, Number(e.target.value || 0), getMesaPlanoPosition(mesaObj).y)} style={{ width: "100%", padding: "6px 8px", border: "1px solid #e2e8f0", borderRadius: 6 }} />
                  </div>
                  <div>
                    <label style={{ fontSize: 11, color: "#64748b" }}>Y</label>
                    <input type="number" value={Math.round(getMesaPlanoPosition(mesaObj).y)} onChange={e => moveMesa(mesaObj.id, getMesaPlanoPosition(mesaObj).x, Number(e.target.value || 0))} style={{ width: "100%", padding: "6px 8px", border: "1px solid #e2e8f0", borderRadius: 6 }} />
                  </div>
                </div>
                <Btn small danger onClick={() => { eliminarMesa(mesaObj.id); setMesaEditando(null); }} style={{ width: "100%" }}>
                  Eliminar mesa
                </Btn>
              </div>
            </div>
          );
        })()}
      </div>
    </>;
  }'''

if old_editar in content:
    content = content.replace(old_editar, new_editar)
    print("Vista editar reemplazada")
else:
    print("No se encontró el patrón exacto de la vista editar")

with open(file_path, 'w', encoding='utf-8') as f:
    f.write(content)

print("Archivo guardado")
