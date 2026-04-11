file_path = "C:/Users/Lucas Pelatti/Desktop/Gestor-de-pedidos-gh/src/views/VistaMesas.jsx"

with open(file_path, 'r', encoding='utf-8') as f:
    content = f.read()

# Mejorar el grid para que sea más visible al arrastrar
old_grid = """            {/* Grid */}
            {Array.from({ length: Math.ceil(PLANO_WIDTH / SNAP_SIZE) }).map((_, i) => (
              <div key={"v" + i} style={{ position: "absolute", left: i * SNAP_SIZE, top: 0, width: 1, height: "100%", background: "#e2e8f0" }} />
            ))}
            {Array.from({ length: Math.ceil(PLANO_HEIGHT / SNAP_SIZE) }).map((_, i) => (
              <div key={"h" + i} style={{ position: "absolute", left: 0, top: i * SNAP_SIZE, width: "100%", height: 1, background: "#e2e8f0" }} />
            ))}"""

new_grid = """            {/* Grid */}
            {Array.from({ length: Math.ceil(PLANO_WIDTH / SNAP_SIZE) }).map((_, i) => (
              <div key={"v" + i} style={{ position: "absolute", left: i * SNAP_SIZE, top: 0, width: 1, height: "100%", background: showGrid ? "#3b82f6" : "#e2e8f0", opacity: showGrid ? 0.4 : 1, transition: "all 0.15s" }} />
            ))}
            {Array.from({ length: Math.ceil(PLANO_HEIGHT / SNAP_SIZE) }).map((_, i) => (
              <div key={"h" + i} style={{ position: "absolute", left: 0, top: i * SNAP_SIZE, width: "100%", height: 1, background: showGrid ? "#3b82f6" : "#e2e8f0", opacity: showGrid ? 0.4 : 1, transition: "all 0.15s" }} />
            ))}"""

if old_grid in content:
    content = content.replace(old_grid, new_grid)
    print("Grid mejorado")
else:
    print("No se encontró el grid")

with open(file_path, 'w', encoding='utf-8') as f:
    f.write(content)

print("Archivo guardado")
