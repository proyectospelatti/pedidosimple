file_path = "C:/Users/Lucas Pelatti/Desktop/Gestor-de-pedidos-gh/src/views/VistaMesas.jsx"

with open(file_path, 'r', encoding='utf-8') as f:
    content = f.read()

# Agregar position relative al contenedor del editor
old = '''return <>{overlays}
      <div style={{ display: "flex", flexDirection: "column", height: "100vh", overflow: "hidden" }}>'''

new = '''return <>{overlays}
      <div style={{ display: "flex", flexDirection: "column", height: "100vh", overflow: "hidden", position: "relative" }}>'''

if old in content:
    content = content.replace(old, new)
    print("Contenedor corregido con position: relative")
else:
    print("No se encontro el patron")

with open(file_path, 'w', encoding='utf-8') as f:
    f.write(content)

print("Archivo guardado")
