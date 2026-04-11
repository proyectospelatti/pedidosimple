import re

file_path = "C:/Users/Lucas Pelatti/Desktop/Gestor-de-pedidos-gh/src/views/VistaMesas.jsx"

with open(file_path, 'r', encoding='utf-8') as f:
    lines = f.readlines()

content = ''.join(lines)

# Verificar si ya tiene editorZoom para evitar duplicados
if 'editorZoom' in content:
    print("El archivo ya tiene editorZoom, restaurando...")
    import subprocess
    subprocess.run(['git', 'checkout', '--', file_path], shell=True)
    with open(file_path, 'r', encoding='utf-8') as f:
        content = f.read()
    print("Archivo restaurado")

# 1. Agregar estados después de moverMesaId
# Buscar patrón específico con línea vacía
pattern1 = 'const [, setTick] = useState(0);\n'
if pattern1 in content:
    insert1 = '''

  // Zoom del editor
  const [editorZoom, setEditorZoom] = useState(1);
  const editorZoomRef = useRef(1);
  const editorPanRef = useRef({ x: 0, y: 0 });
  const [isPanning, setIsPanning] = useState(false);
  const [panStart, setPanStart] = useState({ x: 0, y: 0 });

  // Objetos del plano
  const [objetosPlano, setObjetosPlano] = useState(() => {
    try {
      const stored = localStorage.getItem(`objetos_plano_${cId}`);
      return stored ? JSON.parse(stored) : [];
    } catch { return []; }
  });
  const [objetoEditando, setObjetoEditando] = useState(null);
  const [dragObjeto, setDragObjeto] = useState(null);

  // Grid visible al arrastrar
  const [showGrid, setShowGrid] = useState(false);
'''
    content = content.replace(pattern1, pattern1 + insert1, 1)
    print("Estados agregados correctamente")
else:
    print("No se encontró el patrón para estados:", repr(content[content.find('setTick'):content.find('setTick')+100]))

# 2. Agregar useEffects antes de "// Menu del comercio"
pattern2 = '\n  // Menu del comercio\n'
insert2 = '''
  // Sincronizar refs de zoom
  useEffect(() => { editorZoomRef.current = editorZoom; }, [editorZoom]);

  // Persistir objetos del plano
  useEffect(() => {
    if (!cId) return;
    try { localStorage.setItem(`objetos_plano_${cId}`, JSON.stringify(objetosPlano)); } catch {}
  }, [objetosPlano, cId]);

  // Zoom con passive: false para bloquear scroll
  useEffect(() => {
    if (typeof window === 'undefined' || !isDesktop || vista !== 'editar') return;
    const handleWheel = (e) => {
      e.preventDefault();
      const delta = e.deltaY > 0 ? -0.1 : 0.1;
      setEditorZoom(z => Math.min(Math.max(z + delta, 0.25), 3));
    };
    window.addEventListener('wheel', handleWheel, { passive: false });
    return () => window.removeEventListener('wheel', handleWheel);
  }, [isDesktop, vista]);

  // Pan del editor
  const handleEditorPanStart = (e) => {
    if (e.button !== 1 && !(e.ctrlKey && e.button === 0)) return;
    setIsPanning(true);
    setPanStart({ x: e.clientX - editorPanRef.current.x, y: e.clientY - editorPanRef.current.y });
  };
  const handleEditorPanMove = (e) => {
    if (!isPanning) return;
    editorPanRef.current = { x: e.clientX - panStart.x, y: e.clientY - panStart.y };
  };
  const handleEditorPanEnd = () => { setIsPanning(false); };
  useEffect(() => {
    window.addEventListener('mousemove', handleEditorPanMove);
    window.addEventListener('mouseup', handleEditorPanEnd);
    return () => {
      window.removeEventListener('mousemove', handleEditorPanMove);
      window.removeEventListener('mouseup', handleEditorPanEnd);
    };
  }, [isPanning, panStart]);

'''

if pattern2 in content:
    content = content.replace(pattern2, insert2 + '  // Menu del comercio\n', 1)
    print("UseEffects agregados correctamente")
else:
    print("No se encontró el patrón para useEffects")

with open(file_path, 'w', encoding='utf-8') as f:
    f.write(content)

print("Archivo guardado")
