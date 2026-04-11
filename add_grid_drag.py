file_path = "C:/Users/Lucas Pelatti/Desktop/Gestor-de-pedidos-gh/src/views/VistaMesas.jsx"

with open(file_path, 'r', encoding='utf-8') as f:
    content = f.read()

# 1. Agregar setShowGrid(true) en startMesaDrag
old_start = """    setMesaEditando(mesa.id);
  };

  const setEstadoMesa"""
new_start = """    setMesaEditando(mesa.id);
    setShowGrid(true);
  };

  const setEstadoMesa"""

if old_start in content:
    content = content.replace(old_start, new_start, 1)
    print("setShowGrid(true) agregado en startMesaDrag")
else:
    print("No se encontró startMesaDrag")

# 2. Agregar setShowGrid(false) en stopDragging
old_stop = """    const stopDragging = () => {
      dragMesaRef.current = null;
    };"""
new_stop = """    const stopDragging = () => {
      dragMesaRef.current = null;
      setShowGrid(false);
    };"""

if old_stop in content:
    content = content.replace(old_stop, new_stop, 1)
    print("setShowGrid(false) agregado en stopDragging")
else:
    print("No se encontró stopDragging")

with open(file_path, 'w', encoding='utf-8') as f:
    f.write(content)

print("Archivo guardado")
