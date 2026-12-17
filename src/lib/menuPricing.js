export const getItemDiscountPercent = (item) => {
  const explicitPct = Number(item?.descuentoPorcentaje);
  if (Number.isFinite(explicitPct) && explicitPct > 0) {
    return Math.min(99, Math.max(1, Math.round(explicitPct)));
  }
  const pOrig = Number(item?.precioOriginal || 0);
  const pAct = Number(item?.precio || 0);
  if (pOrig > pAct && pAct > 0) {
    return Math.min(99, Math.max(1, Math.round((1 - (pAct / pOrig)) * 100)));
  }
  return 0;
};
export const getItemUnidadesActivas = (item) => {
  const pct = getItemDiscountPercent(item);
  const unidades = Array.isArray(item?.unidades) ? item.unidades : [];
  return unidades
    .map((u, index) => {
      const rawPrecio = Number(u?.precio || 0);
      const rawPrecioOriginal = Number(u?.precioOriginal || 0);
      const grupoCantidad = Math.floor(Number(u?.grupoCantidad || u?.cantidad || 0));

      let precio = rawPrecio;
      let precioOriginal = 0;

      if (pct > 0 && rawPrecio > 0) {
        const precioRegular = rawPrecioOriginal > 0 ? rawPrecioOriginal : rawPrecio;
        precio = Math.round(precioRegular * (1 - (pct / 100)));
        precioOriginal = precioRegular;
      } else if (rawPrecioOriginal > rawPrecio && rawPrecio > 0) {
        precioOriginal = Math.round(rawPrecioOriginal);
        precio = Math.round(rawPrecio);
      }

      return {
        id: Number(u?.id) || index + 1,
        nombre: String(u?.nombre || "").trim(),
        precio: Number.isFinite(precio) && precio > 0 ? Math.round(precio) : 0,
        ...(Number.isFinite(precioOriginal) && precioOriginal > precio ? { precioOriginal: Math.round(precioOriginal) } : {}),
        ...(Number.isFinite(grupoCantidad) && grupoCantidad > 0 ? { grupoCantidad } : {}),
        esMitad: u?.esMitad === true,
        on: u?.on !== false,
      };
    })
    .filter((u) => u.on !== false && u.nombre && u.precio > 0);
};
