$filePath = "C:/Users/Lucas Pelatti/Desktop/Gestor-de-pedidos-gh/src/views/VistaMesas.jsx"
$content = Get-Content $filePath -Raw
$pattern = "  // Menu del comercio"
$insert = @"

  // Sincronizar refs de zoom
  useEffect(() => { editorZoomRef.current = editorZoom; }, [editorZoom]);

  // Persistir objetos del plano
  useEffect(() => {
    if (!cId) return;
    try { localStorage.setItem('objetos_plano_' + cId, JSON.stringify(objetosPlano)); } catch {}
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

"@
$content -replace [regex]::Escape($pattern), ($insert + $pattern) | Set-Content $filePath -NoNewline -Encoding UTF8
Write-Host "Done"
