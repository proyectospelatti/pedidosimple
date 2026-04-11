file_path = "C:/Users/Lucas Pelatti/Desktop/Gestor-de-pedidos-gh/src/views/VistaMesas.jsx"

with open(file_path, 'r', encoding='utf-8') as f:
    content = f.read()

# Agregar minimapa antes de las instrucciones
old_instructions = """          {/* Instrucciones */}
          <div style={{ position: "absolute", bottom: 12, left: 12, fontSize: 11, color: "#64748b", background: "rgba(255,255,255,0.9)", padding: "6px 10px", borderRadius: 6 }}>
            Scroll para zoom | Ctrl+drag para mover | Click en mesa para editar
          </div>"""

new_instructions = """          {/* Minimapa */}
          <div style={{ position: "absolute", bottom: 12, right: 12, width: 160, height: 100, background: "#fff", borderRadius: 8, border: "1px solid #e2e8f0", boxShadow: "0 2px 8px rgba(0,0,0,0.1)", overflow: "hidden", padding: 4 }}>
            <div style={{ fontSize: 9, color: "#64748b", marginBottom: 2, fontWeight: 600 }}>MINIMAPA</div>
            <div style={{ position: "relative", width: "100%", height: "calc(100% - 12px)", background: "#f8fafc", borderRadius: 4 }}>
              {/* Mesas en minimapa */}
              {mesas.map((mesa) => {
                const pos = getMesaPlanoPosition(mesa);
                const size = getMesaVisualSize(mesa);
                return (
                  <div key={mesa.id} style={{
                    position: "absolute",
                    left: (pos.x / PLANO_WIDTH) * 100 + "%",
                    top: (pos.y / PLANO_HEIGHT) * 100 + "%",
                    width: Math.max(4, (size.width / PLANO_WIDTH) * 100) + "%",
                    height: Math.max(4, (size.height / PLANO_HEIGHT) * 100) + "%",
                    background: ESTADOS_MESA.libre.color,
                    borderRadius: size.borderRadius === "50%" ? "50%" : 2,
                  }} />
                );
              })}
              {/* Objetos en minimapa */}
              {objetosPlano.map((obj) => (
                <div key={obj.id} style={{
                  position: "absolute",
                  left: (obj.x / PLANO_WIDTH) * 100 + "%",
                  top: (obj.y / PLANO_HEIGHT) * 100 + "%",
                  width: Math.max(3, ((obj.width || 60) / PLANO_WIDTH) * 100) + "%",
                  height: Math.max(3, ((obj.height || 60) / PLANO_HEIGHT) * 100) + "%",
                  background: "#64748b",
                  borderRadius: 2,
                }} />
              ))}
              {/* Viewport indicador */}
              <div style={{
                position: "absolute",
                left: (50 - (50 / editorZoom) * 0.5) + "%",
                top: (50 - (50 / editorZoom) * 0.5) + "%",
                width: (100 / editorZoom) + "%",
                height: (100 / editorZoom) + "%",
                border: "1px solid #3b82f6",
                background: "rgba(59,130,246,0.1)",
                pointerEvents: "none",
              }} />
            </div>
          </div>
          {/* Instrucciones */}
          <div style={{ position: "absolute", bottom: 12, left: 12, fontSize: 11, color: "#64748b", background: "rgba(255,255,255,0.9)", padding: "6px 10px", borderRadius: 6 }}>
            Scroll para zoom | Ctrl+drag para mover | Click en mesa para editar
          </div>"""

if old_instructions in content:
    content = content.replace(old_instructions, new_instructions)
    print("Minimap agregado")
else:
    print("No se encontró el patrón de instrucciones")

with open(file_path, 'w', encoding='utf-8') as f:
    f.write(content)

print("Archivo guardado")
