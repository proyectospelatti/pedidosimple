import re

file_path = "C:/Users/Lucas Pelatti/Desktop/Gestor-de-pedidos-gh/src/views/VistaMesas.jsx"

with open(file_path, 'r', encoding='utf-8') as f:
    content = f.read()

# Agregar useEffect para drag de objetos después del useEffect de pan
pattern = "  }, [isPanning, panStart]);\n\n  // Menu del comercio"
insert = """  }, [isPanning, panStart]);

  // Drag de objetos del plano
  useEffect(() => {
    const handleObjMove = (e) => {
      if (!dragObjeto || !planoRef.current) return;
      const rect = planoRef.current.getBoundingClientRect();
      const scaleX = PLANO_WIDTH / (rect.width * editorZoom);
      const scaleY = PLANO_HEIGHT / (rect.height * editorZoom);
      const centerX = rect.width / 2;
      const centerY = rect.height / 2;
      const canvasX = (e.clientX - rect.left - centerX - editorPanRef.current.x) * scaleX;
      const canvasY = (e.clientY - rect.top - centerY - editorPanRef.current.y) * scaleY;
      setObjetosPlano(prev => prev.map(obj => {
        if (obj.id !== dragObjeto.id) return obj;
        return { ...obj, x: snapToGrid(canvasX - dragObjeto.offsetX), y: snapToGrid(canvasY - dragObjeto.offsetY) };
      }));
    };
    const stopDrag = () => setDragObjeto(null);
    window.addEventListener('mousemove', handleObjMove);
    window.addEventListener('mouseup', stopDrag);
    return () => {
      window.removeEventListener('mousemove', handleObjMove);
      window.removeEventListener('mouseup', stopDrag);
    };
  }, [dragObjeto]);

  // Menu del comercio"""

if pattern in content:
    content = content.replace(pattern, insert)
    print("useEffect de drag agregado")
else:
    print("No se encontró el patrón")
    print("Buscando manualmente...")
    idx = content.find("isPanning, panStart")
    if idx > 0:
        end_idx = content.find(";", idx) + 1
        print(f"Encontrado en posición {end_idx}")

with open(file_path, 'w', encoding='utf-8') as f:
    f.write(content)

print("Archivo guardado")
