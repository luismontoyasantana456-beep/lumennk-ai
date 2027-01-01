/* ---------- Publicidad: conexión para un proveedor futuro ----------
   Hoy no hay proveedor, así que no se muestra ni se simula ningún anuncio.
   Para activarla, registra uno después de cargar la aplicación:

   LumennkAds.registra({
     nombre: 'mi-proveedor',
     async inicia() { ... },            // carga del SDK y consentimiento; devuelve false para no mostrar anuncios
     pinta(espacio, contenedor) { ... } // espacio: 'inicio' | 'resultado'; devuelve true si puso un anuncio
   });

   Los espacios vacíos permanecen ocultos. Ninguno aparece dentro de una lección ni de un examen. */
const LumennkAds = (() => {
  let prov = null, listo = false;
  const pintaTodos = () => { if (!listo) return; $$('.anuncio[data-espacio]').forEach((el) => { if (el.dataset.puesto) return; try { if (prov.pinta(el.dataset.espacio, el) === true) { el.dataset.puesto = 1; el.hidden = false; } } catch (e) { console.error('Anuncios:', e); } }); };
  return {
    espacios: ['inicio', 'resultado'],
    async registra(p) { if (typeof p?.inicia !== 'function' || typeof p?.pinta !== 'function') throw new TypeError('El proveedor necesita inicia() y pinta().'); prov = p; try { listo = await p.inicia() !== false; } catch (e) { console.error('Anuncios:', e); listo = false; } pintaTodos(); },
    pinta: pintaTodos,
  };
})();
window.LumennkAds = LumennkAds;
